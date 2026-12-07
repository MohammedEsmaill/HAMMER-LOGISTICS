import { Currency, PaymentStatus, Prisma } from '@prisma/client';
import { Tx } from '../prisma/prisma.service';

const ZERO = new Prisma.Decimal(0);
export const CURRENCIES: Currency[] = ['EGP', 'USD'];

/** What the client owes: the opening balance (shipmentId null) or an invoice. */
export interface Debt {
  shipmentId: number | null;
  invoiceId: number | null;
  date: Date;
  amount: Prisma.Decimal;
}

/** What the client paid: a collection (on a shipment or on the account) or a prepaid opening. */
export interface Payment {
  shipmentId: number | null;
  amount: Prisma.Decimal;
}

export interface Allocated extends Debt {
  covered: Prisma.Decimal;
}

const oldestFirst = (a: Debt, b: Debt) =>
  a.date.getTime() - b.date.getTime() ||
  (a.shipmentId === null ? -1 : 0) - (b.shipmentId === null ? -1 : 0) ||
  (a.shipmentId ?? 0) - (b.shipmentId ?? 0) ||
  (a.invoiceId ?? 0) - (b.invoiceId ?? 0);

/**
 * The client's running account, one currency: a payment recorded on a shipment pays
 * that shipment first; everything else (and what a shipment did not need) pays the
 * oldest debts first — the opening balance, then the oldest invoices.
 */
export function allocate(debts: Debt[], payments: Payment[]) {
  const lines: Allocated[] = [...debts]
    .sort(oldestFirst)
    .map((d) => ({ ...d, covered: ZERO }));
  const pay = (line: Allocated, money: Prisma.Decimal) => {
    const take = Prisma.Decimal.min(money, line.amount.minus(line.covered));
    line.covered = line.covered.plus(take);
    return money.minus(take);
  };
  let pool = ZERO;
  for (const p of payments) {
    let left = p.amount;
    if (p.shipmentId !== null)
      for (const line of lines)
        if (line.shipmentId === p.shipmentId && left.gt(0))
          left = pay(line, left);
    pool = pool.plus(left);
  }
  for (const line of lines) if (pool.gt(0)) pool = pay(line, pool);
  return { lines, credit: pool };
}

/** The opening balance as a debt (owed) or a payment (paid in advance). */
export function openingOf(
  client: {
    openingEgp: Prisma.Decimal;
    openingUsd: Prisma.Decimal;
    openingDate: Date | null;
    createdAt: Date;
  },
  currency: Currency,
) {
  const amount = currency === 'EGP' ? client.openingEgp : client.openingUsd;
  const date = client.openingDate ?? client.createdAt;
  return { amount: new Prisma.Decimal(amount), date };
}

/**
 * The live picture the payment statuses use: the invoices the accounts manager approved,
 * and the collections from when they are recorded (not the rejected).
 */
export async function clientAccount(tx: Tx, clientId: number) {
  const [client, invoices, collections] = await Promise.all([
    tx.client.findUniqueOrThrow({
      where: { id: clientId },
      select: {
        openingEgp: true,
        openingUsd: true,
        openingDate: true,
        createdAt: true,
      },
    }),
    tx.invoice.findMany({
      where: {
        voidedAt: null,
        approvalStatus: 'APPROVED',
        shipment: { clientId },
      },
      select: {
        id: true,
        shipmentId: true,
        currency: true,
        invoiceDate: true,
        total: true,
      },
    }),
    tx.collection.findMany({
      // the money in the account: a transfer or a cheque once its deposit is confirmed
      where: {
        clientId,
        approvalStatus: { not: 'REJECTED' },
        depositStatus: 'DEPOSITED',
      },
      select: { shipmentId: true, currency: true, amount: true },
      orderBy: [{ collectionDate: 'asc' }, { id: 'asc' }],
    }),
  ]);
  return Object.fromEntries(
    CURRENCIES.map((currency) => {
      const opening = openingOf(client, currency);
      const debts: Debt[] = invoices
        .filter((i) => i.currency === currency)
        .map((i) => ({
          shipmentId: i.shipmentId,
          invoiceId: i.id,
          date: i.invoiceDate,
          amount: i.total,
        }));
      const payments: Payment[] = collections
        .filter((c) => c.currency === currency)
        .map((c) => ({ shipmentId: c.shipmentId, amount: c.amount }));
      if (opening.amount.gt(0))
        debts.push({
          shipmentId: null,
          invoiceId: null,
          date: opening.date,
          amount: opening.amount,
        });
      else if (opening.amount.lt(0))
        payments.unshift({ shipmentId: null, amount: opening.amount.neg() });
      const owed = debts.reduce((t, d) => t.plus(d.amount), ZERO);
      const paid = payments.reduce((t, p) => t.plus(p.amount), ZERO);
      return [
        currency,
        { ...allocate(debts, payments), debts, payments, owed, paid },
      ];
    }),
  ) as Record<
    Currency,
    ReturnType<typeof allocate> & {
      debts: Debt[];
      payments: Payment[];
      owed: Prisma.Decimal;
      paid: Prisma.Decimal;
    }
  >;
}

/**
 * Every shipment of the client: UNPAID → PARTIAL → PAID from what the running account
 * paid of its invoices; PAID only when every currency billed is fully paid.
 */
export async function recomputeClientPayments(tx: Tx, clientId: number) {
  const account = await clientAccount(tx, clientId);
  const shipments = await tx.shipmentAccount.findMany({
    where: { shipment: { clientId } },
    select: { shipmentId: true, paymentStatus: true },
  });
  for (const s of shipments) {
    const own = CURRENCIES.flatMap((c) =>
      account[c].lines.filter((l) => l.shipmentId === s.shipmentId),
    );
    const billed = own.some((l) => l.amount.gt(0));
    const status: PaymentStatus =
      billed && own.every((l) => l.covered.gte(l.amount))
        ? 'PAID'
        : own.some((l) => l.covered.gt(0))
          ? 'PARTIAL'
          : 'UNPAID';
    if (status !== s.paymentStatus)
      await tx.shipmentAccount.update({
        where: { shipmentId: s.shipmentId },
        data: { paymentStatus: status },
      });
  }
}
