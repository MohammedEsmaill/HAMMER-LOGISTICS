import { Injectable } from '@nestjs/common';
import { Currency, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FinancialStatementsService } from './financial-statements.service';
import { ShipmentProfitService } from './shipment-profit.service';

const ZERO = new Prisma.Decimal(0);
const CURRENCIES: Currency[] = ['EGP', 'USD'];
/** The company's own expenses (not a shipment's): salaries, general, adjustments, assets. */
const GENERAL_ACCOUNTS = ['52', '53', '55', '56', '57'];

const fixed = (d: Prisma.Decimal) => d.toFixed(2);
const marginOf = (net: Prisma.Decimal, revenue: Prisma.Decimal) =>
  revenue.isZero()
    ? null
    : net.dividedBy(revenue).times(100).toDecimalPlaces(1).toNumber();

interface Sum {
  shipments: number;
  revenue: Prisma.Decimal;
  cost: Prisma.Decimal;
}
const empty = (): Sum => ({ shipments: 0, revenue: ZERO, cost: ZERO });
const add = (s: Sum, revenue: Prisma.Decimal, cost: Prisma.Decimal) => {
  s.shipments++;
  s.revenue = s.revenue.plus(revenue);
  s.cost = s.cost.plus(cost);
};
const figures = (s: Sum) => {
  const net = s.revenue.minus(s.cost);
  return {
    shipments: s.shipments,
    revenue: fixed(s.revenue),
    cost: fixed(s.cost),
    net: fixed(net),
    margin: marginOf(net, s.revenue),
  };
};

/**
 * The profit and loss of the clients over a period: their shipments whose account was
 * finished in it (the profit is then final, from the invoices), each currency on its own.
 * One client: its shipments one by one. All of them: a line per client, then the
 * company's general expenses of the period and what is left.
 */
