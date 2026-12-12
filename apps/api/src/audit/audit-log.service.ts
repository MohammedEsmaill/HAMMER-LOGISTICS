import { foldArabic, westernDigits } from '../common/arabic-search';
import {
  ForbiddenException,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser, can } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';

/** The sign-in records, shown in their own tab. */
export const LOGIN_ACTIONS = [
  'LOGIN',
  'LOGOUT',
  'LOGIN_FAILED',
  'LOGIN_LOCKED',
  'UNLOCK',
];

/** The part of the system each record belongs to. */
export const SECTIONS: Record<string, string[]> = {
  shipments: ['shipment', 'shipment_document'],
  finance: [
    'transfer',
    'other_movement',
    'salary_payment',
    'employee_advance',
    'general_expense',
    'custody',
    'clearer_fee',
    'clearer_fee_payment',
    'clearer_fee_adjustment',
    'collection',
    'money_account',
    'journal_day',
    'shipment_account',
    'statement_extra_line',
    'statement_override',
    'beneficiary',
    'settlement_item',
    'clearer_fee_rate',
  ],
  people: ['client', 'factory', 'party_document', 'employee', 'clearer'],
  system: ['user', 'role', 'setting', 'backup'],
};

/** Salaries and advances: only the CEO, HR, the treasury manager and the accounts manager. */
const PAY_ENTITIES = ['salary_payment', 'employee_advance'];
const PAY_ROLES = new Set([
  'HR',
  'TREASURY_MANAGER',
  'ACCOUNTS_MANAGER',
  'HEAD_MANAGER',
]);
const PAY_FIELDS = new Set(['basicSalary', 'salary', 'netSalary']);
const KEEP_YEARS = 2;
const USER = {
  user: {
    select: { id: true, email: true, employee: { select: { fullName: true } } },
  },
} satisfies Prisma.AuditLogInclude;

export interface AuditQuery {
  tab: 'operations' | 'logins';
  userId?: number;
  action?: string;
  section?: string;
  entity?: string;
  entityId?: string;
  from?: Date;
  to?: Date;
  search?: string;
  page: number;
  pageSize: number;
}

const canSeePay = (actor: AuthUser) =>
  actor.role.isSystem || actor.roles.some((r) => PAY_ROLES.has(r));

/** A financial operation's audit entities: its own (singular) and its approvals' (its table). */
const DOC_ENTITIES: Record<string, string[]> = {
  TRANSFER: ['transfer', 'transfers'],
  OTHER: ['other_movement', 'other_movements'],
  SALARY: ['salary_payment', 'salary_payments'],
  ADVANCE: ['employee_advance', 'employee_advances'],
  EXPENSE: ['general_expense', 'general_expenses'],
  CUSTODY: ['custody', 'custodies'],
  FEE_ADJUSTMENT: ['clearer_fee_adjustment', 'clearer_fee_adjustments'],
  FEE_PAYMENT: ['clearer_fee_payment', 'clearer_fee_payments'],
  INVOICE: ['invoice', 'invoices', 'invoice_adjustment'],
  COLLECTION: ['collection', 'collections'],
  PARTY: ['party_movement', 'party_movements'],
  SETTLEMENT: ['clearer_settlement', 'clearer_settlements'],
  CARD: ['card_payment', 'card_payments'],
  PERMIT_COPY: ['permit_copy', 'permit_copies'],
  TRANSPORT_CLAIM: ['transport_claim', 'transport_claims'],
  TRANSPORT: ['transport_payment', 'transport_payments'],
  ASSET: ['asset_transaction', 'asset_transactions'],
};

/** An approval's table, named as the document's own rows name it. */
const SINGULAR: Record<string, string> = Object.fromEntries(
  Object.values(DOC_ENTITIES)
    .filter((e) => e.length > 1)
    .map(([one, table]) => [table, one]),
);

/** What a shipment's account holds, found by the shipment named in the row. */
const ACCOUNT_ENTITIES = [
  'statement_extra_line',
  'statement_override',
  'statement_exclusion',
  'statement_line_setting',
  'clearer_fee',
  'clearer_fee_adjustment',
  'collection',
  'transport_payment',
];

/** What a «سجل التعديلات» opens on: a page's record, or a financial operation's type. */
export const HISTORY_KINDS = [
  'SHIPMENT',
  'SHIPMENT_ACCOUNT',
  'JOURNAL_DAY',
  'CLIENT',
  'FACTORY',
  'CLEARER',
  'EMPLOYEE',
  'USER',
  ...Object.keys(DOC_ENTITIES),
] as const;
export type HistoryKind = (typeof HISTORY_KINDS)[number];

