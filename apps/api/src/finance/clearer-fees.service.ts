import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Shipment } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import { claimDocument } from './document-version';
import {
  AdjustFeeDto,
  FeesQueryDto,
  PayFeeDto,
  UpdateFeeAdjustmentDto,
  UpdateFeePaymentDto,
} from './dto/custody.dto';
import { LedgerService } from './ledger.service';
import { FEE_RATE_PORTS } from './prices.service';
import { decimal, formatAmount, todayCairo } from './money';
import {
  assertMayRecordOn,
  bankPayment,
  postBankCharges,
} from './bank-payment';
import { payableBeneficiary } from './beneficiaries.service';
import { egpCashBox, egpPayingAccount } from './paying-account';
import { assertDayEditable, openDate } from './days';
import { DOCUMENT_INCLUDE } from './transfers.service';

const ZERO = new Prisma.Decimal(0);

type FeeShipment = Pick<
  Shipment,
  'direction' | 'mode' | 'loadType' | 'containersCount' | 'customsRegime'
>;

/** Containers that count for the fee: FCL sea shipments count each; the rest count one. */
export function feeContainers(s: FeeShipment): number {
  return s.mode === 'SEA' && s.loadType === 'FCL'
    ? Math.max(s.containersCount ?? 1, 1)
    : 1;
}

/**
 * فئة المستخلص for a shipment, as the settlement proposes it: sea imports through the
 * listed ports from the office price list (by regime), the rest from the clearer's own
 * prices; plus the extra-container price for every FCL container after the first.
 */
export async function defaultClearerFee(
  db: Tx | PrismaService,
  shipmentId: number,
) {
  const shipment = await db.shipment.findUniqueOrThrow({
    where: { id: shipmentId },
    include: { clearer: true, dischargePort: { select: { code: true } } },
  });
  const c = shipment.clearer;
  const fcl = shipment.mode === 'SEA' && shipment.loadType === 'FCL';
  const listed =
    shipment.direction === 'IMPORT' &&
    shipment.mode === 'SEA' &&
    FEE_RATE_PORTS.includes(shipment.dischargePort?.code ?? '');
  const rate = listed
    ? await db.clearerFeeRate.findUnique({
        where: { regime: shipment.customsRegime ?? 'FINAL' },
      })
    : null;
  const base = rate
    ? rate.firstContainer
    : shipment.direction === 'EXPORT'
      ? c.exportBase
      : shipment.customsRegime === 'TEMPORARY'
        ? c.importTemporaryBase
        : c.importFinalBase;
  const extraRate = !fcl
    ? ZERO
    : rate
      ? rate.extraContainer
      : shipment.direction === 'EXPORT'
        ? c.exportExtraContainer
        : c.importExtraContainer;
  const containers = feeContainers(shipment);
  return {
    amount: new Prisma.Decimal(base).plus(
      new Prisma.Decimal(extraRate).times(containers - 1),
    ),
    base: new Prisma.Decimal(base),
    extraRate: new Prisma.Decimal(extraRate),
    containers,
  };
}

/**
 * The clearer's fee (spec section 13): the base for the shipment type and regime, plus
 * the extra-container price for every FCL container after the first.
 */
