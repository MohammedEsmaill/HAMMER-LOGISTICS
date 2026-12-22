import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../auth/auth-user';
import { Page } from '../common/dto/list-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { canSeeRestricted } from './approvals/approval.service';
import {
  bankChargesOf,
  chargesOnClientOf,
  withoutChargesWords,
} from './bank-charges';
import { JournalQueryDto, JournalType } from './dto/journal.dto';

export interface JournalRow {
  type: JournalType;
  id: number;
  ref: string;
  operationDate: Date;
  currency: 'EGP' | 'USD';
  amount: string;
  /** the bank's charges on it (in the amount, but a transfer's: on top), or null */
  bankCharges: string | null;
  /** a shipping-line transfer's or USD spend's charges: on the client, or the company's */
  chargesOnClient: boolean | null;
  flow: 'IN' | 'OUT' | 'MOVE';
  fromAccount: { id: number; name: string } | null;
  toAccount: { id: number; name: string } | null;
  counterparty: string | null;
  fileNo: string | null;
  description: string;
  approvalStatus: string;
  createdBy: { id: number; email: string; name: string };
  createdAt: Date;
  /** a collection by transfer or cheque: whether it reached the account */
  deposit: {
    status: 'DEPOSITED' | 'AWAITING' | 'BOUNCED';
    date: Date | null;
    byId: number | null;
    version: number;
  } | null;
}

/** Money in and out of the filtered operations, per currency (transfers move, they add nothing). */
export interface JournalTotals {
  currency: 'EGP' | 'USD';
  in: string;
  out: string;
  count: number;
}

interface RawRow {
  type: JournalType;
  id: number;
  ref: string;
  operation_date: Date;
  currency: 'EGP' | 'USD';
  amount: Prisma.Decimal;
  flow: 'IN' | 'OUT' | 'MOVE';
  from_account_id: number | null;
  from_name: string | null;
  to_account_id: number | null;
  to_name: string | null;
  counterparty: string | null;
  file_no: string | null;
  description: string;
  approval_status: string;
  cancel_row: boolean;
  created_by: number;
  created_email: string;
  created_name: string;
  created_at: Date;
  deposit_status: 'DEPOSITED' | 'AWAITING' | 'BOUNCED' | null;
  deposit_date: Date | null;
  deposited_by: number | null;
  deposit_version: number | null;
  collection_method: string | null;
}

/** At most this many rows go into one report or export. */
export const JOURNAL_EXPORT_LIMIT = 20_000;

/** Arabic spellings that should match each other: أ إ آ ٱ → ا, ى → ي, ة → ه. */
const norm = (expr: Prisma.Sql) =>
  Prisma.sql`translate(${expr}, 'أإآٱىة', 'اااايه')`;

/** The operation types as the journal shows them, for the search («عهدة», «تحويل» …). */
const TYPE_LABELS: Record<string, string> = {
  TRANSFER: 'تحويل',
  OTHER: 'معاملة أخرى',
  EXPENSE: 'مصروف عمومي',
  CUSTODY: 'عهدة',
  FEE_PAYMENT: 'سداد للمستخلص',
  COLLECTION: 'تحصيل من عميل',
  PARTY: 'حساب داخلي',
  ASSET: 'أصل ثابت',
  CARD: 'إيصال فيزا',
  TRANSPORT: 'صرف لمورد النقل',
  SALARY: 'مرتب',
  ADVANCE: 'سلفة',
};
const typeLabel = Prisma.sql`CASE j."type" ${Prisma.join(
  Object.entries(TYPE_LABELS).map(
    ([type, label]) => Prisma.sql`WHEN ${type} THEN ${label}`,
  ),
  ' ',
)} ELSE '' END`;

/**
 * What the journal's search box looks in: the reference, the operation type, the
 * description, the party, the file number, the cash box / bank on either side, who
 * recorded it, and the amount.
 * Arabic letter forms are matched loosely (أحمد = احمد, رمضانه = رمضانة).
 */
