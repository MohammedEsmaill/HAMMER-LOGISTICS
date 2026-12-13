import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { existsSync } from 'node:fs';
import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { AppConfig } from '../config/env.validation';
import { alertUsers } from '../inbox/alert-users';
import { PrismaService } from '../prisma/prisma.service';
import { backupKey, decryptFile, encryptFile } from './backup-crypto';
import { OffsiteStorage } from './offsite.storage';
import { toPrune } from './retention';

/** A backup's name: hammer_2026-11-16_02-00-05_auto.dump. */
export const BACKUP_NAME =
  /^hammer_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}_(auto|manual|pre_restore|pre_update|uploaded)\.dump$/;
/** Failing this long, the CEO is told in the bell. */
const ALERT_AFTER_MS = 48 * 3600_000;
const DB = 'db/';
const FILES = 'files/';

export interface OffsiteState {
  lastOk: string | null;
  lastError: string | null;
  failingSince: string | null;
  /** the uploaded documents already copied off the server */
  files: string[];
}

export interface OffsiteBackup {
  name: string;
  size: number;
  createdAt: string;
}

const absolute = (dir: string) =>
  isAbsolute(dir) ? dir : resolve(process.cwd(), dir);

const cairoDay = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(d);

/**
 * The copies kept off this server: each backup, encrypted, goes up to the storage set
 * in .env (Cloudflare R2), and the uploaded documents with it (each once). A month of
 * dailies is kept there, a weekly for 12 weeks and a monthly for a year. When it keeps
 * failing, the CEO is told.
 */
@Injectable()
export class OffsiteBackupService {
  private readonly logger = new Logger(OffsiteBackupService.name);
  private readonly key: Buffer | null;
  private readonly stateFile: string;
  private readonly uploads: string;
  private running: Promise<void> | null = null;

  constructor(
    config: ConfigService<AppConfig, true>,
    private readonly storage: OffsiteStorage,
    private readonly prisma: PrismaService,
  ) {
    const pass = config.get('BACKUP_ENCRYPTION_KEY', { infer: true });
    this.key = pass ? backupKey(pass) : null;
    const dir = absolute(
      config.get('BACKUP_DIR', { infer: true }) || 'backups',
    );
    this.stateFile = join(dir, 'offsite-state.json');
    this.uploads = absolute(
      config.get('UPLOAD_DIR', { infer: true }) || 'uploads',
    );
  }

  /** What is missing for it to work, or null when it is ready. */
  get missing(): string | null {
    if (!this.storage.configured)
      return 'التخزين خارج الخادم غير مُعَدّ بعد: أضف بيانات حساب التخزين في ملف إعدادات النظام (انظر دليل النسخ الاحتياطي)';
    if (!this.key)
      return 'مفتاح تشفير النسخ غير مُعَدّ بعد: أضفه في ملف إعدادات النظام (انظر دليل النسخ الاحتياطي)';
    return null;
  }

  async state(): Promise<OffsiteState> {
    try {
      return JSON.parse(await readFile(this.stateFile, 'utf8')) as OffsiteState;
    } catch {
      return { lastOk: null, lastError: null, failingSince: null, files: [] };
    }
  }

  private async save(state: OffsiteState) {
    await writeFile(this.stateFile, JSON.stringify(state));
  }

  async status() {
    const s = await this.state();
    return {
      ready: !this.missing,
      missing: this.missing,
      where: this.storage.where,
      lastOk: s.lastOk,
      lastError: s.lastError,
      failingSince: s.failingSince,
      files: s.files.length,
      busy: !!this.running,
    };
  }

  /** The backups up there, newest first. */
  async list(): Promise<OffsiteBackup[]> {
    if (this.missing) return [];
    const objects = await this.storage.list(DB);
    return objects
      .map((o) => ({ name: o.key.slice(DB.length).replace(/\.enc$/, ''), o }))
      .filter((x) => BACKUP_NAME.test(x.name))
      .map(({ name, o }) => ({ name, size: o.size, createdAt: o.modified }))
      .sort((a, b) => b.name.localeCompare(a.name));
  }