@Injectable()
export class ClearerFeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Computes the shipment's fee once, with the first settlement of its clearer's
   * custody; later settlements find it there. Prices are stored as they are now.
   */
  async computeOnce(
    tx: Tx,
    shipmentId: number,
    custodyId: number,
    actorId: number,
  ) {
    const existing = await tx.clearerFee.findUnique({ where: { shipmentId } });
    if (existing) return existing;
    const shipment = await tx.shipment.findUniqueOrThrow({
      where: { id: shipmentId },
      include: { clearer: true, dischargePort: { select: { code: true } } },
    });
    const c = shipment.clearer;
    const fcl = shipment.mode === 'SEA' && shipment.loadType === 'FCL';
    // sea imports through Alexandria / El Dekheila: the office price list, by regime;
    // everything else: the clearer's own prices
    const listed =
      shipment.direction === 'IMPORT' &&
      shipment.mode === 'SEA' &&
      FEE_RATE_PORTS.includes(shipment.dischargePort?.code ?? '');
    const rate = listed
      ? await tx.clearerFeeRate.findUnique({
          where: { regime: shipment.customsRegime ?? 'FINAL' },
        })
      : null;
    const base = rate
      ? rate.firstContainer
      : shipment.direction === 'EXPORT'
        ? c.exportBase
        : shipment.customsRegime === 'TEMPORARY'
          ? c.importTemporaryBase
          : c.importFinalBase;
    const extraRate = !fcl
      ? ZERO
      : rate
        ? rate.extraContainer
        : shipment.direction === 'EXPORT'
          ? c.exportExtraContainer
          : c.importExtraContainer;
    const containersCount = feeContainers(shipment);
    const amount = new Prisma.Decimal(base).plus(
      new Prisma.Decimal(extraRate).times(containersCount - 1),
    );
    const fee = await tx.clearerFee.create({
      data: {
        shipmentId,
        clearerId: c.id,
        custodyId,
        base,
        extraRate,
        containersCount,
        amount,
        computedById: actorId,
      },
    });
    await this.audit.log(
      {
        userId: actorId,
        action: 'CREATE',
        entity: 'clearer_fee',
        entityId: fee.id,
        after: fee,
      },
      tx,
    );
    return fee;
  }

  /**
   * Called by the shipment edit, in its transaction: the clearer cannot change once
   * the fee is computed, and a new containers count adjusts the fee by
   * (new − old) × the extra-container price it was computed with.
   */
  async onShipmentEdited(
    tx: Tx,
    actor: AuthUser,
    before: FeeShipment & { id: number; clearerId: number },
    after: FeeShipment & { clearerId: number },
  ) {
    const fee = await tx.clearerFee.findUnique({
      where: { shipmentId: before.id },
    });
    if (!fee) return;
    if (after.clearerId !== before.clearerId) {
      throw new BadRequestException(
        'حُسبت أتعاب المستخلص على هذه الشحنة، لذا لا يمكن تغيير مستخلص الشحنة. أي تصحيح يتم بتسوية من المدير التنفيذي',
      );
    }
    const from = fee.containersCount;
    const to = feeContainers(after);
    if (from === to) return;
    await tx.clearerFee.update({
      where: { id: fee.id },
      data: {
        containersCount: to,
        amount: fee.base.plus(fee.extraRate.times(to - 1)),
      },
    });
    const amount = fee.extraRate.times(to - from);
    if (amount.isZero()) return;
    const adjustment = await tx.clearerFeeAdjustment.create({
      data: {
        feeId: fee.id,
        amount,
        reason: 'CONTAINERS_CHANGED',
        containersFrom: from,
        containersTo: to,
        adjustmentDate: todayCairo(),
        createdById: actor.id,
      },
    });
    await this.allocateKept(tx, fee.clearerId);
    await this.audit.log(
      {
        userId: actor.id,
        action: 'CREATE',
        entity: 'clearer_fee_adjustment',
        entityId: adjustment.id,
        after: adjustment,
      },
      tx,
    );
  }

  /**
   * What the clearer kept of his custodies comes off his fees, worked out again from
   * scratch: each kept amount, oldest first, goes to its own shipment's fee, then to
   * his other fees in order (the next shipments), never above what is left to pay on
   * a fee. What finds no fee yet waits on his statement for his next fee.
   */
  async allocateKept(tx: Tx, clearerId: number) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(7104, ${clearerId}::int)`;
    await tx.clearerFeeOffset.deleteMany({ where: { fee: { clearerId } } });
    const kept = await tx.custody.findMany({
      where: {
        clearerId,
        holderType: 'CLEARER',
        status: 'SETTLED',
        keptAmount: { gt: 0 },
      },
      select: { id: true, shipmentId: true, keptAmount: true },
      orderBy: [{ settlementDate: 'asc' }, { id: 'asc' }],
    });
    if (!kept.length) return;
    const fees = await tx.clearerFee.findMany({
      where: { clearerId },
      include: {
        adjustments: true,
        payments: { where: { approvalStatus: { not: 'CANCELLED' } } },
      },
      orderBy: { id: 'asc' },
    });
    // what is still open on each fee before any offset
    const open = new Map(
      fees.map((f) => {
        const fromContainers = f.adjustments
          .filter((a) => a.reason === 'CONTAINERS_CHANGED')
          .reduce((s, a) => s.plus(a.amount), ZERO);
        const total = f.amount
          .minus(fromContainers)
          .plus(f.adjustments.reduce((s, a) => s.plus(a.amount), ZERO));
        const paid = f.payments.reduce((s, p) => s.plus(p.amount), ZERO);
        const left = total.minus(paid);
        return [f.id, left.isNegative() ? ZERO : left];
      }),
    );
    for (const c of kept) {
      let rest = c.keptAmount;
      const own = fees.filter((f) => f.shipmentId === c.shipmentId);
      const others = fees.filter((f) => f.shipmentId !== c.shipmentId);
      for (const fee of [...own, ...others]) {
        if (!rest.greaterThan(0)) break;
        const room = open.get(fee.id)!;
        if (!room.greaterThan(0)) continue;
        const amount = Prisma.Decimal.min(room, rest);
        await tx.clearerFeeOffset.create({
          data: { feeId: fee.id, custodyId: c.id, amount },
        });
        open.set(fee.id, room.minus(amount));
        rest = rest.minus(amount);
      }
    }
  }

  /** A fee with what was adjusted, paid and taken off it, and what is left to pay. */
  private async summary(db: Tx | PrismaService, feeId: number) {
    const fee = await db.clearerFee.findUnique({
      where: { id: feeId },
      include: {
        clearer: { select: { id: true, fullName: true } },
        shipment: {
          select: {
            id: true,
            fileNo: true,
            direction: true,
            mode: true,
            loadType: true,
            customsRegime: true,
          },
        },
        custody: { select: { id: true, custodyNo: true } },
        offsets: {
          orderBy: { id: 'asc' },
          include: {
            custody: {
              select: {
                id: true,
                custodyNo: true,
                shipment: { select: { fileNo: true } },
              },
            },
          },
        },
        adjustments: {
          orderBy: { id: 'asc' },
          include: { createdBy: { select: { id: true, email: true } } },
        },
        payments: {
          where: { approvalStatus: { not: 'CANCELLED' } },
          orderBy: { id: 'asc' },
          include: {
            createdBy: { select: { id: true, email: true } },
            account: { select: { id: true, name: true, type: true } },
            beneficiary: {
              select: {
                id: true,
                name: true,
                bankName: true,
                accountNumber: true,
              },
            },
          },
        },
      },
    });
    if (!fee) throw new NotFoundException('الأتعاب غير موجودة');
    // the fee row holds the current containers count; the original amount is base + rate × (first count − 1)
    const adjusted = fee.adjustments.reduce((s, a) => s.plus(a.amount), ZERO);
    const original = fee.amount.minus(
      fee.adjustments
        .filter((a) => a.reason === 'CONTAINERS_CHANGED')
        .reduce((s, a) => s.plus(a.amount), ZERO),
    );
    const total = original.plus(adjusted);
    const paid = fee.payments.reduce((s, p) => s.plus(p.amount), ZERO);
    // what the clearer kept of his custodies, taken off this fee
    const offset = fee.offsets.reduce((s, o) => s.plus(o.amount), ZERO);
    return {
      ...fee,
      original,
      total,
      paid,
      offset,
      remaining: total.minus(paid).minus(offset),
      // paid once, in full: PAID from the moment the payment is recorded
      status:
        fee.payments.length > 0 ||
        !total.minus(paid).minus(offset).greaterThan(0)
          ? ('PAID' as const)
          : ('UNPAID' as const),
    };
  }

  get(feeId: number) {
    return this.summary(this.prisma, feeId);
  }

  async list(q: FeesQueryDto) {
    const where: Prisma.ClearerFeeWhereInput = {
      clearerId: q.clearerId,
      shipmentId: q.shipmentId,
      // not paid yet: no payment recorded (the remaining is checked below)
      ...(q.unpaid
        ? { payments: { none: { approvalStatus: { not: 'CANCELLED' } } } }
        : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.clearerFee.findMany({
        where,
        select: { id: true },
        orderBy: { id: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.clearerFee.count({ where }),
    ]);
    const all = await Promise.all(
      rows.map((r) => this.summary(this.prisma, r.id)),
    );
    const items = q.unpaid
      ? all.filter((f) => f.remaining.greaterThan(0))
      : all;
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  // ───── payments (installments, from the EGP cash box) ─────

  async getPayment(id: number) {
    const payment = await this.prisma.clearerFeePayment.findUnique({
      where: { id },
      include: {
        clearer: { select: { id: true, fullName: true } },
        fee: {
          select: {
            id: true,
            clearer: { select: { id: true, fullName: true } },
            shipment: { select: { id: true, fileNo: true } },
          },
        },
        account: {
          select: { id: true, name: true, type: true, currency: true },
        },
        beneficiary: {
          select: { id: true, name: true, bankName: true, accountNumber: true },
        },
        ...DOCUMENT_INCLUDE,
      },
    });
    if (!payment) throw new NotFoundException('صرف الأتعاب غير موجود');
    return payment;
  }

  /** سداد للمستخلص: any sum, on his account (his balance goes down by it). */
  async pay(
    actor: AuthUser,
    dto: PayFeeDto,
    opts: { cardLine?: boolean } = {},
  ) {
    const id = await this.prisma.$transaction(async (tx) => {
      const clearer = await tx.clearer.findFirst({
        where: { id: dto.clearerId, deletedAt: null },
      });
      if (!clearer) throw new BadRequestException('المستخلص غير موجود');
      // a custody goes to a permit-copy clearer only: his copies come off it
      if (dto.kind === 'CUSTODY' && !clearer.permitCopiesOnly)
        throw new BadRequestException(
          'عهدة نسخ السماح لمستخلص نسخ السماح فقط؛ عهد المستخلص العادي تُصرف على الشحنة',
        );
      const amount = decimal(dto.amount);
      // cash from the EGP box, or a transfer from an EGP bank into the clearer's own account
      const box = dto.accountId
        ? await egpPayingAccount(tx, dto.accountId, opts)
        : await egpCashBox(tx);
      if (box.type === 'BANK') {
        if (!dto.beneficiaryId)
          throw new BadRequestException('اختر حساب المستخلص الذي ستحوّل إليه');
        await payableBeneficiary(tx, dto.beneficiaryId, clearer.id);
      } else if (dto.beneficiaryId) {
        throw new BadRequestException('حساب المستخلص للتحويل البنكي فقط');
      }
      assertMayRecordOn(actor, box, 'finance.fees.pay');
      const bank = bankPayment(box, {
        paymentMethod: dto.paymentMethod,
        bankCharges: dto.bankCharges,
        reference: dto.transferRef,
      });
      const payment = await tx.clearerFeePayment.create({
        data: {
          kind: dto.kind ?? 'PAYMENT',
          clearerId: clearer.id,
          amount,
          accountId: box.id,
          beneficiaryId: dto.beneficiaryId ?? null,
          transferRef: bank.reference,
          paymentMethod: bank.paymentMethod,
          bankCharges: bank.bankCharges,
          paymentDate: await openDate(tx, dto.paymentDate, 'تاريخ السداد'),
          notes: dto.notes,
          createdById: actor.id,
        },
      });
      await this.postPayment(tx, payment, actor.id, opts.cardLine);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'clearer_payment',
          entityId: payment.id,
          after: payment,
        },
        tx,
      );
      return payment.id;
    });
    return this.getPayment(id);
  }

  async updatePayment(actor: AuthUser, id: number, dto: UpdateFeePaymentDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'FEE_PAYMENT', id, dto.version);
      const before = await tx.clearerFeePayment.findUniqueOrThrow({
        where: { id },
      });
      const { resetApproval } = assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.paymentDate);
      const amount =
        dto.amount !== undefined ? decimal(dto.amount) : before.amount;
      const paymentDate =
        dto.paymentDate !== undefined
          ? await openDate(tx, dto.paymentDate, 'تاريخ الصرف', actor)
          : before.paymentDate;
      // a correction of the account it was paid from, and of the clearer's account paid
      const accountMoves =
        dto.accountId !== undefined && dto.accountId !== before.accountId;
      const account = accountMoves
        ? await egpPayingAccount(tx, dto.accountId!)
        : await tx.moneyAccount.findUniqueOrThrow({
            where: { id: before.accountId },
          });
      if (accountMoves) assertMayRecordOn(actor, account, 'finance.fees.pay');
      const beneficiaryId =
        account.type !== 'BANK'
          ? null
          : (dto.beneficiaryId ?? before.beneficiaryId);
      if (account.type === 'BANK') {
        if (!beneficiaryId)
          throw new BadRequestException('اختر حساب المستخلص الذي حُوِّل إليه');
        if (beneficiaryId !== before.beneficiaryId)
          await payableBeneficiary(tx, beneficiaryId, before.clearerId);
      }
      const bank = bankPayment(
        account,
        accountMoves && account.type !== 'BANK'
          ? {
              paymentMethod: dto.paymentMethod,
              bankCharges: dto.bankCharges,
              reference: dto.transferRef,
            }
          : {
              paymentMethod:
                dto.paymentMethod !== undefined
                  ? dto.paymentMethod
                  : before.paymentMethod,
              bankCharges:
                dto.bankCharges !== undefined
                  ? dto.bankCharges
                  : before.bankCharges,
              reference:
                dto.transferRef !== undefined
                  ? dto.transferRef
                  : before.transferRef,
            },
      );
      const moneyChanged =
        accountMoves ||
        !amount.equals(before.amount) ||
        !bank.bankCharges.equals(before.bankCharges) ||
        paymentDate.getTime() !== before.paymentDate.getTime();
      if (moneyChanged)
        await this.ledger.reverseDocument(tx, 'FEE_PAYMENT', id, actor.id);
      const after = await tx.clearerFeePayment.update({
        where: { id },
        data: {
          amount,
          paymentDate,
          accountId: account.id,
          beneficiaryId,
          transferRef: bank.reference,
          paymentMethod: bank.paymentMethod,
          bankCharges: bank.bankCharges,
          notes: dto.notes === undefined ? undefined : dto.notes,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (moneyChanged) await this.postPayment(tx, after, actor.id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'clearer_fee_payment',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.getPayment(id);
  }

  // ───── CEO adjustments ─────

  async adjust(actor: AuthUser, dto: AdjustFeeDto) {
    await this.prisma.$transaction(async (tx) => {
      await this.lockFee(tx, dto.feeId);
      const fee = await this.summary(tx, dto.feeId);
      const amount = decimal(dto.amount);
      if (fee.total.plus(amount).lessThan(fee.paid)) {
        throw new BadRequestException(
          `ستجعل التسوية الأتعاب أقل مما صُرف بالفعل (${formatAmount(fee.paid)} ج)`,
        );
      }
      const adjustment = await tx.clearerFeeAdjustment.create({
        data: {
          feeId: fee.id,
          amount,
          reason: 'CEO_OVERRIDE',
          notes: dto.notes,
          adjustmentDate: todayCairo(),
          createdById: actor.id,
        },
      });
      // a smaller fee may leave less room for what the clearer kept
      await this.allocateKept(tx, fee.clearerId);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'clearer_fee_adjustment',
          entityId: adjustment.id,
          after: adjustment,
        },
        tx,
      );
    });
    return this.get(dto.feeId);
  }

  /** The CEO corrects an adjustment while it waits or after it was rejected: it goes back to review. */
  async updateAdjustment(
    actor: AuthUser,
    id: number,
    dto: UpdateFeeAdjustmentDto,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'FEE_ADJUSTMENT', id, dto.version);
      const before = await tx.clearerFeeAdjustment.findUniqueOrThrow({
        where: { id },
      });
      if (before.reason !== 'CEO_OVERRIDE')
        throw new BadRequestException(
          'تسوية الحاويات تتبع عدد حاويات الشحنة: عدّل العدد من بيانات الشحنة',
        );
      const { resetApproval } = assertCanEdit(actor, before);
      await this.lockFee(tx, before.feeId);
      const amount =
        dto.amount !== undefined ? decimal(dto.amount) : before.amount;
      const fee = await this.summary(tx, before.feeId);
      if (fee.total.minus(before.amount).plus(amount).lessThan(fee.paid))
        throw new BadRequestException(
          `ستجعل التسوية الأتعاب أقل مما صُرف بالفعل (${formatAmount(fee.paid)} ج)`,
        );
      const after = await tx.clearerFeeAdjustment.update({
        where: { id },
        data: {
          amount,
          notes: dto.notes,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      await this.allocateKept(tx, fee.clearerId);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'clearer_fee_adjustment',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.getAdjustment(id);
  }

  async getAdjustment(id: number) {
    const adjustment = await this.prisma.clearerFeeAdjustment.findUnique({
      where: { id },
      include: {
        fee: {
          select: {
            id: true,
            clearer: { select: { id: true, fullName: true } },
            shipment: { select: { id: true, fileNo: true } },
          },
        },
        ...DOCUMENT_INCLUDE,
      },
    });
    if (!adjustment) throw new NotFoundException('التسوية غير موجودة');
    return adjustment;
  }

  private async lockFee(tx: Tx, id: number) {
    const [row] = await tx.$queryRaw<{ id: number }[]>`
      SELECT "id" FROM "clearer_fees" WHERE "id" = ${id} FOR UPDATE`;
    if (!row) throw new NotFoundException('الأتعاب غير موجودة');
  }

  /** The payment's line, and the bank's charges as a second line on the same account. */
  private async postPayment(
    tx: Tx,
    p: {
      id: number;
      accountId: number;
      amount: Prisma.Decimal;
      bankCharges: Prisma.Decimal;
      paymentDate: Date;
    },
    actorId: number,
    cardLine?: boolean,
  ) {
    const line = {
      accountId: p.accountId,
      date: p.paymentDate,
      source: 'FEE_PAYMENT' as const,
      documentId: p.id,
      actorId,
    };
    const of = await this.ledger.post(tx, {
      ...line,
      direction: 'OUT',
      amount: p.amount,
      // a card's line with no receipt put on its clearer
      cardLine,
    });
    await postBankCharges(this.ledger, tx, {
      ...line,
      charges: p.bankCharges,
      of,
    });
  }
}
