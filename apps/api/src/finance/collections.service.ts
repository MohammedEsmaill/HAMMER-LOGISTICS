import { assertMayRecordOn } from './bank-payment';
import { shownInvoiceNo } from './invoice-number';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Currency, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can } from '../auth/auth-user';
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
import { decimal, formatAmount, todayCairo } from './money';
import { clientAccount, recomputeClientPayments } from './client-allocation';
import { assertDayEditable, openDate } from './days';
import { DOCUMENT_INCLUDE } from './transfers.service';
import { alertUsers, usersWithPermission } from '../inbox/alert-users';

const METHOD_WORD: Record<string, string> = {
  TRANSFER: 'تحويل',
  CHEQUE: 'شيك',
  CASH: 'تحصيل نقدي',
};

/** The bell's alert for a transfer or a cheque whose deposit is not confirmed yet. */
const ZERO = new Prisma.Decimal(0);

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
    link: '/pending',
  };
}

/**
 * Collections from clients (spec section 14): payments on the client's account, in a
 * currency, paying the oldest first (more than is owed stays as paid in advance). Cash
 * goes into the cash box of that currency, a transfer into a bank account of it. The
 * balance and the shipments' payment status change in the same transaction. Older
 * collections recorded on a shipment keep paying that shipment first.
 */
/** Who sees every collection awaiting its deposit: the confirmers and the managers. */
const seesAllDeposits = (actor: AuthUser) =>
  can(actor, 'finance.collections.deposit') ||
  can(actor, 'finance.approve') ||
  can(actor, 'finance.manager_approve') ||
  can(actor, 'finance.review');

/**
 * Who confirms a deposit (or its bounce): the accounts manager and financial relations,
 * and whoever recorded that collection.
 */
