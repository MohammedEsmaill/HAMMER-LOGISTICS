import { assertMayRecordOn } from './bank-payment';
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
  BounceCollectionDto,
  CreateCollectionDto,
  DepositCollectionDto,
  UpdateCollectionDto,
} from './dto/shipment-account.dto';
import { LedgerService } from './ledger.service';
import { decimal, formatAmount } from './money';
import { recomputeClientPayments } from './client-allocation';
import { assertDayEditable, openDate } from './days';
import { DOCUMENT_INCLUDE } from './transfers.service';
import { alertUsers, usersWithPermission } from '../inbox/alert-users';

const METHOD_WORD: Record<string, string> = {
  TRANSFER: 'تحويل',
  CHEQUE: 'شيك',
  CASH: 'تحصيل نقدي',
};

/** The bell's alert for a transfer or a cheque whose deposit is not confirmed yet. */
export async function depositAlert(
  tx: Tx | PrismaService,
  id: number,
  days?: number,
) {
  const c = await tx.collection.findUniqueOrThrow({
    where: { id },
    select: {
      method: true,
      amount: true,
      currency: true,
      chequeNo: true,
      client: { select: { name: true } },
      account: { select: { name: true } },
    },
  });
  const what = METHOD_WORD[c.method] ?? 'تحويل';
  return {
    kind: 'DEPOSIT_AWAITING' as const,
    title:
      days === undefined
        ? `${what} بانتظار تأكيد الإيداع`
        : `${what} لم يُؤكَّد إيداعه منذ ${days} أيام`,
    body: [
      c.client.name,
      `${formatAmount(c.amount)} ${c.currency === 'EGP' ? 'ج' : '$'}`,
      c.account.name,
      ...(c.chequeNo ? [`شيك ${c.chequeNo}`] : []),
    ].join(' · '),
    link: '/journal?deposits=1',
  };
}

/**
 * Collections from clients (spec section 14): payments on the client's account, in a
 * currency, paying the oldest first (more than is owed stays as paid in advance). Cash
 * goes into the cash box of that currency, a transfer into a bank account of it. The
 * balance and the shipments' payment status change in the same transaction. Older
 * collections recorded on a shipment keep paying that shipment first.
 */
