import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApprovalStatus,
  CancellationStatus,
  MovementSource,
  Prisma,
} from '@prisma/client';
import { AuditService } from '../../audit/audit.service';
import { AuthUser, can } from '../../auth/auth-user';
import { alertUsers, usersWithPermission } from '../../inbox/alert-users';
import { PrismaService, Tx } from '../../prisma/prisma.service';
import { APPROVABLE } from '../approvals/approvable';
import { refreshSettlementCards } from '../card-payments.service';
import { claimDocument } from '../document-version';
import { LedgerService } from '../ledger.service';
import { formatAmount, todayCairo } from '../money';
import { PartyBoxesService } from '../party-boxes.service';

/** The money documents that may be cancelled. */
export const CANCELABLE = [
  'EXPENSE',
  'CARD',
  'FEE_PAYMENT',
  'TRANSPORT',
  'SALARY',
  'ADVANCE',
  'TRANSFER',
  'OTHER',
  'PARTY',
  'PARTY_BOX',
] as const;
export type CancelableType = (typeof CANCELABLE)[number];

/** Each one's money in the ledger (a sister company's box keeps its own lines). */
const SOURCE: Record<CancelableType, MovementSource | null> = {
  EXPENSE: 'EXPENSE',
  CARD: 'CARD_PAYMENT',
  FEE_PAYMENT: 'FEE_PAYMENT',
  TRANSPORT: 'TRANSPORT_PAYMENT',
  SALARY: 'SALARY',
  ADVANCE: 'ADVANCE',
  TRANSFER: 'TRANSFER',
  OTHER: 'OTHER',
  PARTY: 'PARTY',
  PARTY_BOX: null,
};

/** What each one moved, in its currency (shown on the request and in the alerts). */
const AMOUNT: Record<CancelableType, string> = {
  EXPENSE: '"amount" + "bank_charges"',
  CARD: '"amount" + "commission"',
  FEE_PAYMENT: '"amount" + "bank_charges"',
  TRANSPORT: '"amount" + "bank_charges"',
  SALARY: '"net"',
  ADVANCE: '"amount"',
  TRANSFER: '"amount" + "bank_charges"',
  OTHER: '"amount"',
  PARTY: '"amount" + "bank_charges"',
  PARTY_BOX: '"amount"',
};

interface Doc {
  id: number;
  approval_status: ApprovalStatus;
  created_by: number;
  amount: Prisma.Decimal;
  currency: string | null;
}

/** Where the cancellations and the requests are handled. */
const LINK = '/approvals';

/**
 * Cancelling a money document: its money comes back by a reversal dated the cancel day
 * (closed days and months stay as they were), the document stays as «ملغاة» and leaves
 * every account, statement and report. Who cancels: its recorder while no one has
 * acted on it, the financial relations manager and the CEO; the accounts manager asks,
 * and the financial relations manager decides.
 */
