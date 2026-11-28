import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Currency, Prisma } from '@prisma/client';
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
import { decimal, formatAmount } from './money';
import { clientAccount, recomputeClientPayments } from './client-allocation';
import { assertDayEditable, openDate } from './days';
import { DOCUMENT_INCLUDE } from './transfers.service';

const ZERO = new Prisma.Decimal(0);

/**
 * Collections from clients (spec section 14), in the invoice currency: cash into the
 * cash box of that currency, or a transfer into a bank account of it. The balance and
 * the shipment payment status change in the same transaction.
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
      let clientId: number;
      let shipmentId: number | null = null;
      if (dto.shipmentId) {
        const shipment = await tx.shipment.findUnique({
          where: { id: dto.shipmentId },
          select: { id: true, clientId: true },
        });
        if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
        if (dto.clientId && dto.clientId !== shipment.clientId)
          throw new BadRequestException('الشحنة مش بتاعة العميل ده');
        clientId = shipment.clientId;
        shipmentId = shipment.id;
      } else {
        if (!dto.clientId)
          throw new BadRequestException('اختار العميل أو الشحنة');
        const client = await tx.client.findUnique({
          where: { id: dto.clientId },
          select: { id: true },
        });
        if (!client) throw new NotFoundException('العميل غير موجود');
        clientId = client.id;
      }
      await this.lockClient(tx, clientId);
      if (shipmentId !== null) {
        const [acct] = await tx.$queryRaw<{ status: string }[]>`
          SELECT "status"::text FROM "shipment_accounts" WHERE "shipment_id" = ${shipmentId} FOR UPDATE`;
        // collecting on a shipment starts once the accounts manager has finished it
        if (acct?.status !== 'FINISHED') {
          throw new BadRequestException(
            acct?.status === 'ISSUED'
              ? 'فواتير الشحنة لسه مستنية الاعتماد: التحصيل بعد ما مدير الحسابات ينهي الشحنة'
              : 'الشحنة لسه ما اتصدرلهاش فواتير',
          );
        }
      }
      const amount = decimal(dto.amount);
      await this.assertWithinOutstanding(
        tx,
        clientId,
        shipmentId,
        dto.currency,
        amount,
      );
      const account = await this.receivingAccount(tx, dto);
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
      await this.assertWithinOutstanding(
        tx,
        before.clientId,
        before.shipmentId,
        before.currency,
        amount.minus(before.amount),
        before.approvalStatus === 'REJECTED' ? before.amount : ZERO,
      );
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

  /**
   * Never more than is owed: on a shipment, what its live invoices of that currency
   * still owe; on the account, what the whole account still owes (the opening balance
   * and the finished shipments). `back` is a rejected collection's amount coming back.
   */
  private async assertWithinOutstanding(
    tx: Tx,
    clientId: number,
    shipmentId: number | null,
    currency: Currency,
    extra: Prisma.Decimal,
    back: Prisma.Decimal = ZERO,
  ) {
    const name = currency === 'USD' ? 'بالدولار' : 'بالجنيه';
    const add = extra.plus(back);
    if (shipmentId !== null) {
      const [billed, collected] = await Promise.all([
        tx.invoice.aggregate({
          where: { shipmentId, currency, voidedAt: null },
          _sum: { total: true },
        }),
        tx.collection.aggregate({
          where: { shipmentId, currency, approvalStatus: { not: 'REJECTED' } },
          _sum: { amount: true },
        }),
      ]);
      const due = billed._sum.total ?? ZERO;
      if (due.isZero())
        throw new BadRequestException(`مفيش فواتير ${name} على الشحنة دي لسه`);
      const outstanding = due.minus(collected._sum.amount ?? ZERO);
      if (add.greaterThan(outstanding)) {
        throw new BadRequestException(
          `المبلغ أكبر من المتبقي على الشحنة (${formatAmount(outstanding)} ${currency})`,
        );
      }
      return;
    }
    if (!add.gt(0)) return;
    const account = (await clientAccount(tx, clientId))[currency];
    const outstanding = account.owed.minus(account.paid);
    if (!outstanding.gt(0))
      throw new BadRequestException(`مفيش مستحق على العميل ${name}`);
    if (add.greaterThan(outstanding)) {
      throw new BadRequestException(
        `المبلغ أكبر من المستحق على العميل (${formatAmount(outstanding)} ${currency})`,
      );
    }
  }

  private async receivingAccount(tx: Tx, dto: CreateCollectionDto) {
    if (dto.method === 'CASH') {
      if (dto.bankAccountId)
        throw new BadRequestException('التحصيل الكاش بيدخل الخزنة');
      const box = await tx.moneyAccount.findFirst({
        where: { type: 'CASH', currency: dto.currency },
      });
      if (!box) throw new BadRequestException('الخزنة مش موجودة');
      return box;
    }
    if (!dto.bankAccountId)
      throw new BadRequestException('اختار الحساب البنكي اللي استلم التحويل');
    const bank = await tx.moneyAccount.findUnique({
      where: { id: dto.bankAccountId },
    });
    if (!bank || bank.type !== 'BANK')
      throw new BadRequestException('التحويل بيدخل حساب بنكي');
    if (!bank.isActive) throw new BadRequestException(`${bank.name} موقوف`);
    if (bank.currency !== dto.currency)
      throw new BadRequestException(
        'الحساب البنكي لازم يبقى بنفس عملة الفاتورة',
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
