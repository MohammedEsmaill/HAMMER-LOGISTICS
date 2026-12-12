import { Prisma } from '@prisma/client';
import { PrismaService, Tx } from '../prisma/prisma.service';

/**
 * «حركة النظام»: every recorded action, in the bell of the CEO and financial relations
 * (not of who did it). No sign-ins; no pop-up or chime for them (the web's choice).
 */

/** Who receives the feed: the CEO's role and financial relations (main or extra role). */
const FEED_ROLE = 'FINANCIAL_RELATIONS';

/** Not in the feed: sign-ins, and the system's own housekeeping. */
const SKIP_ACTIONS = new Set([
  'LOGIN',
  'LOGOUT',
  'LOGIN_FAILED',
  'LOGIN_LOCKED',
  'UNLOCK',
  'PASSWORD_CHANGE',
  'PASSWORD_RESET',
]);
const SKIP_ENTITIES = new Set(['backup']);

const VERBS: Record<string, string> = {
  CREATE: 'أضاف',
  UPDATE: 'عدّل',
  DELETE: 'حذف',
  UPLOAD: 'رفع',
  CANCEL: 'ألغى',
  STAGE_MOVE: 'حرّك مرحلة',
  SETTLE: 'صفّى',
  RESETTLE: 'أعاد تصفية',
  REOPEN: 'أعاد فتح',
  CLOSE: 'قفل',
  FINISH: 'أنهى',
  APPROVAL_REVIEW: 'راجع',
  APPROVAL_MANAGER_APPROVE: 'وافق على',
  APPROVAL_APPROVE: 'اعتمد',
  APPROVAL_REJECT: 'رفض',
  APPROVAL_UNAPPROVE: 'فكّ اعتماد',
  APPROVE: 'وافق على',
  ISSUE_INVOICES: 'أصدر فواتير',
  DEPOSIT: 'أكّد إيداع',
  UNDEPOSIT: 'ألغى تأكيد إيداع',
  BOUNCE: 'سجّل ارتداد',
  SEND: 'أرسل',
};

const ENTITIES: Record<string, string> = {
  shipment: 'شحنة',
  shipment_document: 'مستند شحنة',
  shipment_trip: 'نقلة حاوية',
  shipment_account: 'حساب شحنة',
  transfer: 'تحويل',
  other_movement: 'معاملة',
  salary_payment: 'مرتب',
  employee_advance: 'سلفة',
  general_expense: 'مصروف عمومي',
  custody: 'عهدة',
  custody_item: 'بند عهدة',
  clearer_fee: 'أتعاب مستخلص',
  clearer_fee_payment: 'صرف أتعاب',
  clearer_fee_adjustment: 'تسوية أتعاب',
  clearer_settlement: 'تصفية شحنة',
  invoice: 'فاتورة',
  invoice_adjustment: 'تعديل فاتورة',
  collection: 'تحصيل',
  party_movement: 'حركة حساب داخلي',
  card_payment: 'إيصال فيزا',
  permit_copy: 'نسخة سماح',
  transport_claim: 'فاتورة مورد نقل',
  transport_payment: 'صرف لمورد نقل',
  asset_transaction: 'حركة أصل ثابت',
  fixed_asset: 'أصل ثابت',
  money_account: 'خزنة / حساب',
  journal_day: 'يومية',
  statement_extra_line: 'بند كشف حساب',
  statement_override: 'بند كشف حساب',
  client: 'عميل',
  factory: 'مصنع',
  party_document: 'مستند عميل',
  employee: 'موظف',
  clearer: 'مستخلص',
  user: 'مستخدم',
  role: 'دور',
  setting: 'الإعدادات',
};

/** An approval's table, as the document's own rows name it. */
const SINGULAR: Record<string, string> = {
  transfers: 'transfer',
  other_movements: 'other_movement',
  salary_payments: 'salary_payment',
  employee_advances: 'employee_advance',
  general_expenses: 'general_expense',
  custodies: 'custody',
  clearer_fee_adjustments: 'clearer_fee_adjustment',
  clearer_fee_payments: 'clearer_fee_payment',
  invoices: 'invoice',
  collections: 'collection',
  party_movements: 'party_movement',
  clearer_settlements: 'clearer_settlement',
  card_payments: 'card_payment',
  permit_copies: 'permit_copy',
  transport_claims: 'transport_claim',
  transport_payments: 'transport_payment',
  asset_transactions: 'asset_transaction',
};

/** The record's history opens from the bell: its «سجل التعديلات» kind. */
const HISTORY: Record<string, string> = {
  transfer: 'TRANSFER',
  other_movement: 'OTHER',
  salary_payment: 'SALARY',
  employee_advance: 'ADVANCE',
  general_expense: 'EXPENSE',
  custody: 'CUSTODY',
  clearer_fee_adjustment: 'FEE_ADJUSTMENT',
  clearer_fee_payment: 'FEE_PAYMENT',
  invoice: 'INVOICE',
  collection: 'COLLECTION',
  party_movement: 'PARTY',
  clearer_settlement: 'SETTLEMENT',
  card_payment: 'CARD',
  permit_copy: 'PERMIT_COPY',
  transport_claim: 'TRANSPORT_CLAIM',
  transport_payment: 'TRANSPORT',
  asset_transaction: 'ASSET',
  journal_day: 'JOURNAL_DAY',
  client: 'CLIENT',
  factory: 'FACTORY',
  clearer: 'CLEARER',
  employee: 'EMPLOYEE',
  user: 'USER',
};

