import { Injectable, NotFoundException } from '@nestjs/common';
import { shownInvoiceNo } from './invoice-number';
import {
  ApprovalStatus,
  CollectionMethod,
  Currency,
  InvoiceType,
  Prisma,
  ShipmentAccountStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { allocate, openingOf, paymentsOf } from './client-allocation';
import { todayCairo } from './money';

const ZERO = new Prisma.Decimal(0);
const CURRENCIES: Currency[] = ['EGP', 'USD'];
const DAY_MS = 86_400_000;
/** Aging buckets by invoice date: up to 30 days, 31–60, 61–90, over 90. */
const BUCKETS = [30, 60, 90] as const;

export type LineKind =
  | InvoiceType
  | CollectionMethod
  | 'OPENING'
  /** a line's price changed on an approved invoice: the difference, on its day */
  | 'ADJUSTMENT';

const INVOICE_LABEL: Record<InvoiceType, string> = {
  CLEARANCE: 'فاتورة أتعاب تخليص',
  STATEMENT: 'فاتورة مصروفات (Statement)',
  TRUCKING: 'فاتورة نقل (Trucking)',
  PRICE_STATEMENT: 'بيان سعر',
  EXTRA: 'فاتورة إضافية',
};
const COLLECTION_LABEL: Record<CollectionMethod, string> = {
  CASH: 'تحصيل نقدي',
  TRANSFER: 'تحويل بنكي',
  CHEQUE: 'شيك',
};

interface Item {
  kind: LineKind;
  label: string;
  /** invoice number or the transfer reference */
  ref: string | null;
  date: Date;
  /** null: the opening balance, or a collection on the client's account */
  shipmentId: number | null;
  fileNo: string | null;
  invoiceId: number | null;
  collectionId: number | null;
  debit: Prisma.Decimal;
  credit: Prisma.Decimal;
  approvalStatus: ApprovalStatus;
  currency: Currency;
  clientId: number;
  accountStatus: ShipmentAccountStatus | null;
  /** a transfer or a cheque not in the account yet: not in the balance */
  awaiting?: boolean;
  /** a collection's chosen invoices: paid first */
  targets?: { shipmentId: number; invoiceId: number; amount: Prisma.Decimal }[];
}

export interface ClientLedgerQuery {
  from?: Date;
  to?: Date;
}

/**
 * What makes the balance: an invoice once the accounts manager approved it; a collection
 * once the money is in the account; the opening balance.
 */
const approved = (i: Item) =>
  i.collectionId !== null ? !i.awaiting : i.approvalStatus === 'APPROVED';
/** Invoices under review, and transfers and cheques not deposited yet: listed apart. */
const pending = (i: Item) =>
  (i.collectionId !== null && !!i.awaiting) ||
  (i.invoiceId !== null &&
    i.approvalStatus !== 'APPROVED' &&
    i.approvalStatus !== 'REJECTED');
const sum = (items: Item[], k: 'debit' | 'credit') =>
  items.reduce((t, i) => t.plus(i[k]), ZERO);
const byDate = (a: Item, b: Item) =>
  a.date.getTime() - b.date.getTime() ||
  (a.kind === 'OPENING' ? -1 : 0) - (b.kind === 'OPENING' ? -1 : 0) ||
  (a.credit.gt(0) ? 1 : 0) - (b.credit.gt(0) ? 1 : 0);

/**
 * Client accounts (spec section 14), per currency: one running account. It starts with
 * the balance from before the system; a collection on a shipment pays that shipment
 * first, and the rest pays the oldest first (the opening balance, then the oldest
 * invoices). The balance counts approved invoices and the collections recorded; the
 * invoices still under review are listed apart. What is left unpaid is aged by its date.
 */
@Injectable()
export class ClientLedgerService {
  constructor(private readonly prisma: PrismaService) {}

  private async items(clientId?: number): Promise<Item[]> {
    const [clients, invoices, collections] = await Promise.all([
      this.prisma.client.findMany({
        where: {
          ...(clientId ? { id: clientId } : {}),
          OR: [{ openingEgp: { not: 0 } }, { openingUsd: { not: 0 } }],
        },
        select: {
          id: true,
          openingEgp: true,
          openingUsd: true,
          openingDate: true,
          createdAt: true,
        },
      }),
      this.invoices(clientId),
      this.collections(clientId),
    ]);
    return [
      ...invoices.flatMap((i): Item[] => {
        const base = {
          // its tax serial, once given, is its number
          ref: shownInvoiceNo(i),
          shipmentId: i.shipment.id,
          fileNo: i.shipment.fileNo,
          invoiceId: i.id,
          collectionId: null,
          approvalStatus: i.approvalStatus,
          currency: i.currency,
          clientId: i.shipment.clientId,
          accountStatus: i.shipment.account?.status ?? null,
        };
        const delta = (a: {
          deltaSubtotal: Prisma.Decimal;
          deltaVat: Prisma.Decimal;
        }) => a.deltaSubtotal.plus(a.deltaVat);
        return [
          // as it was issued; each change after on its own day
          {
            ...base,
            kind: i.type,
            label: INVOICE_LABEL[i.type],
            date: i.invoiceDate,
            debit: i.adjustments.reduce((t, a) => t.minus(delta(a)), i.total),
            credit: ZERO,
          },
          ...i.adjustments.map((a) => ({
            ...base,
            kind: 'ADJUSTMENT' as const,
            label: `تعديل ${INVOICE_LABEL[i.type]} · ${a.description}`,
            date: a.adjustmentDate!,
            debit: delta(a).gt(0) ? delta(a) : ZERO,
            credit: delta(a).lt(0) ? delta(a).neg() : ZERO,
          })),
        ];
      }),
      ...collections.map((c) => ({
        kind: c.method,
        label:
          (c.depositStatus === 'AWAITING'
            ? `${COLLECTION_LABEL[c.method]} · بانتظار الإيداع`
            : COLLECTION_LABEL[c.method]) +
          // the invoices chosen when collecting
          (c.targets.length
            ? ` · على ${c.targets
                .map((t) =>
                  t.invoice.type === 'PRICE_STATEMENT'
                    ? 'بيان سعر'
                    : shownInvoiceNo(t.invoice),
                )
                .join('، ')}`
            : ''),
        targets: c.targets,
        ref: c.chequeNo ?? c.reference,
        // in the account from the day it was deposited
        date: c.depositDate ?? c.collectionDate,
        awaiting: c.depositStatus === 'AWAITING',
        shipmentId: c.shipment?.id ?? null,
        fileNo: c.shipment?.fileNo ?? null,
        invoiceId: null,
        collectionId: c.id,
        debit: ZERO,
        credit: c.amount,
        approvalStatus: c.approvalStatus,
        currency: c.currency,
        clientId: c.clientId,
        accountStatus: c.shipment?.account?.status ?? null,
      })),
      ...clients.flatMap((k) =>
        CURRENCIES.map((currency) => ({
          k,
          currency,
          ...openingOf(k, currency),
        }))
          .filter((o) => !o.amount.isZero())
          .map((o): Item => ({
            kind: 'OPENING',
            label: 'رصيد سابق',
            ref: null,
            date: o.date,
            shipmentId: null,
            fileNo: null,
            invoiceId: null,
            collectionId: null,
            debit: o.amount.gt(0) ? o.amount : ZERO,
            credit: o.amount.lt(0) ? o.amount.neg() : ZERO,
            approvalStatus: 'APPROVED',
            currency: o.currency,
            clientId: o.k.id,
            accountStatus: null,
          })),
      ),
    ].sort(byDate);
  }

  /**
   * The invoices in the balance (not voided, rejected or cancelled), each with its
   * applied changes and its shipment, read in one query (years of invoices: Prisma's
   * nested reads were seconds).
   */
  private async invoices(clientId?: number) {
    const rows = await this.prisma.$queryRaw<
      {
        id: number;
        type: InvoiceType;
        currency: Currency;
        invoice_no: string;
        tax_serial: string | null;
        eta_uuid: string | null;
        invoice_date: Date;
        total: Prisma.Decimal;
        approval_status: ApprovalStatus;
        shipment_id: number;
        file_no: string;
        client_id: number;
        account_status: ShipmentAccountStatus | null;
        adjustments: {
          id: number;
          description: string;
          deltaSubtotal: string;
          deltaVat: string;
          adjustmentDate: string;
        }[];
      }[]
    >`
      SELECT i."id", i."type"::text AS "type", i."currency"::text AS "currency",
             i."invoice_no", i."tax_serial", i."eta_uuid", i."invoice_date", i."total",
             i."approval_status"::text AS "approval_status",
             s."id" AS "shipment_id", s."file_no", s."client_id",
             a."status"::text AS "account_status",
             COALESCE((
               SELECT json_agg(json_build_object(
                        'id', d."id", 'description', d."description",
                        'deltaSubtotal', d."delta_subtotal"::text, 'deltaVat', d."delta_vat"::text,
                        'adjustmentDate', d."adjustment_date") ORDER BY d."id")
                 FROM "invoice_adjustments" d
                WHERE d."invoice_id" = i."id" AND d."status" = 'APPLIED'), '[]') AS "adjustments"
        FROM "invoices" i
        JOIN "shipments" s ON s."id" = i."shipment_id"
        LEFT JOIN "shipment_accounts" a ON a."shipment_id" = s."id"
       WHERE i."voided_at" IS NULL
         AND i."approval_status" NOT IN ('REJECTED', 'CANCELLED')
         AND (${clientId ?? null}::int IS NULL OR s."client_id" = ${clientId ?? null}::int)
       ORDER BY i."id"`;
    return rows.map((r) => ({
      id: r.id,
      type: r.type,
      currency: r.currency,
      invoiceNo: r.invoice_no,
      taxSerial: r.tax_serial,
      etaUuid: r.eta_uuid,
      invoiceDate: r.invoice_date,
      total: new Prisma.Decimal(r.total),
      approvalStatus: r.approval_status,
      adjustments: r.adjustments.map((d) => ({
        id: d.id,
        description: d.description,
        deltaSubtotal: new Prisma.Decimal(d.deltaSubtotal),
        deltaVat: new Prisma.Decimal(d.deltaVat),
        adjustmentDate: new Date(d.adjustmentDate),
      })),
      shipment: {
        id: r.shipment_id,
        fileNo: r.file_no,
        clientId: r.client_id,
        account: r.account_status ? { status: r.account_status } : null,
      },
    }));
  }

  /** The collections in the balance (not rejected, cancelled or bounced), with their chosen invoices. */
  private async collections(clientId?: number) {
    const rows = await this.prisma.$queryRaw<
      {
        id: number;
        client_id: number;
        currency: Currency;
        amount: Prisma.Decimal;
        method: CollectionMethod;
        collection_date: Date;
        deposit_status: string;
        deposit_date: Date | null;
        cheque_no: string | null;
        reference: string | null;
        approval_status: ApprovalStatus;
        shipment_id: number | null;
        file_no: string | null;
        account_status: ShipmentAccountStatus | null;
        targets: {
          shipmentId: number;
          invoiceId: number;
          amount: string;
          invoice: {
            invoiceNo: string;
            taxSerial: string | null;
            etaUuid: string | null;
            type: InvoiceType;
          };
        }[];
      }[]
    >`
      SELECT c."id", c."client_id", c."currency"::text AS "currency", c."amount",
             c."method"::text AS "method", c."collection_date",
             c."deposit_status"::text AS "deposit_status", c."deposit_date",
             c."cheque_no", c."reference", c."approval_status"::text AS "approval_status",
             s."id" AS "shipment_id", s."file_no", a."status"::text AS "account_status",
             COALESCE((
               SELECT json_agg(json_build_object(
                        'shipmentId', t."shipment_id", 'invoiceId', t."invoice_id",
                        'amount', t."amount"::text,
                        'invoice', json_build_object('invoiceNo', j."invoice_no",
                          'taxSerial', j."tax_serial", 'etaUuid', j."eta_uuid", 'type', j."type"))
                        ORDER BY t."id")
                 FROM "collection_targets" t
                 JOIN "invoices" j ON j."id" = t."invoice_id"
                WHERE t."collection_id" = c."id"), '[]') AS "targets"
        FROM "collections" c
        LEFT JOIN "shipments" s ON s."id" = c."shipment_id"
        LEFT JOIN "shipment_accounts" a ON a."shipment_id" = s."id"
       WHERE c."approval_status" NOT IN ('REJECTED', 'CANCELLED')
         -- a bounced cheque never paid anything
         AND c."deposit_status"::text <> 'BOUNCED'
         AND (${clientId ?? null}::int IS NULL OR c."client_id" = ${clientId ?? null}::int)
       ORDER BY c."id"`;
    return rows.map((r) => ({
      id: r.id,
      clientId: r.client_id,
      currency: r.currency,
      amount: new Prisma.Decimal(r.amount),
      method: r.method,
      collectionDate: r.collection_date,
      depositStatus: r.deposit_status,
      depositDate: r.deposit_date,
      chequeNo: r.cheque_no,
      reference: r.reference,
      approvalStatus: r.approval_status,
      targets: r.targets.map((t) => ({
        shipmentId: t.shipmentId,
        invoiceId: t.invoiceId,
        amount: new Prisma.Decimal(t.amount),
        invoice: t.invoice,
      })),
      shipment:
        r.shipment_id === null
          ? null
          : {
              id: r.shipment_id,
              fileNo: r.file_no!,
              account: r.account_status ? { status: r.account_status } : null,
            },
    }));
  }

  /**
   * Per shipment (and the opening balance): billed, paid by the running account, what
   * is left and its age (approved documents).
   */
  private shipments(items: Item[], today: Date) {
    const done = items.filter(approved);
    // an invoice owes what it is now: the changes to it netted, not paid
    const owed = new Map<string, Item & { amount: Prisma.Decimal }>();
    for (const i of done) {
      if (i.kind !== 'ADJUSTMENT' && !i.debit.gt(0)) continue;
      const key =
        i.kind === 'ADJUSTMENT' || i.invoiceId !== null
          ? `I${i.invoiceId}`
          : `O${i.shipmentId}:${i.date.getTime()}`;
      const signed = i.debit.minus(i.credit);
      const was = owed.get(key);
      if (was) was.amount = was.amount.plus(signed);
      else owed.set(key, { ...i, amount: signed });
    }
    const { lines, credit } = allocate(
      [...owed.values()]
        .filter((i) => i.kind !== 'ADJUSTMENT')
        .map((i) => ({
          shipmentId: i.shipmentId,
          invoiceId: i.invoiceId,
          date: i.date,
          amount: i.amount,
        })),
      done
        .filter((i) => i.credit.gt(0) && i.kind !== 'ADJUSTMENT')
        .flatMap((i) =>
          i.collectionId !== null
            ? paymentsOf({
                id: i.collectionId,
                shipmentId: i.shipmentId,
                amount: i.credit,
                targets: i.targets ?? [],
              })
            : [{ shipmentId: i.shipmentId, amount: i.credit }],
        ),
    );
    const info = new Map(
      done.filter((i) => i.debit.gt(0)).map((i) => [i.shipmentId, i]),
    );
    const groups = new Map<number | null, typeof lines>();
    for (const l of lines) {
      const list = groups.get(l.shipmentId);
      if (list) list.push(l);
      else groups.set(l.shipmentId, [l]);
    }
    const rows = [...groups.entries()].map(([shipmentId, group]) => {
      const billed = group.reduce((t, l) => t.plus(l.amount), ZERO);
      const collected = group.reduce((t, l) => t.plus(l.covered), ZERO);
      const unpaid = group
        .filter((l) => l.amount.gt(l.covered))
        .map((l) => ({ date: l.date, amount: l.amount.minus(l.covered) }));
      const oldest = unpaid[0]?.date ?? null;
      return {
        shipmentId,
        fileNo: info.get(shipmentId)?.fileNo ?? null,
        opening: shipmentId === null,
        accountStatus: info.get(shipmentId)?.accountStatus ?? null,
        billed,
        collected,
        remaining: billed.minus(collected),
        oldestUnpaidDate: oldest,
        ageDays: oldest
          ? Math.floor((today.getTime() - oldest.getTime()) / DAY_MS)
          : null,
        unpaid,
      };
    });
    return { rows, credit };
  }

  private aging(
    shipments: ReturnType<ClientLedgerService['shipments']>['rows'],
    today: Date,
  ) {
    const buckets = [ZERO, ZERO, ZERO, ZERO];
    for (const s of shipments) {
      for (const u of s.unpaid) {
        const age = (today.getTime() - u.date.getTime()) / DAY_MS;
        const i = BUCKETS.findIndex((limit) => age <= limit);
        const at = i === -1 ? 3 : i;
        buckets[at] = buckets[at].plus(u.amount);
      }
    }
    return {
      upTo30: buckets[0],
      from31To60: buckets[1],
      from61To90: buckets[2],
      over90: buckets[3],
    };
  }

  /** One currency's account: summary, aging, period statement, per shipment, pending. */
  private account(
    all: Item[],
    currency: Currency,
    q: ClientLedgerQuery,
    today: Date,
  ) {
    const items = all.filter((i) => i.currency === currency);
    const done = items.filter(approved);
    const waiting = items.filter(pending);
    const { rows: shipments, credit } = this.shipments(items, today);
    const balance = sum(done, 'debit').minus(sum(done, 'credit'));
    const changes = done.filter((i) => i.kind === 'ADJUSTMENT');
    const paid = done.filter((i) => i.kind !== 'ADJUSTMENT');
    const ages = shipments
      .map((s) => s.ageDays)
      .filter((d): d is number => d !== null);

    const before = done.filter((i) => q.from && i.date < q.from);
    let running = sum(before, 'debit').minus(sum(before, 'credit'));
    const opening = running;
    const period = done.filter(
      (i) => (!q.from || i.date >= q.from) && (!q.to || i.date <= q.to),
    );
    const lines = period.map((i) => {
      running = running.plus(i.debit).minus(i.credit);
      return this.line(i, running);
    });

    return {
      currency,
      summary: {
        // a discount lowers what was billed; it is not collected
        billed: sum(done, 'debit').minus(sum(changes, 'credit')),
        collected: sum(paid, 'credit'),
        balance,
        /** paid ahead: what nothing owed has used yet */
        advance: credit,
        opening: sum(
          done.filter((i) => i.kind === 'OPENING'),
          'debit',
        ).minus(
          sum(
            done.filter((i) => i.kind === 'OPENING'),
            'credit',
          ),
        ),
        oldestDays: ages.length ? Math.max(...ages) : null,
        lastCollection: paid.filter((i) => i.credit.gt(0)).at(-1)?.date ?? null,
        pending: {
          count: waiting.length,
          billed: sum(waiting, 'debit'),
          collected: sum(waiting, 'credit'),
        },
      },
      aging: this.aging(shipments, today),
      statement: {
        opening,
        lines,
        debit: sum(period, 'debit'),
        credit: sum(period, 'credit'),
        closing: running,
      },
      shipments: shipments
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        .map(({ unpaid, ...s }) => s)
        .sort(
          (a, b) =>
            Number(b.opening) - Number(a.opening) ||
            b.remaining.comparedTo(a.remaining),
        ),
      pending: waiting.map((i) => this.line(i, null)),
      active: items.length > 0,
    };
  }

  private line(i: Item, balance: Prisma.Decimal | null) {
    return {
      date: i.date,
      kind: i.kind,
      label: i.label,
      ref: i.ref,
      shipmentId: i.shipmentId,
      fileNo: i.fileNo,
      invoiceId: i.invoiceId,
      collectionId: i.collectionId,
      debit: i.debit,
      credit: i.credit,
      balance,
      approvalStatus: i.approvalStatus,
    };
  }

  async ledger(clientId: number, q: ClientLedgerQuery = {}) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true, name: true, mobile: true, email: true },
    });
    if (!client) throw new NotFoundException('العميل غير موجود');
    const items = await this.items(clientId);
    const today = todayCairo();
    return {
      client,
      from: q.from ?? null,
      to: q.to ?? null,
      generatedAt: new Date(),
      currencies: CURRENCIES.map((c) => this.account(items, c, q, today)),
    };
  }

  /** Every client with an account: per currency balance, pending, last collection, age. */
  /** hideSpecial: the special-case clients (حالة خاصة) left out. */
  async balances(hideSpecial = false) {
    const [all, clients] = await Promise.all([
      this.items(),
      this.prisma.client.findMany({
        where: hideSpecial ? { specialCase: false } : {},
        select: { id: true, name: true },
      }),
    ]);
    const shown = new Set(clients.map((c) => c.id));
    const items = all.filter((i) => shown.has(i.clientId));
    const today = todayCairo();
    const names = new Map(clients.map((c) => [c.id, c.name]));
    const byClient = new Map<number, Item[]>();
    for (const i of items) {
      const list = byClient.get(i.clientId);
      if (list) list.push(i);
      else byClient.set(i.clientId, [i]);
    }
    return [...byClient.entries()]
      .map(([id, own]) => ({
        client: { id, name: names.get(id) ?? '—' },
        currencies: Object.fromEntries(
          CURRENCIES.filter((c) => own.some((i) => i.currency === c)).map(
            (c) => {
              const a = this.account(own, c, {}, today);
              return [
                c,
                {
                  billed: a.summary.billed,
                  collected: a.summary.collected,
                  balance: a.summary.balance,
                  pending: a.summary.pending.count,
                  oldestDays: a.summary.oldestDays,
                  lastCollection: a.summary.lastCollection,
                },
              ];
            },
          ),
        ),
      }))
      .sort((a, b) => a.client.name.localeCompare(b.client.name, 'ar'));
  }
}
