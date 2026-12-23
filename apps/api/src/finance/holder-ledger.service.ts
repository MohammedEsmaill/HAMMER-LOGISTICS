import { Injectable, NotFoundException } from '@nestjs/common';
import { ApprovalStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OPEN_CLEARER_CUSTODY_DAYS } from '../notifications/notifications.service';

const ZERO = new Prisma.Decimal(0);

export interface StatementLine {
  date: Date;
  kind:
    | 'CUSTODY_ISSUE'
    | 'CUSTODY_EXTRA'
    | 'CUSTODY_ITEMS'
    | 'CUSTODY_RETURN'
    | 'FEE'
    | 'FEE_ADJUSTMENT'
    | 'FEE_PAYMENT';
  description: string;
  reference: string;
  fileNo: string;
  /** عليه: money the holder received from the office. */
  debit: Prisma.Decimal;
  /** له: what the holder accounted for, returned, or earned. */
  credit: Prisma.Decimal;
  approvalStatus: ApprovalStatus | null;
  balance?: Prisma.Decimal;
  order: number;
}

type CustodyRow = Prisma.CustodyGetPayload<{
  include: { shipment: { select: { fileNo: true } } };
}>;

/**
 * Statements of the custody holders (spec section 13), built from the documents
 * themselves so they can never disagree with them. A positive balance means the
 * holder still holds office money; a negative one means the office owes them.
 */