@Injectable()
export class CollectionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
  ) {}

  async get(id: number) {
    const c = await this.prisma.collection.findUnique({
      where: { id },
      include: {
        client: { select: { id: true, name: true } },
        shipment: { select: { id: true, fileNo: true } },
        account: {
          select: { id: true, name: true, type: true, currency: true },
        },
        depositedBy: { select: { id: true, email: true } },
        bouncedBy: { select: { id: true, email: true } },
        ...DOCUMENT_INCLUDE,
      },
    });
    if (!c) throw new NotFoundException('التحصيل غير موجود');
    return c;
  }

  async create(actor: AuthUser, dto: CreateCollectionDto) {
    const id = await this.prisma.$transaction(async (tx) => {
      // a payment on the client's account: it pays the oldest first (no shipment)
      if (dto.shipmentId)
        throw new BadRequestException(
          'أصبح التحصيل دفعات على حساب العميل، بدون شحنة: تُسدَّد الأقدم أولاً',
        );
      if (!dto.clientId) throw new BadRequestException('اختر العميل');
      const client = await tx.client.findUnique({
        where: { id: dto.clientId },
        select: { id: true },
      });
      if (!client) throw new NotFoundException('العميل غير موجود');
      const clientId = client.id;
      const shipmentId = null;
      await this.lockClient(tx, clientId);
      // more than is owed stays on the account, paid in advance
      const amount = decimal(dto.amount);
      const account = await this.receivingAccount(tx, dto);
      assertMayRecordOn(actor, account, 'finance.collections.manage');
      if (dto.method === 'CHEQUE' && !dto.chequeNo)
        throw new BadRequestException('اكتب رقم الشيك');
      // cash is in the box; a transfer or a cheque counts once it reached the account
      const awaiting = dto.method !== 'CASH' && !dto.deposited;
      const collectionDate = await openDate(
        tx,
        dto.collectionDate,
        'تاريخ التحصيل',
      );
      const collection = await tx.collection.create({
        data: {
          clientId,
          shipmentId,
          currency: dto.currency,
          amount,
          method: dto.method,
          accountId: account.id,
          collectionDate,
          reference: dto.reference,
          notes: dto.notes,
          chequeNo: dto.method === 'CHEQUE' ? dto.chequeNo : null,
          chequeDueDate: dto.method === 'CHEQUE' ? dto.chequeDueDate : null,
          depositStatus: awaiting ? 'AWAITING' : 'DEPOSITED',
          depositDate: awaiting ? null : collectionDate,
          createdById: actor.id,
        },
      });
      if (!awaiting)
        await this.post(
          tx,
          collection.id,
          account.id,
          amount,
          collection.collectionDate,
          actor.id,
        );
      // the accounts manager and financial relations: to confirm it once it is in
      else
        await alertUsers(
          tx,
          await usersWithPermission(tx, 'finance.collections.deposit'),
          {
            ...(await depositAlert(tx, collection.id)),
            key: `DEPOSIT_AWAITING:${collection.id}:new`,
            exceptUserId: actor.id,
          },
        );
      await recomputeClientPayments(tx, clientId);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'collection',
          entityId: collection.id,
          after: collection,
        },
        tx,
      );
      return collection.id;
    });
    return this.get(id);
  }

  async update(actor: AuthUser, id: number, dto: UpdateCollectionDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'COLLECTION', id, dto.version);
      const before = await tx.collection.findUniqueOrThrow({ where: { id } });
      const { resetApproval } = assertCanEdit(actor, before);
      await this.lockClient(tx, before.clientId);
      await assertDayEditable(tx, actor, before.collectionDate);
      const amount =
        dto.amount !== undefined ? decimal(dto.amount) : before.amount;
      const collectionDate =
        dto.collectionDate !== undefined
          ? await openDate(tx, dto.collectionDate, 'تاريخ التحصيل', actor)
          : before.collectionDate;
      if (before.depositStatus === 'BOUNCED')
        throw new BadRequestException('هذا التحصيل ارتد، ولا يُعدَّل');
      // in the account: on the day it was deposited (the collection's own, unless confirmed later)
      const inAccount = before.depositStatus === 'DEPOSITED';
      const confirmedLater = before.depositedById !== null;
      const dateMoves =
        collectionDate.getTime() !== before.collectionDate.getTime();
      const moneyChanged =
        inAccount &&
        (!amount.equals(before.amount) || (dateMoves && !confirmedLater));
      const depositDate =
        inAccount && !confirmedLater ? collectionDate : before.depositDate;
      if (moneyChanged)
        await this.ledger.reverseDocument(tx, 'COLLECTION', id, actor.id);
      const after = await tx.collection.update({
        where: { id },
        data: {
          amount,
          collectionDate,
          reference: dto.reference === undefined ? undefined : dto.reference,
          notes: dto.notes === undefined ? undefined : dto.notes,
          depositDate,
          ...(before.method === 'CHEQUE'
            ? {
                chequeNo: dto.chequeNo === undefined ? undefined : dto.chequeNo,
                chequeDueDate:
                  dto.chequeDueDate === undefined
                    ? undefined
                    : dto.chequeDueDate,
              }
            : {}),
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (moneyChanged)
        await this.post(
          tx,
          id,
          after.accountId,
          amount,
          depositDate ?? collectionDate,
          actor.id,
        );
      await recomputeClientPayments(tx, before.clientId);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'collection',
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
   * «تأكيد الإيداع»: the transfer or the cheque reached the account on that day. The money
   * moves on that day (an open one), so the closed days stay as they were; the client's
   * balance counts it from then.
   */
  async deposit(actor: AuthUser, id: number, dto: DepositCollectionDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'COLLECTION', id, dto.version);
      const before = await tx.collection.findUniqueOrThrow({ where: { id } });
      if (before.depositStatus !== 'AWAITING')
        throw new BadRequestException('هذا التحصيل ليس بانتظار الإيداع');
      if (before.approvalStatus === 'REJECTED')
        throw new BadRequestException('هذا التحصيل مرفوض');
      await this.lockClient(tx, before.clientId);
      const depositDate = await openDate(tx, dto.depositDate, 'تاريخ الإيداع');
      if (depositDate < before.collectionDate)
        throw new BadRequestException('تاريخ الإيداع قبل تاريخ التحصيل');
      const after = await tx.collection.update({
        where: { id },
        data: {
          depositStatus: 'DEPOSITED',
          depositDate,
          depositedById: actor.id,
          depositedAt: new Date(),
        },
      });
      await this.post(
        tx,
        id,
        before.accountId,
        before.amount,
        depositDate,
        actor.id,
      );
      await recomputeClientPayments(tx, before.clientId);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DEPOSIT',
          entity: 'collection',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** A confirmation made by mistake: undone by who made it, while its day is open. */
  async undeposit(actor: AuthUser, id: number, version: number) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'COLLECTION', id, version);
      const before = await tx.collection.findUniqueOrThrow({ where: { id } });
      if (before.depositStatus !== 'DEPOSITED' || !before.depositedById)
        throw new BadRequestException('لم يُؤكَّد إيداع هذا التحصيل');
      if (before.depositedById !== actor.id)
        throw new BadRequestException('يلغي التأكيدَ من أكّد الإيداع فقط');
      await this.lockClient(tx, before.clientId);
      await assertDayEditable(tx, actor, before.depositDate);
      await this.ledger.reverseDocument(tx, 'COLLECTION', id, actor.id);
      const after = await tx.collection.update({
        where: { id },
        data: {
          depositStatus: 'AWAITING',
          depositDate: null,
          depositedById: null,
          depositedAt: null,
        },
      });
      await recomputeClientPayments(tx, before.clientId);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UNDEPOSIT',
          entity: 'collection',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** «ارتد / لم يُودَع»: the cheque bounced; the client still owes it. */
  async bounce(actor: AuthUser, id: number, dto: BounceCollectionDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'COLLECTION', id, dto.version);
      const before = await tx.collection.findUniqueOrThrow({ where: { id } });
      if (before.depositStatus !== 'AWAITING')
        throw new BadRequestException(
          'يُسجَّل الارتداد على تحصيل بانتظار الإيداع فقط',
        );
      const after = await tx.collection.update({
        where: { id },
        data: {
          depositStatus: 'BOUNCED',
          bounceReason: dto.reason,
          bouncedById: actor.id,
          bouncedAt: new Date(),
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'BOUNCE',
          entity: 'collection',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** The transfers and cheques waiting for their deposit to be confirmed, oldest first. */
  awaiting() {
    return this.prisma.collection.findMany({
      where: { depositStatus: 'AWAITING', approvalStatus: { not: 'REJECTED' } },
      select: {
        id: true,
        version: true,
        method: true,
        currency: true,
        amount: true,
        collectionDate: true,
        chequeNo: true,
        chequeDueDate: true,
        reference: true,
        client: { select: { id: true, name: true } },
        account: { select: { id: true, name: true } },
      },
      orderBy: [{ collectionDate: 'asc' }, { id: 'asc' }],
    });
  }

  /** One collection at a time on a client's account. */
  private lockClient(tx: Tx, clientId: number) {
    return tx.$queryRaw`SELECT 1 FROM "clients" WHERE "id" = ${clientId} FOR UPDATE`;
  }

  private async receivingAccount(tx: Tx, dto: CreateCollectionDto) {
    if (dto.method === 'CASH') {
      if (dto.bankAccountId)
        throw new BadRequestException('التحصيل النقدي يدخل الخزنة');
      const box = await tx.moneyAccount.findFirst({
        where: { type: 'CASH', currency: dto.currency },
      });
      if (!box) throw new BadRequestException('الخزنة غير موجودة');
      return box;
    }
    if (!dto.bankAccountId)
      throw new BadRequestException(
        dto.method === 'CHEQUE'
          ? 'اختر الحساب البنكي الذي أُودِع فيه الشيك'
          : 'اختر الحساب البنكي الذي استلم التحويل',
      );
    const bank = await tx.moneyAccount.findUnique({
      where: { id: dto.bankAccountId },
    });
    if (!bank || bank.type !== 'BANK')
      throw new BadRequestException('التحويل والشيك يدخلان حساباً بنكياً');
    if (!bank.isActive) throw new BadRequestException(`${bank.name} موقوف`);
    if (bank.currency !== dto.currency)
      throw new BadRequestException(
        'يجب أن يكون الحساب البنكي بعملة الفاتورة نفسها',
      );
    return bank;
  }

  private post(
    tx: Tx,
    id: number,
    accountId: number,
    amount: Prisma.Decimal,
    date: Date,
    actorId: number,
  ) {
    return this.ledger.post(tx, {
      accountId,
      direction: 'IN',
      amount,
      date,
      source: 'COLLECTION',
      documentId: id,
      actorId,
    });
  }
}
