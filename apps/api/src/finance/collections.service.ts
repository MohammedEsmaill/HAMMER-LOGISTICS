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
  CreateCollectionDto,
  UpdateCollectionDto,
} from './dto/shipment-account.dto';
import { LedgerService } from './ledger.service';
import { decimal } from './money';
import { recomputeClientPayments } from './client-allocation';
import { assertDayEditable, openDate } from './days';
import { DOCUMENT_INCLUDE } from './transfers.service';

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
      const collection = await tx.collection.create({
        data: {
          clientId,
          shipmentId,
          currency: dto.currency,
          amount,
          method: dto.method,
          accountId: account.id,
          collectionDate: await openDate(
            tx,
            dto.collectionDate,
            'تاريخ التحصيل',
          ),
          reference: dto.reference,
          notes: dto.notes,
          createdById: actor.id,
        },
      });
      await this.post(
        tx,
        collection.id,
        account.id,
        amount,
        collection.collectionDate,
        actor.id,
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
      const moneyChanged =
        !amount.equals(before.amount) ||
        collectionDate.getTime() !== before.collectionDate.getTime();
      if (moneyChanged)
        await this.ledger.reverseDocument(tx, 'COLLECTION', id, actor.id);
      const after = await tx.collection.update({
        where: { id },
        data: {
          amount,
          collectionDate,
          reference: dto.reference === undefined ? undefined : dto.reference,
          notes: dto.notes === undefined ? undefined : dto.notes,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (moneyChanged)
        await this.post(
          tx,
          id,
          after.accountId,
          amount,
          collectionDate,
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
      throw new BadRequestException('اختر الحساب البنكي الذي استلم التحويل');
    const bank = await tx.moneyAccount.findUnique({
      where: { id: dto.bankAccountId },
    });
    if (!bank || bank.type !== 'BANK')
      throw new BadRequestException('التحويل يدخل حساباً بنكياً');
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
