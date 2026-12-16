import { Injectable } from '@nestjs/common';
import { shownInvoiceNo } from './invoice-number';
import { Currency, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GeneralLedgerService } from './general-ledger.service';

const ZERO = new Prisma.Decimal(0);

type TrialLine = Awaited<
  ReturnType<GeneralLedgerService['trialBalance']>
>['lines'][number];

export interface StatementLine {
  key: string;
  code: string;
  name: string;
  level: number;
  group: boolean;
  amount: string;
}

/** The lines under a top group (1 … 5), the top group itself left out, each with its amount. */
const section = (
  lines: TrialLine[],
  top: string,
  amount: (l: TrialLine) => Prisma.Decimal,
): StatementLine[] =>
  lines
    .filter((l) => l.code !== top && l.code.startsWith(top))
    .map((l) => ({
      key: l.key,
      code: l.code,
      name: l.name,
      level: l.level - 1,
      group: l.group,
      amount: amount(l).toFixed(2),
    }))
    .filter((l) => !new Prisma.Decimal(l.amount).isZero());

const topTotal = (
  lines: TrialLine[],
  top: string,
  amount: (l: TrialLine) => Prisma.Decimal,
) => {
  const t = lines.find((l) => l.code === top);
  return t ? amount(t) : ZERO;
};

/**
 * The financial statements (phase 2), each currency on its own, read from the trial
 * balance: the income statement for a period, the balance sheet at a date, and the
 * VAT report on the invoices issued in a period, by rate.
 */
