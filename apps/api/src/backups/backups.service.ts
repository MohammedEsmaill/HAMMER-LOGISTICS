import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  copyFile,
  mkdir,
  open,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { basename, isAbsolute, join, resolve } from 'node:path';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { AppConfig } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { BackupExportService } from './backup-export.service';
import { OffsiteBackupService } from './offsite-backup.service';
import {
  dump,
  pgTarget,
  PgTarget,
  restore,
  restoreInto,
  run,
  sql,
} from './pg-tools';

export type BackupKind =
  'AUTO' | 'MANUAL' | 'PRE_RESTORE' | 'PRE_UPDATE' | 'UPLOADED';

/** The weekly check: the newest backup restored into a spare database and counted. */
export interface VerifyResult {
  at: string;
  name: string | null;
  ok: boolean;
  counts: Record<string, number> | null;
  error: string | null;
}

/** What is counted in the restored copy. */
const COUNTED: Record<string, string> = {
  shipments: 'الشحنات',
  clients: 'العملاء',
  invoices: 'الفواتير',
  money_movements: 'حركات الخزن والبنوك',
  shipment_documents: 'المستندات',
};
const WEEK_MS = 7 * 86_400_000;

export interface BackupInfo {
  name: string;
  kind: BackupKind;
  createdAt: string;
  size: number;
  by: string | null;
}

/** hammer_2026-11-16_02-00-05_auto.dump */
const NAME =
  /^hammer_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}_(auto|manual|pre_restore|pre_update|uploaded)\.dump$/;
const DAY_MS = 86_400_000;