function assertMayConfirm(actor: AuthUser, c: { createdById: number }) {
  if (can(actor, 'finance.collections.deposit') || c.createdById === actor.id)
    return;
  throw new ForbiddenException(
    'يؤكّد الإيداع من سجّل التحصيل، أو مدير الحسابات والعلاقات المالية',
  );
}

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
        // the invoices chosen for it: an edit may move them to others of the client's
        targets: {
          orderBy: { id: 'asc' },
          select: {
            invoiceId: true,
            amount: true,
            invoice: { select: { invoiceNo: true, taxSerial: true } },
            shipment: { select: { id: true, fileNo: true } },
          },
        },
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
      await this.writeTargets(tx, collection, dto.targets ?? []);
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
      if (before.depositStatus === 'BOUNCED')
        throw new BadRequestException('هذا التحصيل ارتد، ولا يُعدَّل');
      // a correction of the client: the old and the new one, locked in order
      const clientId = dto.clientId ?? before.clientId;
      const clientMoves = clientId !== before.clientId;
      if (clientMoves) {
        const client = await tx.client.findUnique({
          where: { id: clientId },
          select: { id: true },
        });
        if (!client) throw new NotFoundException('العميل غير موجود');
      }
      for (const c of [...new Set([before.clientId, clientId])].sort(
        (x, y) => x - y,
      ))
        await this.lockClient(tx, c);
      await assertDayEditable(tx, actor, before.collectionDate);
      const amount =
        dto.amount !== undefined ? decimal(dto.amount) : before.amount;
      const collectionDate =
        dto.collectionDate !== undefined
          ? await openDate(tx, dto.collectionDate, 'تاريخ التحصيل', actor)
          : before.collectionDate;
      // a correction of how it was paid or of the account that received it
      const method = dto.method ?? before.method;
      const accountMoves =
        method !== before.method ||
        (dto.bankAccountId !== undefined &&
          dto.bankAccountId !== before.accountId);
      let accountId = before.accountId;
      if (accountMoves) {
        const account = await this.receivingAccount(tx, {
          method,
          currency: before.currency,
          bankAccountId:
            method === 'CASH'
              ? undefined
              : (dto.bankAccountId ??
                (before.method === 'CASH' ? undefined : before.accountId)),
        });
        assertMayRecordOn(actor, account, 'finance.collections.manage');
        accountId = account.id;
      }
      const chequeNo =
        method !== 'CHEQUE'
          ? null
          : dto.chequeNo !== undefined
            ? dto.chequeNo
            : before.chequeNo;
      if (method === 'CHEQUE' && !chequeNo)
        throw new BadRequestException('اكتب رقم الشيك');
      // cash is in the box at once; a transfer or a cheque keeps its deposit as it was
      const nowCash = method === 'CASH' && before.depositStatus !== 'DEPOSITED';
      const wasIn = before.depositStatus === 'DEPOSITED';
      const inAccount = wasIn || nowCash;
      // in the account: on the day it was deposited (the collection's own, unless confirmed later)
      const confirmedLater = wasIn && before.depositedById !== null;
      const dateMoves =
        collectionDate.getTime() !== before.collectionDate.getTime();
      const depositDate = !inAccount
        ? null
        : confirmedLater
          ? before.depositDate
          : collectionDate;
      const reverse =
        wasIn &&
        (accountMoves ||
          !amount.equals(before.amount) ||
          (dateMoves && !confirmedLater));
      if (reverse)
        await this.ledger.reverseDocument(tx, 'COLLECTION', id, actor.id);
      // the invoices of the old client are not the new one's: chosen again
      if (dto.targets !== undefined || clientMoves)
        await tx.collectionTarget.deleteMany({ where: { collectionId: id } });
      const after = await tx.collection.update({
        where: { id },
        data: {
          clientId,
          // an old collection on a shipment of the other client: on the account now
          shipmentId: clientMoves ? null : undefined,
          method,
          accountId,
          amount,
          collectionDate,
          reference: dto.reference === undefined ? undefined : dto.reference,
          notes: dto.notes === undefined ? undefined : dto.notes,
          depositDate,
          ...(nowCash
            ? {
                depositStatus: 'DEPOSITED' as const,
                depositedById: null,
                depositedAt: null,
              }
            : {}),
          chequeNo,
          chequeDueDate:
            method !== 'CHEQUE'
              ? null
              : dto.chequeDueDate !== undefined
                ? dto.chequeDueDate
                : before.chequeDueDate,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (dto.targets !== undefined)
        await this.writeTargets(tx, after, dto.targets);
      else if (!clientMoves) {
        const chosen = await tx.collectionTarget.aggregate({
          where: { collectionId: id },
          _sum: { amount: true },
        });
        if ((chosen._sum.amount ?? ZERO).greaterThan(amount))
          throw new BadRequestException(
            'المبلغ أقل مما وُزِّع على الفواتير: عدّل التوزيع أولاً',
          );
      }
      if (inAccount && (reverse || !wasIn))
        await this.post(
          tx,
          id,
          after.accountId,
          amount,
          depositDate ?? collectionDate,
          actor.id,
        );
      await recomputeClientPayments(tx, before.clientId);
      if (clientMoves) await recomputeClientPayments(tx, clientId);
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
      assertMayConfirm(actor, before);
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

  /**
   * «ارتد / لم يُودَع»: the cheque bounced; the client still owes it. Once its deposit
   * was confirmed, by the accounts manager or financial relations only: its money leaves
   * the account on today's date (the confirmed day stays as it closed).
   */
  async bounce(actor: AuthUser, id: number, dto: BounceCollectionDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'COLLECTION', id, dto.version);
      const before = await tx.collection.findUniqueOrThrow({ where: { id } });
      const deposited = before.depositStatus === 'DEPOSITED';
      if (deposited) {
        if (!can(actor, 'finance.collections.bounce'))
          throw new ForbiddenException(
            'تأكد إيداع هذا الشيك: تسجيل ارتداده لمدير الحسابات أو مدير العلاقات المالية',
          );
        await this.lockClient(tx, before.clientId);
        await this.ledger.reverseDocument(
          tx,
          'COLLECTION',
          id,
          actor.id,
          todayCairo(),
        );
      } else {
        assertMayConfirm(actor, before);
        if (before.depositStatus !== 'AWAITING')
          throw new BadRequestException(
            'يُسجَّل الارتداد على تحصيل بانتظار الإيداع أو مُودَع',
          );
      }
      const after = await tx.collection.update({
        where: { id },
        data: {
          depositStatus: 'BOUNCED',
          bounceReason: dto.reason,
          bouncedById: actor.id,
          bouncedAt: new Date(),
          ...(deposited
            ? { depositDate: null, depositedById: null, depositedAt: null }
            : {}),
        },
      });
      if (deposited) await recomputeClientPayments(tx, before.clientId);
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

  /**
   * A bounce recorded by mistake: the cheque waits for its deposit again (confirming it
   * posts its money anew). The accounts manager or financial relations only.
   */
  async unbounce(actor: AuthUser, id: number, version: number) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'COLLECTION', id, version);
      const before = await tx.collection.findUniqueOrThrow({ where: { id } });
      if (before.depositStatus !== 'BOUNCED')
        throw new BadRequestException('هذا التحصيل غير مسجّل كشيك مرتد');
      const after = await tx.collection.update({
        where: { id },
        data: {
          depositStatus: 'AWAITING',
          bounceReason: null,
          bouncedById: null,
          bouncedAt: null,
        },
      });
      await recomputeClientPayments(tx, before.clientId);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UNBOUNCE',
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
   * The transfers and cheques waiting for their deposit to be confirmed, oldest first:
   * every one for the confirmers and the managers, their own for whoever recorded them.
   */
  async awaiting(actor: AuthUser) {
    const all = seesAllDeposits(actor);
    const rows = await this.prisma.collection.findMany({
      where: {
        depositStatus: 'AWAITING',
        approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
        ...(all ? {} : { createdById: actor.id }),
      },
      select: {
        createdById: true,
        createdAt: true,
        createdBy: {
          select: { email: true, employee: { select: { fullName: true } } },
        },
        shipment: {
          select: { id: true, fileNo: true, hblNumber: true, mblNumber: true, certificateNo: true },
        },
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
    const confirmer = can(actor, 'finance.collections.deposit');
    return rows.map(({ createdBy, ...r }) => ({
      ...r,
      recordedBy: {
        id: r.createdById,
        name: createdBy.employee?.fullName ?? createdBy.email,
      },
      canConfirm: confirmer || r.createdById === actor.id,
    }));
  }

  /** How many are waiting, as the user sees them (the sidebar's count). */
  awaitingCount(actor: AuthUser) {
    return this.prisma.collection.count({
      where: {
        depositStatus: 'AWAITING',
        approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
        ...(seesAllDeposits(actor) ? {} : { createdById: actor.id }),
      },
    });
  }

  /** One collection at a time on a client's account. */
  private lockClient(tx: Tx, clientId: number) {
    return tx.$queryRaw`SELECT 1 FROM "clients" WHERE "id" = ${clientId} FOR UPDATE`;
  }

  private async receivingAccount(
    tx: Tx,
    dto: Pick<CreateCollectionDto, 'method' | 'currency' | 'bankAccountId'>,
  ) {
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

  /**
   * The invoices a collection pays first: the client's own, approved, live, in its
   * currency, together not more than it; each named once.
   */
  private async writeTargets(
    tx: Tx,
    c: {
      id: number;
      clientId: number;
      currency: Currency;
      amount: Prisma.Decimal;
    },
    targets: { invoiceId: number; amount: number }[],
  ) {
    if (!targets.length) return;
    const ids = targets.map((t) => t.invoiceId);
    if (new Set(ids).size !== ids.length)
      throw new BadRequestException('الفاتورة مكررة في التوزيع');
    const invoices = await tx.invoice.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        invoiceNo: true,
        currency: true,
        voidedAt: true,
        approvalStatus: true,
        shipment: { select: { id: true, clientId: true } },
      },
    });
    let total = ZERO;
    for (const t of targets) {
      const inv = invoices.find((i) => i.id === t.invoiceId);
      if (!inv || inv.shipment.clientId !== c.clientId)
        throw new BadRequestException('فاتورة ليست من فواتير هذا العميل');
      if (inv.voidedAt || inv.approvalStatus !== 'APPROVED')
        throw new BadRequestException(
          `الفاتورة ${inv.invoiceNo} غير معتمدة أو ملغاة`,
        );
      if (inv.currency !== c.currency)
        throw new BadRequestException(`الفاتورة ${inv.invoiceNo} بعملة أخرى`);
      total = total.plus(decimal(t.amount));
    }
    if (total.greaterThan(c.amount))
      throw new BadRequestException(
        'الموزَّع على الفواتير أكبر من مبلغ التحصيل',
      );
    await tx.collectionTarget.createMany({
      data: targets.map((t) => ({
        collectionId: c.id,
        invoiceId: t.invoiceId,
        shipmentId: invoices.find((i) => i.id === t.invoiceId)!.shipment.id,
        amount: decimal(t.amount),
      })),
    });
  }

  /** The client's invoices still owed (approved), each with what is left on it. */
  async openInvoices(clientId: number) {
    const [account, invoices] = await Promise.all([
      clientAccount(this.prisma, clientId),
      this.prisma.invoice.findMany({
        where: {
          voidedAt: null,
          approvalStatus: 'APPROVED',
          shipment: { clientId },
        },
        select: {
          id: true,
          type: true,
          invoiceNo: true,
          taxSerial: true,
          etaUuid: true,
          currency: true,
          invoiceDate: true,
          total: true,
          shipment: { select: { id: true, fileNo: true } },
        },
        orderBy: [{ invoiceDate: 'asc' }, { id: 'asc' }],
      }),
    ]);
    return invoices
      .map((i) => {
        const line = account[i.currency].lines.find(
          (l) => l.invoiceId === i.id,
        );
        return {
          ...i,
          // its tax serial, once given, is its number
          invoiceNo: shownInvoiceNo(i),
          remaining: i.total.minus(line?.covered ?? ZERO),
        };
      })
      .filter((i) => i.remaining.greaterThan(0));
  }

  /**
   * One shipment's collections (financial relations): its invoices with what each came
   * to, the changes on it, what was collected and what is left; and every collection that
   * reached it, chosen for it or from the account (oldest first), with who recorded it.
   */
  async ofShipment(shipmentId: number) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
      select: {
        id: true,
        fileNo: true,
        clientId: true,
        client: { select: { id: true, name: true } },
        account: { select: { status: true, paymentStatus: true } },
      },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    const [account, invoices] = await Promise.all([
      clientAccount(this.prisma, shipment.clientId),
      this.prisma.invoice.findMany({
        where: { shipmentId, voidedAt: null },
        select: {
          id: true,
          type: true,
          invoiceNo: true,
          taxSerial: true,
          etaUuid: true,
          supplement: true,
          currency: true,
          invoiceDate: true,
          total: true,
          approvalStatus: true,
          adjustments: {
            where: { status: 'APPLIED' },
            select: { deltaSubtotal: true, deltaVat: true },
          },
        },
        orderBy: { id: 'asc' },
      }),
    ]);
    const paid = new Map<number, Prisma.Decimal>();
    const rows = invoices.map((i) => {
      const line = account[i.currency].lines.find((l) => l.invoiceId === i.id);
      for (const p of line?.paidBy ?? [])
        if (p.ref !== null)
          paid.set(p.ref, (paid.get(p.ref) ?? ZERO).plus(p.amount));
      const adjustment = i.adjustments.reduce(
        (t, a) => t.plus(a.deltaSubtotal).plus(a.deltaVat),
        ZERO,
      );
      const collected = line?.covered ?? ZERO;
      return {
        id: i.id,
        type: i.type,
        // its tax serial, once given, is its number
        invoiceNo: shownInvoiceNo(i),
        supplement: i.supplement,
        currency: i.currency,
        invoiceDate: i.invoiceDate,
        approvalStatus: i.approvalStatus,
        issued: i.total.minus(adjustment),
        adjustment,
        total: i.total,
        collected,
        remaining:
          i.approvalStatus === 'APPROVED' ? i.total.minus(collected) : null,
      };
    });
    const collections = await this.prisma.collection.findMany({
      where: {
        OR: [
          { id: { in: [...paid.keys()] } },
          // chosen for it, not in the account yet
          {
            targets: { some: { shipmentId } },
            depositStatus: 'AWAITING',
          },
        ],
      },
      include: {
        account: { select: { name: true } },
        targets: {
          include: {
            invoice: {
              select: {
                invoiceNo: true,
                taxSerial: true,
                etaUuid: true,
                type: true,
              },
            },
          },
        },
        createdBy: {
          select: { email: true, employee: { select: { fullName: true } } },
        },
      },
      orderBy: [{ collectionDate: 'desc' }, { id: 'desc' }],
    });
    return {
      shipment,
      invoices: rows,
      collections: collections.map((c) => {
        const own = c.targets.filter((t) => t.shipmentId === shipmentId);
        return {
          id: c.id,
          currency: c.currency,
          amount: c.amount,
          /** what of it went to this shipment */
          applied:
            paid.get(c.id) ?? own.reduce((t, x) => t.plus(x.amount), ZERO),
          method: c.method,
          chequeNo: c.chequeNo,
          reference: c.reference,
          collectionDate: c.collectionDate,
          depositDate: c.depositDate,
          depositStatus: c.depositStatus,
          account: c.account.name,
          via: own.length
            ? 'INVOICE'
            : c.shipmentId === shipmentId
              ? 'SHIPMENT'
              : 'ACCOUNT',
          invoices: own.map((t) =>
            t.invoice.type === 'PRICE_STATEMENT'
              ? 'بيان سعر'
              : `${t.invoice.type} ${shownInvoiceNo(t.invoice)}`,
          ),
          by: c.createdBy.employee?.fullName ?? c.createdBy.email,
        };
      }),
    };
  }
}
