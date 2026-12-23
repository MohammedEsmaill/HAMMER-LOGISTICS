import type { InboxKind } from '@prisma/client';

/** The groups a user turns on or off for their devices («إعداداتي ← الإشعارات»). */
export const PUSH_GROUPS = [
  'SHIPMENTS',
  'NAFEZA',
  'CUSTODY',
  'FINANCE',
  'SYSTEM',
] as const;
export type PushGroup = (typeof PUSH_GROUPS)[number];

/** Each bell alert's group; «حركة النظام» (every action) never leaves the site. */
export const KIND_GROUP: Record<InboxKind, PushGroup | null> = {
  SHIPMENT_NEW: 'SHIPMENTS',
  SHIPMENT_ETA: 'SHIPMENTS',
  SHIPMENT_STUCK: 'SHIPMENTS',
  SHIPMENT_ETA_PASSED: 'SHIPMENTS',
  FREE_DAYS_ENDING: 'SHIPMENTS',
  DOCUMENTS_MISSING: 'SHIPMENTS',
  TRIP_DATES_MISSING: 'SHIPMENTS',
  INVOICE_CHECK: 'SHIPMENTS',
  NAFEZA: 'NAFEZA',
  CUSTODY_OPEN: 'CUSTODY',
  CUSTODY_REQUEST: 'CUSTODY',
  DEPOSIT_AWAITING: 'FINANCE',
  INVOICE_SUPPLEMENT: 'FINANCE',
  INVOICE_ADJUSTMENT: 'FINANCE',
  EINVOICE_PENDING: 'FINANCE',
  RECEIPT_PENDING: 'FINANCE',
  REJECTED_OPEN: 'FINANCE',
  CANCELLATION: 'FINANCE',
  APPROVED_EDITED: 'FINANCE',
  CARD_LOW_BALANCE: 'FINANCE',
  CARD_CHECK: 'FINANCE',
  BACKUP_FAILED: 'SYSTEM',
  DOCUMENT_EXPIRY: 'SYSTEM',
  ACTIVITY: null,
};

export interface PushPrefs {
  /** the groups turned off */
  off: PushGroup[];
  /** no sound at night: kept in the bell only */
  quiet: { on: boolean; from: string; to: string };
  /** amounts hidden on the lock screen */
  hideAmounts: boolean;
}

export const DEFAULT_PREFS: PushPrefs = {
  off: [],
  quiet: { on: true, from: '22:00', to: '08:00' },
  hideAmounts: true,
};

export function prefsOf(raw: unknown): PushPrefs {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<PushPrefs>;
  return {
    off: Array.isArray(p.off)
      ? p.off.filter((g): g is PushGroup => PUSH_GROUPS.includes(g))
      : DEFAULT_PREFS.off,
    quiet: { ...DEFAULT_PREFS.quiet, ...(p.quiet ?? {}) },
    hideAmounts:
      typeof p.hideAmounts === 'boolean'
        ? p.hideAmounts
        : DEFAULT_PREFS.hideAmounts,
  };
}

/** "HH:MM" in Cairo now, and whether it falls in the quiet hours (they may cross midnight). */
export function inQuiet(prefs: PushPrefs, now = new Date()): boolean {
  if (!prefs.quiet.on) return false;
  const hm = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  const { from, to } = prefs.quiet;
  return from <= to ? hm >= from && hm < to : hm >= from || hm < to;
}

/** Amounts (1,250.00 · 3000.50) hidden on the lock screen; file numbers stay. */
export function hideAmounts(text: string): string {
  return text
    .replace(/\d{1,3}(?:,\d{3})+(?:\.\d+)?/g, '•••')
    .replace(/\b\d+\.\d{1,2}\b/g, '•••');
}