function cairoStamp(now = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}_${p.hour}-${p.minute}-${p.second}`;
}

const absolute = (dir: string) =>
  isAbsolute(dir) ? dir : resolve(process.cwd(), dir);

/**
 * Database backups: one a day by itself (or at start when the last is over a day old),
 * by hand, uploaded from another machine; the newest are kept, each copied to a second
 * folder when set. Uploaded files (the documents) are mirrored next to them. A restore
 * first backs up the current data, then replaces the database and brings it up to date.
 */
@Injectable()
export class BackupsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BackupsService.name);
  private readonly dir: string;
  private readonly copyDir: string | null;
  private readonly uploads: string;
  private readonly keep: number;
  private timer?: NodeJS.Timeout;
  private busy: string | null = null;
  private target?: Promise<PgTarget>;
  lastError: string | null = null;

  constructor(
    private readonly config: ConfigService<AppConfig, true>,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly offsite: OffsiteBackupService,
    private readonly exports: BackupExportService,
  ) {
    this.dir = absolute(config.get('BACKUP_DIR', { infer: true }) || 'backups');
    const copy = config.get('BACKUP_COPY_DIR', { infer: true });
    this.copyDir = copy ? absolute(copy) : null;
    this.uploads = absolute(
      config.get('UPLOAD_DIR', { infer: true }) || 'uploads',
    );
    this.keep = config.get('BACKUP_KEEP', { infer: true }) || 30;
  }

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    // a minute after start, then every hour: a backup when the last is a day old, the
    // copies off the server, and the weekly check
    const hourly = async () => {
      await this.autoIfDue();
      await this.offsite.sync(this.dir);
      await this.verifyIfDue();
      await this.exports.prune().catch(() => undefined);
    };
    setTimeout(() => void hourly(), 60_000).unref();
    this.timer = setInterval(() => void hourly(), 3600_000);
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private pg() {
    this.target ??= pgTarget(
      this.config.get('DATABASE_URL', { infer: true }),
      this.config.get('BACKUP_PG', { infer: true }) || 'auto',
      this.config.get('BACKUP_COMPOSE_FILE', { infer: true }),
    ).catch((e: Error) => {
      this.target = undefined; // try again next time (docker may start later)
      throw e;
    });
    return this.target;
  }

  async autoIfDue() {
    try {
      const last = (await this.list()).find((b) => b.kind === 'AUTO');
      if (last && Date.now() - new Date(last.createdAt).getTime() < DAY_MS)
        return;
      await this.create('AUTO', null);
    } catch (e) {
      this.lastError = String((e as Error).message ?? e);
      this.logger.error(`Automatic backup failed: ${this.lastError}`);
    }
  }

  async status() {
    const backups = await this.list();
    let mode: string | null = null;
    try {
      mode = (await this.pg()).mode;
    } catch (e) {
      this.lastError ??= (e as Error).message;
    }
    return {
      dir: this.dir,
      copyDir: this.copyDir,
      keep: this.keep,
      mode,
      busy: this.busy,
      lastError: this.lastError,
      lastAuto: backups.find((b) => b.kind === 'AUTO')?.createdAt ?? null,
      offsite: await this.offsite.status(),
      verify: await this.lastVerify(),
      backups,
    };
  }

  async list(): Promise<BackupInfo[]> {
    if (!existsSync(this.dir)) return [];
    const names = (await readdir(this.dir)).filter((n) => NAME.test(n));
    const rows = await Promise.all(
      names.map(async (name) => {
        const meta: Partial<BackupInfo> = await readFile(
          join(this.dir, `${name}.json`),
          'utf8',
        )
          .then((t) => JSON.parse(t) as Partial<BackupInfo>)
          .catch(() => ({}));
        const s = await stat(join(this.dir, name));
        return {
          name,
          kind: (NAME.exec(name)![1].toUpperCase() as BackupKind) ?? 'MANUAL',
          createdAt: meta.createdAt ?? s.mtime.toISOString(),
          size: s.size,
          by: meta.by ?? null,
        };
      }),
    );
    return rows.sort((a, b) => b.name.localeCompare(a.name));
  }

  private async guard<T>(what: string, fn: () => Promise<T>): Promise<T> {
    if (this.busy)
      throw new ConflictException(
        `توجد عملية جارية الآن (${this.busy})، انتظر حتى تنتهي`,
      );
    this.busy = what;
    try {
      return await fn();
    } finally {
      this.busy = null;
    }
  }

  async create(kind: BackupKind, by: string | null): Promise<BackupInfo> {
    return this.guard('نسخة احتياطية', () => this.write(kind, by));
  }

  private async write(
    kind: BackupKind,
    by: string | null,
  ): Promise<BackupInfo> {
    await mkdir(this.dir, { recursive: true });
    const name = `hammer_${cairoStamp()}_${kind.toLowerCase()}.dump`;
    const file = join(this.dir, name);
    const partial = `${file}.part`;
    try {
      await dump(await this.pg(), partial);
      await this.assertDump(partial);
      await rename(partial, file);
    } catch (e) {
      await rm(partial, { force: true });
      throw e;
    }
    const info: BackupInfo = {
      name,
      kind,
      createdAt: new Date().toISOString(),
      size: (await stat(file)).size,
      by,
    };
    await writeFile(`${file}.json`, JSON.stringify(info));
    this.lastError = null;
    await this.prune(this.dir);
    await this.mirrorUploads(join(this.dir, 'uploads'));
    if (this.copyDir) {
      try {
        await mkdir(this.copyDir, { recursive: true });
        await copyFile(file, join(this.copyDir, name));
        await copyFile(`${file}.json`, join(this.copyDir, `${name}.json`));
        await this.prune(this.copyDir);
        await this.mirrorUploads(join(this.copyDir, 'uploads'));
      } catch (e) {
        this.lastError = `تم إنشاء النسخة لكن تعذّر نسخها إلى المجلد الآخر: ${(e as Error).message}`;
        this.logger.warn(this.lastError);
      }
    }
    this.logger.log(`Backup ${name} (${info.size} bytes)`);
    // off the server in the background (the page shows when it is up)
    void this.offsite.sync(this.dir);
    return info;
  }

  /** Keeps the newest backups. */
  private async prune(dir: string) {
    const names = (await readdir(dir))
      .filter((n) => NAME.test(n))
      .sort()
      .reverse();
    for (const name of names.slice(this.keep)) {
      await rm(join(dir, name), { force: true });
      await rm(join(dir, `${name}.json`), { force: true });
    }
  }

  /** Copies the uploaded documents not copied yet (they never change once uploaded). */
  private async mirrorUploads(to: string) {
    if (!existsSync(this.uploads)) return;
    await mkdir(to, { recursive: true });
    for (const name of await readdir(this.uploads)) {
      const target = join(to, name);
      if (!existsSync(target))
        await copyFile(join(this.uploads, name), target).catch(() => undefined);
    }
  }

  /** A pg_dump custom file starts with PGDMP. */
  private async assertDump(file: string) {
    const fd = await open(file, 'r');
    try {
      const head = Buffer.alloc(5);
      await fd.read(head, 0, 5, 0);
      if (head.toString() !== 'PGDMP')
        throw new BadRequestException('هذا الملف ليس نسخة احتياطية من النظام');
    } finally {
      await fd.close();
    }
  }

  path(name: string): string {
    if (!NAME.test(name) || basename(name) !== name)
      throw new NotFoundException('النسخة غير موجودة');
    const file = join(this.dir, name);
    if (!existsSync(file)) throw new NotFoundException('النسخة غير موجودة');
    return file;
  }

  /** A backup from another machine, kept like the others. */
  async upload(actor: AuthUser, tmpFile: string): Promise<BackupInfo> {
    return this.guard('رفع نسخة', async () => {
      try {
        await this.assertDump(tmpFile);
        await mkdir(this.dir, { recursive: true });
        const name = `hammer_${cairoStamp()}_uploaded.dump`;
        const file = join(this.dir, name);
        await copyFile(tmpFile, file);
        const info: BackupInfo = {
          name,
          kind: 'UPLOADED',
          createdAt: new Date().toISOString(),
          size: (await stat(file)).size,
          by: actor.email,
        };
        await writeFile(`${file}.json`, JSON.stringify(info));
        await this.audit.log({
          userId: actor.id,
          action: 'CREATE',
          entity: 'backup',
          entityId: name,
          after: info,
        });
        return info;
      } finally {
        await rm(tmpFile, { force: true });
      }
    });
  }

  /**
   * Replaces the data with a backup: the current data is backed up first, the restore
   * is one transaction (all or nothing), then the database is brought up to this
   * version's structure.
   */
  async restore(actor: AuthUser, name: string) {
    const file = this.path(name);
    return this.guard('استرجاع نسخة', async () => {
      const before = await this.write('PRE_RESTORE', actor.email);
      await restore(await this.pg(), file);
      await run('npx', ['prisma', 'migrate', 'deploy'], { cwd: process.cwd() });
      // written after the restore, so it is not lost with the replaced data
      await this.audit.log({
        userId: (await this.prisma.user.findUnique({ where: { id: actor.id } }))
          ? actor.id
          : null,
        action: 'UPDATE',
        entity: 'backup',
        entityId: name,
        after: { restored: name, savedFirst: before.name },
      });
      this.logger.warn(
        `Restored ${name} (current data saved as ${before.name})`,
      );
      return { restored: name, savedFirst: before.name };
    });
  }

  async remove(actor: AuthUser, name: string) {
    const file = this.path(name);
    await rm(file, { force: true });
    await rm(`${file}.json`, { force: true });
    await this.audit.log({
      userId: actor.id,
      action: 'DELETE',
      entity: 'backup',
      entityId: name,
    });
  }

  private get verifyFile() {
    return join(this.dir, 'verify.json');
  }

  async lastVerify(): Promise<VerifyResult | null> {
    try {
      return JSON.parse(
        await readFile(this.verifyFile, 'utf8'),
      ) as VerifyResult;
    } catch {
      return null;
    }
  }

  async verifyIfDue() {
    const last = await this.lastVerify();
    if (last && Date.now() - new Date(last.at).getTime() < WEEK_MS) return;
    if (!(await this.list()).length) return;
    await this.verify().catch(() => undefined);
  }

  /**
   * The newest backup restored into a spare database of the same server, its main
   * tables counted, then the spare dropped: proof the backup can really be restored.
   */
  async verify(): Promise<VerifyResult> {
    return this.guard('فحص نسخة', async () => {
      const newest = (await this.list())[0];
      const result: VerifyResult = {
        at: new Date().toISOString(),
        name: newest?.name ?? null,
        ok: false,
        counts: null,
        error: null,
      };
      try {
        if (!newest) throw new Error('لا توجد نسخة لفحصها');
        const t = await this.pg();
        const spare = `${t.database}_verify`;
        const drop = `DROP DATABASE IF EXISTS "${spare}" WITH (FORCE)`;
        await sql(t, 'postgres', drop);
        await sql(t, 'postgres', `CREATE DATABASE "${spare}"`);
        try {
          await restoreInto(t, spare, join(this.dir, newest.name));
          const tables = Object.keys(COUNTED);
          const row = await sql(
            t,
            spare,
            `SELECT ${tables.map((x) => `(SELECT count(*) FROM "${x}")`).join(', ')}`,
          );
          const values = row.trim().split('|').map(Number);
          result.counts = Object.fromEntries(
            tables.map((x, i) => [COUNTED[x], values[i] ?? 0]),
          );
          result.ok = values.length === tables.length;
        } finally {
          await sql(t, 'postgres', drop).catch(() => undefined);
        }
      } catch (e) {
        result.error = String((e as Error).message ?? e);
        this.logger.error(`Backup check failed: ${result.error}`);
      }
      await mkdir(this.dir, { recursive: true });
      await writeFile(this.verifyFile, JSON.stringify(result));
      return result;
    });
  }

  /** The copies off the server. */
  offsiteList() {
    return this.offsite.list();
  }

  /** A copy brought back from off the server into the list, to restore or download. */
  async fetchOffsite(actor: AuthUser, name: string) {
    return this.guard('إحضار نسخة من خارج الخادم', async () => {
      const got = await this.offsite.fetch(name, this.dir);
      await this.audit.log({
        userId: actor.id,
        action: 'CREATE',
        entity: 'backup',
        entityId: got,
        after: { fetchedFromOffsite: got },
      });
      return { name: got };
    });
  }

  /** Copies off the server now (the page's button). */
  async syncOffsite() {
    await this.offsite.sync(this.dir);
    return this.offsite.status();
  }

  get backupDir() {
    return this.dir;
  }
}