export function journalSearch(text: string): Prisma.Sql {
  const clean = text.trim().replace(/[\\%_]/g, (c) => `\\${c}`);
  const like = norm(Prisma.sql`${`%${clean}%`}::text`);
  const amount = Number(text.replace(/,/g, ''));
  const byAmount =
    Number.isFinite(amount) && /\d/.test(text)
      ? Prisma.sql` OR j."amount" = ${amount}`
      : Prisma.empty;
  return Prisma.sql`(
    ${norm(Prisma.sql`j."ref"`)} ILIKE ${like}
    OR ${norm(typeLabel)} ILIKE ${like}
    OR ${norm(Prisma.sql`coalesce(j."description", '')`)} ILIKE ${like}
    OR ${norm(Prisma.sql`coalesce(j."counterparty", '')`)} ILIKE ${like}
    OR coalesce(j."file_no", '') ILIKE ${like}
    OR EXISTS (SELECT 1 FROM "money_accounts" a
                WHERE a."id" IN (j."from_account_id", j."to_account_id") AND ${norm(Prisma.sql`a."name"`)} ILIKE ${like})
    OR EXISTS (SELECT 1 FROM "users" u
                 LEFT JOIN "employees" ue ON ue."id" = u."employee_id"
                 LEFT JOIN "clearers" uc ON uc."id" = u."clearer_id"
                WHERE u."id" = j."created_by"
                  AND (${norm(Prisma.sql`coalesce(ue."full_name", uc."full_name", u."email")`)} ILIKE ${like}))${byAmount}
  )`;
}

/**
 * The journal: every money operation of the office in one list (the journal_v view),
 * filtered and paged in the database. Salaries and advances only reach who may see them.
 */
