import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { directLabel } from './direct-payments';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { assertReceiptsFree, receiptKey } from './receipts';

/** Where an awaited receipt was entered. */
export const PENDING_KINDS = [
  'CUSTODY_ITEM',
  'EXPENSE',
  'CARD_PAYMENT',
  'PERMIT_COPY',
  'TRANSPORT_ITEM',
] as const;
export type PendingKind = (typeof PENDING_KINDS)[number];
type DocKind =
  | 'CUSTODY'
  | 'SETTLEMENT'
  | 'EXPENSE'
  | 'CARD'
  | 'PERMIT_COPY'
  | 'TRANSPORT_CLAIM';

export interface PendingReceipt {
  kind: PendingKind;
  id: number;
  /** the operation, in words */
  what: string;
  /** its number (custody, settlement, supplier's invoice) */
  ref: string | null;
  shipment: {
    id: number;
    fileNo: string;
    hblNumber: string | null;
    mblNumber: string | null;
    certificateNo: string | null;
  } | null;
  party: string | null;
  amount: string;
  /** a transfer's bank charges: in the amount when the client's, else the company's */
  bankCharges?: string | null;
  chargesOnClient?: boolean | null;
  currency: 'EGP' | 'USD';
  /** the operation it belongs to, for its history («سجل الحركة») */
  doc: { kind: DocKind; id: number };
  /** null: recorded without it, written when the original comes */
  receiptNo: string | null;
  /** when it was recorded: the receipt is awaited since */
  since: Date;
  recordedBy: { id: number; name: string };
  /** who recorded it, the accounts manager and the CEO take it */
  canReceive: boolean;
}

type Row = Omit<PendingReceipt, 'recordedBy' | 'canReceive'> & {
  recordedById: number;
};

// its bills of lading and certificate are for the search only (not shown)
const SHIPMENT = {
  select: { id: true, fileNo: true, hblNumber: true, mblNumber: true, certificateNo: true },
} as const;

/** Sees and takes everyone's receipts: the accounts manager and the CEO. */
const managesAll = (actor: AuthUser) =>
  actor.role.isSystem ||
  actor.permissions.has('finance.approve') ||
  actor.permissions.has('finance.manager_approve');

/**
 * The original receipts not with the accountant yet: an operation paid before its
 * receipt came («الإيصال الأصلي معي» left off), on a shipping line transfer, a
 * custody's or a clearer's settlement line, a general expense, a visa receipt, a permit
 * copy or a transport supplier's invoice; until whoever recorded it (or the accounts
 * manager, the CEO) takes it.
 */
