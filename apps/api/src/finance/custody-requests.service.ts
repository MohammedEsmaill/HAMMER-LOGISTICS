import { assertNotSpecial } from '../shipments/special-case';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CustodyRequestStatus, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can } from '../auth/auth-user';
import { alertUsers, usersWithPermission } from '../inbox/alert-users';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { shipmentScope } from '../shipments/access-scope';
import { formatAmount } from './money';
import { ClearerSettlementsService } from './clearer-settlements.service';
import { CustodiesService } from './custodies.service';
import {
  CreateCustodyRequestDto,
  ForwardCustodyRequestDto,
  PayCustodyRequestDto,
  RejectCustodyRequestDto,
} from './dto/custody-request.dto';

/** Who gives a custody asked for (the general auditor reviews first). */
const REVIEW = 'finance.review';
/** Who pays one the auditor sent to the treasury. */
const PAYERS = ['finance.custody.manage', 'finance.bank.record'] as const;

const INCLUDE = {
  shipment: {
    select: {
      id: true,
      fileNo: true,
      certificateNo: true,
      client: { select: { id: true, name: true } },
    },
  },
  clearer: { select: { id: true, fullName: true } },
  sourceAccount: { select: { id: true, name: true, type: true } },
  beneficiary: {
    select: { id: true, name: true, bankName: true, accountNumber: true },
  },
  custody: { select: { id: true, custodyNo: true } },
} satisfies Prisma.CustodyRequestInclude;

type Row = Prisma.CustodyRequestGetPayload<{ include: typeof INCLUDE }>;

const STATUS_LABEL: Record<CustodyRequestStatus, string> = {
  PENDING: 'بانتظار المراجع العام',
  APPROVED: 'بانتظار الصرف من الخزينة',
  PAID: 'صُرفت',
  REJECTED: 'مرفوض',
  CANCELLED: 'ملغى',
};

export const mayReviewRequests = (actor: AuthUser) => can(actor, REVIEW);
const mayPay = (actor: AuthUser) => PAYERS.some((p) => can(actor, p));

/**
 * «طلب عهدة»: the operation team asks for a clearer's custody from inside a shipment
 * (the amount and why); the general auditor changes the amount and how it is paid,
 * then gives it himself (he recorded and reviewed it, the accounts manager approves
 * last), sends it to the treasury to pay, or refuses it. Who asked is told either way.
 */
