import { assertNotSpecial } from '../shipments/special-case';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import { claimDocument } from './document-version';
import {
  CardPaymentsQueryDto,
  CreateCardPaymentDto,
  UpdateCardPaymentDto,
} from './dto/card-payment.dto';
import { ClearerSettlementsService } from './clearer-settlements.service';
import { LedgerService } from './ledger.service';
import { decimal, formatAmount } from './money';
import { assertReceiptsFree, receiptHeld, receiptKey } from './receipts';
import { assertDayEditable, openDate } from './days';
import { DOCUMENT_INCLUDE } from './transfers.service';

const INCLUDE = {
  account: { select: { id: true, name: true, type: true, currency: true } },
  // a clearer's own debit card: paid from his money
  debitCard: {
    select: {
      id: true,
      name: true,
      accountNumber: true,
      clearer: { select: { id: true, fullName: true } },
    },
  },
  shipment: {
    select: {
      id: true,
      fileNo: true,
      certificateNo: true,
      client: { select: { id: true, name: true } },
    },
  },
  clearer: { select: { id: true, fullName: true } },
  expenseType: { select: { id: true, name: true } },
} as const;

/**
 * Shipment receipts paid with the visa card (أرضيات ...): no custody and no settling.
 * The card's balance goes down by the amount and its commission at once, and both are
 * on the shipment's actual expenses and its client statement (the commission its own
 * line) while the shipment account is open. Reviewed then approved like the rest.
 */