@Injectable()
export class HolderLedgerService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The clearer (the office's sheet): his custodies not settled yet, and his balance:
   * the opening one, + each settlement's difference (fee + cash − its custodies), − what
   * he was paid. A positive balance is owed to him, a negative one he owes.
   */
  async clearer(clearerId: number) {
    const clearer = await this.prisma.clearer.findUnique({
      where: { id: clearerId },
      select: {
        id: true,
        fullName: true,
        phone: true,
        openingBalance: true,
        openingDate: true,
        createdAt: true,
        permitCopiesOnly: true,
      },
    });
    if (!clearer) throw new NotFoundException('المستخلص غير موجود');
    const today = new Date();
    const [
      open,
      settlements,
      payments,
      cards,
      shipments,
      copies,
      cardPaid,
      debitPaid,
    ] = await Promise.all([
      this.prisma.custody.findMany({
        where: {
          clearerId,
          holderType: 'CLEARER',
          status: 'OPEN',
          cancelledAt: null,
        },
        include: {
          shipment: {
            select: {
              id: true,
              fileNo: true,
              client: { select: { name: true } },
            },
          },
        },
        orderBy: { issueDate: 'asc' },
      }),
      this.prisma.clearerSettlement.findMany({
        where: { clearerId, status: 'SAVED' },
        include: {
          shipment: {
            select: {
              id: true,
              fileNo: true,
              client: { select: { name: true } },
            },
          },
          custodies: { select: { custodyNo: true } },
        },
      }),
      this.prisma.clearerFeePayment.findMany({
        where: { clearerId, approvalStatus: { not: 'CANCELLED' } },
        include: { account: { select: { name: true } } },
      }),
      this.prisma.moneyAccount.findMany({
        where: { type: 'CARD', holderClearerId: clearerId, deletedAt: null },
        select: { id: true, name: true, balance: true, isActive: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.shipment.findMany({
        where: { clearerId },
        select: { id: true, containersCount: true },
      }),
      this.prisma.permitCopy.findMany({
        where: {
          clearerId,
          approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
        },
        include: {
          shipment: {
            select: {
              id: true,
              fileNo: true,
              certificateNo: true,
              containersCount: true,
            },
          },
        },
      }),
      // the shipments' visa receipts he paid with the company's card
      this.prisma.cardPayment.aggregate({
        where: {
          clearerId,
          voidedAt: null,
          approvalStatus: { not: 'CANCELLED' },
        },
        _sum: { amount: true, commission: true },
      }),
      // visa receipts paid from his own debit card (on any shipment): owed to him
      this.prisma.cardPayment.findMany({
        where: {
          debitCard: { clearerId },
          voidedAt: null,
          approvalStatus: { not: 'CANCELLED' },
        },
        include: {
          debitCard: { select: { name: true } },
          clearer: { select: { fullName: true } },
          expenseType: { select: { name: true } },
          shipment: {
            select: { id: true, fileNo: true, clearerId: true },
          },
        },
      }),
    ]);
    type Line = {
      date: Date;
      kind: 'OPENING' | 'SETTLEMENT' | 'PERMIT_COPY' | 'DEBIT_CARD' | 'PAYMENT';
      description: string;
      detail: string | null;
      reference: string;
      documentId: number | null;
      fileNo: string | null;
      shipmentId: number | null;
      /** له: owed to him (opening, a settlement that spent more than its custodies) */
      credit: Prisma.Decimal;
      /** عليه / اتدفعله: a settlement that spent less, a payment */
      debit: Prisma.Decimal;
      approvalStatus: ApprovalStatus | null;
      order: number;
    };
    const lines: Line[] = [];
    if (!clearer.openingBalance.isZero())
      lines.push({
        date: clearer.openingDate ?? clearer.createdAt,
        kind: 'OPENING',
        description: 'الرصيد الافتتاحي',
        detail: null,
        reference: '',
        documentId: null,
        fileNo: null,
        shipmentId: null,
        credit: clearer.openingBalance.isNegative()
          ? ZERO
          : clearer.openingBalance,
        debit: clearer.openingBalance.isNegative()
          ? clearer.openingBalance.negated()
          : ZERO,
        approvalStatus: null,
        order: 0,
      });
    for (const t of settlements) {
      const fmt = (d: Prisma.Decimal) => d.toFixed(2);
      lines.push({
        date: t.settlementDate,
        kind: 'SETTLEMENT',
        description: `تصفية ${t.shipment.fileNo}`,
        detail: `الفئة ${fmt(t.fee)} + نقدي ${fmt(t.cashTotal)} − عهد ${fmt(t.custodyTotal)}${t.custodies.length ? ` (\u2068${t.custodies.map((c) => c.custodyNo).join('، ')}\u2069)` : ' (لا توجد عهدة)'}`,
        reference: t.settlementNo,
        documentId: t.id,
        fileNo: t.shipment.fileNo,
        shipmentId: t.shipment.id,
        credit: t.difference.isNegative() ? ZERO : t.difference,
        debit: t.difference.isNegative() ? t.difference.negated() : ZERO,
        approvalStatus: t.approvalStatus,
        order: 1,
      });
    }
    for (const c of copies)
      lines.push({
        date: c.copyDate,
        kind: 'PERMIT_COPY',
        description: `${c.kind === 'TIPS' ? 'إكراميات صرف' : 'نسخة سماح'} ${c.shipment.fileNo}`,
        detail: [
          c.kind === 'TIPS' ? null : `النسخة ${c.amount.toFixed(2)}`,
          c.tip.isZero() ? null : `إكرامية ${c.tip.toFixed(2)}`,
          c.shipment.certificateNo ? `شهادة ${c.shipment.certificateNo}` : null,
        ]
          .filter(Boolean)
          .join(' + '),
        reference: c.reference ?? `PC-${c.id}`,
        documentId: c.id,
        fileNo: c.shipment.fileNo,
        shipmentId: c.shipment.id,
        credit: c.amount.plus(c.tip),
        debit: ZERO,
        approvalStatus: c.approvalStatus,
        order: 1,
      });
    for (const v of debitPaid)
      lines.push({
        date: v.paymentDate,
        kind: 'DEBIT_CARD',
        description: `إيصال فيزا debit ${v.shipment.fileNo}`,
        detail: [
          v.expenseType.name,
          v.debitCard?.name,
          v.shipment.clearerId === clearerId
            ? null
            : `دفعه مستخلص الشحنة (${v.clearer.fullName})`,
          v.commission.isZero() ? null : `عمولة ${v.commission.toFixed(2)}`,
        ]
          .filter(Boolean)
          .join(' · '),
        reference: v.reference ?? `VC-${v.id}`,
        documentId: v.id,
        fileNo: v.shipment.fileNo,
        shipmentId: v.shipment.id,
        credit: v.amount.plus(v.commission),
        debit: ZERO,
        approvalStatus: v.approvalStatus,
        order: 1,
      });
    for (const p of payments)
      lines.push({
        date: p.paymentDate,
        kind: 'PAYMENT',
        // a permit-copy clearer's custody: his copies come off it
        description: p.kind === 'CUSTODY' ? 'عهدة نسخ سماح' : 'سداد للمستخلص',
        detail: [
          p.account.name,
          p.transferRef ? `تحويل ${p.transferRef}` : null,
          p.notes,
        ]
          .filter(Boolean)
          .join(' · '),
        reference: `FP-${p.id}`,
        documentId: p.id,
        fileNo: null,
        shipmentId: null,
        credit: ZERO,
        debit: p.amount,
        approvalStatus: p.approvalStatus,
        order: 2,
      });
    const day = (d: Date) => d.toISOString().slice(0, 10);
    lines.sort(
      (a, b) => day(a.date).localeCompare(day(b.date)) || a.order - b.order,
    );
    let balance = ZERO;
    const out = lines.map(({ order, ...l }) => {
      void order;
      balance = balance.plus(l.credit).minus(l.debit);
      return { ...l, balance };
    });
    const openTotal = open.reduce((s, c) => s.plus(c.amount), ZERO);
    const sum = (xs: Prisma.Decimal[]) => xs.reduce((t, x) => t.plus(x), ZERO);
    const fee = sum(settlements.map((t) => t.fee));
    const cash = sum(settlements.map((t) => t.cashTotal));
    const card = (cardPaid._sum.amount ?? ZERO)
      .plus(cardPaid._sum.commission ?? ZERO)
      .plus(sum(copies.map((c) => c.amount.plus(c.tip))));
    const lastPaid = payments.reduce<Date | null>(
      (d, p) => (!d || p.paymentDate > d ? p.paymentDate : d),
      null,
    );
    const operations = new Set([
      ...settlements.map((t) => t.shipmentId),
      ...copies.map((c) => c.shipmentId),
    ]).size;
    return {
      holder: {
        type: 'CLEARER',
        id: clearer.id,
        name: clearer.fullName,
        permitCopiesOnly: clearer.permitCopiesOnly,
      },
      opening: { balance: clearer.openingBalance, date: clearer.openingDate },
      position: {
        openCount: open.length,
        openTotal,
        balance,
        // as the sheet's «الرصيد النهائي المرحل»: what he holds of ours, net
        net: openTotal.minus(balance),
      },
      operations: {
        total: Math.max(shipments.length, operations),
        settled: operations,
      },
      // as the office's sheet: the containers, the fee, what was spent in cash (the fee
      // in it) and with a visa card, the whole settled, and what he was paid
      totals: {
        containers: [
          ...shipments,
          ...copies
            .map((c) => c.shipment)
            .filter(
              (s, i, all) =>
                !shipments.some((m) => m.id === s.id) &&
                all.findIndex((o) => o.id === s.id) === i,
            ),
        ].reduce((t, s) => t + (s.containersCount ?? 0), 0),
        fee,
        cash: fee.plus(cash),
        card,
        settled: fee.plus(cash).plus(card),
        paid: sum(
          payments.filter((p) => p.kind !== 'CUSTODY').map((p) => p.amount),
        ),
        // a permit-copy clearer: the custodies given, and his copies' total
        custodies: sum(
          payments.filter((p) => p.kind === 'CUSTODY').map((p) => p.amount),
        ),
        copies: sum(copies.map((c) => c.amount.plus(c.tip))),
        copiesCount: copies.length,
        lastPaid,
        // what the settled operations left owed to him: their differences and the copies
        settledDues: sum(settlements.map((t) => t.difference)).plus(
          sum(copies.map((c) => c.amount.plus(c.tip))),
        ),
      },
      openCustodies: open.map((c) => ({
        id: c.id,
        custodyNo: c.custodyNo,
        shipmentId: c.shipment.id,
        fileNo: c.shipment.fileNo,
        client: c.shipment.client.name,
        amount: c.amount,
        issueDate: c.issueDate,
        prior: c.prior,
        days: Math.floor((today.getTime() - c.issueDate.getTime()) / 86400000),
      })),
      lines: out,
      cards,
    };
  }

  /**
   * The clearer's own statement (his account): a settlement or a permit copy shows only
   * once it is approved; until then it is counted as waiting, not in his numbers.
   */
  async clearerOwn(clearerId: number) {
    const st = await this.clearer(clearerId);
    const waits = (l: (typeof st.lines)[number]) =>
      (l.kind === 'SETTLEMENT' || l.kind === 'PERMIT_COPY') &&
      l.approvalStatus !== 'APPROVED';
    let balance = ZERO;
    const lines = st.lines
      .filter((l) => !waits(l))
      .map((l) => {
        balance = balance.plus(l.credit).minus(l.debit);
        return { ...l, balance };
      });
    return {
      holder: st.holder,
      opening: st.opening,
      position: {
        ...st.position,
        balance,
        net: st.position.openTotal.minus(balance),
      },
      operations: st.operations,
      openCustodies: st.openCustodies,
      lines,
      cards: st.cards,
      // how many are still being reviewed: on his screen, not in his numbers yet
      waiting: st.lines.filter(waits).length,
    };
  }

  /** The clearer's shipments, each with where its settlement stands (his own screen). */
  async clearerShipments(clearerId: number) {
    const [shipments, copies] = await Promise.all([
      this.prisma.shipment.findMany({
        where: { clearerId },
        select: {
          id: true,
          custodies: {
            where: { holderType: 'CLEARER', cancelledAt: null },
            select: { amount: true, status: true },
          },
          clearerSettlement: {
            select: { status: true, approvalStatus: true, difference: true },
          },
        },
      }),
      this.prisma.permitCopy.findMany({
        where: {
          clearerId,
          approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
        },
        select: { shipmentId: true },
      }),
    ]);
    const rows = shipments.map((s) => {
      const t = s.clearerSettlement;
      const open = s.custodies
        .filter((c) => c.status === 'OPEN')
        .reduce((x, c) => x.plus(c.amount), ZERO);
      const state =
        t?.status === 'SAVED'
          ? t.approvalStatus === 'APPROVED'
            ? 'CLOSED'
            : 'REVIEW'
          : open.gt(0)
            ? 'OPEN'
            : 'NOT_YET';
      return {
        shipmentId: s.id,
        state,
        openCustodies: open,
        difference: state === 'CLOSED' ? t!.difference : null,
      };
    });
    // a copy on another clearer's shipment: shown too
    for (const c of copies)
      if (!rows.some((r) => r.shipmentId === c.shipmentId))
        rows.push({
          shipmentId: c.shipmentId,
          state: 'COPY',
          openCustodies: ZERO,
          difference: null,
        });
    return rows;
  }

  /**
   * «كشف المستخلص» → «الحسابات»: his cards (company assets in his name) and his own
   * accounts the office pays into (🏦 bank, 💳 debit visa), with what went through each.
   */
  async clearerAccounts(clearerId: number) {
    await this.prisma.clearer.findUniqueOrThrow({ where: { id: clearerId } });
    const [cards, accounts] = await Promise.all([
      this.prisma.moneyAccount.findMany({
        where: { type: 'CARD', holderClearerId: clearerId, deletedAt: null },
        select: {
          id: true,
          name: true,
          bankName: true,
          accountNumber: true,
          balance: true,
          lowBalanceAlert: true,
          isActive: true,
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.beneficiary.findMany({
        where: { clearerId },
        select: {
          id: true,
          name: true,
          bankName: true,
          accountNumber: true,
          debitCard: true,
          isActive: true,
          custodies: {
            where: { cancelledAt: null },
            select: { amount: true },
          },
          feePayments: {
            where: { approvalStatus: { not: 'CANCELLED' } },
            select: { amount: true },
          },
        },
        orderBy: { id: 'asc' },
      }),
    ]);
    return {
      cards,
      accounts: accounts.map(({ custodies, feePayments, ...a }) => {
        const all = [...custodies, ...feePayments];
        return {
          ...a,
          count: all.length,
          total: all.reduce((t, x) => t.plus(x.amount), ZERO),
        };
      }),
    };
  }

  /** One of his accounts' movements, in a period: a card's ledger, or what was paid into his own account. */
  async clearerAccountMovements(
    clearerId: number,
    kind: 'card' | 'account',
    id: number,
    q: { from?: Date; to?: Date },
  ) {
    const range =
      q.from || q.to
        ? { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) }
        : undefined;
    if (kind === 'card') {
      const card = await this.prisma.moneyAccount.findFirst({
        where: { id, type: 'CARD', holderClearerId: clearerId },
        select: { id: true, name: true, balance: true },
      });
      if (!card) throw new NotFoundException('الكارت غير موجود');
      const rows = await this.prisma.moneyMovement.findMany({
        where: { accountId: id, ...(range ? { movementDate: range } : {}) },
        orderBy: { id: 'asc' },
        select: {
          id: true,
          movementDate: true,
          direction: true,
          amount: true,
          balanceAfter: true,
          source: true,
          reversalOfId: true,
          transfer: {
            select: {
              id: true,
              fromAccount: { select: { name: true } },
              chequeNo: true,
            },
          },
          cardPayment: {
            select: {
              id: true,
              reference: true,
              expenseType: { select: { name: true } },
              shipment: { select: { id: true, fileNo: true } },
              clearer: { select: { id: true, fullName: true } },
            },
          },
        },
      });
      return {
        title: card.name,
        balance: card.balance,
        lines: rows.map((m) => {
          const p = m.cardPayment;
          const t = m.transfer;
          return {
            id: String(m.id),
            date: m.movementDate,
            description: m.reversalOfId
              ? 'قيد عكسي'
              : p
                ? `إيصال فيزا · ${p.expenseType.name}`
                : t && m.direction === 'IN'
                  ? `تغذية من ${t.fromAccount.name}`
                  : 'حركة',
            reference: p?.reference ?? (t ? `TR-${t.id}` : ''),
            shipment: p ? p.shipment : null,
            // paid on another clearer's shipment
            otherClearer:
              p && p.clearer.id !== clearerId ? p.clearer.fullName : null,
            doc: p
              ? { kind: 'CARD', id: p.id }
              : t
                ? { kind: 'TRANSFER', id: t.id }
                : null,
            in: m.direction === 'IN' ? m.amount : ZERO,
            out: m.direction === 'OUT' ? m.amount : ZERO,
            balance: m.balanceAfter,
          };
        }),
      };
    }
    const account = await this.prisma.beneficiary.findFirst({
      where: { id, clearerId },
      select: { id: true, name: true, bankName: true, accountNumber: true },
    });
    if (!account) throw new NotFoundException('الحساب غير موجود');
    const [custodies, payments] = await Promise.all([
      this.prisma.custody.findMany({
        where: {
          beneficiaryId: id,
          cancelledAt: null,
          ...(range ? { issueDate: range } : {}),
        },
        select: {
          id: true,
          custodyNo: true,
          issueDate: true,
          amount: true,
          status: true,
          sourceAccount: { select: { name: true } },
          shipment: { select: { id: true, fileNo: true } },
        },
      }),
      this.prisma.clearerFeePayment.findMany({
        where: {
          beneficiaryId: id,
          approvalStatus: { not: 'CANCELLED' },
          ...(range ? { paymentDate: range } : {}),
        },
        select: {
          id: true,
          kind: true,
          paymentDate: true,
          amount: true,
          account: { select: { name: true } },
        },
      }),
    ]);
    type Line = {
      id: string;
      date: Date;
      description: string;
      reference: string;
      shipment: { id: number; fileNo: string } | null;
      otherClearer: null;
      doc: { kind: string; id: number };
      in: Prisma.Decimal;
      out: Prisma.Decimal;
    };
    const lines: Line[] = [
      ...custodies.map((c): Line => ({
        id: `C${c.id}`,
        date: c.issueDate,
        description: `عهدة ${c.status === 'OPEN' ? 'مفتوحة' : 'مُصفّاة'} · من ${c.sourceAccount.name}`,
        reference: c.custodyNo,
        shipment: c.shipment,
        otherClearer: null,
        doc: { kind: 'CUSTODY', id: c.id },
        in: c.amount,
        out: ZERO,
      })),
      ...payments.map((p): Line => ({
        id: `F${p.id}`,
        date: p.paymentDate,
        description: `${p.kind === 'CUSTODY' ? 'عهدة نسخ سماح' : 'سداد للمستخلص'} · من ${p.account.name}`,
        reference: `FP-${p.id}`,
        shipment: null,
        otherClearer: null,
        doc: { kind: 'FEE_PAYMENT', id: p.id },
        in: p.amount,
        out: ZERO,
      })),
    ].sort((a, b) => a.date.getTime() - b.date.getTime());
    let total = ZERO;
    return {
      title: `${account.bankName ?? account.name} · ${account.accountNumber ?? ''}`,
      balance: null,
      lines: lines.map((l) => {
        total = total.plus(l.in);
        return { ...l, balance: total };
      }),
    };
  }

  /**
   * «كشف المستخلص» → «الشحنات»: each of his shipments, under way or finished, with its
   * custodies, its settlement's items (what he spent, line by line), the visa receipts
   * paid on it and what is left with him.
   */
  async clearerShipmentsReport(clearerId: number) {
    const shipments = await this.prisma.shipment.findMany({
      where: { clearerId },
      orderBy: { id: 'desc' },
      select: {
        id: true,
        fileNo: true,
        certificateNo: true,
        currentStage: true,
        createdAt: true,
        client: { select: { name: true } },
        custodies: {
          where: { holderType: 'CLEARER', cancelledAt: null },
          select: {
            id: true,
            custodyNo: true,
            amount: true,
            status: true,
            issueDate: true,
          },
          orderBy: { id: 'asc' },
        },
        clearerSettlement: {
          select: {
            id: true,
            settlementNo: true,
            status: true,
            approvalStatus: true,
            settlementDate: true,
            fee: true,
            cashTotal: true,
            custodyTotal: true,
            difference: true,
            items: {
              select: {
                amount: true,
                expenseType: { select: { name: true } },
              },
              orderBy: { lineNo: 'asc' },
            },
          },
        },
        cardPayments: {
          where: {
            voidedAt: null,
            approvalStatus: { not: 'CANCELLED' },
          },
          select: { amount: true, commission: true },
        },
      },
    });
    return shipments.map((s) => {
      const t =
        s.clearerSettlement?.status === 'SAVED' ? s.clearerSettlement : null;
      const custodyTotal = s.custodies.reduce((x, c) => x.plus(c.amount), ZERO);
      const openTotal = s.custodies
        .filter((c) => c.status === 'OPEN')
        .reduce((x, c) => x.plus(c.amount), ZERO);
      const cards = s.cardPayments.reduce(
        (x, c) => x.plus(c.amount).plus(c.commission),
        ZERO,
      );
      return {
        id: s.id,
        fileNo: s.fileNo,
        certificateNo: s.certificateNo,
        client: s.client.name,
        // finished: settled; else still under way
        state: t ? 'FINISHED' : 'OPEN',
        settlement: t
          ? {
              id: t.id,
              settlementNo: t.settlementNo,
              date: t.settlementDate,
              approved: t.approvalStatus === 'APPROVED',
              fee: t.fee,
              cash: t.cashTotal,
              difference: t.difference,
            }
          : null,
        custodies: s.custodies,
        custodyTotal,
        items: t
          ? t.items.map((i) => ({ name: i.expenseType.name, amount: i.amount }))
          : [],
        cards,
        // still with him: open custodies, or (settled) what the settlement left on him
        remaining: t ? t.difference.negated() : openTotal,
      };
    });
  }

  /** «حسابي على الشحنة»: his settlement (once approved), custodies, copies and card receipts. */
  async clearerShipment(clearerId: number, shipmentId: number) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
      select: { id: true, fileNo: true, clearerId: true },
    });
    const copies = await this.prisma.permitCopy.findMany({
      where: {
        shipmentId,
        clearerId,
        approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
      },
      orderBy: { id: 'asc' },
    });
    if (!shipment || (shipment.clearerId !== clearerId && !copies.length))
      throw new NotFoundException('الشحنة غير موجودة');
    const mine = shipment.clearerId === clearerId;
    const [custodies, settlement, cards] = await Promise.all([
      mine
        ? this.prisma.custody.findMany({
            where: { shipmentId, holderType: 'CLEARER', cancelledAt: null },
            select: {
              id: true,
              custodyNo: true,
              amount: true,
              issueDate: true,
              status: true,
            },
            orderBy: { issueDate: 'asc' },
          })
        : [],
      mine
        ? this.prisma.clearerSettlement.findUnique({
            where: { shipmentId },
            include: {
              items: {
                orderBy: { lineNo: 'asc' },
                include: { expenseType: { select: { name: true } } },
              },
            },
          })
        : null,
      this.prisma.cardPayment.findMany({
        where: {
          shipmentId,
          clearerId,
          voidedAt: null,
          approvalStatus: { not: 'CANCELLED' },
        },
        include: { expenseType: { select: { name: true } } },
        orderBy: { paymentDate: 'asc' },
      }),
    ]);
    const saved = settlement?.status === 'SAVED' ? settlement : null;
    const approved = saved?.approvalStatus === 'APPROVED';
    return {
      shipment: { id: shipment.id, fileNo: shipment.fileNo },
      custodies,
      settlement: saved
        ? approved
          ? {
              state: 'CLOSED' as const,
              settlementNo: saved.settlementNo,
              settlementDate: saved.settlementDate,
              fee: saved.fee,
              cashTotal: saved.cashTotal,
              custodyTotal: saved.custodyTotal,
              difference: saved.difference,
              items: saved.items.map((i) => ({
                id: i.id,
                item: i.expenseType.name,
                receiptNo: i.receiptNo,
                amount: i.amount,
              })),
            }
          : { state: 'REVIEW' as const }
        : {
            state: custodies.length ? ('OPEN' as const) : ('NOT_YET' as const),
          },
      copies: copies.map((c) =>
        c.approvalStatus === 'APPROVED'
          ? {
              id: c.id,
              reference: c.reference,
              copyDate: c.copyDate,
              approved: true,
              amount: c.amount,
              tip: c.tip,
            }
          : {
              id: c.id,
              reference: c.reference,
              copyDate: c.copyDate,
              approved: false,
            },
      ),
      cards: cards.map((c) => ({
        id: c.id,
        date: c.paymentDate,
        item: c.expenseType.name,
        reference: c.reference,
        amount: c.amount.plus(c.commission),
      })),
    };
  }

  async agent(employeeId: number) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: { id: true, fullName: true },
    });
    if (!employee) throw new NotFoundException('المندوب غير موجود');
    const lines = this.custodyLines(
      await this.custodies({
        agentEmployeeId: employeeId,
        holderType: 'AGENT',
      }),
    );
    return {
      holder: { type: 'AGENT', id: employee.id, name: employee.fullName },
      ...this.withBalance(lines, 'EGP'),
    };
  }

  async wayOut() {
    const lines = this.custodyLines(
      await this.custodies({ holderType: 'WAY_OUT' }),
    );
    return {
      holder: { type: 'WAY_OUT', id: null, name: 'معاملة دولاري' },
      ...this.withBalance(lines, 'USD'),
    };
  }

  /**
   * The clearers' reports: open custodies (now), and in a period: the settlements,
   * what their cards paid, and the settlement lines by item.
   */
  /**
   * إحصائيات المستخلصين: per clearer over a period, the shipments given to him (by their
   * registration), the settlements saved (by their date, the rejected left out), the days
   * from the first custody to the settlement, the fees and the net differences; and the
   * custodies open now for more than OPEN_CLEARER_CUSTODY_DAYS.
   */
  async clearerStats(q: { from?: Date; to?: Date }) {
    const day = 86400000;
    const range =
      q.from || q.to
        ? { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) }
        : undefined;
    // «to» is a date: the shipments registered all that day count
    const createdRange =
      q.from || q.to
        ? {
            ...(q.from ? { gte: q.from } : {}),
            ...(q.to ? { lt: new Date(q.to.getTime() + day) } : {}),
          }
        : undefined;
    const today = new Date();
    const lateBefore = new Date(
      Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) -
        OPEN_CLEARER_CUSTODY_DAYS * day,
    );
    const [clearers, shipments, settlements, late] = await Promise.all([
      this.prisma.clearer.findMany({
        select: { id: true, fullName: true },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.shipment.findMany({
        where: createdRange ? { createdAt: createdRange } : {},
        select: {
          id: true,
          clearerId: true,
          containersCount: true,
          clearerSettlement: { select: { status: true, approvalStatus: true } },
        },
      }),
      this.prisma.clearerSettlement.findMany({
        where: {
          status: 'SAVED',
          approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
          ...(range ? { settlementDate: range } : {}),
        },
        select: {
          clearerId: true,
          settlementDate: true,
          fee: true,
          difference: true,
          shipment: {
            select: {
              custodies: {
                where: { holderType: 'CLEARER', cancelledAt: null },
                select: { issueDate: true },
                orderBy: { issueDate: 'asc' },
                take: 1,
              },
            },
          },
        },
      }),
      this.prisma.custody.findMany({
        where: {
          holderType: 'CLEARER',
          status: 'OPEN',
          cancelledAt: null,
          issueDate: { lte: lateBefore },
        },
        select: {
          id: true,
          custodyNo: true,
          clearerId: true,
          issueDate: true,
          amount: true,
          shipment: { select: { id: true, fileNo: true } },
        },
        orderBy: { issueDate: 'asc' },
      }),
    ]);
    const settledOf = (s: (typeof shipments)[number]) =>
      s.clearerSettlement?.status === 'SAVED' &&
      s.clearerSettlement.approvalStatus !== 'REJECTED';
    const daysOf = (t: (typeof settlements)[number]) => {
      const first = t.shipment.custodies[0]?.issueDate;
      return first
        ? Math.max(
            0,
            Math.round((t.settlementDate.getTime() - first.getTime()) / day),
          )
        : null;
    };
    const avg = (xs: number[]) =>
      xs.length
        ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10
        : null;
    const rows = clearers
      .map((c) => {
        const own = shipments.filter((s) => s.clearerId === c.id);
        const done = settlements.filter((t) => t.clearerId === c.id);
        const days = done.map(daysOf).filter((d): d is number => d !== null);
        const lateHere = late.filter((l) => l.clearerId === c.id);
        return {
          clearerId: c.id,
          clearer: c.fullName,
          shipments: own.length,
          containers: own.reduce((t, s) => t + (s.containersCount ?? 0), 0),
          settlements: done.length,
          avgDays: avg(days),
          late: lateHere.length,
          fees: done.reduce((t, x) => t.plus(x.fee), ZERO),
          difference: done.reduce((t, x) => t.plus(x.difference), ZERO),
        };
      })
      .filter((r) => r.shipments || r.settlements || r.late)
      // the slowest to settle first
      .sort((a, b) => (b.avgDays ?? -1) - (a.avgDays ?? -1));
    const allDays = settlements
      .map(daysOf)
      .filter((d): d is number => d !== null);
    const name = new Map(clearers.map((c) => [c.id, c.fullName]));
    return {
      lateDays: OPEN_CLEARER_CUSTODY_DAYS,
      totals: {
        shipments: shipments.filter((s) => s.clearerId).length,
        containers: shipments.reduce((t, s) => t + (s.containersCount ?? 0), 0),
        unsettled: shipments.filter((s) => !settledOf(s)).length,
        settlements: settlements.length,
        avgDays: avg(allDays),
        late: late.length,
        lateAmount: late.reduce((t, l) => t.plus(l.amount), ZERO),
        fees: settlements.reduce((t, x) => t.plus(x.fee), ZERO),
        difference: settlements.reduce((t, x) => t.plus(x.difference), ZERO),
      },
      rows,
      late: late.map((l) => ({
        id: l.id,
        custodyNo: l.custodyNo,
        clearerId: l.clearerId,
        clearer: l.clearerId ? (name.get(l.clearerId) ?? '') : '',
        shipmentId: l.shipment.id,
        fileNo: l.shipment.fileNo,
        issueDate: l.issueDate,
        days: Math.floor((today.getTime() - l.issueDate.getTime()) / day),
        amount: l.amount,
      })),
    };
  }

  async clearerReport(
    kind: 'open' | 'settlements' | 'cards' | 'items' | 'dues',
    q: { from?: Date; to?: Date; clearerId?: number },
  ) {
    const clearerId = q.clearerId;
    // تصفية المستحقات (the office's second sheet): each clearer as he stands now
    if (kind === 'dues') {
      const clearers = await this.prisma.clearer.findMany({
        where: clearerId ? { id: clearerId } : {},
        select: { id: true },
        orderBy: { fullName: 'asc' },
      });
      const rows = [];
      for (const c of clearers) {
        const st = await this.clearer(c.id);
        if (!st.lines.length && !st.position.openCount) continue;
        const ops = st.operations;
        rows.push({
          clearer: st.holder.name,
          operations: ops.total,
          settled: ops.settled,
          open: ops.total - ops.settled,
          ratio: ops.total ? Math.round((ops.settled / ops.total) * 100) : null,
          openTotal: st.position.openTotal,
          opening: st.opening.balance,
          settledDues: st.totals.settledDues,
          paid: st.totals.paid,
          balance: st.position.balance,
          lastPaid: st.totals.lastPaid,
          side: st.position.balance.isNegative() ? 'مدين' : 'دائن',
        });
      }
      return rows;
    }
    const range =
      q.from || q.to
        ? { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) }
        : undefined;
    if (kind === 'open') {
      const today = new Date();
      const rows = await this.prisma.custody.findMany({
        where: {
          holderType: 'CLEARER',
          status: 'OPEN',
          cancelledAt: null,
          ...(clearerId ? { clearerId } : {}),
        },
        include: {
          clearer: { select: { fullName: true } },
          shipment: {
            select: { fileNo: true, client: { select: { name: true } } },
          },
        },
        orderBy: [{ clearerId: 'asc' }, { issueDate: 'asc' }],
      });
      return rows.map((c) => ({
        clearer: c.clearer?.fullName ?? '',
        custodyNo: c.custodyNo,
        prior: c.prior,
        fileNo: c.shipment.fileNo,
        client: c.shipment.client.name,
        issueDate: c.issueDate,
        days: Math.floor((today.getTime() - c.issueDate.getTime()) / 86400000),
        amount: c.amount,
      }));
    }
    if (kind === 'settlements') {
      const rows = await this.prisma.clearerSettlement.findMany({
        where: {
          status: 'SAVED',
          ...(clearerId ? { clearerId } : {}),
          ...(range ? { settlementDate: range } : {}),
        },
        include: {
          clearer: { select: { fullName: true } },
          shipment: {
            select: { fileNo: true, client: { select: { name: true } } },
          },
        },
        orderBy: [{ settlementDate: 'asc' }, { id: 'asc' }],
      });
      return rows.map((t) => ({
        settlementNo: t.settlementNo,
        date: t.settlementDate,
        clearer: t.clearer.fullName,
        fileNo: t.shipment.fileNo,
        client: t.shipment.client.name,
        fee: t.fee,
        cashTotal: t.cashTotal,
        cardTotal: t.cardTotal,
        custodyTotal: t.custodyTotal,
        difference: t.difference,
        approvalStatus: t.approvalStatus,
      }));
    }
    if (kind === 'cards') {
      const rows = await this.prisma.cardPayment.findMany({
        where: {
          voidedAt: null,
          approvalStatus: { not: 'CANCELLED' },
          ...(clearerId ? { clearerId } : {}),
          ...(range ? { paymentDate: range } : {}),
        },
        include: {
          account: { select: { name: true } },
          debitCard: { select: { name: true } },
          clearer: { select: { fullName: true } },
          expenseType: { select: { name: true } },
          shipment: { select: { fileNo: true } },
        },
        orderBy: [{ paymentDate: 'asc' }, { id: 'asc' }],
      });
      return rows.map((p) => ({
        date: p.paymentDate,
        card: p.account?.name ?? `debit · ${p.debitCard?.name ?? ''}`,
        clearer: p.clearer.fullName,
        fileNo: p.shipment.fileNo,
        item: p.expenseType.name,
        reference: p.reference,
        amount: p.amount,
        commission: p.commission,
      }));
    }
    const items = await this.prisma.custodyItem.findMany({
      where: {
        settlement: {
          status: 'SAVED',
          ...(clearerId ? { clearerId } : {}),
          ...(range ? { settlementDate: range } : {}),
        },
      },
      select: { amount: true, expenseType: { select: { name: true } } },
    });
    const byItem = new Map<string, { count: number; total: Prisma.Decimal }>();
    for (const i of items) {
      const row = byItem.get(i.expenseType.name) ?? { count: 0, total: ZERO };
      row.count++;
      row.total = row.total.plus(i.amount);
      byItem.set(i.expenseType.name, row);
    }
    return [...byItem.entries()]
      .map(([item, r]) => ({ item, count: r.count, total: r.total }))
      .sort((a, b) => b.total.comparedTo(a.total));
  }

  /** Every holder with a balance, for the statements screen. */
  async holders() {
    const [clearers, agents, wayOut] = await Promise.all([
      this.prisma.clearer.findMany({
        where: { deletedAt: null },
        select: { id: true, fullName: true },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.employee.findMany({
        where: { custodies: { some: { holderType: 'AGENT' } } },
        select: { id: true, fullName: true },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.custody.count({ where: { holderType: 'WAY_OUT' } }),
    ]);
    const [clearerOpen, agentOpen, wayOutOpen] = await Promise.all([
      this.prisma.custody.groupBy({
        by: ['clearerId'],
        where: { holderType: 'CLEARER', status: 'OPEN' },
        _count: true,
      }),
      this.prisma.custody.groupBy({
        by: ['agentEmployeeId'],
        where: { holderType: 'AGENT', status: 'OPEN' },
        _count: true,
      }),
      this.prisma.custody.count({
        where: { holderType: 'WAY_OUT', status: 'OPEN' },
      }),
    ]);
    // one row per holder: debit, credit, balance, open custodies, last movement
    const row = async (
      statement: Promise<{
        lines: { date: Date }[];
        totals: {
          debit: Prisma.Decimal;
          credit: Prisma.Decimal;
          balance: Prisma.Decimal;
        };
      }>,
      openCustodies: number,
    ) => {
      const s = await statement;
      return {
        debit: s.totals.debit,
        credit: s.totals.credit,
        balance: s.totals.balance,
        movements: s.lines.length,
        lastDate: s.lines.at(-1)?.date ?? null,
        openCustodies,
      };
    };
    return {
      clearers: await Promise.all(
        clearers.map(async (c) => {
          const st = await this.clearer(c.id);
          return {
            id: c.id,
            name: c.fullName,
            debit: st.position.openTotal,
            credit: ZERO,
            balance: st.position.balance,
            openTotal: st.position.openTotal,
            net: st.position.net,
            movements: st.lines.length,
            lastDate: st.lines.at(-1)?.date ?? null,
            openCustodies:
              clearerOpen.find((g) => g.clearerId === c.id)?._count ?? 0,
            operations: st.operations,
            totals: st.totals,
          };
        }),
      ),
      agents: await Promise.all(
        agents.map(async (a) => ({
          id: a.id,
          name: a.fullName,
          ...(await row(
            this.agent(a.id),
            agentOpen.find((g) => g.agentEmployeeId === a.id)?._count ?? 0,
          )),
        })),
      ),
      wayOut: wayOut ? await row(this.wayOut(), wayOutOpen) : null,
    };
  }

  private custodies(where: Prisma.CustodyWhereInput): Promise<CustodyRow[]> {
    return this.prisma.custody.findMany({
      where,
      include: { shipment: { select: { fileNo: true } } },
    });
  }

  /** Issue (and overspend) put money in the holder's hands; items and the rest back take it out. */
  private custodyLines(custodies: CustodyRow[]): StatementLine[] {
    const lines: StatementLine[] = [];
    for (const c of custodies) {
      const base = {
        reference: c.custodyNo,
        fileNo: c.shipment.fileNo,
        approvalStatus: c.status === 'SETTLED' ? c.approvalStatus : null,
      };
      lines.push({
        ...base,
        date: c.issueDate,
        kind: 'CUSTODY_ISSUE',
        description: 'صرف عهدة',
        debit: c.amount,
        credit: ZERO,
        order: 0,
      });
      if (c.status !== 'SETTLED') continue;
      const at = c.settlementDate!;
      if (c.extraAmount.greaterThan(0)) {
        lines.push({
          ...base,
          date: at,
          kind: 'CUSTODY_EXTRA',
          description: 'زيادة على العهدة',
          debit: c.extraAmount,
          credit: ZERO,
          order: 1,
        });
      }
      // a cancelled custody: the whole of it back, nothing spent
      if (!c.cancelledAt)
        lines.push({
          ...base,
          date: at,
          kind: 'CUSTODY_ITEMS',
          description: 'بنود التصفية',
          debit: ZERO,
          credit: c.spentAmount,
          order: 2,
        });
      if (c.returnedAmount.greaterThan(0)) {
        lines.push({
          ...base,
          date: at,
          kind: 'CUSTODY_RETURN',
          description: c.cancelledAt
            ? 'إلغاء العهدة (عادت إلى المصدر)'
            : 'رد باقي العهدة',
          debit: ZERO,
          credit: c.returnedAmount,
          order: 3,
        });
      }
    }
    return lines;
  }

  private withBalance(lines: StatementLine[], currency: 'EGP' | 'USD') {
    const day = (d: Date) => d.toISOString().slice(0, 10);
    lines.sort(
      (a, b) => day(a.date).localeCompare(day(b.date)) || a.order - b.order,
    );
    let balance = ZERO;
    const out = lines.map(({ order, ...l }) => {
      void order;
      balance = balance.plus(l.debit).minus(l.credit);
      return { ...l, balance };
    });
    return {
      currency,
      lines: out,
      totals: {
        debit: lines.reduce((s, l) => s.plus(l.debit), ZERO),
        credit: lines.reduce((s, l) => s.plus(l.credit), ZERO),
        balance,
      },
    };
  }
}