@Injectable()
export class CustodyRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly custodies: CustodiesService,
    private readonly settlements: ClearerSettlementsService,
    private readonly audit: AuditService,
  ) {}

  /** The shipment's requests and its open clearer custodies (what operation sees: no balance). */
  async forShipment(actor: AuthUser, shipmentId: number) {
    await this.visibleShipment(actor, shipmentId);
    const [shipment, requests, custodies] = await Promise.all([
      this.prisma.shipment.findUniqueOrThrow({
        where: { id: shipmentId },
        select: {
          id: true,
          fileNo: true,
          certificateNo: true,
          client: { select: { id: true, name: true } },
          clearer: { select: { id: true, fullName: true } },
        },
      }),
      this.prisma.custodyRequest.findMany({
        where: { shipmentId },
        include: INCLUDE,
        orderBy: { id: 'desc' },
      }),
      this.openCustodies(this.prisma, shipmentId),
    ]);
    const names = await this.names(requests);
    return {
      shipment,
      requests: requests.map((r) => this.view(r, names)),
      openCustodies: custodies,
    };
  }

  /**
   * «طلبات العهد» of the one who asked (the operation employee): all of theirs, the newest
   * first, each with where it stands.
   */
  async mine(actor: AuthUser) {
    const rows = await this.prisma.custodyRequest.findMany({
      where: { requestedById: actor.id },
      include: INCLUDE,
      orderBy: { id: 'desc' },
      take: 300,
    });
    const names = await this.names(rows);
    return rows.map((r) => ({
      ...this.view(r, names),
      createdAt: r.createdAt,
      canCancel: r.status === 'PENDING',
    }));
  }

  /**
   * «طلبات العهد» in the pending movements: the auditor sees those waiting for him and
   * the treasury's; the treasury those to pay; who asked, their own still waiting.
   */
  async waiting(actor: AuthUser) {
    const reviewer = mayReviewRequests(actor);
    const payer = mayPay(actor);
    const or: Prisma.CustodyRequestWhereInput[] = [
      { status: { in: ['PENDING', 'APPROVED'] }, requestedById: actor.id },
    ];
    if (reviewer) or.push({ status: { in: ['PENDING', 'APPROVED'] } });
    if (payer) or.push({ status: 'APPROVED' });
    const rows = await this.prisma.custodyRequest.findMany({
      where: { OR: or },
      include: INCLUDE,
      orderBy: { id: 'asc' },
    });
    const names = await this.names(rows);
    return Promise.all(
      rows.map(async (r) => ({
        ...this.view(r, names),
        canReview: reviewer && r.status === 'PENDING',
        canPay: r.status === 'APPROVED' && (payer || reviewer),
        canCancel: r.status === 'PENDING' && r.requestedById === actor.id,
        // for the auditor and the treasury: the clearer's position and the shipment's custodies
        ...(reviewer || payer
          ? {
              clearerPosition: await this.settlements.position(
                this.prisma,
                r.clearerId,
              ),
              openCustodies: await this.openCustodies(
                this.prisma,
                r.shipmentId,
              ),
              // the clearer's own accounts, to transfer to
              clearerAccounts: await this.prisma.beneficiary.findMany({
                where: { clearerId: r.clearerId },
                select: {
                  id: true,
                  name: true,
                  bankName: true,
                  accountNumber: true,
                  debitCard: true,
                },
                orderBy: { id: 'asc' },
              }),
            }
          : {}),
      })),
    );
  }

  /** What a custody is paid from: the EGP cash box and the EGP banks, with their balances. */
  async accounts() {
    const rows = await this.prisma.moneyAccount.findMany({
      where: {
        currency: 'EGP',
        type: { in: ['CASH', 'BANK'] },
        isActive: true,
      },
      select: { id: true, name: true, type: true, balance: true },
      orderBy: [{ type: 'desc' }, { id: 'asc' }],
    });
    return rows.map((a) => ({ ...a, balance: a.balance.toFixed(2) }));
  }

  async count(actor: AuthUser) {
    const reviewer = mayReviewRequests(actor);
    const payer = mayPay(actor);
    if (!reviewer && !payer) return 0;
    return this.prisma.custodyRequest.count({
      where: {
        status: reviewer ? { in: ['PENDING', 'APPROVED'] } : 'APPROVED',
      },
    });
  }

  async create(actor: AuthUser, dto: CreateCustodyRequestDto) {
    const id = await this.prisma.$transaction(async (tx) => {
      const shipment = await this.visibleShipment(actor, dto.shipmentId, tx);
      await assertNotSpecial(tx, shipment.id, 'طلب عهدة');
      if (!shipment.clearerId)
        throw new BadRequestException('لا يوجد مستخلص على الشحنة');
      const account = await tx.shipmentAccount.findUnique({
        where: { shipmentId: shipment.id },
        select: { status: true },
      });
      if (account && account.status !== 'OPEN')
        throw new BadRequestException(
          'صدرت فواتير هذه الشحنة: لا تُطلب عليها عهدة',
        );
      const settled = await tx.clearerSettlement.findUnique({
        where: { shipmentId: shipment.id },
      });
      if (settled?.status === 'SAVED')
        throw new BadRequestException(
          'تمت تصفية هذه الشحنة، ولا تُطلب عليها عهدة أخرى',
        );
      const open = await tx.custodyRequest.findFirst({
        where: {
          shipmentId: shipment.id,
          status: { in: ['PENDING', 'APPROVED'] },
        },
      });
      if (open)
        throw new BadRequestException(
          `على الشحنة طلب عهدة لم يُنفّذ بعد (${STATUS_LABEL[open.status]})`,
        );
      const created = await tx.custodyRequest.create({
        data: {
          shipmentId: shipment.id,
          clearerId: shipment.clearerId,
          amount: new Prisma.Decimal(dto.amount),
          reason: dto.reason,
          requestedById: actor.id,
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'custody_request',
          entityId: created.id,
          after: created,
        },
        tx,
      );
      await alertUsers(tx, await usersWithPermission(tx, REVIEW), {
        kind: 'CUSTODY_REQUEST',
        title: `طلب عهدة · ${shipment.fileNo}`,
        body: `${formatAmount(created.amount)} ج · ${dto.reason}`,
        link: '/pending?tab=requests',
        key: `custody-request:${created.id}:new`,
        shipmentId: shipment.id,
      });
      return created.id;
    });
    return this.one(id);
  }

  /** Who asked withdraws it, while the auditor has not acted. */
  async cancel(actor: AuthUser, id: number, version: number) {
    await this.prisma.$transaction(async (tx) => {
      const r = await this.claim(tx, id, version, ['PENDING']);
      if (r.requestedById !== actor.id)
        throw new ForbiddenException('يلغي الطلب من أرسله فقط');
      await this.move(tx, actor, r, { status: 'CANCELLED' });
    });
    return this.one(id);
  }

  async reject(actor: AuthUser, id: number, dto: RejectCustodyRequestDto) {
    if (!mayReviewRequests(actor))
      throw new ForbiddenException('يراجع طلبات العهد المراجع العام');
    await this.prisma.$transaction(async (tx) => {
      const r = await this.claim(tx, id, dto.version, ['PENDING', 'APPROVED']);
      await this.move(tx, actor, r, {
        status: 'REJECTED',
        rejectionReason: dto.reason,
        reviewedById: actor.id,
        reviewedAt: new Date(),
      });
      await this.tell(tx, r, 'رُفض طلب العهدة', dto.reason);
    });
    return this.one(id);
  }

  /** «اعتمد وأرسل للخزينة»: the amount and how, set by the auditor; the treasury pays it. */
  async forward(actor: AuthUser, id: number, dto: ForwardCustodyRequestDto) {
    if (!mayReviewRequests(actor))
      throw new ForbiddenException('يراجع طلبات العهد المراجع العام');
    await this.prisma.$transaction(async (tx) => {
      const r = await this.claim(tx, id, dto.version, ['PENDING']);
      const how = await this.payment(tx, r.clearerId, dto);
      const after = await this.move(tx, actor, r, {
        status: 'APPROVED',
        approvedAmount: new Prisma.Decimal(dto.amount),
        ...how,
        reviewNote: dto.note ?? null,
        reviewedById: actor.id,
        reviewedAt: new Date(),
      });
      const payers = new Set<number>();
      for (const p of PAYERS)
        for (const u of await usersWithPermission(tx, p)) payers.add(u);
      const shipment = await tx.shipment.findUniqueOrThrow({
        where: { id: r.shipmentId },
        select: { fileNo: true },
      });
      await alertUsers(tx, [...payers], {
        kind: 'CUSTODY_REQUEST',
        title: `عهدة للصرف · ${shipment.fileNo}`,
        body: `اعتمدها المراجع العام: ${formatAmount(after.approvedAmount!)} ج`,
        link: '/pending?tab=requests',
        key: `custody-request:${r.id}:approved`,
        shipmentId: r.shipmentId,
      });
    });
    return this.one(id);
  }

  /**
   * The custody is given: by the auditor on a waiting request (he may change the amount
   * and how; his giving it is its review), or by the treasury on one he sent (as he set it).
   */
  async pay(actor: AuthUser, id: number, dto: PayCustodyRequestDto) {
    await this.prisma.$transaction(async (tx) => {
      const r = await this.claim(tx, id, dto.version, ['PENDING', 'APPROVED']);
      const reviewer = r.status === 'PENDING';
      if (reviewer && !mayReviewRequests(actor))
        throw new ForbiddenException('يراجع طلبات العهد المراجع العام');
      if (!reviewer && !mayPay(actor) && !mayReviewRequests(actor))
        throw new ForbiddenException('يصرف العهدة مدير الخزنة أو المحاسب');
      const amount = reviewer ? dto.amount : Number(r.approvedAmount);
      if (!amount || amount <= 0) throw new BadRequestException('أدخل المبلغ');
      const how = reviewer
        ? await this.payment(tx, r.clearerId, dto)
        : {
            sourceAccountId: r.sourceAccountId,
            beneficiaryId: r.beneficiaryId,
          };
      const account = how.sourceAccountId
        ? await tx.moneyAccount.findUniqueOrThrow({
            where: { id: how.sourceAccountId },
          })
        : null;
      const shipment = await tx.shipment.findUniqueOrThrow({
        where: { id: r.shipmentId },
        select: { clearerId: true, fileNo: true },
      });
      if (shipment.clearerId !== r.clearerId)
        throw new ConflictException(
          'تغيّر مستخلص الشحنة بعد الطلب: ارفض الطلب ليُرسَل من جديد',
        );
      const custodyId = await this.custodies.issueIn(
        tx,
        actor,
        {
          shipmentId: r.shipmentId,
          holderType: 'CLEARER',
          amount,
          bankAccountId: account?.type === 'BANK' ? account.id : undefined,
          beneficiaryId:
            account?.type === 'BANK'
              ? (how.beneficiaryId ?? undefined)
              : undefined,
          paymentMethod: account?.type === 'BANK' ? 'TRANSFER' : undefined,
          notes: `طلب عهدة: ${r.reason}`,
          // the custodies on the shipment are before whoever gives it
          confirmed: true,
        },
        { reviewer },
      );
      await this.move(tx, actor, r, {
        status: 'PAID',
        custodyId,
        paidById: actor.id,
        paidAt: new Date(),
        ...(reviewer
          ? {
              approvedAmount: new Prisma.Decimal(amount),
              ...how,
              reviewNote: dto.note ?? null,
              reviewedById: actor.id,
              reviewedAt: new Date(),
            }
          : {}),
      });
      const custody = await tx.custody.findUniqueOrThrow({
        where: { id: custodyId },
        select: { custodyNo: true },
      });
      await this.tell(
        tx,
        r,
        `صُرفت العهدة ${custody.custodyNo}`,
        `${formatAmount(new Prisma.Decimal(amount))} ج${dto.note ? ` · ${dto.note}` : r.reviewNote ? ` · ${r.reviewNote}` : ''}`,
      );
    });
    return this.one(id);
  }

  // ───── helpers ─────

  private async one(id: number) {
    const r = await this.prisma.custodyRequest.findUniqueOrThrow({
      where: { id },
      include: INCLUDE,
    });
    return this.view(r, await this.names([r]));
  }

  private view(r: Row, names: Map<number, string>) {
    return {
      id: r.id,
      version: r.version,
      status: r.status,
      statusLabel: STATUS_LABEL[r.status],
      shipment: r.shipment,
      clearer: r.clearer,
      amount: r.amount.toFixed(2),
      reason: r.reason,
      approvedAmount: r.approvedAmount?.toFixed(2) ?? null,
      sourceAccount: r.sourceAccount,
      beneficiary: r.beneficiary,
      reviewNote: r.reviewNote,
      rejectionReason: r.rejectionReason,
      custody: r.custody,
      requestedBy: {
        id: r.requestedById,
        name: names.get(r.requestedById) ?? '',
      },
      reviewedBy: r.reviewedById
        ? { id: r.reviewedById, name: names.get(r.reviewedById) ?? '' }
        : null,
      paidBy: r.paidById
        ? { id: r.paidById, name: names.get(r.paidById) ?? '' }
        : null,
      createdAt: r.createdAt,
      reviewedAt: r.reviewedAt,
      paidAt: r.paidAt,
    };
  }

  /** The shipment, if this user sees it (operation: their own). */
  private async visibleShipment(
    actor: AuthUser,
    shipmentId: number,
    db: Tx | PrismaService = this.prisma,
  ) {
    const finance = mayReviewRequests(actor) || mayPay(actor);
    const shipment = await db.shipment.findFirst({
      where: {
        AND: [{ id: shipmentId }, finance ? {} : shipmentScope(actor)],
      },
      select: { id: true, fileNo: true, clearerId: true },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    return shipment;
  }

  private openCustodies(db: Tx | PrismaService, shipmentId: number) {
    return db.custody
      .findMany({
        where: {
          shipmentId,
          holderType: 'CLEARER',
          status: 'OPEN',
          cancelledAt: null,
        },
        select: { id: true, custodyNo: true, amount: true, issueDate: true },
        orderBy: { id: 'asc' },
      })
      .then((rows) => rows.map((c) => ({ ...c, amount: c.amount.toFixed(2) })));
  }

  /** How the auditor pays it: the EGP cash box, or an EGP bank to the clearer's own account. */
  private async payment(
    tx: Tx,
    clearerId: number,
    dto: { sourceAccountId?: number; beneficiaryId?: number },
  ) {
    if (!dto.sourceAccountId)
      throw new BadRequestException('اختر الحساب الذي تُصرف منه');
    const account = await tx.moneyAccount.findUnique({
      where: { id: dto.sourceAccountId },
    });
    if (!account || !account.isActive)
      throw new BadRequestException('الحساب غير موجود أو موقوف');
    if (account.currency !== 'EGP' || !['CASH', 'BANK'].includes(account.type))
      throw new BadRequestException(
        'عهدة المستخلص من خزنة الجنيه أو حساب بنكي بالجنيه',
      );
    if (account.type === 'CASH')
      return { sourceAccountId: account.id, beneficiaryId: null };
    if (!dto.beneficiaryId)
      throw new BadRequestException('اختر حساب المستخلص الذي ستحوّل إليه');
    const own = await tx.beneficiary.findFirst({
      where: { id: dto.beneficiaryId, clearerId },
    });
    if (!own)
      throw new BadRequestException('حساب التحويل ليس من حسابات المستخلص');
    return { sourceAccountId: account.id, beneficiaryId: own.id };
  }

  private async claim(
    tx: Tx,
    id: number,
    version: number,
    from: CustodyRequestStatus[],
  ) {
    const r = await tx.custodyRequest.findUnique({ where: { id } });
    if (!r) throw new NotFoundException('الطلب غير موجود');
    if (r.version !== version)
      throw new ConflictException(
        'تغيّر الطلب بعد أن فتحته، حدّث الصفحة وحاول مرة أخرى',
      );
    if (!from.includes(r.status))
      throw new BadRequestException(`الطلب ${STATUS_LABEL[r.status]}`);
    return r;
  }

  private async move(
    tx: Tx,
    actor: AuthUser,
    before: Prisma.CustodyRequestGetPayload<object>,
    data: Prisma.CustodyRequestUncheckedUpdateInput,
  ) {
    const after = await tx.custodyRequest.update({
      where: { id: before.id, version: before.version },
      data: { ...data, version: { increment: 1 } },
    });
    await this.audit.log(
      {
        userId: actor.id,
        action: 'UPDATE',
        entity: 'custody_request',
        entityId: before.id,
        before,
        after,
      },
      tx,
    );
    return after;
  }

  /** Who asked hears what came of it. */
  private async tell(
    tx: Tx,
    r: { id: number; shipmentId: number; requestedById: number },
    title: string,
    body: string,
  ) {
    const shipment = await tx.shipment.findUniqueOrThrow({
      where: { id: r.shipmentId },
      select: { fileNo: true },
    });
    await alertUsers(tx, [r.requestedById], {
      kind: 'CUSTODY_REQUEST',
      title: `${title} · ${shipment.fileNo}`,
      body,
      link: `/shipments/${r.shipmentId}`,
      key: `custody-request:${r.id}:done`,
      shipmentId: r.shipmentId,
    });
  }

  private async names(rows: Row[]) {
    const ids = [
      ...new Set(
        rows.flatMap((r) =>
          [r.requestedById, r.reviewedById, r.paidById].filter(
            (x): x is number => !!x,
          ),
        ),
      ),
    ];
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        email: true,
        employee: { select: { fullName: true } },
      },
    });
    return new Map(
      users.map((u) => [u.id, u.employee?.fullName ?? u.email.split('@')[0]]),
    );
  }
}
