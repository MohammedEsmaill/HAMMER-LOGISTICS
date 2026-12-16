import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { canSeeRestricted } from './approvals/approval.service';
import { withoutChargesWords } from './bank-charges';
import { JournalQueryDto } from './dto/journal.dto';
import { EXPENSE_CATEGORIES } from './expenses.service';
import { JOURNAL_EXPORT_LIMIT, JournalService } from './journal.service';

export const REPORT_KINDS = ['journal', 'accounts', 'expenses'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

const fixed = (v: Prisma.Decimal | string | number | null) =>
  new Prisma.Decimal(v ?? 0).toFixed(2);

/**
 * The finance reports. Each one is a summary first, then the detail it adds up, for
 * a period (a day, a month, a year or any range) and the journal filters.
 */
@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly journal: JournalService,
  ) {}

  async report(actor: AuthUser, kind: ReportKind, q: JournalQueryDto) {
    if (!q.from || !q.to) {
      throw new BadRequestException('اختر فترة التقرير: من تاريخ إلى تاريخ');
    }
    if (q.from > q.to) {
      throw new BadRequestException(
        'يجب أن يكون تاريخ البداية قبل تاريخ النهاية',
      );
    }
    const head = { kind, from: q.from, to: q.to, generatedAt: new Date() };
    if (kind === 'accounts')
      return { ...head, ...(await this.accounts(actor, q)) };
    if (kind === 'expenses') {
      const expenses = { ...q, types: ['EXPENSE' as const] } as JournalQueryDto;
      return { ...head, ...(await this.expenses(actor, expenses)) };
    }
    return { ...head, ...(await this.journalReport(actor, q)) };
  }

  /** Totals per currency and per operation type, then every operation. */
  private async journalReport(actor: AuthUser, q: JournalQueryDto) {
    const { rows, totals, truncated } = await this.journal.all(actor, q, true);
    const byType = new Map<
      string,
      {
        type: string;
        currency: string;
        in: Prisma.Decimal;
        out: Prisma.Decimal;
        moved: Prisma.Decimal;
        count: number;
      }
    >();
    for (const r of rows) {
      const key = `${r.type}|${r.currency}`;
      const t = byType.get(key) ?? {
        type: r.type,
        currency: r.currency,
        in: new Prisma.Decimal(0),
        out: new Prisma.Decimal(0),
        moved: new Prisma.Decimal(0),
        count: 0,
      };
      const amount = new Prisma.Decimal(r.amount);
      if (r.flow === 'IN') t.in = t.in.plus(amount);
      else if (r.flow === 'OUT') t.out = t.out.plus(amount);
      else t.moved = t.moved.plus(amount);
      t.count += 1;
      byType.set(key, t);
    }
    return {
      balances: await this.balances(q.from!, q.to!, q.balances ?? 'period'),
      summary: {
        totals,
        byType: [...byType.values()].map((t) => ({
          ...t,
          in: fixed(t.in),
          out: fixed(t.out),
          moved: fixed(t.moved),
        })),
      },
      rows,
      truncated,
    };
  }

  /**
   * The company's cash boxes, banks and cards: each one's opening, in, out and closing,
   * worked out from its ledger lines (the same figures as its statement), for the
   * whole period or for each day of it. The journal filters do not change them.
   */
  private async balances(from: Date, to: Date, by: 'period' | 'day') {
    const dayCount = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
    if (by === 'day' && dayCount > 92) {
      throw new BadRequestException(
        'الأرصدة يوماً بيوم لفترة 3 أشهر على الأكثر، اختر الفترة كلها أو فترة أقصر',
      );
    }
    const periods =
      by === 'day'
        ? Prisma.sql`SELECT d::date AS "start", d::date AS "end"
                       FROM generate_series(${from}::date, ${to}::date, interval '1 day') d`
        : Prisma.sql`SELECT ${from}::date AS "start", ${to}::date AS "end"`;
    const rows = await this.prisma.$queryRaw<
      {
        start: Date;
        end: Date;
        account_id: number;
        name: string;
        type: string;
        currency: string;
        active: boolean;
        opening: Prisma.Decimal;
        in: Prisma.Decimal;
        out: Prisma.Decimal;
      }[]
    >`
      WITH p AS (${periods})
      SELECT p."start", p."end", a."id" AS account_id, a."name", a."type"::text AS type,
             a."currency"::text AS currency, a."is_active" AS active,
             a."opening_balance" + coalesce(sum(CASE WHEN m."movement_date" < p."start"
               THEN CASE WHEN m."direction" = 'IN' THEN m."amount" ELSE -m."amount" END END), 0) AS opening,
             coalesce(sum(m."amount") FILTER (WHERE m."movement_date" >= p."start" AND m."direction" = 'IN'), 0) AS "in",
             coalesce(sum(m."amount") FILTER (WHERE m."movement_date" >= p."start" AND m."direction" = 'OUT'), 0) AS "out"
        FROM p CROSS JOIN "money_accounts" a
        LEFT JOIN "money_movements" m ON m."account_id" = a."id" AND m."movement_date" <= p."end"
       WHERE a."ownership" = 'COMPANY'
       GROUP BY p."start", p."end", a."id"
       ORDER BY p."start", CASE a."type" WHEN 'CASH' THEN 0 WHEN 'BANK' THEN 1 ELSE 2 END, a."currency", a."name"`;
    const groups = new Map<string, { from: string; to: string; accounts: unknown[] }>();
    for (const r of rows) {
      const opening = new Prisma.Decimal(r.opening);
      const closing = opening.plus(r.in).minus(r.out);
      // a stopped account with nothing on it stays out
      if (!r.active && opening.isZero() && closing.isZero() && new Prisma.Decimal(r.in).isZero()) continue;
      const key = r.start.toISOString();
      const g = groups.get(key) ?? {
        from: r.start.toISOString().slice(0, 10),
        to: r.end.toISOString().slice(0, 10),
        accounts: [],
      };
      g.accounts.push({
        accountId: r.account_id,
        name: r.name,
        type: r.type,
        currency: r.currency,
        opening: fixed(opening),
        in: fixed(r.in),
        out: fixed(r.out),
        closing: fixed(closing),
      });
      groups.set(key, g);
    }
    return { by, periods: [...groups.values()] };
  }

  /** Expense totals per expense type, then every expense. */
  private async expenses(actor: AuthUser, q: JournalQueryDto) {
    const { rows, totals, truncated } = await this.journal.all(actor, q, true);
    const ids = rows.map((r) => r.id);
    // per main item, and within it per type; the bank charges paid with them on their own line
    const byItem = ids.length
      ? await this.prisma.$queryRaw<
          {
            category: string;
            name: string;
            currency: string;
            total: Prisma.Decimal;
            n: bigint;
          }[]
        >`
          SELECT coalesce(et."category"::text, 'GENERAL_EXPENSES') AS category, et."name",
                 x."currency"::text AS currency, sum(x."amount") AS total, count(*) AS n
            FROM "general_expenses" x JOIN "expense_types" et ON et."id" = x."expense_type_id"
           WHERE x."id" IN (${Prisma.join(ids)})
           GROUP BY 1, et."name", x."currency" ORDER BY x."currency", total DESC`
      : [];
    const [charges] = ids.length
      ? await this.prisma.$queryRaw<{ total: Prisma.Decimal | null }[]>`
          SELECT sum("bank_charges") AS total FROM "general_expenses" WHERE "id" IN (${Prisma.join(ids)})`
      : [{ total: null }];
    const categories = new Map<
      string,
      {
        category: string;
        currency: string;
        total: Prisma.Decimal;
        count: number;
      }
    >();
    for (const b of byItem) {
      const key = `${b.category}|${b.currency}`;
      const c = categories.get(key) ?? {
        category: b.category,
        currency: b.currency,
        total: new Prisma.Decimal(0),
        count: 0,
      };
      c.total = c.total.plus(b.total);
      c.count += Number(b.n);
      categories.set(key, c);
    }
    return {
      summary: {
        totals,
        byCategory: [...categories.values()]
          .sort((a, b) => b.total.comparedTo(a.total))
          .map((c) => ({
            category: c.category,
            label:
              EXPENSE_CATEGORIES[c.category as keyof typeof EXPENSE_CATEGORIES],
            currency: c.currency,
            total: fixed(c.total),
            count: c.count,
          })),
        byItem: byItem.map((b) => ({
          category: b.category,
          name: b.name,
          currency: b.currency,
          total: fixed(b.total),
          count: Number(b.n),
        })),
        bankCharges: fixed(charges.total),
      },
      // «المصاريف البنكية»: every bank charge the company bore in the period, from any
      // operation (the general expenses' own are in their amounts above)
      bankCharges: await this.companyBankCharges(q),
      rows,
      truncated,
    };
  }

  /** The bank's charges on the company (the ledger's «المصاريف البنكية»), line by line. */
  private async companyBankCharges(q: JournalQueryDto) {
    const lines = await this.prisma.$queryRaw<
      {
        entry_date: Date;
        currency: string;
        source_type: string;
        source_id: number;
        ref: string | null;
        description: string | null;
        file_no: string | null;
        account: string | null;
        amount: Prisma.Decimal;
      }[]
    >`
      WITH g AS MATERIALIZED (
        -- the ledger read once: the bank charges and the accounts they were paid from
        SELECT * FROM "gl_lines_v"
         WHERE ("account_key" = 'BANK_CHARGES' OR ("account_key" LIKE 'MA:%' AND "credit" > 0))
           ${q.from ? Prisma.sql`AND "entry_date" >= ${q.from}::date` : Prisma.empty}
           ${q.to ? Prisma.sql`AND "entry_date" <= ${q.to}::date` : Prisma.empty}
      )
      SELECT c."entry_date", c."currency", c."source_type", c."source_id", c."ref", c."description",
             s."file_no",
             (SELECT a."name" FROM g m JOIN "money_accounts" a ON 'MA:' || a."id" = m."account_key"
               WHERE m."source_type" = c."source_type" AND m."source_id" = c."source_id"
                 AND m."account_key" LIKE 'MA:%'
               -- the charges' own line first; a transfer's paid them with its amount
               ORDER BY (m."credit" = c."debit") DESC LIMIT 1) AS account,
             c."debit" - c."credit" AS amount
        FROM g c
        LEFT JOIN "shipments" s ON s."id" = c."shipment_id"
       WHERE c."account_key" = 'BANK_CHARGES'
       ORDER BY c."entry_date", c."source_type", c."source_id"
       LIMIT ${JOURNAL_EXPORT_LIMIT}`;
    const totals = new Map<string, Prisma.Decimal>();
    for (const l of lines)
      totals.set(
        l.currency,
        (totals.get(l.currency) ?? new Prisma.Decimal(0)).plus(l.amount),
      );
    return {
      lines: lines.map((l) => ({
        date: l.entry_date,
        currency: l.currency,
        type: l.source_type,
        id: l.source_id,
        ref: l.ref,
        description: withoutChargesWords(l.description),
        fileNo: l.file_no,
        account: l.account,
        amount: fixed(l.amount),
      })),
      totals: [...totals].map(([currency, total]) => ({
        currency,
        total: fixed(total),
      })),
    };
  }

  /** Per account: balance at the start, money in, out, balance at the end; then its lines. */
  private async accounts(actor: AuthUser, q: JournalQueryDto) {
    const salaryData = canSeeRestricted(actor);
    const accounts = await this.prisma.moneyAccount.findMany({
      where: {
        // owners' personal accounts are payment channels, not the company's money
        ownership: 'COMPANY',
        ...(q.accountId ? { id: q.accountId } : {}),
        ...(q.currency ? { currency: q.currency } : {}),
      },
      orderBy: [{ currency: 'asc' }, { type: 'asc' }, { id: 'asc' }],
    });
    const result = [];
    let lineCount = 0;
    for (const a of accounts) {
      const [before] = await this.prisma.$queryRaw<
        { net: Prisma.Decimal | null }[]
      >`
        SELECT sum(CASE WHEN m."direction" = 'IN' THEN m."amount" ELSE -m."amount" END) AS net
          FROM "money_movements" m
         WHERE m."account_id" = ${a.id} AND m."movement_date" < ${q.from}::date`;
      const opening = a.openingBalance.plus(before.net ?? 0);
      const lines = await this.prisma.$queryRaw<
        {
          id: bigint;
          movement_date: Date;
          direction: 'IN' | 'OUT';
          amount: Prisma.Decimal;
          source: string;
          reversal: boolean;
          charge_of_id: bigint | null;
          ref: string | null;
          description: string | null;
          counterparty: string | null;
          file_no: string | null;
          restricted: boolean | null;
          running: Prisma.Decimal;
        }[]
      >`
        SELECT m."id", m."movement_date", m."direction", m."amount", m."source"::text AS source,
               (m."reversal_of_id" IS NOT NULL) AS reversal, m."charge_of_id",
               j."ref", j."description", j."counterparty", j."file_no", j."restricted",
               sum(CASE WHEN m."direction" = 'IN' THEN m."amount" ELSE -m."amount" END)
                 OVER (ORDER BY m."movement_date", m."id") AS running
          FROM "money_movements" m
          LEFT JOIN "journal_v" j ON j."type" = m."source"::text AND j."id" = coalesce(
                 m."transfer_id", m."other_movement_id", m."salary_id", m."advance_id",
                 m."expense_id", m."custody_id", m."fee_payment_id", m."collection_id",
                 m."party_movement_id")
         WHERE m."account_id" = ${a.id}
           AND m."movement_date" BETWEEN ${q.from}::date AND ${q.to}::date
         ORDER BY m."movement_date", m."id"
         LIMIT ${JOURNAL_EXPORT_LIMIT}`;
      lineCount += lines.length;
      const sum = (d: 'IN' | 'OUT') =>
        lines
          .filter((l) => l.direction === d)
          .reduce((s, l) => s.plus(l.amount), new Prisma.Decimal(0));
      const totalIn = sum('IN');
      const totalOut = sum('OUT');
      result.push({
        account: {
          id: a.id,
          name: a.name,
          type: a.type,
          currency: a.currency,
          bankName: a.bankName,
          accountNumber: a.accountNumber,
        },
        opening: fixed(opening),
        in: fixed(totalIn),
        out: fixed(totalOut),
        closing: fixed(opening.plus(totalIn).minus(totalOut)),
        lines: withCharges(lines).map((l) => {
          const hidden = l.restricted && !salaryData;
          return {
            id: l.id.toString(),
            date: l.movement_date,
            direction: l.direction,
            amount: fixed(l.amount),
            bankCharges: l.bankCharges ? fixed(l.bankCharges) : null,
            bankCharge: l.charge_of_id !== null,
            source: l.source,
            reversal: l.reversal,
            ref: l.ref,
            description: hidden ? 'مرتبات وسلف' : withoutChargesWords(l.description),
            counterparty: hidden ? null : l.counterparty,
            fileNo: l.file_no,
            balance: fixed(opening.plus(l.running)),
          };
        }),
      });
    }
    return {
      summary: {
        accounts: result.map((a) => ({
          account: a.account,
          opening: a.opening,
          in: a.in,
          out: a.out,
          closing: a.closing,
        })),
      },
      accounts: result,
      truncated: lineCount >= JOURNAL_EXPORT_LIMIT,
    };
  }
}

/**
 * A payment and its bank's charges as one line (same direction): the amount with the
 * charges, the running balance after both. A charges line on its own (a payment that
 * came in) stays, marked.
 */
function withCharges<
  L extends {
    id: bigint;
    direction: string;
    amount: Prisma.Decimal;
    running: Prisma.Decimal;
    charge_of_id: bigint | null;
  },
>(lines: L[]): (L & { bankCharges: Prisma.Decimal | null })[] {
  const byId = new Map(lines.map((l) => [l.id, l]));
  const charges = new Map<bigint, L>();
  for (const l of lines) {
    const of = l.charge_of_id !== null ? byId.get(l.charge_of_id) : undefined;
    if (of && of.direction === l.direction) charges.set(of.id, l);
  }
  const folded = new Set([...charges.values()].map((l) => l.id));
  return lines
    .filter((l) => !folded.has(l.id))
    .map((l) => {
      const c = charges.get(l.id);
      return c
        ? {
            ...l,
            amount: l.amount.plus(c.amount),
            running: c.id > l.id ? c.running : l.running,
            bankCharges: c.amount,
          }
        : { ...l, bankCharges: null };
    });
}