@Injectable()
export class ClientProfitService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profit: ShipmentProfitService,
    private readonly statements: FinancialStatementsService,
  ) {}

  /** hideSpecial: the special-case clients' (حالة خاصة) shipments left out. */
  async report(from: Date, to: Date, clientId?: number, hideSpecial = false) {
    const day = (d: Date) => d.toISOString().slice(0, 10);
    // the accounts finished in the period, by the day in Cairo
    const finished = await this.prisma.$queryRaw<
      { shipmentId: number; finishedAt: Date }[]
    >(Prisma.sql`
      SELECT a.shipment_id AS "shipmentId", a.finished_at AS "finishedAt"
      FROM shipment_accounts a JOIN shipments s ON s.id = a.shipment_id
      WHERE a.status = 'FINISHED'
        AND (a.finished_at AT TIME ZONE 'UTC' AT TIME ZONE 'Africa/Cairo')::date
            BETWEEN ${day(from)}::date AND ${day(to)}::date
        ${clientId ? Prisma.sql`AND s.client_id = ${clientId}` : Prisma.empty}
        ${hideSpecial ? Prisma.sql`AND s.client_id NOT IN (SELECT id FROM clients WHERE special_case)` : Prisma.empty}
      ORDER BY a.finished_at`);

    const shipments = await this.prisma.shipment.findMany({
      where: { id: { in: finished.map((f) => f.shipmentId) } },
      select: {
        id: true,
        fileNo: true,
        mblNumber: true,
        hblNumber: true,
        clientId: true,
        client: { select: { name: true } },
        _count: { select: { containers: true } },
      },
    });
    const byId = new Map(shipments.map((s) => [s.id, s]));

    // each shipment's profit, a few at a time
    const profits: Awaited<ReturnType<ShipmentProfitService['get']>>[] = [];
    for (let i = 0; i < finished.length; i += 8) {
      profits.push(
        ...(await Promise.all(
          finished.slice(i, i + 8).map((f) => this.profit.get(f.shipmentId)),
        )),
      );
    }

    // the client's shipments left out: under operation, or their account not finished yet
    const open = await this.prisma.shipment.groupBy({
      by: ['clientId'],
      where: {
        ...(clientId ? { clientId } : {}),
        NOT: { account: { status: 'FINISHED' } },
      },
      _count: { _all: true },
    });
    const openOf = new Map(open.map((o) => [o.clientId, o._count._all]));

    const currencies = await Promise.all(
      CURRENCIES.map(async (currency) => {
        const total = empty();
        const perClient = new Map<number, Sum & { name: string }>();
        const rows: {
          shipmentId: number;
          fileNo: string;
          bl: string | null;
          finishedAt: Date;
          containers: number;
          revenue: string;
          cost: string;
          net: string;
          margin: number | null;
        }[] = [];
        finished.forEach((f, i) => {
          const c = profits[i].currencies.find((x) => x.currency === currency);
          const s = byId.get(f.shipmentId);
          if (!c || c.empty || !s) return;
          const revenue = new Prisma.Decimal(c.revenue.total);
          const cost = new Prisma.Decimal(c.cost.total);
          add(total, revenue, cost);
          const mine = perClient.get(s.clientId) ?? {
            ...empty(),
            name: s.client.name,
          };
          add(mine, revenue, cost);
          perClient.set(s.clientId, mine);
          if (clientId)
            rows.push({
              shipmentId: s.id,
              fileNo: s.fileNo,
              bl: s.mblNumber ?? s.hblNumber,
              finishedAt: f.finishedAt,
              containers: s._count.containers,
              revenue: fixed(revenue),
              cost: fixed(cost),
              net: c.net,
              margin: c.margin,
            });
        });

        const totalNet = total.revenue.minus(total.cost);
        const clients = [...perClient.entries()]
          .map(([id, s]) => {
            const net = s.revenue.minus(s.cost);
            return {
              clientId: id,
              name: s.name,
              ...figures(s),
              open: openOf.get(id) ?? 0,
              // its share of the period's profit (none when the whole is a loss)
              share:
                totalNet.isPositive() && net.isPositive()
                  ? net
                      .dividedBy(totalNet)
                      .times(100)
                      .toDecimalPlaces(1)
                      .toNumber()
                  : null,
            };
          })
          .sort((a, b) => Number(b.net) - Number(a.net));

        // all the clients: the company's own expenses of the period, then what is left
        let general: {
          lines: { code: string; name: string; amount: string }[];
          total: string;
        } | null = null;
        let companyNet: string | null = null;
        if (!clientId) {
          const income = await this.statements.incomeStatement(
            currency,
            from,
            to,
          );
          const lines = income.expenses.lines
            .filter(
              (l) =>
                GENERAL_ACCOUNTS.includes(l.code) &&
                !new Prisma.Decimal(l.amount).isZero(),
            )
            .map((l) => ({ code: l.code, name: l.name, amount: l.amount }));
          const sum = lines.reduce(
            (t, l) => t.plus(l.amount),
            new Prisma.Decimal(0),
          );
          general = { lines, total: fixed(sum) };
          companyNet = fixed(totalNet.minus(sum));
        }

        return {
          currency,
          totals: figures(total),
          clients,
          shipments: rows,
          general,
          companyNet,
        };
      }),
    );

    const client = clientId
      ? await this.prisma.client.findUnique({
          where: { id: clientId },
          select: { id: true, name: true },
        })
      : null;

    return {
      kind: 'clients' as const,
      from,
      to,
      generatedAt: new Date(),
      truncated: false,
      client,
      // the shipments not in the report: their account is not finished yet
      open: clientId
        ? (openOf.get(clientId) ?? 0)
        : [...openOf.values()].reduce((a, b) => a + b, 0),
      // a currency with nothing in it is left out (the pound always shown)
      currencies: currencies.filter(
        (c) =>
          c.currency === 'EGP' ||
          c.totals.shipments > 0 ||
          (c.general && Number(c.general.total) !== 0),
      ),
    };
  }
}