/** A short name for what a record is about, from its own data. */
function refOf(row: {
  before: Prisma.JsonValue;
  after: Prisma.JsonValue;
}): string | null {
  for (const data of [row.after, row.before]) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) continue;
    const d = data as Record<string, unknown>;
    for (const k of [
      'fileNo',
      'invoiceNo',
      'custodyNo',
      'number',
      'fullName',
      'name',
      'email',
      'reference',
      'title',
    ]) {
      if (typeof d[k] === 'string' && d[k]) return d[k];
    }
    // a client paper names its type
    const type = d.type as { name?: unknown } | undefined;
    if (type && typeof type.name === 'string') return type.name;
  }
  return null;
}

/**
 * The audit log as a page: every change, who made it and when, with the data before and
 * after. Kept two years. Salary data reaches only who may see salaries.
 */
@Injectable()
export class AuditLogService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    setTimeout(
      () => void this.prune().catch(() => undefined),
      5 * 60_000,
    ).unref();
    this.timer = setInterval(
      () => void this.prune().catch(() => undefined),
      24 * 3600_000,
    );
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Records over two years old go (the database refuses anything newer). */
  async prune(now = new Date()) {
    const limit = new Date(now);
    limit.setFullYear(limit.getFullYear() - KEEP_YEARS);
    const { count } = await this.prisma.auditLog.deleteMany({
      where: { createdAt: { lt: limit } },
    });
    return count;
  }

  private where(actor: AuthUser, q: AuditQuery): Prisma.AuditLogWhereInput {
    const and: Prisma.AuditLogWhereInput[] = [
      q.tab === 'logins'
        ? { action: { in: LOGIN_ACTIONS } }
        : { action: { notIn: LOGIN_ACTIONS } },
    ];
    if (!canSeePay(actor)) and.push({ entity: { notIn: PAY_ENTITIES } });
    if (q.userId) and.push({ userId: q.userId });
    if (q.action) and.push({ action: q.action });
    if (q.section && SECTIONS[q.section])
      and.push({ entity: { in: SECTIONS[q.section] } });
    if (q.entity) and.push({ entity: q.entity });
    if (q.entityId) and.push({ entityId: q.entityId });
    if (q.from) and.push({ createdAt: { gte: q.from } });
    if (q.to)
      and.push({ createdAt: { lt: new Date(q.to.getTime() + 86_400_000) } });
    return { AND: and };
  }

  async list(actor: AuthUser, q: AuditQuery) {
    if (!can(actor, 'audit.view')) throw new ForbiddenException();
    let where = this.where(actor, q);
    if (q.search) {
      // a number, a name or a file number anywhere in the record, or who made the change;
      // the Arabic letter forms loose; within the period first, so older matches are not cut off
      const term = westernDigits(q.search.trim()).replace(
        /[\\%_]/g,
        (c) => `\\${c}`,
      );
      const like = `%${foldArabic(term)}%`;
      const fold = (e: Prisma.Sql) =>
        Prisma.sql`translate(${e}, 'أإآٱىیةک', 'ااااييهك')`;
      // a shipment's own rows (a stage moved, a supplier changed) carry no file number:
      // found by the shipment's, spaces and dashes left out
      const code = `%${westernDigits(term).toUpperCase().replace(/[\s-]/g, '')}%`;
      // within the tab, so another tab's rows do not use up the limit
      const tab =
        q.tab === 'logins'
          ? Prisma.sql`AND l."action"::text IN (${Prisma.join(LOGIN_ACTIONS)})`
          : Prisma.sql`AND l."action"::text NOT IN (${Prisma.join(LOGIN_ACTIONS)})`;
      const since = q.from
        ? Prisma.sql`AND l."created_at" >= ${q.from}`
        : Prisma.empty;
      const until = q.to
        ? Prisma.sql`AND l."created_at" < ${new Date(q.to.getTime() + 86_400_000)}`
        : Prisma.empty;
      const ids = await this.prisma.$queryRaw<{ id: bigint }[]>`
        SELECT l."id" FROM "audit_logs" l
          LEFT JOIN "users" u ON u."id" = l."user_id"
          LEFT JOIN "employees" ue ON ue."id" = u."employee_id"
          LEFT JOIN "clearers" uc ON uc."id" = u."clearer_id"
         WHERE (l."entity_id" = ${q.search.trim()}
            OR ${fold(Prisma.sql`l."after"::text`)} ILIKE ${like}
            OR ${fold(Prisma.sql`l."before"::text`)} ILIKE ${like}
            OR ${fold(Prisma.sql`coalesce(ue."full_name", uc."full_name", u."email", '')`)} ILIKE ${like}
            OR (l."entity" = 'shipment' AND l."entity_id" IN (
                SELECT s."id"::text FROM "shipments" s
                 WHERE translate(s."file_no", ' -', '') LIKE ${code})))
           ${since} ${until} ${tab}
         ORDER BY l."id" DESC LIMIT 5000`;
      where = { AND: [where, { id: { in: ids.map((r) => r.id) } }] };
    }
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: USER,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    const pay = canSeePay(actor);
    return {
      items: await this.withShipmentRefs(rows.map((r) => this.row(r, pay))),
      total,
      page: q.page,
      pageSize: q.pageSize,
    };
  }

  /** Everything done to one shipment: the shipment and its documents. */
  async ofShipment(actor: AuthUser, shipmentId: number) {
    if (!can(actor, 'audit.view')) throw new ForbiddenException();
    const id = String(shipmentId);
    const ids = await this.prisma.$queryRaw<{ id: bigint }[]>`
      SELECT "id" FROM "audit_logs"
       WHERE ("entity" = 'shipment' AND "entity_id" = ${id})
          OR ("entity" = 'shipment_document'
              AND (("after"->>'shipmentId') = ${id} OR ("before"->>'shipmentId') = ${id}))`;
    const rows = await this.prisma.auditLog.findMany({
      where: { id: { in: ids.map((r) => r.id) } },
      orderBy: { id: 'desc' },
      include: USER,
    });
    return this.withShipmentRefs(
      rows.map((r) => this.row(r, canSeePay(actor))),
    );
  }

  /**
   * Everything done to one record, from inside its own page (سجل التعديلات): who did
   * what and when. A shipment with its documents and trips; a shipment's account with
   * its invoices, adjustments and every operation on it; a financial operation with its
   * approvals; a journal day with what was recorded on it; a client with its factories
   * and papers; a factory, a clearer, an employee or a user.
   */
  async history(actor: AuthUser, kind: HistoryKind, key: string) {
    if (!can(actor, 'audit.history')) throw new ForbiddenException();
    const id = key;
    const or: Prisma.Sql[] = [];
    // the record's own rows, and those of the records it holds
    const own = (entities: string[], ids: (string | number)[]) => {
      if (!ids.length) return;
      or.push(
        Prisma.sql`(l."entity" IN (${Prisma.join(entities)}) AND l."entity_id" IN (${Prisma.join(ids.map(String))}))`,
      );
    };
    // rows that name it inside their data (a document of a shipment, a factory of a client)
    const naming = (entities: string[], field: string, value: string) =>
      or.push(
        Prisma.sql`(l."entity" IN (${Prisma.join(entities)}) AND ((l."after"->>${field}) = ${value} OR (l."before"->>${field}) = ${value}))`,
      );
    let day: Date | null = null;
    switch (kind) {
      case 'SHIPMENT':
        own(['shipment'], [id]);
        naming(['shipment_document', 'shipment_trip'], 'shipmentId', id);
        break;
      case 'SHIPMENT_ACCOUNT': {
        const shipmentId = Number(id);
        const [invoices, custodies, settlements, cards, copies, claims] =
          await Promise.all([
            this.prisma.invoice.findMany({
              where: { shipmentId },
              select: { id: true, adjustments: { select: { id: true } } },
            }),
            this.prisma.custody.findMany({
              where: { shipmentId },
              select: { id: true },
            }),
            this.prisma.clearerSettlement.findMany({
              where: { shipmentId },
              select: { id: true },
            }),
            this.prisma.cardPayment.findMany({
              where: { shipmentId },
              select: { id: true },
            }),
            this.prisma.permitCopy.findMany({
              where: { shipmentId },
              select: { id: true },
            }),
            this.prisma.transportClaim.findMany({
              where: { shipmentId },
              select: { id: true },
            }),
          ]);
        own(['shipment_account'], [id]);
        own(
          ['invoice', 'invoices'],
          invoices.map((i) => i.id),
        );
        own(
          ['invoice_adjustment'],
          invoices.flatMap((i) => i.adjustments.map((a) => a.id)),
        );
        own(
          ['custody', 'custodies'],
          custodies.map((c) => c.id),
        );
        own(
          ['clearer_settlement', 'clearer_settlements'],
          settlements.map((c) => c.id),
        );
        own(
          ['card_payment', 'card_payments'],
          cards.map((c) => c.id),
        );
        own(
          ['permit_copy', 'permit_copies'],
          copies.map((c) => c.id),
        );
        own(
          ['transport_claim', 'transport_claims'],
          claims.map((c) => c.id),
        );
        naming(ACCOUNT_ENTITIES, 'shipmentId', id);
        break;
      }
      case 'JOURNAL_DAY': {
        own(['journal_day'], [id]);
        day = new Date(`${id}T00:00:00+02:00`);
        if (Number.isNaN(day.getTime())) throw new ForbiddenException();
        break;
      }
      case 'CLIENT':
        own(['client'], [id]);
        naming(['factory', 'party_document'], 'clientId', id);
        break;
      case 'FACTORY':
        own(['factory', 'factory_item_prices'], [id]);
        naming(['party_document'], 'factoryId', id);
        break;
      case 'CLEARER':
        own(['clearer'], [id]);
        naming(['clearer_fee_rate'], 'clearerId', id);
        break;
      case 'EMPLOYEE':
        own(['employee'], [id]);
        break;
      case 'USER':
        own(['user'], [id]);
        break;
      default: {
        // a financial operation: its own rows (singular) and its approvals (its table)
        const doc = DOC_ENTITIES[kind];
        if (!doc) throw new ForbiddenException();
        own(doc, [id]);
      }
    }
    const pay = canSeePay(actor);
    const hidden = pay
      ? Prisma.empty
      : Prisma.sql`AND l."entity" NOT IN (${Prisma.join(PAY_ENTITIES)})`;
    // a journal day: what was recorded on it (Cairo's day), besides its closing and reopening
    const onDay = day
      ? Prisma.sql`OR (l."entity" IN (${Prisma.join(Object.values(DOC_ENTITIES).flat())}) AND l."action" = 'CREATE' AND l."created_at" >= ${day} AND l."created_at" < ${new Date(day.getTime() + 86_400_000)})`
      : Prisma.empty;
    if (!or.length && !day) return [];
    const ids = await this.prisma.$queryRaw<{ id: bigint }[]>`
      SELECT l."id" FROM "audit_logs" l
       WHERE (${or.length ? Prisma.join(or, ' OR ') : Prisma.sql`FALSE`} ${onDay})
         AND l."action" NOT IN (${Prisma.join(LOGIN_ACTIONS)}) ${hidden}
       ORDER BY l."id" DESC LIMIT 1000`;
    const rows = await this.prisma.auditLog.findMany({
      where: { id: { in: ids.map((r) => r.id) } },
      orderBy: { id: 'desc' },
      include: USER,
    });
    const out = await this.withShipmentRefs(rows.map((r) => this.row(r, pay)));
    // an approval row names no number: it takes its document's from the document's own rows
    const refs = new Map<string, string>();
    for (const r of out)
      if (r.ref)
        refs.set(`${SINGULAR[r.entity] ?? r.entity}:${r.entityId}`, r.ref);
    return out.map((r) => ({
      ...r,
      entity: SINGULAR[r.entity] ?? r.entity,
      ref:
        r.ref ??
        refs.get(`${SINGULAR[r.entity] ?? r.entity}:${r.entityId}`) ??
        null,
    }));
  }

  /** The users who appear in the log, for the filter. */
  async users() {
    return this.prisma.user.findMany({
      where: { auditLogs: { some: {} } },
      select: {
        id: true,
        email: true,
        employee: { select: { fullName: true } },
      },
      orderBy: { email: 'asc' },
    });
  }

  private row(
    r: Prisma.AuditLogGetPayload<{ include: typeof USER }>,
    pay: boolean,
  ) {
    return {
      id: Number(r.id),
      action: r.action,
      entity: r.entity,
      entityId: r.entityId,
      ref: refOf(r),
      ip: r.ip,
      createdAt: r.createdAt,
      user: r.user
        ? {
            id: r.user.id,
            email: r.user.email,
            name: r.user.employee?.fullName ?? null,
          }
        : null,
      before: pay ? r.before : this.hidePay(r.before),
      after: pay ? r.after : this.hidePay(r.after),
    };
  }

  /** Shipment records that do not carry the file number (a stage move) get it. */
  private async withShipmentRefs<
    T extends { entity: string; entityId: string; ref: string | null },
  >(rows: T[]) {
    const ids = [
      ...new Set(
        rows
          .filter((r) => r.entity === 'shipment' && !r.ref)
          .map((r) => Number(r.entityId)),
      ),
    ].filter(Number.isInteger);
    if (!ids.length) return rows;
    const found = await this.prisma.shipment.findMany({
      where: { id: { in: ids } },
      select: { id: true, fileNo: true },
    });
    const files = new Map(found.map((x) => [String(x.id), x.fileNo]));
    return rows.map((r) =>
      r.entity === 'shipment' && !r.ref
        ? { ...r, ref: files.get(r.entityId) ?? null }
        : r,
    );
  }

  private hidePay(value: Prisma.JsonValue): Prisma.JsonValue {
    if (!value || typeof value !== 'object' || Array.isArray(value))
      return value;
    return Object.fromEntries(
      Object.entries(value).filter(([k]) => !PAY_FIELDS.has(k)),
    );
  }
}