@Injectable()
export class PendingReceiptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Every awaited receipt (the shipment's only, or the recorder's only), oldest first. */
  async rows(
    db: Tx | PrismaService = this.prisma,
    only: { shipmentId?: number; recordedById?: number } = {},
  ): Promise<Row[]> {
    const { shipmentId, recordedById } = only;
    const pending = { receiptHeld: false } as const;
    const [items, expenses, cards, copies, claimItems] = await Promise.all([
      db.custodyItem.findMany({
        where: {
          ...pending,
          OR: [
            {
              custody: {
                cancelledAt: null,
                ...(shipmentId ? { shipmentId } : {}),
                ...(recordedById ? { createdById: recordedById } : {}),
              },
            },
            {
              settlement: {
                ...(shipmentId ? { shipmentId } : {}),
                ...(recordedById ? { createdById: recordedById } : {}),
              },
            },
          ],
        },
        select: {
          id: true,
          amount: true,
          receiptNo: true,
          expenseType: { select: { name: true } },
          custody: {
            select: {
              id: true,
              currency: true,
              custodyNo: true,
              directTransfer: true,
              holderType: true,
              bankCharges: true,
              chargesOnClient: true,
              createdById: true,
              createdAt: true,
              shipment: SHIPMENT,
              beneficiary: { select: { name: true } },
            },
          },
          settlement: {
            select: {
              id: true,
              settlementNo: true,
              createdById: true,
              createdAt: true,
              shipment: SHIPMENT,
              clearer: { select: { fullName: true } },
            },
          },
        },
      }),
      shipmentId
        ? []
        : db.generalExpense.findMany({
            where: {
              ...pending,
              // a cancelled expense waits for no receipt
              approvalStatus: { not: 'CANCELLED' },
              ...(recordedById ? { createdById: recordedById } : {}),
            },
            select: {
              id: true,
              amount: true,
              receiptNo: true,
              payee: true,
              currency: true,
              createdById: true,
              createdAt: true,
              expenseType: { select: { name: true } },
            },
          }),
      db.cardPayment.findMany({
        where: {
          ...pending,
          voidedAt: null,
          approvalStatus: { not: 'CANCELLED' },
          ...(shipmentId ? { shipmentId } : {}),
          ...(recordedById ? { createdById: recordedById } : {}),
        },
        select: {
          id: true,
          amount: true,
          commission: true,
          reference: true,
          createdById: true,
          createdAt: true,
          shipment: SHIPMENT,
          clearer: { select: { fullName: true } },
          expenseType: { select: { name: true } },
        },
      }),
      db.permitCopy.findMany({
        where: {
          ...pending,
          ...(shipmentId ? { shipmentId } : {}),
          ...(recordedById ? { createdById: recordedById } : {}),
        },
        select: {
          id: true,
          amount: true,
          reference: true,
          createdById: true,
          createdAt: true,
          shipment: SHIPMENT,
          clearer: { select: { fullName: true } },
        },
      }),
      db.transportClaimItem.findMany({
        where: {
          ...pending,
          claim: {
            ...(shipmentId ? { shipmentId } : {}),
            ...(recordedById ? { createdById: recordedById } : {}),
          },
        },
        select: {
          id: true,
          amount: true,
          receiptNo: true,
          item: { select: { name: true } },
          claim: {
            select: {
              id: true,
              invoiceNo: true,
              createdById: true,
              createdAt: true,
              shipment: SHIPMENT,
              supplier: { select: { name: true } },
            },
          },
        },
      }),
    ]);
    const rows: Row[] = [
      ...items.map((i): Row => {
        const c = i.custody;
        const s = i.settlement;
        return {
          kind: 'CUSTODY_ITEM',
          id: i.id,
          what: c?.directTransfer
            ? c.holderType === 'WAY_OUT'
              ? `معاملة دولاري · ${i.expenseType.name}`
              : directLabel(c.holderType)
            : s
              ? `تصفية الشحنة · ${i.expenseType.name}`
              : `تصفية عهدة · ${i.expenseType.name}`,
          ref: c?.custodyNo ?? s?.settlementNo ?? null,
          shipment: (c ?? s)!.shipment,
          party: c?.beneficiary?.name ?? s?.clearer.fullName ?? null,
          amount: i.amount.toFixed(2),
          ...(c?.directTransfer && c.bankCharges.gt(0)
            ? { bankCharges: c.bankCharges.toFixed(2), chargesOnClient: c.chargesOnClient }
            : {}),
          currency: c?.currency ?? 'EGP',
          doc: c
            ? { kind: 'CUSTODY', id: c.id }
            : { kind: 'SETTLEMENT', id: s!.id },
          receiptNo: i.receiptNo,
          since: (c ?? s)!.createdAt,
          recordedById: (c ?? s)!.createdById,
        };
      }),
      ...expenses.map((e): Row => ({
        kind: 'EXPENSE',
        id: e.id,
        what: `مصروف عمومي · ${e.expenseType.name}`,
        ref: null,
        shipment: null,
        party: e.payee,
        amount: e.amount.toFixed(2),
        currency: e.currency,
        doc: { kind: 'EXPENSE', id: e.id },
        receiptNo: e.receiptNo,
        since: e.createdAt,
        recordedById: e.createdById,
      })),
      ...cards.map((p): Row => ({
        kind: 'CARD_PAYMENT',
        id: p.id,
        what: `سداد بالفيزا · ${p.expenseType.name}`,
        ref: null,
        shipment: p.shipment,
        party: p.clearer.fullName,
        amount: p.amount.plus(p.commission).toFixed(2),
        currency: 'EGP',
        doc: { kind: 'CARD', id: p.id },
        receiptNo: p.reference,
        since: p.createdAt,
        recordedById: p.createdById,
      })),
      ...copies.map((n): Row => ({
        kind: 'PERMIT_COPY',
        id: n.id,
        what: 'نسخة سماح',
        ref: null,
        shipment: n.shipment,
        party: n.clearer.fullName,
        amount: n.amount.toFixed(2),
        currency: 'EGP',
        doc: { kind: 'PERMIT_COPY', id: n.id },
        receiptNo: n.reference,
        since: n.createdAt,
        recordedById: n.createdById,
      })),
      ...claimItems.map((i): Row => ({
        kind: 'TRANSPORT_ITEM',
        id: i.id,
        what: `فاتورة مورد نقل · ${i.item.name}`,
        ref: i.claim.invoiceNo,
        shipment: i.claim.shipment,
        party: i.claim.supplier.name,
        amount: i.amount.toFixed(2),
        currency: 'EGP',
        doc: { kind: 'TRANSPORT_CLAIM', id: i.claim.id },
        receiptNo: i.receiptNo,
        since: i.claim.createdAt,
        recordedById: i.claim.createdById,
      })),
    ];
    return rows.sort((a, b) => a.since.getTime() - b.since.getTime());
  }

  /** The awaited receipts this user sees: everyone's for the managers, their own for the rest. */
  async list(actor: AuthUser): Promise<PendingReceipt[]> {
    const all = managesAll(actor);
    const rows = await this.rows(
      this.prisma,
      all ? {} : { recordedById: actor.id },
    );
    const names = await this.names(rows.map((r) => r.recordedById));
    return rows.map(({ recordedById, ...r }) => ({
      ...r,
      recordedBy: { id: recordedById, name: names.get(recordedById) ?? '' },
      canReceive: all || recordedById === actor.id,
    }));
  }

  /** The original receipt came, with its number: it is held from now, by this user. */
  async receive(
    actor: AuthUser,
    kind: PendingKind,
    id: number,
    receiptNo: string,
    confirmed?: boolean,
  ) {
    const row = (await this.rows()).find((r) => r.kind === kind && r.id === id);
    if (!row) {
      if (!(await this.exists(kind, id)))
        throw new NotFoundException('العملية غير موجودة');
      throw new BadRequestException('استُلم هذا الإيصال من قبل');
    }
    if (!managesAll(actor) && row.recordedById !== actor.id)
      throw new ForbiddenException(
        'يستلم الإيصال من سجّل العملية، أو مدير الحسابات',
      );
    const no = receiptKey(receiptNo);
    if (!no) throw new BadRequestException('اكتب رقم الإيصال');
    const data = {
      receiptHeld: true,
      receiptHeldAt: new Date(),
      receiptHeldById: actor.id,
    };
    await this.prisma.$transaction(async (tx) => {
      // the number is used once in the whole system (this operation's own left out)
      if (kind !== 'EXPENSE') {
        const item =
          kind === 'CUSTODY_ITEM'
            ? await tx.custodyItem.findUniqueOrThrow({ where: { id } })
            : null;
        await assertReceiptsFree(
          tx,
          [no],
          kind === 'CUSTODY_ITEM'
            ? {
                custodyId: item!.custodyId ?? undefined,
                settlementId: item!.settlementId ?? undefined,
              }
            : kind === 'CARD_PAYMENT'
              ? { cardPaymentIds: [id] }
              : kind === 'PERMIT_COPY'
                ? { permitCopyId: id }
                : {
                    transportClaimId: (
                      await tx.transportClaimItem.findUniqueOrThrow({
                        where: { id },
                      })
                    ).claimId,
                  },
          row.shipment
            ? { shipmentId: row.shipment.id, confirmed }
            : undefined,
        );
      }
      const where = { id, receiptHeld: false };
      const done =
        kind === 'CUSTODY_ITEM'
          ? await tx.custodyItem.updateMany({
              where,
              data: {
                ...data,
                receiptNo: no,
                // a line recorded with no number takes the kind with it
                ...(row.receiptNo
                  ? {}
                  : { receiptKind: 'PAYMENT_RECEIPT' as const }),
              },
            })
          : kind === 'EXPENSE'
            ? await tx.generalExpense.updateMany({
                where,
                data: { ...data, receiptNo: no },
              })
            : kind === 'CARD_PAYMENT'
              ? await tx.cardPayment.updateMany({
                  where,
                  data: { ...data, reference: no },
                })
              : kind === 'PERMIT_COPY'
                ? await tx.permitCopy.updateMany({
                    where,
                    data: { ...data, reference: no },
                  })
                : await tx.transportClaimItem.updateMany({
                    where,
                    data: { ...data, receiptNo: no },
                  });
      if (!done.count)
        throw new BadRequestException('استُلم هذا الإيصال من قبل');
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: ENTITY[kind],
          entityId: id,
          before: { receiptHeld: false, receiptNo: row.receiptNo },
          after: { ...data, receiptNo: no },
        },
        tx,
      );
    });
    return { ok: true };
  }

  private async exists(kind: PendingKind, id: number) {
    const where = { where: { id }, select: { id: true } };
    const found =
      kind === 'CUSTODY_ITEM'
        ? await this.prisma.custodyItem.findUnique(where)
        : kind === 'EXPENSE'
          ? await this.prisma.generalExpense.findUnique(where)
          : kind === 'CARD_PAYMENT'
            ? await this.prisma.cardPayment.findUnique(where)
            : kind === 'PERMIT_COPY'
              ? await this.prisma.permitCopy.findUnique(where)
              : await this.prisma.transportClaimItem.findUnique(where);
    return !!found;
  }

  /** Users' names as they show: the employee's or clearer's, or the email's name part. */
  async names(ids: number[]) {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: {
        id: true,
        email: true,
        employee: { select: { fullName: true } },
        clearer: { select: { fullName: true } },
      },
    });
    return new Map(
      users.map((u) => [
        u.id,
        u.employee?.fullName ?? u.clearer?.fullName ?? u.email.split('@')[0],
      ]),
    );
  }
}

const ENTITY: Record<PendingKind, string> = {
  CUSTODY_ITEM: 'custody_item',
  EXPENSE: 'general_expense',
  CARD_PAYMENT: 'card_payment',
  PERMIT_COPY: 'permit_copy',
  TRANSPORT_ITEM: 'transport_claim_item',
};
