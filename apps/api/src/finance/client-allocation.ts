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

/** What the client paid: a collection (on chosen invoices, a shipment or the account) or a prepaid opening. */
export interface Payment {
  shipmentId: number | null;
  /** chosen when collecting: this invoice first */
  invoiceId?: number | null;
  amount: Prisma.Decimal;
  /** the collection it comes from (null: the opening balance paid ahead) */
  ref?: number | null;
}

export interface Allocated extends Debt {
  covered: Prisma.Decimal;
  /** which collections paid it, and how much each */
  paidBy: { ref: number | null; amount: Prisma.Decimal }[];
}

const oldestFirst = (a: Debt, b: Debt) =>
  a.date.getTime() - b.date.getTime() ||
  (a.shipmentId === null ? -1 : 0) - (b.shipmentId === null ? -1 : 0) ||
  (a.shipmentId ?? 0) - (b.shipmentId ?? 0) ||
  (a.invoiceId ?? 0) - (b.invoiceId ?? 0);

/**
 * The client's running account, one currency: a payment on a chosen invoice pays that
 * invoice first, one recorded on a shipment that shipment; everything else (and what
 * they did not need) pays the oldest debts first — the opening balance, then the oldest
 * invoices. Each debt keeps which payments paid it.
 */
export function allocate(debts: Debt[], payments: Payment[]) {
  const lines: Allocated[] = [...debts]
    .sort(oldestFirst)
    .map((d) => ({ ...d, covered: ZERO, paidBy: [] }));
  const pay = (line: Allocated, money: Prisma.Decimal, ref: number | null) => {
    const take = Prisma.Decimal.min(money, line.amount.minus(line.covered));
    if (take.gt(0)) {
      line.covered = line.covered.plus(take);
      line.paidBy.push({ ref, amount: take });
    }
    return money.minus(take);
  };
  // each invoice's and each shipment's lines, oldest first (years of invoices: a payment
  // looks up its own instead of reading them all)
  const group = (key: (l: Allocated) => number | null) => {
    const map = new Map<number, Allocated[]>();
    for (const line of lines) {
      const k = key(line);
      if (k === null) continue;
      const list = map.get(k);
      if (list) list.push(line);
      else map.set(k, [line]);
    }
    return map;
  };
  const byInvoice = group((l) => l.invoiceId);
  const byShipment = group((l) => l.shipmentId);
  const pool: { ref: number | null; amount: Prisma.Decimal }[] = [];
  for (const p of payments) {
    const ref = p.ref ?? null;
    let left = p.amount;
    if (p.invoiceId != null)
      for (const line of byInvoice.get(p.invoiceId) ?? [])
        if (left.gt(0)) left = pay(line, left, ref);
    if (p.shipmentId !== null)
      for (const line of byShipment.get(p.shipmentId) ?? [])
        if (left.gt(0)) left = pay(line, left, ref);
    if (left.gt(0)) pool.push({ ref, amount: left });
  }
  for (const line of lines)
    while (pool.length && line.covered.lt(line.amount)) {
      const head = pool[0];
      head.amount = pay(line, head.amount, head.ref);
      if (head.amount.lte(0)) pool.shift();
    }
  return {
    lines,
    credit: pool.reduce((t, p) => t.plus(p.amount), ZERO),
  };
}

/** A collection as payments: its chosen invoices first, the rest on its shipment or the account. */
export function paymentsOf(c: {
  id: number;
  shipmentId: number | null;
  amount: Prisma.Decimal;
  targets: { shipmentId: number; invoiceId: number; amount: Prisma.Decimal }[];
}): Payment[] {
  const chosen = c.targets.reduce((t, x) => t.plus(x.amount), ZERO);
  const rest = c.amount.minus(chosen);
  return [
    ...c.targets.map((t) => ({
      shipmentId: t.shipmentId,
      invoiceId: t.invoiceId,
      amount: t.amount,
      ref: c.id,
    })),
    ...(rest.gt(0)
      ? [{ shipmentId: c.shipmentId, amount: rest, ref: c.id }]
      : []),
  ];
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
        approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
        depositStatus: 'DEPOSITED',
      },
      select: {
        id: true,
        shipmentId: true,
        currency: true,
        amount: true,
        targets: {
          select: { shipmentId: true, invoiceId: true, amount: true },
        },
      },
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
        .flatMap(paymentsOf);
      if (opening.amount.gt(0))
        debts.push({
          shipmentId: null,
          invoiceId: null,
          date: opening.date,
          amount: opening.amount,
        });
      else if (opening.amount.lt(0))
        payments.unshift({
          shipmentId: null,
          amount: opening.amount.neg(),
          ref: null,
        });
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
  // each shipment's lines in both currencies, read once
  const byShipment = new Map<number, Allocated[]>();
  for (const c of CURRENCIES)
    for (const l of account[c].lines) {
      if (l.shipmentId === null) continue;
      const list = byShipment.get(l.shipmentId);
      if (list) list.push(l);
      else byShipment.set(l.shipmentId, [l]);
    }
  for (const s of shipments) {
    const own = byShipment.get(s.shipmentId) ?? [];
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
