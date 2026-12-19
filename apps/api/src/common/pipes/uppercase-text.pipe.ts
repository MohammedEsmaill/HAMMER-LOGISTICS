import { ArgumentMetadata, Injectable, PipeTransform } from '@nestjs/common';

/** Kept exactly as typed: secrets, and system values whose letters mean something. */
const KEEP = new Set([
  'password',
  'currentPassword',
  'newPassword',
  'signatureName',
  'permissions', // role permission keys (finance.review …)
  'clearedKeys', // bank reconciliation line keys
  'jid', // the WhatsApp group id
  'url',
  'signatures', // e-invoice signatures from the signing program, and their hashes
  // a browser's Web Push subscription: its address and keys are case-sensitive
  'endpoint',
  'p256dh',
  'auth',
  'uiPrefs', // the user's own screens: page addresses, filters and column names
]);
/** Kept in small letters. */
const LOWER = new Set(['email', 'emails']);

function convert(value: unknown, mode: 'upper' | 'lower' | 'keep'): unknown {
  if (mode === 'keep') return value;
  if (typeof value === 'string') return mode === 'upper' ? value.toUpperCase() : value.toLowerCase();
  if (Array.isArray(value)) return value.map((v) => convert(v, mode));
  if (value && typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, convert(v, KEEP.has(k) ? 'keep' : LOWER.has(k) ? 'lower' : mode)]),
    );
  }
  return value;
}

/**
 * English letters typed into the system are kept in CAPITAL (search then finds a word
 * however it was typed): every text of a request body, except emails (small), passwords
 * and the system values above. Arabic has no case and is not changed.
 */
@Injectable()
export class UppercaseTextPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata) {
    return metadata.type === 'body' ? convert(value, 'upper') : value;
  }
}
