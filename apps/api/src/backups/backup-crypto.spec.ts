import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { backupKey, decryptFile, encryptFile } from './backup-crypto';

describe('the copies kept off the server', () => {
  it('are encrypted (the data is not in them) and come back exactly', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'crypt-'));
    const data = Buffer.concat([
      Buffer.from('PGDMP client Fixture 123'),
      randomBytes(300_000),
    ]);
    await writeFile(join(dir, 'a.dump'), data);
    const key = backupKey('a long test sentence for the backups');
    await encryptFile(join(dir, 'a.dump'), join(dir, 'a.enc'), key);
    const enc = await readFile(join(dir, 'a.enc'));
    expect(enc.includes(Buffer.from('client Fixture'))).toBe(false);
    await decryptFile(join(dir, 'a.enc'), join(dir, 'b.dump'), key);
    expect((await readFile(join(dir, 'b.dump'))).equals(data)).toBe(true);
  });

  it('refuse another key, or a copy altered on the way', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'crypt-'));
    await writeFile(join(dir, 'a.dump'), 'PGDMP data');
    const key = backupKey('the right sentence');
    await encryptFile(join(dir, 'a.dump'), join(dir, 'a.enc'), key);
    await expect(
      decryptFile(join(dir, 'a.enc'), join(dir, 'x'), backupKey('wrong')),
    ).rejects.toThrow('مفتاح تشفير النسخ');
    const enc = await readFile(join(dir, 'a.enc'));
    enc[20] ^= 1;
    await writeFile(join(dir, 'bad.enc'), enc);
    await expect(
      decryptFile(join(dir, 'bad.enc'), join(dir, 'y'), key),
    ).rejects.toThrow('مفتاح تشفير النسخ');
  });
});
