import { askIfDuplicate } from './duplicates';
import { assertDayEditable, openDate } from './days';
import {
  assertMayRecordOn,
  bankPayment,
  postBankCharges,
} from './bank-payment';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BankPaymentMethod, MoneyAccount, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, isTopManager } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import {
  CreateTransferDto,
  MovementsQueryDto,
  UpdateTransferDto,
} from './dto/movement.dto';
import { LedgerService } from './ledger.service';
import { decimal } from './money';

const ACCOUNT = {
  select: { id: true, name: true, type: true, currency: true },
} as const;
/** who: the employee's (or clearer's) name with the login */
const USER = {
  select: {
    id: true,
    email: true,
    employee: { select: { fullName: true } },
    clearer: { select: { fullName: true } },
  },
} as const;

export const DOCUMENT_INCLUDE = {
  createdBy: USER,
  reviewedBy: USER,
  managerBy: USER,
  approvedBy: USER,
  rejectedBy: USER,
} as const;

interface TransferFields {
  fromAccountId: number;
  toAccountId: number;
  amount: Prisma.Decimal;
  chequeNo: string | null;
  transferDate: Date;
  paymentMethod: BankPaymentMethod | null;
  bankCharges: Prisma.Decimal;
}

/** Deposits (cash → bank), cheque withdrawals (bank → cash) and bank → bank. */
@Injectable()
export class TransfersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
  ) {}

  list(q: MovementsQueryDto) {
    const where: Prisma.TransferWhereInput = {
      approvalStatus: q.status,
      transferDate: { gte: q.from, lte: q.to },
      ...(q.accountId
        ? { OR: [{ fromAccountId: q.accountId }, { toAccountId: q.accountId }] }
        : {}),
    };
    return this.prisma
      .$transaction([
        this.prisma.transfer.findMany({
          where,
          include: {
            fromAccount: ACCOUNT,
            toAccount: ACCOUNT,
            createdBy: USER,
          },
          orderBy: { id: 'desc' },
          skip: (q.page - 1) * q.pageSize,
          take: q.pageSize,
        }),
        this.prisma.transfer.count({ where }),
      ])
      .then(([items, total]) => ({
        items,
        total,
        page: q.page,
        pageSize: q.pageSize,
      }));
  }

  async get(id: number) {
    const transfer = await this.prisma.transfer.findUnique({
      where: { id },
      include: {
        fromAccount: ACCOUNT,
        toAccount: ACCOUNT,
        ...DOCUMENT_INCLUDE,
      },
    });
    if (!transfer) throw new NotFoundException('التحويل غير موجود');
    return transfer;
  }

  async create(actor: AuthUser, dto: CreateTransferDto) {
    const id = await this.prisma.$transaction(async (tx) => {
      const draft = {
        fromAccountId: dto.fromAccountId,
        toAccountId: dto.toAccountId,
        amount: decimal(dto.amount),
        transferDate: await openDate(tx, dto.transferDate, 'تاريخ التحويل'),
      };
      const { currency, fields } = await this.check(tx, draft, dto, actor);
      await this.assertCardCap(tx, fields, actor, dto.confirmOverMax);
      // the same amount between the same two accounts on the same day: asked
      const twin = await tx.transfer.findFirst({
        where: {
          fromAccountId: draft.fromAccountId,
          toAccountId: draft.toAccountId,
          amount: draft.amount,
          transferDate: draft.transferDate,
          approvalStatus: { not: 'CANCELLED' },
        },
        select: { id: true },
      });
      askIfDuplicate(
        twin
          ? `تحويل #${twin.id} بنفس المبلغ بين نفس الحسابين مسجّل في نفس اليوم`
          : null,
        dto.confirmDuplicate,
      );
      const transfer = await tx.transfer.create({
        data: { ...fields, currency, notes: dto.notes, createdById: actor.id },
      });
      await this.post(tx, transfer.id, fields, actor.id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'transfer',
          entityId: transfer.id,
          after: transfer,
        },
        tx,
      );
      return transfer.id;
    });
    return this.get(id);
  }

  async update(actor: AuthUser, id: number, dto: UpdateTransferDto) {
    await this.prisma.$transaction(async (tx) => {
      // the version claim locks the row first, so what is read below cannot change under us
      if (!(await tx.transfer.count({ where: { id } }))) {
        throw new NotFoundException('التحويل غير موجود');
      }
      await this.claim(tx, id, dto.version);
      const before = await tx.transfer.findUniqueOrThrow({ where: { id } });
      const { resetApproval } = assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.transferDate);

      const draft = {
        fromAccountId: dto.fromAccountId ?? before.fromAccountId,
        toAccountId: dto.toAccountId ?? before.toAccountId,
        amount: dto.amount !== undefined ? decimal(dto.amount) : before.amount,
        transferDate:
          dto.transferDate !== undefined
            ? await openDate(tx, dto.transferDate, 'تاريخ التحويل', actor)
            : before.transferDate,
      };
      const { currency, fields } = await this.check(tx, draft, {
        chequeNo: dto.chequeNo === undefined ? before.chequeNo : dto.chequeNo,
        paymentMethod:
          dto.paymentMethod !== undefined
            ? dto.paymentMethod
            : before.paymentMethod,
        bankCharges:
          dto.bankCharges !== undefined
            ? dto.bankCharges
            : before.bankCharges.toNumber(),
      });
      await this.assertCardCap(tx, fields, actor, dto.confirmOverMax, before);
      const moneyChanged =
        fields.fromAccountId !== before.fromAccountId ||
        fields.toAccountId !== before.toAccountId ||
        !fields.amount.equals(before.amount) ||
        !fields.bankCharges.equals(before.bankCharges) ||
        fields.transferDate.getTime() !== before.transferDate.getTime();

      if (moneyChanged) {
        // the old lines are reversed and the corrected ones posted, both in this transaction
        await this.ledger.reverseDocument(tx, 'TRANSFER', id, actor.id);
      }
      const after = await tx.transfer.update({
        where: { id },
        data: {
          ...fields,
          currency,
          notes: dto.notes === undefined ? undefined : dto.notes,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (moneyChanged) await this.post(tx, id, fields, actor.id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'transfer',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /**
   * Both accounts exist, are active, differ and share one currency. Out of a bank: by
   * transfer or cheque with its number, and the bank's charges. A new transfer out of
   * a cash box is the treasury manager's; out of a bank, the accountant's too.
   */
  private async check(
    tx: Tx,
    f: Omit<TransferFields, 'chequeNo' | 'paymentMethod' | 'bankCharges'>,
    pay: {
      chequeNo?: string | null;
      paymentMethod?: BankPaymentMethod | null;
      bankCharges?: number;
    },
    creator?: AuthUser,
  ): Promise<{ currency: MoneyAccount['currency']; fields: TransferFields }> {
    if (f.fromAccountId === f.toAccountId) {
      throw new BadRequestException('يجب أن يكون التحويل بين حسابين مختلفين');
    }
    const accounts = await tx.moneyAccount.findMany({
      where: { id: { in: [f.fromAccountId, f.toAccountId] } },
    });
    const from = accounts.find((a) => a.id === f.fromAccountId);
    const to = accounts.find((a) => a.id === f.toAccountId);
    if (!from || !to)
      throw new BadRequestException('الخزنة أو الحساب غير موجود');
    const stopped = [from, to].find((a) => !a.isActive);
    if (stopped) throw new BadRequestException(`${stopped.name} موقوف`);
    if (from.currency !== to.currency) {
      throw new BadRequestException(
        'لا يوجد تغيير عملة: يجب أن يكون التحويل بين حسابين بنفس العملة',
      );
    }
    if (creator) assertMayRecordOn(creator, from, 'finance.movements.create');
    const bank = bankPayment(from, {
      paymentMethod: pay.paymentMethod,
      bankCharges: pay.bankCharges,
      reference: pay.chequeNo,
    });
    return {
      currency: from.currency,
      fields: {
        ...f,
        chequeNo: bank.reference,
        paymentMethod: bank.paymentMethod,
        bankCharges: bank.bankCharges,
      },
    };
  }

  /**
   * A visa card's cap: funded above it, refused; the CEO may confirm (the
   * screen asks). An edit counts only what it adds to the same card.
   */
  private async assertCardCap(
    tx: Tx,
    f: { toAccountId: number; amount: Prisma.Decimal },
    actor: AuthUser,
    confirmed?: boolean,
    before?: { toAccountId: number; amount: Prisma.Decimal },
  ) {
    const card = await tx.moneyAccount.findUniqueOrThrow({
      where: { id: f.toAccountId },
      select: { type: true, name: true, balance: true, maxBalance: true },
    });
    if (card.type !== 'CARD' || !card.maxBalance) return;
    const counted =
      before && before.toAccountId === f.toAccountId
        ? before.amount
        : new Prisma.Decimal(0);
    const now = card.balance.minus(counted);
    const after = now.plus(f.amount);
    if (after.lessThanOrEqualTo(card.maxBalance)) return;
    const room = Prisma.Decimal.max(0, card.maxBalance.minus(now));
    const message = `الرصيد بعد التغذية ${after.toFixed(2)} ج أكبر من الحد الأقصى لـ«${card.name}» (${card.maxBalance.toFixed(2)} ج). أقصى تغذية مسموحة: ${room.toFixed(2)} ج`;
    // only the top management (the CEO) may fund above the cap
    if (!isTopManager(actor)) throw new BadRequestException(message);
    if (!confirmed)
      throw new ConflictException({
        code: 'CARD_OVER_MAX',
        message: `${message}. أكّد التغذية فوق الحد`,
      });
  }

  /**
   * A lost card's balance moved to the card that replaces it (the same holder's, the same
   * currency): a transfer out of the stopped card, through the approvals like any other.
   */
  async fromLostCard(
    actor: AuthUser,
    fromId: number,
    toId: number,
    date?: Date,
  ) {
    const id = await this.prisma.$transaction(async (tx) => {
      const [from, to] = await Promise.all([
        tx.moneyAccount.findUnique({ where: { id: fromId } }),
        tx.moneyAccount.findUnique({ where: { id: toId } }),
      ]);
      if (!from || from.type !== 'CARD' || !from.lostAt)
        throw new BadRequestException('الفيزا ليست مُبلَّغاً عن فقدها');
      if (!to || to.type !== 'CARD' || !to.isActive || to.id === from.id)
        throw new BadRequestException('اختر فيزا جديدة مفعّلة');
      if (to.currency !== from.currency)
        throw new BadRequestException('الفيزا الجديدة بعملة القديمة نفسها');
      if (
        (from.holderClearerId ?? null) !== (to.holderClearerId ?? null) ||
        (from.holderEmployeeId ?? null) !== (to.holderEmployeeId ?? null)
      )
        throw new BadRequestException(
          'الفيزا الجديدة لحامل الفيزا القديمة نفسه',
        );
      assertMayRecordOn(actor, to, 'finance.movements.create');
      await tx.moneyAccount.update({
        where: { id: from.id },
        data: { replacedById: to.id },
      });
      if (!from.balance.greaterThan(0)) return null;
      const fields: TransferFields = {
        fromAccountId: from.id,
        toAccountId: to.id,
        amount: from.balance,
        transferDate: await openDate(tx, date, 'تاريخ التحويل'),
        chequeNo: null,
        paymentMethod: null,
        bankCharges: new Prisma.Decimal(0),
      };
      const transfer = await tx.transfer.create({
        data: {
          ...fields,
          currency: from.currency,
          notes: `نقل رصيد «${from.name}» المفقودة إلى «${to.name}»`,
          createdById: actor.id,
        },
      });
      await this.post(tx, transfer.id, fields, actor.id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'transfer',
          entityId: transfer.id,
          after: transfer,
        },
        tx,
      );
      return transfer.id;
    });
    return id === null ? null : this.get(id);
  }

  private async post(tx: Tx, id: number, f: TransferFields, actorId: number) {
    await this.ledger.lock(tx, [f.fromAccountId, f.toAccountId]);
    const line = {
      amount: f.amount,
      date: f.transferDate,
      source: 'TRANSFER' as const,
      documentId: id,
      actorId,
    };
    const of = await this.ledger.post(tx, {
      ...line,
      accountId: f.fromAccountId,
      direction: 'OUT',
    });
    await this.ledger.post(tx, {
      ...line,
      accountId: f.toAccountId,
      direction: 'IN',
    });
    await postBankCharges(this.ledger, tx, {
      ...line,
      accountId: f.fromAccountId,
      charges: f.bankCharges,
      of,
    });
  }

  private async claim(tx: Tx, id: number, version: number) {
    const { count } = await tx.transfer.updateMany({
      where: { id, version },
      data: { version: { increment: 1 } },
    });
    if (count !== 1) {
      throw new ConflictException(
        'عُدّل التحويل بعد أن فتحته، حدّث الصفحة وعدّل مرة أخرى',
      );
    }
  }
}
