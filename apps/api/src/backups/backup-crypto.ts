import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { open, stat } from 'node:fs/promises';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

/** HMRB1 · 12-byte IV · the file, AES-256-GCM · its 16-byte tag. */
const MAGIC = Buffer.from('HMRB1');
const IV = 12;
const TAG = 16;

/**
 * The key of the copies kept off the server, from the passphrase in .env
 * (BACKUP_ENCRYPTION_KEY): a long sentence is enough. Without it nothing is readable,
 * so it must be kept somewhere else too.
 */
export function backupKey(passphrase: string): Buffer {
  return scryptSync(passphrase, 'hammer-line-backups', 32);
}

/** A file encrypted to another, read and written as streams (any size). */
export async function encryptFile(src: string, dst: string, key: Buffer) {
  const iv = randomBytes(IV);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  let first = true;
  const frame = new Transform({
    transform(chunk: Buffer, _enc, done) {
      if (first) {
        first = false;
        this.push(Buffer.concat([MAGIC, iv]));
      }
      done(null, chunk);
    },
    flush(done) {
      if (first) this.push(Buffer.concat([MAGIC, iv]));
      this.push(cipher.getAuthTag());
      done();
    },
  });
  await pipeline(createReadStream(src), cipher, frame, createWriteStream(dst));
}

/** An encrypted copy back to the file; refused when the key is wrong or it was altered. */
export async function decryptFile(src: string, dst: string, key: Buffer) {
  const { size } = await stat(src);
  if (size < MAGIC.length + IV + TAG) throw new Error('ملف النسخة ناقص');
  const fd = await open(src, 'r');
  const head = Buffer.alloc(MAGIC.length + IV);
  const tag = Buffer.alloc(TAG);
  try {
    await fd.read(head, 0, head.length, 0);
    await fd.read(tag, 0, TAG, size - TAG);
  } finally {
    await fd.close();
  }
  if (!head.subarray(0, MAGIC.length).equals(MAGIC))
    throw new Error('هذا الملف ليس نسخة مشفّرة من النظام');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    key,
    head.subarray(MAGIC.length),
  );
  decipher.setAuthTag(tag);
  try {
    await pipeline(
      createReadStream(src, { start: head.length, end: size - TAG - 1 }),
      decipher,
      createWriteStream(dst),
    );
  } catch {
    throw new Error(
      'تعذّر فك تشفير النسخة: مفتاح التشفير (BACKUP_ENCRYPTION_KEY) غير مطابق أو الملف تالف',
    );
  }
}