@Injectable()
export class FinancialStatementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gl: GeneralLedgerService,
  ) {}

  /** Revenues less expenses within the period. */
  async incomeStatement(currency: Currency, from?: Date, to?: Date) {
    const { lines } = await this.gl.trialBalance(currency, from, to);
    return this.income(currency, lines, from, to);
  }

  /** Each month's revenues, expenses and net in a range, from one read of the books. */
  async monthlyIncome(currency: Currency, from?: Date, to?: Date) {
    const months = await this.gl.monthlyMovement(currency, from, to);
    return new Map(
      [...months].map(([m, tb]) => [m, this.income(currency, tb.lines)]),
    );
  }

  private income(
    currency: Currency,
    lines: TrialLine[],
    from?: Date,
    to?: Date,
  ) {
    const revenue = (l: TrialLine) =>
      new Prisma.Decimal(l.credit).minus(l.debit);
    const expense = (l: TrialLine) =>
      new Prisma.Decimal(l.debit).minus(l.credit);
    const revenues = topTotal(lines, '4', revenue);
    const expenses = topTotal(lines, '5', expense);
    const net = revenues.minus(expenses);
    return {
      currency,
      from: from ?? null,
      to: to ?? null,
      revenues: {
        lines: section(lines, '4', revenue),
        total: revenues.toFixed(2),
      },
      expenses: {
        lines: section(lines, '5', expense),
        total: expenses.toFixed(2),
      },
      net: net.toFixed(2),
      /** net profit as a share of revenue, in percent */
      margin: revenues.isZero()
        ? null
        : net.div(revenues).times(100).toFixed(1),
    };
  }

  /**
   * What the company holds and owes at a date. Until the months are closed (phase 3),
   * the profit of every period so far stands in the equity as one line.
   */
  async balanceSheet(currency: Currency, asOf?: Date) {
    const { lines } = await this.gl.trialBalance(currency, undefined, asOf);
    // each account in its own nature: the trial balance's closing already is
    const closing = (l: TrialLine) => new Prisma.Decimal(l.closing);
    const assets = topTotal(lines, '1', closing);
    const liabilities = topTotal(lines, '2', closing);
    const equity = topTotal(lines, '3', closing);
    const profit = topTotal(lines, '4', closing).minus(
      topTotal(lines, '5', closing),
    );
    const equityLines = section(lines, '3', closing);
    // the closed months' profit is retained; what follows them is the open months' profit
    const closedEnd = await this.lastClosedEnd(asOf);
    let retained = new Prisma.Decimal(0);
    if (closedEnd) {
      const upTo = (await this.gl.trialBalance(currency, undefined, closedEnd))
        .lines;
      retained = topTotal(upTo, '4', closing).minus(
        topTotal(upTo, '5', closing),
      );
    }
    const open = profit.minus(retained);
    if (!retained.isZero())
      equityLines.push({
        key: 'RETAINED',
        code: '38',
        name: 'أرباح مرحّلة (الشهور المقفولة)',
        level: 0,
        group: false,
        amount: retained.toFixed(2),
      });
    if (!open.isZero())
      equityLines.push({
        key: 'PROFIT',
        code: '39',
        name: closedEnd ? 'أرباح الشهور المفتوحة' : 'صافي الأرباح المتراكمة',
        level: 0,
        group: false,
        amount: open.toFixed(2),
      });
    const right = liabilities.plus(equity).plus(profit);
    return {
      currency,
      asOf: asOf ?? null,
      assets: { lines: section(lines, '1', closing), total: assets.toFixed(2) },
      liabilities: {
        lines: section(lines, '2', closing),
        total: liabilities.toFixed(2),
      },
      equity: { lines: equityLines, total: equity.plus(profit).toFixed(2) },
      totalLiabilitiesAndEquity: right.toFixed(2),
      balanced: assets.equals(right),
    };
  }

  /** The last day of the latest closed month ending on or before the date. */
  private async lastClosedEnd(asOf?: Date): Promise<Date | null> {
    const rows = await this.prisma.fiscalMonth.findMany({
      where: { status: 'CLOSED' },
      orderBy: { month: 'desc' },
      select: { month: true },
    });
    for (const r of rows) {
      const end = new Date(
        Date.UTC(r.month.getUTCFullYear(), r.month.getUTCMonth() + 1, 0),
      );
      if (!asOf || end <= asOf) return end;
    }
    return null;
  }

  /** The VAT on the invoices approved, issued in the period, by rate, with each invoice. */
  async vatReport(currency: Currency, from?: Date, to?: Date) {
    const invoices = await this.prisma.$queryRaw<
      {
        id: number;
        invoice_no: string;
        tax_serial: string | null;
        eta_uuid: string | null;
        invoice_date: Date;
        type: string;
        vat_rate: Prisma.Decimal;
        subtotal: Prisma.Decimal;
        vat_amount: Prisma.Decimal;
        wht: Prisma.Decimal;
        total: Prisma.Decimal;
        client: string;
        file_no: string;
        shipment_id: number;
        /** a change to an invoice, in the period it was made */
        adjustment: boolean;
      }[]
    >`
      SELECT * FROM (
      -- each invoice as it was issued, in the period it was issued
      SELECT i."id", i."invoice_no", i."tax_serial", i."eta_uuid", i."invoice_date", i."type"::text AS type, i."vat_rate",
             i."subtotal" - COALESCE(a."sub", 0) AS subtotal, i."vat_amount" - COALESCE(a."vat", 0) AS vat_amount,
             i."wht", i."total" - COALESCE(a."sub", 0) - COALESCE(a."vat", 0) AS total,
             c."name" AS client, s."file_no", s."id" AS shipment_id, false AS adjustment
        FROM "invoices" i
        JOIN "shipments" s ON s."id" = i."shipment_id"
        JOIN "clients" c ON c."id" = s."client_id"
        LEFT JOIN LATERAL (
          SELECT sum("delta_subtotal") AS sub, sum("delta_vat") AS vat FROM "invoice_adjustments"
           WHERE "invoice_id" = i."id" AND "status" = 'APPLIED') a ON true
       WHERE i."voided_at" IS NULL AND i."approval_status" = 'APPROVED' AND i."type"::text NOT IN ('STATEMENT', 'PRICE_STATEMENT') AND i."currency"::text = ${currency}
         AND (${from ?? null}::date IS NULL OR i."invoice_date" >= ${from ?? null}::date)
         AND (${to ?? null}::date IS NULL OR i."invoice_date" <= ${to ?? null}::date)
      UNION ALL
      -- a change to one, in the period it was made
      SELECT i."id", i."invoice_no", i."tax_serial", i."eta_uuid", a."adjustment_date", i."type"::text, i."vat_rate",
             a."delta_subtotal", a."delta_vat", 0, a."delta_subtotal" + a."delta_vat",
             c."name", s."file_no", s."id", true
        FROM "invoice_adjustments" a
        JOIN "invoices" i ON i."id" = a."invoice_id"
        JOIN "shipments" s ON s."id" = i."shipment_id"
        JOIN "clients" c ON c."id" = s."client_id"
       WHERE a."status" = 'APPLIED' AND i."voided_at" IS NULL AND i."approval_status" = 'APPROVED' AND i."type"::text NOT IN ('STATEMENT', 'PRICE_STATEMENT') AND i."currency"::text = ${currency}
         AND (${from ?? null}::date IS NULL OR a."adjustment_date" >= ${from ?? null}::date)
         AND (${to ?? null}::date IS NULL OR a."adjustment_date" <= ${to ?? null}::date)
      ) x
       ORDER BY x."invoice_date", x."invoice_no", x."adjustment"`;
    const byRate = new Map<
      string,
      {
        rate: string;
        count: number;
        subtotal: Prisma.Decimal;
        vat: Prisma.Decimal;
        total: Prisma.Decimal;
      }
    >();
    for (const i of invoices) {
      const rate = new Prisma.Decimal(i.vat_rate).toFixed(2);
      const r = byRate.get(rate) ?? {
        rate,
        count: 0,
        subtotal: ZERO,
        vat: ZERO,
        total: ZERO,
      };
      if (!i.adjustment) r.count += 1;
      r.subtotal = r.subtotal.plus(i.subtotal);
      r.vat = r.vat.plus(i.vat_amount);
      r.total = r.total.plus(i.total);
      byRate.set(rate, r);
    }
    const rates = [...byRate.values()].sort(
      (a, b) => Number(b.rate) - Number(a.rate),
    );
    const sum = (f: (r: (typeof rates)[number]) => Prisma.Decimal) =>
      rates.reduce((s, r) => s.plus(f(r)), ZERO).toFixed(2);
    return {
      currency,
      from: from ?? null,
      to: to ?? null,
      rates: rates.map((r) => ({
        rate: r.rate,
        count: r.count,
        subtotal: r.subtotal.toFixed(2),
        vat: r.vat.toFixed(2),
        total: r.total.toFixed(2),
      })),
      totals: {
        count: invoices.filter((i) => !i.adjustment).length,
        subtotal: sum((r) => r.subtotal),
        vat: sum((r) => r.vat),
        total: sum((r) => r.total),
      },
      invoices: invoices.map((i) => ({
        id: i.id,
        // its tax serial, once given, is its number
        invoiceNo: shownInvoiceNo({
          invoiceNo: i.invoice_no,
          taxSerial: i.tax_serial,
          etaUuid: i.eta_uuid,
        }),
        date: i.invoice_date,
        client: i.client,
        fileNo: i.file_no,
        shipmentId: i.shipment_id,
        adjustment: i.adjustment,
        rate: new Prisma.Decimal(i.vat_rate).toFixed(2),
        subtotal: new Prisma.Decimal(i.subtotal).toFixed(2),
        vat: new Prisma.Decimal(i.vat_amount).toFixed(2),
        total: new Prisma.Decimal(i.total).toFixed(2),
      })),
    };
  }
}