const FIELDS: Record<string, string> = {
  amount: 'المبلغ',
  receiptNo: 'رقم الإيصال',
  reference: 'المرجع',
  approvalStatus: 'حالة الاعتماد',
  status: 'الحالة',
  unitPrice: 'السعر',
  total: 'الإجمالي',
  invoiceDate: 'تاريخ الفاتورة',
  stage: 'المرحلة',
  name: 'الاسم',
  fullName: 'الاسم',
  notes: 'الملاحظات',
  bankCharges: 'عمولة البنك',
  receiptHeld: 'الإيصال الأصلي معي',
};
const NUMBER_KEYS = [
  'fileNo',
  'invoiceNo',
  'custodyNo',
  'settlementNo',
  'number',
  'receiptNo',
  'fullName',
  'name',
  'email',
];

type Data = Record<string, unknown> | null;
const asData = (v: unknown): Data =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
function shown(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'نعم' : 'لا';
  if (typeof v === 'string') return v.slice(0, 40);
  if (typeof v === 'number') return String(v);
  return '…';
}

let recipients: { at: number; ids: number[] } | null = null;

/** The feed's readers, cached a minute: the CEO's role and financial relations. */
async function readers(db: Tx | PrismaService) {
  if (
    recipients &&
    process.env.NODE_ENV !== 'test' &&
    Date.now() - recipients.at < 60_000
  )
    return recipients.ids;
  const role = { OR: [{ isSystem: true }, { name: FEED_ROLE }] };
  const users = await db.user.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      OR: [{ role }, { extraRoles: { some: { role } } }],
    },
    select: { id: true },
  });
  recipients = { at: Date.now(), ids: users.map((u) => u.id) };
  return recipients.ids;
}

/** Forgets the cached readers (a role or a user changed; the tests). */
export function forgetFeedReaders() {
  recipients = null;
}

const names = new Map<number, string>();

async function nameOf(db: Tx | PrismaService, userId: number | null) {
  if (!userId) return 'السيستم';
  const known = names.get(userId);
  if (known) return known;
  const u = await db.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      employee: { select: { fullName: true } },
      clearer: { select: { fullName: true } },
    },
  });
  const name =
    u?.employee?.fullName ??
    u?.clearer?.fullName ??
    u?.email.split('@')[0] ??
    '';
  names.set(userId, name);
  return name;
}

/** A recorded action, as a message in the feed of who reads it (but its doer). */
export async function feedActivity(
  db: Tx | PrismaService,
  row: {
    id: bigint;
    userId: number | null;
    action: string;
    entity: string;
    entityId: string;
    before: Prisma.JsonValue;
    after: Prisma.JsonValue;
  },
) {
  if (SKIP_ACTIONS.has(row.action) || SKIP_ENTITIES.has(row.entity)) return;
  const to = (await readers(db)).filter((id) => id !== row.userId);
  if (!to.length) return;
  const entity = SINGULAR[row.entity] ?? row.entity;
  const before = asData(row.before);
  const after = asData(row.after);
  let ref = '';
  for (const d of [after, before])
    for (const k of NUMBER_KEYS) {
      const v = d?.[k];
      if (!ref && typeof v === 'string' && v) ref = v;
    }
  const verb = VERBS[row.action] ?? row.action;
  const what = ENTITIES[entity] ?? entity;
  const title =
    `${await nameOf(db, row.userId)} ${verb} ${what}${ref ? ` \u2066${ref}\u2069` : ''}`.slice(
      0,
      200,
    );
  // an edit: its first changes, as old ← new
  const changes =
    before && after
      ? Object.keys(FIELDS)
          .filter(
            (k) =>
              k in after &&
              JSON.stringify(before[k]) !== JSON.stringify(after[k]),
          )
          .slice(0, 2)
          .map((k) => `${FIELDS[k]}: ${shown(before[k])} ← ${shown(after[k])}`)
      : [];
  const reason = [after?.reason, after?.rejectionReason].find(
    (v): v is string => typeof v === 'string' && !!v,
  );
  const body = [...changes, reason ? `السبب: ${reason}` : '']
    .filter(Boolean)
    .join(' · ');
  const shipmentId = Number(after?.shipmentId ?? before?.shipmentId) || null;
  const link =
    entity === 'shipment'
      ? `/shipments/${row.entityId}`
      : entity === 'shipment_document' || entity === 'shipment_trip'
        ? shipmentId
          ? `/shipments/${shipmentId}`
          : ''
        : entity === 'shipment_account'
          ? `/shipment-accounts/${row.entityId}`
          : HISTORY[entity]
            ? `history:${HISTORY[entity]}:${row.entityId}`
            : shipmentId
              ? `/shipment-accounts/${shipmentId}`
              : '';
  await db.inboxItem.createMany({
    data: to.map((userId) => ({
      userId,
      kind: 'ACTIVITY' as const,
      title,
      body,
      link,
      dedupeKey: `ACTIVITY:${row.id}`,
    })),
    skipDuplicates: true,
  });
}