@Injectable()
export class CancellationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly boxes: PartyBoxesService,
    private readonly audit: AuditService,
  ) {}

  /** The document's live request or cancellation, and what this user may do with it. */
  async state(actor: AuthUser, type: CancelableType, id: number) {
    const doc = await this.load(this.prisma, type, id);
    const live = await this.prisma.documentCancellation.findFirst({
      where: {
        docType: type,
        docId: id,
        status: { in: ['REQUESTED', 'CANCELLED'] },
      },
      include: PEOPLE,
    });
    return {
      cancellation: live,
      canCancel:
        !live && doc.approval_status !== 'CANCELLED' && this.direct(actor, doc),
      canRequest:
        !live &&
        doc.approval_status !== 'CANCELLED' &&
        !this.direct(actor, doc) &&
        can(actor, 'finance.cancel.request'),
      canDecide: live?.status === 'REQUESTED' && mayDecide(actor),
    };
  }

  /** Cancels it now, or (the accounts manager) asks for it. */
  async cancel(
    actor: AuthUser,
    type: CancelableType,
    id: number,
    reason: string,
    version: number,
  ) {
    const text = reason.trim();
    return this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, type, id, version);
      const doc = await this.load(tx, type, id);
      if (doc.approval_status === 'CANCELLED')
        throw new BadRequestException('الحركة ملغاة بالفعل');
      const live = await tx.documentCancellation.findFirst({
        where: { docType: type, docId: id, status: 'REQUESTED' },
      });
      if (this.direct(actor, doc)) {
        const row = live
          ? await tx.documentCancellation.update({
              where: { id: live.id },
              data: { reason: text },
            })
          : await tx.documentCancellation.create({
              data: {
                docType: type,
                docId: id,
                status: 'REQUESTED',
                reason: text,
                requestedById: actor.id,
              },
            });
        await this.execute(tx, actor, type, doc, row.id);
        return { status: 'CANCELLED' as CancellationStatus };
      }
      if (!can(actor, 'finance.cancel.request'))
        throw new ForbiddenException(
          'الإلغاء لصاحب الحركة قبل مراجعتها، أو لمدير العلاقات المالية والمدير التنفيذي',
        );
      if (live) throw new ConflictException('طُلب إلغاء هذه الحركة من قبل');
      const row = await tx.documentCancellation.create({
        data: {
          docType: type,
          docId: id,
          status: 'REQUESTED',
          reason: text,
          requestedById: actor.id,
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CANCEL_REQUEST',
          entity: APPROVABLE[type].table,
          entityId: id,
          after: { reason: text },
        },
        tx,
      );
      await this.alert(tx, actor, row.id, {
        title: `طلب إلغاء ${APPROVABLE[type].label} #${id}`,
        body: `${this.money(doc)} · ${text} · بانتظار مدير العلاقات المالية`,
      });
      return { status: 'REQUESTED' as CancellationStatus };
    });
  }

  /** The financial relations manager (or the CEO) decides an accounts manager's request. */
  async decide(
    actor: AuthUser,
    requestId: number,
    approve: boolean,
    reason?: string,
  ) {
    if (!mayDecide(actor))
      throw new ForbiddenException(
        'البت في طلبات الإلغاء لمدير العلاقات المالية',
      );
    return this.prisma.$transaction(async (tx) => {
      const [row] = await tx.$queryRaw<{ id: number }[]>`
        SELECT "id" FROM "document_cancellations" WHERE "id" = ${requestId} FOR UPDATE`;
      if (!row) throw new NotFoundException('طلب الإلغاء غير موجود');
      const request = await tx.documentCancellation.findUniqueOrThrow({
        where: { id: requestId },
      });
      if (request.status !== 'REQUESTED')
        throw new BadRequestException('تم البت في هذا الطلب من قبل');
      const type = request.docType as CancelableType;
      if (!approve) {
        if (!reason || reason.trim().length < 3)
          throw new BadRequestException('أدخل سبب رفض الإلغاء');
        await tx.documentCancellation.update({
          where: { id: requestId },
          data: {
            status: 'DECLINED',
            decidedById: actor.id,
            decidedAt: new Date(),
            declineReason: reason.trim(),
          },
        });
        await this.audit.log(
          {
            userId: actor.id,
            action: 'CANCEL_DECLINE',
            entity: APPROVABLE[type].table,
            entityId: request.docId,
            after: { reason: reason.trim() },
          },
          tx,
        );
        await alertUsers(tx, [request.requestedById], {
          kind: 'CANCELLATION',
          title: `رُفض إلغاء ${APPROVABLE[type].label} #${request.docId}`,
          body: reason.trim(),
          link: LINK,
          key: `CANCEL:${requestId}:DECLINED`,
          exceptUserId: actor.id,
        });
        return { status: 'DECLINED' as CancellationStatus };
      }
      // the document as it is now: a change since the request is checked again
      await tx.$executeRaw`
        UPDATE ${Prisma.raw(`"${APPROVABLE[type].table}"`)} SET "version" = "version" + 1
         WHERE "id" = ${request.docId}`;
      const doc = await this.load(tx, type, request.docId);
      if (doc.approval_status === 'CANCELLED')
        throw new BadRequestException('الحركة ملغاة بالفعل');
      await this.execute(
        tx,
        actor,
        type,
        doc,
        requestId,
        request.requestedById,
      );
      return { status: 'CANCELLED' as CancellationStatus };
    });
  }

  /** The requests waiting and the latest cancellations, for the approvals page. */
  async list(status?: CancellationStatus) {
    const rows = await this.prisma.documentCancellation.findMany({
      where: status ? { status } : {},
      include: PEOPLE,
      orderBy: { requestedAt: 'desc' },
      take: 200,
    });
    // each document's amount and currency, for the list
    const docs = new Map<string, Doc>();
    for (const type of CANCELABLE) {
      const ids = rows.filter((r) => r.docType === type).map((r) => r.docId);
      if (!ids.length) continue;
      for (const d of await this.loadMany(type, ids))
        docs.set(`${type}:${d.id}`, d);
    }
    return rows.map((r) => {
      const d = docs.get(`${r.docType}:${r.docId}`);
      return {
        ...r,
        label: APPROVABLE[r.docType as CancelableType].label,
        amount: d?.amount.toFixed(2) ?? null,
        currency: d?.currency ?? null,
      };
    });
  }

  /** Who cancels without asking: the CEO, the financial relations manager, or the recorder before any step. */
  private direct(actor: AuthUser, doc: Doc) {
    return (
      mayDecide(actor) ||
      (doc.created_by === actor.id &&
        (doc.approval_status === 'PENDING' ||
          doc.approval_status === 'REJECTED'))
    );
  }

  /**
   * The cancellation itself: the document's own guards, its money back on the cancel day,
   * its links undone, and the status «ملغاة».
   */
  private async execute(
    tx: Tx,
    actor: AuthUser,
    type: CancelableType,
    doc: Doc,
    rowId: number,
    requestedBy?: number,
  ) {
    const day = todayCairo();
    await this.guard(tx, type, doc.id);
    const source = SOURCE[type];
    if (source)
      await this.ledger.reverseDocument(tx, source, doc.id, actor.id, day);
    if (type === 'PARTY')
      await this.boxes.reverse(tx, { partyMovementId: doc.id }, actor.id, day);
    if (type === 'PARTY_BOX')
      await this.boxes.reverse(tx, { entryId: doc.id }, actor.id, day);
    await tx.$executeRaw`
      UPDATE ${Prisma.raw(`"${APPROVABLE[type].table}"`)}
         SET "approval_status" = 'CANCELLED'::"ApprovalStatus", "updated_at" = now()
       WHERE "id" = ${doc.id}`;
    if (type === 'CARD') await this.afterCard(tx, doc.id);
    const row = await tx.documentCancellation.update({
      where: { id: rowId },
      data: {
        status: 'CANCELLED',
        previousStatus: doc.approval_status,
        decidedById: actor.id,
        decidedAt: new Date(),
        cancelDate: day,
      },
    });
    await this.audit.log(
      {
        userId: actor.id,
        action: 'CANCEL',
        entity: APPROVABLE[type].table,
        entityId: doc.id,
        before: { approvalStatus: doc.approval_status },
        after: { approvalStatus: 'CANCELLED', reason: row.reason },
      },
      tx,
    );
    await this.alert(
      tx,
      actor,
      rowId,
      {
        title: `إلغاء ${APPROVABLE[type].label} #${doc.id}`,
        body: `${this.money(doc)} · ${row.reason}`,
      },
      requestedBy,
    );
  }

  /** What would be left wrong by the cancellation: refused, saying why. */
  private async guard(tx: Tx, type: CancelableType, id: number) {
    if (type === 'CARD') {
      const [s] = await tx.$queryRaw<
        { status: string | null; file_no: string }[]
      >`
        SELECT a."status"::text AS status, s."file_no" FROM "card_payments" p
          JOIN "shipments" s ON s."id" = p."shipment_id"
          LEFT JOIN "shipment_accounts" a ON a."shipment_id" = p."shipment_id"
         WHERE p."id" = ${id}`;
      if (s?.status && s.status !== 'OPEN')
        throw new BadRequestException(
          `حساب الشحنة ${s.file_no} صدرت فواتيره: افتحه أولاً ثم ألغِ إيصال الفيزا`,
        );
    }
    if (type === 'ADVANCE') {
      // what the salaries took off it stays taken: they are changed first
      const [a] = await tx.$queryRaw<
        { employee_id: number; amount: Prisma.Decimal; left: Prisma.Decimal }[]
      >`
        SELECT v."employee_id", v."amount",
               (SELECT coalesce(sum(x."amount"), 0) FROM "employee_advances" x
                 WHERE x."employee_id" = v."employee_id" AND x."approval_status" <> 'CANCELLED')
             - (SELECT coalesce(sum(s."advance_deduction"), 0) FROM "salary_payments" s
                 WHERE s."employee_id" = v."employee_id" AND s."approval_status" <> 'CANCELLED') AS left
          FROM "employee_advances" v WHERE v."id" = ${id} FOR UPDATE`;
      if (a && new Prisma.Decimal(a.left).minus(a.amount).isNegative()) {
        const salaries = await tx.salaryPayment.findMany({
          where: {
            employeeId: a.employee_id,
            advanceDeduction: { gt: 0 },
            approvalStatus: { not: 'CANCELLED' },
          },
          select: { id: true, salaryMonth: true, advanceDeduction: true },
          orderBy: { salaryMonth: 'desc' },
        });
        throw new BadRequestException({
          message: `خُصم من سلف الموظف في المرتبات أكثر مما يبقى بعد إلغاء هذه السلفة (${formatAmount(a.amount)}): عدّل خصم السلف في المرتبات أولاً`,
          salaries: salaries.map((s) => ({
            id: s.id,
            month: s.salaryMonth.toISOString().slice(0, 7),
            deduction: s.advanceDeduction.toFixed(2),
          })),
        });
      }
    }
    if (type === 'OTHER') {
      // an interest given to the owner stays within what the bank paid
      const [m] = await tx.$queryRaw<
        {
          kind: string;
          direction: string;
          account_id: number;
          amount: Prisma.Decimal;
        }[]
      >`SELECT "kind"::text, "direction"::text, "account_id", "amount" FROM "other_movements" WHERE "id" = ${id}`;
      if (m?.kind === 'INTEREST' && m.direction === 'IN') {
        const [r] = await tx.$queryRaw<{ left: Prisma.Decimal }[]>`
          SELECT coalesce(sum(CASE WHEN "direction" = 'IN' THEN "amount" ELSE -"amount" END), 0) AS left
            FROM "other_movements"
           WHERE "account_id" = ${m.account_id} AND "kind" = 'INTEREST'
             AND "approval_status" NOT IN ('REJECTED', 'CANCELLED') AND "id" <> ${id}`;
        if (new Prisma.Decimal(r.left).isNegative())
          throw new BadRequestException(
            'صُرف من العائد الدائن للمالك أكثر مما يبقى بعد إلغاء هذا العائد: ألغِ الصرف أولاً',
          );
      }
    }
  }

  /** A visa receipt leaves its settlement and its lines on the shipment's statement. */
  private async afterCard(tx: Tx, id: number) {
    const p = await tx.cardPayment.update({
      where: { id },
      data: { settlementId: null },
      select: { shipmentId: true },
    });
    await tx.$executeRaw`
      DELETE FROM "statement_exclusions" WHERE "source" IN ('CARD', 'CARD_FEE') AND "ref_id" = ${id}`;
    await tx.$executeRaw`
      DELETE FROM "statement_line_settings" WHERE "source" IN ('CARD', 'CARD_FEE') AND "ref_id" = ${id}`;
    await refreshSettlementCards(tx, p.shipmentId);
  }

  /** To the financial relations manager and the CEO (and who asked), not to who acted. */
  private async alert(
    tx: Tx,
    actor: AuthUser,
    rowId: number,
    a: { title: string; body: string },
    requestedBy?: number,
  ) {
    const ceo = await tx.user.findMany({
      where: { deletedAt: null, isActive: true, role: { isSystem: true } },
      select: { id: true },
    });
    const users = [
      ...(await usersWithPermission(tx, 'finance.cancel')),
      ...ceo.map((u) => u.id),
      ...(requestedBy ? [requestedBy] : []),
    ];
    await alertUsers(tx, users, {
      kind: 'CANCELLATION',
      title: a.title,
      body: `${a.body} · ${actor.email}`,
      link: LINK,
      key: `CANCEL:${rowId}:${a.title}`,
      exceptUserId: actor.id,
    });
  }

  private money(doc: Doc) {
    return `${formatAmount(doc.amount)} ${doc.currency === 'USD' ? '$' : 'ج'}`;
  }

  private async load(db: Tx | PrismaService, type: CancelableType, id: number) {
    const [doc] = await this.select(db, type, [id]);
    if (!doc)
      throw new NotFoundException(`${APPROVABLE[type].label} غير موجود`);
    return doc;
  }

  private loadMany(type: CancelableType, ids: number[]) {
    return this.select(this.prisma, type, ids);
  }

  private select(db: Tx | PrismaService, type: CancelableType, ids: number[]) {
    const currency =
      type === 'PARTY_BOX'
        ? Prisma.sql`(SELECT b."currency"::text FROM "party_boxes" b WHERE b."id" = d."box_id")`
        : type === 'OTHER'
          ? Prisma.sql`(SELECT a."currency"::text FROM "money_accounts" a WHERE a."id" = d."account_id")`
          : type === 'CARD' || type === 'TRANSPORT'
            ? Prisma.sql`'EGP'`
            : Prisma.sql`d."currency"::text`;
    return db.$queryRaw<Doc[]>`
      SELECT d."id", d."approval_status", d."created_by",
             ${Prisma.raw(AMOUNT[type].replace(/"(\w+)"/g, 'd."$1"'))} AS amount,
             ${currency} AS currency
        FROM ${Prisma.raw(`"${APPROVABLE[type].table}"`)} d
       WHERE d."id" IN (${Prisma.join(ids)})`;
  }
}

const PEOPLE = {
  requestedBy: { select: { id: true, email: true } },
  decidedBy: { select: { id: true, email: true } },
} as const;

/** The financial relations manager and the CEO cancel directly and decide the requests. */
const mayDecide = (actor: AuthUser) =>
  can(actor, 'finance.cancel') || can(actor, 'finance.approved.edit');