@Injectable()
export class CardPaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
    private readonly settlements: ClearerSettlementsService,
  ) {}

  /**
   * The clearers' own debit cards (their accounts kept as beneficiaries), each with its
   * owner's position: a receipt paid from one comes off what he holds of ours, or is
   * added to what we owe him.
   */
  async debitCards() {
    const cards = await this.prisma.beneficiary.findMany({
      where: {
        kind: 'CLEARER',
        debitCard: true,
        isActive: true,
        clearerId: { not: null },
      },
      select: {
        id: true,
        name: true,
        accountNumber: true,
        clearer: {
          select: { id: true, fullName: true, permitCopiesOnly: true },
        },
      },
      orderBy: { name: 'asc' },
    });
    return Promise.all(
      cards.map(async (c) => ({
        ...c,
        position: await this.settlements.position(this.prisma, c.clearer!.id),
      })),
    );
  }

  /** The items paid with the card. */
  items() {
    return this.prisma.expenseType.findMany({
      where: { scope: 'SHIPMENT', cardItem: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  /** A new item for the card, or an existing shipment item put on it. */
  async addItem(actor: AuthUser, name: string) {
    return this.prisma.$transaction(async (tx) => {
      const clean = name.replace(/\s+/g, ' ').trim();
      const item = await tx.expenseType.upsert({
        where: { scope_name: { scope: 'SHIPMENT', name: clean } },
        update: { cardItem: true },
        create: { scope: 'SHIPMENT', name: clean, cardItem: true },
        select: { id: true, name: true },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'card_item',
          entityId: item.id,
          after: item,
        },
        tx,
      );
      return item;
    });
  }

  /** Takes an item off the card's list (the payments already made keep it). */
  async removeItem(actor: AuthUser, id: number) {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.expenseType.findUnique({ where: { id } });
      if (!before?.cardItem)
        throw new NotFoundException('البند غير موجود في قائمة الفيزا');
      await tx.expenseType.update({ where: { id }, data: { cardItem: false } });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'card_item',
          entityId: id,
          before,
        },
        tx,
      );
    });
  }

  async list(q: CardPaymentsQueryDto) {
    const where: Prisma.CardPaymentWhereInput = {
      voidedAt: null,
      shipmentId: q.shipmentId,
      accountId: q.accountId,
      approvalStatus: q.status,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.cardPayment.findMany({
        where,
        include: INCLUDE,
        orderBy: { id: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.cardPayment.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async get(id: number) {
    const payment = await this.prisma.cardPayment.findUnique({
      where: { id },
      include: { ...INCLUDE, ...DOCUMENT_INCLUDE },
    });
    if (!payment) throw new NotFoundException('إيصال الفيزا غير موجود');
    return payment;
  }

  async create(actor: AuthUser, dto: CreateCardPaymentDto) {
    const id = await this.prisma.$transaction(async (tx) => {
      const source = await this.source(tx, dto.accountId, dto.debitCardId);
      const card = source.card;
      const shipment = await this.openShipment(tx, dto.shipmentId);
      const clearerId = dto.clearerId ?? shipment.clearerId;
      await this.assertClearer(tx, clearerId);
      await this.assertItem(tx, dto.expenseTypeId);
      // a clearer's card may pay a receipt on another clearer's shipment (its ledger says so)
      await assertReceiptsFree(
        tx,
        [dto.reference],
        {},
        { shipmentId: shipment.id, confirmed: dto.confirmReceiptElsewhere },
      );
      const total = decimal(dto.amount).plus(decimal(dto.commission ?? 0));
      if (card && card.balance.lessThan(total))
        throw new BadRequestException(
          `رصيد الكارت ${card.name} ${formatAmount(card.balance)} فقط، والإيصال ${formatAmount(total)}: اشحنه أولاً`,
        );
      const payment = await tx.cardPayment.create({
        data: {
          accountId: card?.id ?? null,
          debitCardId: source.debitCardId,
          shipmentId: shipment.id,
          clearerId,
          expenseTypeId: dto.expenseTypeId,
          amount: decimal(dto.amount),
          commission: decimal(dto.commission ?? 0),
          paymentDate: await openDate(tx, dto.paymentDate, 'تاريخ الصرف'),
          reference: dto.reference ? receiptKey(dto.reference) : null,
          ...receiptHeld(dto.receiptHeld, null, actor.id, !!dto.reference),
          notes: dto.notes,
          createdById: actor.id,
        },
      });
      await this.post(tx, payment, actor.id);
      await refreshSettlementCards(tx, payment.shipmentId);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'card_payment',
          entityId: payment.id,
          after: payment,
        },
        tx,
      );
      return payment.id;
    });
    return this.get(id);
  }

  async update(actor: AuthUser, id: number, dto: UpdateCardPaymentDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'CARD', id, dto.version);
      const before = await tx.cardPayment.findUniqueOrThrow({ where: { id } });
      if (before.voidedAt)
        throw new BadRequestException('تمت إزالة إيصال الفيزا هذا من التصفية');
      const { resetApproval } = assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.paymentDate);
      await this.openShipment(tx, before.shipmentId);
      // a receipt recorded on the wrong shipment or card is moved, not deleted and re-entered
      const shipmentId = dto.shipmentId ?? before.shipmentId;
      const moved = shipmentId !== before.shipmentId;
      const target = moved ? await this.openShipment(tx, shipmentId) : null;
      // moved to another card: the company's one, or a clearer's debit card
      const switched =
        dto.accountId !== undefined || dto.debitCardId !== undefined;
      const accountId = switched ? (dto.accountId ?? null) : before.accountId;
      const debitCardId = switched
        ? (dto.debitCardId ?? null)
        : before.debitCardId;
      const cardChanged =
        accountId !== before.accountId || debitCardId !== before.debitCardId;
      if (cardChanged)
        await this.source(tx, accountId ?? undefined, debitCardId ?? undefined);
      // the number is checked again when it, or the shipment it is on, changes
      if (dto.reference !== undefined || moved)
        await assertReceiptsFree(
          tx,
          [dto.reference === undefined ? before.reference : dto.reference],
          { cardPaymentIds: [id] },
          { shipmentId, confirmed: dto.confirmReceiptElsewhere },
        );
      if (dto.clearerId) await this.assertClearer(tx, dto.clearerId);
      if (dto.expenseTypeId) await this.assertItem(tx, dto.expenseTypeId);
      const amount =
        dto.amount !== undefined ? decimal(dto.amount) : before.amount;
      const commission =
        dto.commission !== undefined
          ? decimal(dto.commission)
          : before.commission;
      const paymentDate =
        dto.paymentDate !== undefined
          ? await openDate(tx, dto.paymentDate, 'تاريخ الصرف', actor)
          : before.paymentDate;
      const moneyChanged =
        cardChanged ||
        !amount.equals(before.amount) ||
        !commission.equals(before.commission) ||
        paymentDate.getTime() !== before.paymentDate.getTime();
      if (moneyChanged)
        await this.ledger.reverseDocument(tx, 'CARD_PAYMENT', id, actor.id);
      if (cardChanged && accountId) {
        // the receiving card pays it all: its balance after the old card got its money back
        const card = await tx.moneyAccount.findUniqueOrThrow({
          where: { id: accountId },
        });
        const total = amount.plus(commission);
        if (card.balance.lessThan(total))
          throw new BadRequestException(
            `رصيد الكارت ${card.name} ${formatAmount(card.balance)} فقط، والإيصال ${formatAmount(total)}: اشحنه أولاً`,
          );
      }
      if (moved) {
        // its lines on the old shipment's statement go with it, and it leaves that settlement
        await tx.$executeRaw`
          DELETE FROM "statement_exclusions" WHERE "source" IN ('CARD', 'CARD_FEE') AND "ref_id" = ${id}`;
        await tx.$executeRaw`
          DELETE FROM "statement_line_settings" WHERE "source" IN ('CARD', 'CARD_FEE') AND "ref_id" = ${id}`;
      }
      const after = await tx.cardPayment.update({
        where: { id },
        data: {
          accountId,
          debitCardId,
          shipmentId,
          ...(moved
            ? {
                settlementId: null,
                clearerId:
                  dto.clearerId ?? target!.clearerId ?? before.clearerId,
              }
            : { clearerId: dto.clearerId }),
          expenseTypeId: dto.expenseTypeId,
          amount,
          commission,
          paymentDate,
          reference:
            dto.reference === undefined
              ? undefined
              : dto.reference
                ? receiptKey(dto.reference)
                : null,
          ...receiptHeld(
            dto.receiptHeld,
            before,
            actor.id,
            !!(dto.reference === undefined ? before.reference : dto.reference),
          ),
          notes: dto.notes === undefined ? undefined : dto.notes,
          // moved to another shipment or card: reviewed again there, even an approved one
          ...(resetApproval || moved || cardChanged ? APPROVAL_RESET : {}),
        },
      });
      if (moneyChanged) await this.post(tx, after, actor.id);
      await refreshSettlementCards(tx, after.shipmentId);
      if (moved) await refreshSettlementCards(tx, before.shipmentId);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'card_payment',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** The shipment, while its account is open: once issued, its statement is frozen. */
  private async openShipment(tx: Tx, shipmentId: number) {
    await assertNotSpecial(tx, shipmentId, 'إيصالات فيزا');
    const shipment = await tx.shipment.findUnique({
      where: { id: shipmentId },
      select: {
        id: true,
        clearerId: true,
        account: { select: { status: true } },
      },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    if (shipment.account && shipment.account.status !== 'OPEN') {
      throw new BadRequestException(
        'حساب الشحنة مغلق (صدرت فواتيره): افتحه أولاً لتتمكن من التسجيل عليه',
      );
    }
    return shipment;
  }

  /** The card it was paid from: the company's visa card, or a clearer's own debit card. */
  private async source(tx: Tx, accountId?: number, debitCardId?: number) {
    if (!accountId === !debitCardId)
      throw new BadRequestException('اختر الفيزا التي تم الدفع منها');
    if (debitCardId) {
      const debit = await tx.beneficiary.findUnique({
        where: { id: debitCardId },
      });
      if (
        !debit ||
        debit.kind !== 'CLEARER' ||
        !debit.debitCard ||
        !debit.clearerId
      )
        throw new BadRequestException('اختر فيزا debit لمستخلص');
      if (!debit.isActive)
        throw new BadRequestException(`${debit.name} موقوفة`);
      return { card: null, debitCardId };
    }
    const card = await tx.moneyAccount.findUnique({ where: { id: accountId } });
    if (!card || card.type !== 'CARD')
      throw new BadRequestException('اختر الفيزا التي تم الدفع منها');
    if (!card.isActive) throw new BadRequestException(`${card.name} موقوفة`);
    return { card, debitCardId: null };
  }

  private async assertClearer(tx: Tx, id: number) {
    const clearer = await tx.clearer.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!clearer) throw new BadRequestException('المستخلص غير موجود');
  }

  private async assertItem(tx: Tx, id: number) {
    const item = await tx.expenseType.findUnique({ where: { id } });
    if (!item || item.scope !== 'SHIPMENT' || !item.cardItem)
      throw new BadRequestException('هذا البند ليس من بنود الفيزا');
  }

  /** One line out of the card: the amount and its commission (none: a clearer's debit card). */
  private async post(
    tx: Tx,
    p: {
      id: number;
      accountId: number | null;
      amount: Prisma.Decimal;
      commission: Prisma.Decimal;
      paymentDate: Date;
    },
    actorId: number,
  ) {
    if (!p.accountId) return;
    await this.ledger.post(tx, {
      accountId: p.accountId,
      direction: 'OUT',
      amount: p.amount.plus(p.commission),
      date: p.paymentDate,
      source: 'CARD_PAYMENT',
      documentId: p.id,
      actorId,
    });
  }
}

/** A closed custody settlement shows what the clearer's cards paid on its shipment: kept up to date. */
/** A settlement's visa total: its shipment's live receipts (not voided, not cancelled). */
export async function refreshSettlementCards(
  tx: Prisma.TransactionClient,
  shipmentId: number,
) {
  const payments = await tx.cardPayment.findMany({
    where: { shipmentId, voidedAt: null, approvalStatus: { not: 'CANCELLED' } },
    select: { amount: true, commission: true },
  });
  const cardTotal = payments.reduce(
    (t, p) => t.plus(p.amount).plus(p.commission),
    new Prisma.Decimal(0),
  );
  await tx.clearerSettlement.updateMany({
    where: { shipmentId },
    data: { cardTotal },
  });
}
