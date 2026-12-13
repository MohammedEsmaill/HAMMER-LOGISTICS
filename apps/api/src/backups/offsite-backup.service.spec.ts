import { ConfigService } from '@nestjs/config';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { PrismaService } from '../prisma/prisma.service';
import { OffsiteBackupService } from './offsite-backup.service';
import type { OffsiteStorage } from './offsite.storage';

/** An S3 bucket in memory. */
function bucket(fail = false) {
  const objects = new Map<string, Buffer>();
  const storage = {
    configured: true,
    where: 'test-bucket',
    put: async (key: string, file: string) => {
      if (fail) throw new Error('offline');
      objects.set(key, await readFile(file));
    },
    get: async (key: string, file: string) => {
      await writeFile(file, objects.get(key)!);
    },
    list: (prefix: string) =>
      Promise.resolve(
        [...objects.entries()]
          .filter(([k]) => k.startsWith(prefix))
          .map(([key, b]) => ({
            key,
            size: b.length,
            modified: new Date().toISOString(),
          })),
      ),
    remove: (keys: string[]) => {
      keys.forEach((k) => objects.delete(k));
      return Promise.resolve();
    },
  };
  return { objects, storage: storage as unknown as OffsiteStorage };
}

async function setup(fail = false) {
  const root = await mkdtemp(join(tmpdir(), 'offsite-'));
  const env: Record<string, string> = {
    BACKUP_DIR: join(root, 'backups'),
    UPLOAD_DIR: join(root, 'uploads'),
    BACKUP_ENCRYPTION_KEY: 'a synthetic sentence for the tests',
  };
  await mkdir(env.BACKUP_DIR);
  await mkdir(env.UPLOAD_DIR);
  const config = { get: (k: string) => env[k] } as unknown as ConfigService<
    never,
    true
  >;
  const { objects, storage } = bucket(fail);
  const alerts: unknown[] = [];
  const prisma = {
    user: { findMany: () => Promise.resolve([{ id: 1 }]) },
    inboxItem: {
      createMany: (a: unknown) => {
        alerts.push(a);
        return Promise.resolve({ count: 1 });
      },
    },
  } as unknown as PrismaService;
  return {
    env,
    objects,
    alerts,
    service: new OffsiteBackupService(config, storage, prisma),
  };
}

const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo',
}).format(new Date());

describe('OffsiteBackupService', () => {
  it('takes today’s backup and the documents off the server, encrypted, and brings it back', async () => {
    const { env, objects, service } = await setup();
    const name = `hammer_${today}_03-00-00_auto.dump`;
    await writeFile(join(env.BACKUP_DIR, name), 'PGDMP client Fixture 42');
    const doc = '0f8fad5b-d9cb-469f-a165-70867728950e.pdf';
    await writeFile(join(env.UPLOAD_DIR, doc), '%PDF secret paper');
    await service.sync(env.BACKUP_DIR);

    expect([...objects.keys()].sort()).toEqual([
      `db/${name}.enc`,
      `files/${doc}.enc`,
    ]);
    for (const b of objects.values())
      expect(b.includes(Buffer.from('Fixture'))).toBe(false);
    expect((await service.status()).lastOk).not.toBeNull();
    expect(await service.list()).toEqual([expect.objectContaining({ name })]);

    // lost on the server: brought back exactly
    const other = join(env.BACKUP_DIR, 'elsewhere');
    await mkdir(other);
    await service.fetch(name, other);
    expect((await readFile(join(other, name))).toString()).toBe(
      'PGDMP client Fixture 42',
    );

    // a second pass sends nothing again
    objects.delete(`files/${doc}.enc`);
    await service.sync(env.BACKUP_DIR);
    expect(objects.has(`files/${doc}.enc`)).toBe(false);
  });

  it('when it fails, keeps the error and tells the CEO after two days', async () => {
    const { env, alerts, service } = await setup(true);
    await writeFile(
      join(env.BACKUP_DIR, `hammer_${today}_03-00-00_auto.dump`),
      'PGDMP',
    );
    await service.sync(env.BACKUP_DIR);
    const s = await service.status();
    expect(s.lastError).toBe('offline');
    expect(alerts).toHaveLength(0);
    // failing since three days ago
    const file = join(env.BACKUP_DIR, 'offsite-state.json');
    const state = JSON.parse(await readFile(file, 'utf8')) as {
      failingSince: string;
    };
    state.failingSince = new Date(Date.now() - 3 * 86_400_000).toISOString();
    await writeFile(file, JSON.stringify(state));
    await service.sync(env.BACKUP_DIR);
    expect(alerts).toHaveLength(1);
    expect(JSON.stringify(alerts[0])).toContain('BACKUP_FAILED');
  });

  it('without the storage or the key, says what is missing and does nothing', async () => {
    const { storage } = bucket();
    const none = new OffsiteBackupService(
      { get: () => undefined } as never,
      storage,
      {} as PrismaService,
    );
    expect(none.missing).toContain('BACKUP_ENCRYPTION_KEY');
    await expect(none.sync('/nowhere')).resolves.toBeUndefined();
  });
});