@Injectable()
export class JournalService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    actor: AuthUser,
    q: JournalQueryDto,
  ): Promise<Page<JournalRow> & { totals: JournalTotals[] }> {
    const where = this.where(actor, q);
    const [rows, count, totals] = await Promise.all([
      this.rows(where, q.pageSize, (q.page - 1) * q.pageSize),
      this.prisma.$queryRaw<
        { n: bigint }[]
      >`SELECT count(*) AS n FROM "journal_v" j ${where}`,
      this.totals(where),
    ]);
    return {
      items: rows,
      total: Number(count[0].n),
      page: q.page,
      pageSize: q.pageSize,
      totals,
    };
  }

  /** Who recorded operations, for the journal's filter. */
  authors(actor: AuthUser) {
    const restricted = canSeeRestricted(actor)
      ? Prisma.empty
      : Prisma.sql`WHERE NOT j."restricted"`;
    return this.prisma.$queryRaw<{ id: number; email: string; name: string }[]>`
      SELECT DISTINCT u."id", u."email", COALESCE(ue."full_name", uc."full_name", split_part(u."email", '@', 1)) AS "name"
        FROM "journal_v" j JOIN "users" u ON u."id" = j."created_by"
        LEFT JOIN "employees" ue ON ue."id" = u."employee_id" LEFT JOIN "clearers" uc ON uc."id" = u."clearer_id"
        ${restricted}
       ORDER BY "name"`;
  }

  /** Every matching row, oldest first, for a report (capped). */
  /** Every row of the filter; `live`: a report's, without the cancelled operations. */
  async all(actor: AuthUser, q: JournalQueryDto, live = false) {
    const where = this.where(actor, q, live);
    const [rows, totals] = await Promise.all([
      this.rows(where, JOURNAL_EXPORT_LIMIT, 0, true),
      this.totals(where),
    ]);
    return { rows, totals, truncated: rows.length === JOURNAL_EXPORT_LIMIT };
  }

  private where(actor: AuthUser, q: JournalQueryDto, live = false): Prisma.Sql {
    const parts: Prisma.Sql[] = [];
    if (!canSeeRestricted(actor)) parts.push(Prisma.sql`NOT j."restricted"`);
    if (q.from) parts.push(Prisma.sql`j."operation_date" >= ${q.from}::date`);
    if (q.to) parts.push(Prisma.sql`j."operation_date" <= ${q.to}::date`);
    if (q.types?.length)
      parts.push(Prisma.sql`j."type" IN (${Prisma.join(q.types)})`);
    if (q.accountId) {
      parts.push(
        Prisma.sql`(j."from_account_id" = ${q.accountId} OR j."to_account_id" = ${q.accountId})`,
      );
    }
    if (q.currency) parts.push(Prisma.sql`j."currency" = ${q.currency}`);
    if (q.status) parts.push(Prisma.sql`j."approval_status" = ${q.status}`);
    // a report counts what happened: a cancelled operation and its return left out
    if (live) parts.push(Prisma.sql`j."approval_status" <> 'CANCELLED'`);
    if (q.flow) parts.push(Prisma.sql`j."flow" = ${q.flow}`);
    if (q.createdBy) parts.push(Prisma.sql`j."created_by" = ${q.createdBy}`);
    if (q.search) parts.push(journalSearch(q.search));
    return parts.length
      ? Prisma.sql`WHERE ${Prisma.join(parts, ' AND ')}`
      : Prisma.empty;
  }

  private async rows(
    where: Prisma.Sql,
    take: number,
    skip: number,
    oldestFirst = false,
  ): Promise<JournalRow[]> {
    const order = oldestFirst
      ? Prisma.sql`j."operation_date" ASC, j."created_at" ASC`
      : Prisma.sql`j."operation_date" DESC, j."created_at" DESC`;
    const raw = await this.prisma.$queryRaw<RawRow[]>`
      SELECT j.*, fa."name" AS from_name, ta."name" AS to_name, u."email" AS created_email, COALESCE(ue."full_name", uc."full_name", split_part(u."email", '@', 1)) AS created_name,
             cl."deposit_status"::text AS deposit_status, cl."deposit_date", cl."deposited_by", cl."version" AS deposit_version, cl."method"::text AS collection_method
        FROM "journal_v" j
        LEFT JOIN "collections" cl ON j."type" = 'COLLECTION' AND cl."id" = j."id"
        LEFT JOIN "money_accounts" fa ON fa."id" = j."from_account_id"
        LEFT JOIN "money_accounts" ta ON ta."id" = j."to_account_id"
        JOIN "users" u ON u."id" = j."created_by"
        LEFT JOIN "employees" ue ON ue."id" = u."employee_id" LEFT JOIN "clearers" uc ON uc."id" = u."clearer_id"
        ${where}
       ORDER BY ${order}, j."type", j."id"
       LIMIT ${take} OFFSET ${skip}`;
    const charges = await bankChargesOf(this.prisma, raw);
    const onClient = await chargesOnClientOf(
      this.prisma,
      raw.filter((r) => r.type === 'CUSTODY').map((r) => r.id),
    );
    return raw.map((r) => ({
      type: r.type,
      id: r.id,
      ref: r.ref,
      operationDate: r.operation_date,
      currency: r.currency,
      amount: new Prisma.Decimal(r.amount).toFixed(2),
      bankCharges: charges.get(`${r.type}:${r.id}`)?.toFixed(2) ?? null,
      chargesOnClient:
        r.type === 'CUSTODY' ? (onClient.get(r.id) ?? null) : null,
      flow: r.flow,
      fromAccount: r.from_account_id
        ? { id: r.from_account_id, name: r.from_name ?? '' }
        : null,
      toAccount: r.to_account_id
        ? { id: r.to_account_id, name: r.to_name ?? '' }
        : null,
      counterparty: r.counterparty,
      fileNo: r.file_no,
      description: withoutChargesWords(r.description),
      approvalStatus: r.approval_status,
      // a cancellation's return on its day (the operation itself stays on its own day)
      cancelRow: r.cancel_row,
      createdBy: {
        id: r.created_by,
        email: r.created_email,
        name: r.created_name,
      },
      createdAt: r.created_at,
      // cash is in the box as it comes; a transfer or a cheque once deposited
      deposit:
        r.deposit_status && r.collection_method !== 'CASH'
          ? {
              status: r.deposit_status,
              date: r.deposit_date,
              byId: r.deposited_by,
              version: r.deposit_version ?? 0,
            }
          : null,
    }));
  }

  private async totals(where: Prisma.Sql): Promise<JournalTotals[]> {
    const raw = await this.prisma.$queryRaw<
      {
        currency: 'EGP' | 'USD';
        in: Prisma.Decimal | null;
        out: Prisma.Decimal | null;
        n: bigint;
      }[]
    >`
      SELECT j."currency",
             sum(j."amount") FILTER (WHERE j."flow" = 'IN') AS "in",
             sum(j."amount") FILTER (WHERE j."flow" = 'OUT') AS "out",
             count(*) AS n
        FROM "journal_v" j ${where}
       GROUP BY j."currency" ORDER BY j."currency"`;
    return raw.map((t) => ({
      currency: t.currency,
      in: new Prisma.Decimal(t.in ?? 0).toFixed(2),
      out: new Prisma.Decimal(t.out ?? 0).toFixed(2),
      count: Number(t.n),
    }));
  }
}