  /**
   * Takes the local backups not up there yet (of the last 3 days) off the server, the
   * new documents with them, then drops the copies past their time. One pass at a time.
   */
  sync(backupDir: string): Promise<void> {
    if (this.missing) return Promise.resolve();
    this.running ??= this.pass(backupDir).finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async pass(backupDir: string) {
    const state = await this.state();
    try {
      const up = new Set((await this.list()).map((b) => b.name));
      const since = cairoDay(new Date(Date.now() - 3 * 86_400_000));
      const local = existsSync(backupDir)
        ? (await readdir(backupDir)).filter(
            (n) => BACKUP_NAME.test(n) && n.slice(7, 17) >= since && !up.has(n),
          )
        : [];
      for (const name of local.sort()) {
        await this.putEncrypted(join(backupDir, name), `${DB}${name}.enc`);
        up.add(name);
      }
      await this.syncFiles(state);
      const old = toPrune([...up], cairoDay());
      if (old.length)
        await this.storage.remove(old.map((n) => `${DB}${n}.enc`));
      state.lastOk = new Date().toISOString();
      state.lastError = null;
      state.failingSince = null;
      if (local.length)
        this.logger.log(`Copied ${local.length} backup(s) off the server`);
    } catch (e) {
      state.lastError = String((e as Error).message ?? e);
      state.failingSince ??= new Date().toISOString();
      this.logger.error(`Off-server copy failed: ${state.lastError}`);
      await this.alertIfLong(state);
    } finally {
      await this.save(state);
    }
  }

  private async putEncrypted(file: string, key: string) {
    const tmp = join(tmpdir(), `hammer-${randomUUID()}.enc`);
    try {
      await encryptFile(file, tmp, this.key!);
      await this.storage.put(key, tmp);
    } finally {
      await rm(tmp, { force: true });
    }
  }

  /** The documents on this server not copied off yet (they never change once uploaded). */
  private async syncFiles(state: OffsiteState) {
    if (!existsSync(this.uploads)) return;
    const done = new Set(state.files);
    let n = 0;
    for (const name of await readdir(this.uploads)) {
      if (done.has(name) || !/^[0-9a-f-]{36}\.(pdf|jpg|png)$/.test(name))
        continue;
      await this.putEncrypted(join(this.uploads, name), `${FILES}${name}.enc`);
      state.files.push(name);
      done.add(name);
      // kept as it goes: a pass cut short does not send them again
      if (++n % 20 === 0) await this.save(state);
    }
  }

  /** Failing for two days: the CEO's bell, once a day. */
  private async alertIfLong(state: OffsiteState) {
    if (
      !state.failingSince ||
      Date.now() - new Date(state.failingSince).getTime() < ALERT_AFTER_MS
    )
      return;
    const ceos = await this.prisma.user.findMany({
      where: { deletedAt: null, isActive: true, role: { isSystem: true } },
      select: { id: true },
    });
    await alertUsers(
      this.prisma,
      ceos.map((u) => u.id),
      {
        kind: 'BACKUP_FAILED',
        key: `BACKUP_FAILED:${cairoDay()}`,
        title: 'النسخ الاحتياطي خارج الخادم متوقف',
        body: `لم تُرفع نسخة خارج الخادم منذ يومين: ${state.lastError ?? ''}`.slice(
          0,
          300,
        ),
        link: '/backups',
      },
    );
  }

  /** A backup brought back from off the server into the local list (to restore it). */
  async fetch(name: string, backupDir: string) {
    if (this.missing) throw new NotFoundException(this.missing);
    if (!BACKUP_NAME.test(name))
      throw new NotFoundException('النسخة غير موجودة');
    if (!(await this.list()).some((b) => b.name === name))
      throw new NotFoundException('النسخة غير موجودة خارج الخادم');
    await mkdir(backupDir, { recursive: true });
    const target = join(backupDir, name);
    if (existsSync(target)) return name;
    const tmp = join(tmpdir(), `hammer-${randomUUID()}.enc`);
    const part = `${target}.part`;
    try {
      await this.storage.get(`${DB}${name}.enc`, tmp);
      await decryptFile(tmp, part, this.key!);
      await writeFile(
        `${target}.json`,
        JSON.stringify({
          name,
          kind: name.split('_').pop()!.replace('.dump', '').toUpperCase(),
          createdAt: new Date().toISOString(),
          by: 'خارج الخادم',
        }),
      );
      await rename(part, target);
    } finally {
      await rm(tmp, { force: true });
      await rm(part, { force: true });
    }
    return name;
  }
}
