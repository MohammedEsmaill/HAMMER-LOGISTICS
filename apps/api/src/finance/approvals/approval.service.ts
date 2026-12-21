import { seesSpecial } from '../../shipments/special-case';
import { directLabel } from '../direct-payments';
import { bankChargesOf } from '../bank-charges';
import { misplacedCards } from '../card-misuse';
import { approvedForClearer } from '../clearer-messages';
import { recomputeClientPayments } from '../client-allocation';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApprovalStatus, Prisma } from '@prisma/client';
import { foldArabic, foldSql, westernDigits } from '../../common/arabic-search';
import { AuditService } from '../../audit/audit.service';
import { AuthUser, can } from '../../auth/auth-user';
import { Permission } from '../../auth/permissions';
import { PrismaService, Tx } from '../../prisma/prisma.service';
import { ApprovalQueryDto } from './approval.dto';
import { revertSettlement } from '../clearer-settlements.service';
import {
  APPROVABLE,
  ApprovableType,
  ApprovalFlow,
  RESTRICTED_TYPES,
} from './approvable';

export { APPROVABLE, APPROVABLE_TYPES } from './approvable';
export type { ApprovableType } from './approvable';

export type ApprovalAction =
  | 'review'
  | 'manager-approve'
  | 'approve'
  | 'reject'
  /** فك الاعتماد: who took the last step (short of the final approval) takes it back */
  | 'unapprove';

interface Step {
  from: ApprovalStatus | ApprovalStatus[];
  to: ApprovalStatus;
  permission: Permission;
  by: string;
}

/** Each step: the status it starts from, the one it leads to, who may take it. */
const THREE_LEVEL_STEPS: Partial<
  Record<Exclude<ApprovalAction, 'reject' | 'unapprove'>, Step>
> = {
  review: {
    from: 'PENDING',
    to: 'REVIEWED',
    permission: 'finance.review',
    by: 'reviewed',
  },
  'manager-approve': {
    from: 'REVIEWED',
    to: 'MANAGER_APPROVED',
    permission: 'finance.manager_approve',
    by: 'manager',
  },
  approve: {
    from: 'MANAGER_APPROVED',
    to: 'APPROVED',
    permission: 'finance.approve',
    by: 'approved',
  },
};

const FINAL_ONLY_STEPS: Partial<
  Record<Exclude<ApprovalAction, 'reject' | 'unapprove'>, Step>
> = {
  approve: {
    from: 'PENDING',
    to: 'APPROVED',
    permission: 'finance.approve',
    by: 'approved',
  },
};

/** Review by the accounts manager, then the general auditor's approval. */
const TWO_LEVEL_STEPS: Partial<
  Record<Exclude<ApprovalAction, 'reject' | 'unapprove'>, Step>
> = {
  review: {
    from: 'PENDING',
    to: 'REVIEWED',
    permission: 'finance.review',
    by: 'reviewed',
  },
  approve: {
    // documents the accounts manager approved under the old flow go on to approval too
    from: ['REVIEWED', 'MANAGER_APPROVED'],
    to: 'APPROVED',
    permission: 'finance.approve',
    by: 'approved',
  },
};

const STEPS: Record<ApprovalFlow, typeof THREE_LEVEL_STEPS> = {
  TWO_LEVELS: TWO_LEVEL_STEPS,
  THREE_LEVELS: THREE_LEVEL_STEPS,
  FINAL_ONLY: FINAL_ONLY_STEPS,
};

/** Whose turn it is at each status: that level may move it on or reject it. */
const TURNS: Record<
  ApprovalFlow,
  Partial<Record<ApprovalStatus, Permission>>
> = {
  TWO_LEVELS: {
    PENDING: 'finance.review',
    REVIEWED: 'finance.approve',
    MANAGER_APPROVED: 'finance.approve',
  },
  THREE_LEVELS: {
    PENDING: 'finance.review',
    REVIEWED: 'finance.manager_approve',
    MANAGER_APPROVED: 'finance.approve',
  },
  FINAL_ONLY: { PENDING: 'finance.approve' },
};

const turnOf = (type: ApprovableType, status: ApprovalStatus) =>
  TURNS[APPROVABLE[type].flow][status];

/**
 * A special-case client's (حالة خاصة) invoices: one step, by who keeps its accounts
 * (issued by one of them, they are approved at once).
 */
const SPECIAL_STEP: Step = {
  from: 'PENDING',
  to: 'APPROVED',
  permission: 'finance.special.approve',
  by: 'approved',
};
const specialTurn = (status: ApprovalStatus): Permission | undefined =>
  status === 'PENDING' ? 'finance.special.approve' : undefined;
/** In financial_operations_v: the invoices of special-case clients. */
const SPECIAL_INVOICE = Prisma.sql`(v."type" = 'INVOICE' AND v."id" IN (
  SELECT i."id" FROM "invoices" i JOIN "shipments" s ON s."id" = i."shipment_id"
    JOIN "clients" c ON c."id" = s."client_id" WHERE c."special_case"))`;

/**
 * Nobody reviews their own document; the final approval (the accounts manager's) may
 * be given to one's own, once it was reviewed by someone else.
 */
const ownAllowed = (permission: Permission | undefined) =>
  permission === 'finance.approve';

/** Salary data (salaries, advances) is seen by payroll, the general auditor and the CEO. */
export function canSeeRestricted(actor: AuthUser): boolean {
  return (
    can(actor, 'finance.payroll.manage') ||
    can(actor, 'finance.bank.record') ||
    can(actor, 'finance.review') ||
    can(actor, 'finance.approve')
  );
}

export const APPROVAL_PERMISSIONS: Permission[] = [
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
];

/** The approval columns every financial document carries, reset by an edit. */
export const APPROVAL_RESET = {
  approvalStatus: 'PENDING',
  reviewedById: null,
  reviewedAt: null,
  managerById: null,
  managerAt: null,
  approvedById: null,
  approvedAt: null,
  rejectedById: null,
  rejectedAt: null,
  rejectionReason: null,
} as const;

interface DocumentRow {
  id: number;
  approval_status: ApprovalStatus;
  created_by: number;
  version: number;
}

export interface FinancialOperation {
  type: ApprovableType;
  id: number;
  currency: string;
  amount: Prisma.Decimal;
  operation_date: Date;
  approval_status: ApprovalStatus;
  created_by: number;
  created_at: Date;
  version: number;
  rejection_reason: string | null;
  /** who the document is with: client, supplier, clearer, employee ... */
  party: string | null;
  file_no: string | null;
}

/**
 * The 3-level approval of every financial document (spec section 15). Approval
 * reviews what already happened: balances moved when the document was saved.
 */
/** The numbers each kind of document is searched by (its own table's columns). */
const SEARCH_NUMBERS: Partial<Record<ApprovableType, string[]>> = {
  TRANSFER: ['cheque_no'],
  SALARY: ['reference'],
  ADVANCE: ['reference'],
  EXPENSE: ['receipt_no', 'reference'],
  CUSTODY: ['custody_no', 'extra_reference'],
  INVOICE: ['invoice_no', 'tax_serial'],
  COLLECTION: ['reference'],
  PARTY: ['reference'],
  SETTLEMENT: ['settlement_no'],
  CARD: ['reference'],
  PERMIT_COPY: ['reference'],
  TRANSPORT_CLAIM: ['invoice_no', 'tax_invoice_no'],
  TRANSPORT: ['reference'],
  ASSET: ['reference', 'invoice_no'],
};

@Injectable()
export class ApprovalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async act(
    actor: AuthUser,
    type: ApprovableType,
    id: number,
    action: ApprovalAction,
    version: number,
    reason?: string,
  ) {
    const { table, restricted } = APPROVABLE[type];
    if (restricted && !canSeeRestricted(actor)) {
      throw new NotFoundException('الحركة غير موجودة');
    }
    return this.prisma.$transaction(async (tx) => {
      const doc = await this.find(tx, table, id);
      if (type === 'CUSTODY') {
        // a custody is approved once, issue and settlement together
        const [custody] = await tx.$queryRaw<
          { status: string; holder: string }[]
        >`
          SELECT "status"::text, "holder_type"::text AS holder FROM "custodies" WHERE "id" = ${id}`;
        // a clearer's custody is approved when given: his shipment's settlement on its own
        if (custody?.holder !== 'CLEARER' && custody?.status !== 'SETTLED') {
          throw new BadRequestException('تُعتمد العهدة بعد التصفية');
        }
      }
      if (doc.version !== version) {
        throw new ConflictException(
          'عُدّلت الحركة بعد أن فتحتها، حدّث الصفحة وحاول مرة أخرى',
        );
      }
      // فك الاعتماد: the step just taken is taken back, so the one before may edit again
      if (action === 'unapprove') {
        if (type === 'INVOICE')
          throw new BadRequestException(
            'فك اعتماد الفواتير غير متاح: تُرفض لتعود إلى محاسب العملاء',
          );
        const undone = (
          Object.values(STEPS[APPROVABLE[type].flow]) as Step[]
        ).find((s) => s.to === doc.approval_status && s.to !== 'APPROVED');
        if (!undone)
          throw new BadRequestException(
            doc.approval_status === 'APPROVED'
              ? 'تم الاعتماد النهائي، والتعديل بعده للمدير التنفيذي'
              : 'لا يوجد اعتماد يمكن فكّه في هذه المرحلة',
          );
        if (!can(actor, undone.permission))
          throw new ForbiddenException('فك الاعتماد لمن يملك هذه المرحلة');
        const back = [undone.from].flat()[0];
        await tx.$executeRaw`
          UPDATE ${Prisma.raw(`"${table}"`)}
             SET "approval_status" = ${back}::"ApprovalStatus",
                 ${Prisma.raw(`"${undone.by}_by"`)} = NULL, ${Prisma.raw(`"${undone.by}_at"`)} = NULL,
                 "version" = "version" + 1, "updated_at" = now()
           WHERE "id" = ${id}`;
        await this.audit.log(
          {
            userId: actor.id,
            action: 'APPROVAL_UNAPPROVE',
            entity: table,
            entityId: id,
            before: { approvalStatus: doc.approval_status },
            after: { approvalStatus: back },
          },
          tx,
        );
        return { type, id, approvalStatus: back, version: doc.version + 1 };
      }
      const special =
        type === 'INVOICE' && (await this.specialInvoices(tx, [id])).has(id);
      if (special && !seesSpecial(actor))
        throw new NotFoundException('الحركة غير موجودة');
      const turn = special
        ? specialTurn(doc.approval_status)
        : turnOf(type, doc.approval_status);
      const needed =
        action === 'reject'
          ? turn
          : special
            ? SPECIAL_STEP.permission
            : STEPS[APPROVABLE[type].flow][action]?.permission;
      if (doc.created_by === actor.id && !ownAllowed(needed)) {
        throw new ForbiddenException('لا يمكنك مراجعة حركة سجّلتها بنفسك');
      }
      let set: Prisma.Sql;
      let to: ApprovalStatus;
      if (action === 'reject') {
        if (!turn) {
          throw new BadRequestException(
            doc.approval_status === 'APPROVED'
              ? 'تم اعتماد الحركة بالفعل'
              : 'الحركة مرفوضة بالفعل وبانتظار تعديل صاحبها',
          );
        }
        if (!can(actor, turn)) {
          throw new ForbiddenException('ليس دورك في هذه الحركة');
        }
        if (!reason || reason.trim().length < 3) {
          throw new BadRequestException('أدخل سبب الرفض');
        }
        to = 'REJECTED';
        set = Prisma.sql`"rejected_by" = ${actor.id}, "rejected_at" = now(), "rejection_reason" = ${reason.trim()}`;
      } else {
        // review or approve: the one step
        const step = special
          ? action === 'review' || action === 'approve'
            ? SPECIAL_STEP
            : undefined
          : STEPS[APPROVABLE[type].flow][action];
        if (!step) {
          throw new BadRequestException(
            `هذه الخطوة ليست ضمن دورة اعتماد ${APPROVABLE[type].label}`,
          );
        }
        if (!can(actor, step.permission)) {
          throw new ForbiddenException('ليس لديك صلاحية لهذا الإجراء');
        }
        if (![step.from].flat().includes(doc.approval_status)) {
          throw new BadRequestException(
            `الحركة ليست في هذه المرحلة (حالتها: ${STATUS_LABELS[doc.approval_status]})`,
          );
        }
        to = step.to;
        set = Prisma.sql`${Prisma.raw(`"${step.by}_by"`)} = ${actor.id}, ${Prisma.raw(`"${step.by}_at"`)} = now()`;
      }
      await tx.$executeRaw`
        UPDATE ${Prisma.raw(`"${table}"`)}
           SET "approval_status" = ${to}::"ApprovalStatus", ${set},
               "version" = "version" + 1, "updated_at" = now()
         WHERE "id" = ${id}`;
      await this.audit.log(
        {
          userId: actor.id,
          action: `APPROVAL_${action.toUpperCase().replace('-', '_')}`,
          entity: table,
          entityId: id,
          before: { approvalStatus: doc.approval_status },
          after: { approvalStatus: to, ...(reason ? { reason } : {}) },
        },
        tx,
      );
      if (type === 'INVOICE')
        await this.invoiceCycle(
          tx,
          actor,
          id,
          doc.approval_status,
          to,
          set,
          reason,
        );
      // a rejected settlement goes back to its accountant: until he saves it again,
      // everything is as before it (the custodies open, the clearer's balance untouched)
      if (to === 'REJECTED' && type === 'SETTLEMENT')
        await revertSettlement(tx, id, false);
      // the clearer hears of his settlement or permit copy once it is approved, not before
      if (
        to === 'APPROVED' &&
        (type === 'SETTLEMENT' || type === 'PERMIT_COPY')
      )
        await approvedForClearer(tx, type, id);
      // the running account: approved invoices are owed, rejected collections drop out
      if (type === 'INVOICE' || type === 'COLLECTION') {
        const [owner] = await tx.$queryRaw<{ client_id: number }[]>(
          type === 'INVOICE'
            ? Prisma.sql`SELECT s."client_id" FROM "invoices" i JOIN "shipments" s ON s."id" = i."shipment_id" WHERE i."id" = ${id}`
            : Prisma.sql`SELECT "client_id" FROM "collections" WHERE "id" = ${id}`,
        );
        if (owner) await recomputeClientPayments(tx, owner.client_id);
      }
      return { type, id, approvalStatus: to, version: doc.version + 1 };
    });
  }

  /**
   * A shipment's invoices go through approval together: the step taken on one is taken
   * on the others waiting at the same step. The accounts manager's approval finishes
   * the shipment; a rejection voids them and gives the account back to the client
   * accountant to correct and issue again.
   */
  private async invoiceCycle(
    tx: Tx,
    actor: AuthUser,
    id: number,
    from: ApprovalStatus,
    to: ApprovalStatus,
    set: Prisma.Sql,
    reason?: string,
  ) {
    const [{ shipment_id: shipmentId, supplement, type }] = await tx.$queryRaw<
      { shipment_id: number; supplement: number | null; type: string }[]
    >`SELECT "shipment_id", "supplement", "type"::text AS "type" FROM "invoices" WHERE "id" = ${id}`;
    // a فاتورة إضافية goes through on its own; rejected, it waits for its correction
    if (type === 'EXTRA') {
      await this.audit.log(
        {
          userId: actor.id,
          action: `INVOICES_${to}`,
          entity: 'invoice',
          entityId: id,
          after: { status: to, ...(reason ? { reason } : {}) },
        },
        tx,
      );
      return;
    }
    // a supplementary STATEMENT after the shipment is finished goes through on its own;
    // rejected, it alone is voided
    const finished = await tx.shipmentAccount.findFirst({
      where: { shipmentId, status: 'FINISHED' },
      select: { shipmentId: true },
    });
    if (supplement !== null && finished) {
      if (to === 'REJECTED')
        await tx.invoice.update({
          where: { id },
          data: {
            voidedAt: new Date(),
            voidedById: actor.id,
            notes: `رُفضت: ${reason ?? ''}`.trim(),
          },
        });
      await this.audit.log(
        {
          userId: actor.id,
          action: `INVOICES_${to}`,
          entity: 'invoice',
          entityId: id,
          after: { status: to, ...(reason ? { reason } : {}) },
        },
        tx,
      );
      return;
    }
    await tx.$executeRaw`
      UPDATE "invoices"
         SET "approval_status" = ${to}::"ApprovalStatus", ${set},
             "version" = "version" + 1, "updated_at" = now()
       WHERE "shipment_id" = ${shipmentId} AND "id" <> ${id}
         AND "voided_at" IS NULL AND "type"::text <> 'EXTRA'
         AND "approval_status" = ${from}::"ApprovalStatus"`;
    if (to === 'APPROVED') {
      await tx.shipmentAccount.updateMany({
        where: { shipmentId, status: 'ISSUED' },
        data: {
          status: 'FINISHED',
          finishedAt: new Date(),
          finishedById: actor.id,
          version: { increment: 1 },
        },
      });
    } else if (to === 'REJECTED') {
      await tx.invoice.updateMany({
        where: { shipmentId, voidedAt: null, type: { not: 'EXTRA' } },
        data: {
          voidedAt: new Date(),
          voidedById: actor.id,
          notes: `رُفضت: ${reason ?? ''}`.trim(),
        },
      });
      await tx.shipmentAccount.updateMany({
        where: { shipmentId, status: 'ISSUED' },
        data: {
          status: 'OPEN',
          reopenCount: { increment: 1 },
          version: { increment: 1 },
        },
      });
    }
    await this.audit.log(
      {
        userId: actor.id,
        action: `INVOICES_${to}`,
        entity: 'shipment_account',
        entityId: shipmentId,
        after: { status: to, ...(reason ? { reason } : {}) },
      },
      tx,
    );
  }

  /** The approval screen: every document, filtered, newest first. */
  async list(actor: AuthUser, q: ApprovalQueryDto) {
    const where: Prisma.Sql[] = [];
    if (q.status) where.push(Prisma.sql`"approval_status" = ${q.status}`);
    if (q.type) where.push(Prisma.sql`"type" = ${q.type}`);
    if (q.from) where.push(Prisma.sql`"operation_date" >= ${q.from}`);
    if (q.to) where.push(Prisma.sql`"operation_date" <= ${q.to}`);
    if (q.createdBy) where.push(Prisma.sql`"created_by" = ${q.createdBy}`);
    if (q.minAmount !== undefined)
      where.push(Prisma.sql`"amount" >= ${q.minAmount}`);
    if (q.maxAmount !== undefined)
      where.push(Prisma.sql`"amount" <= ${q.maxAmount}`);
    if (q.mine) where.push(Prisma.sql`"created_by" = ${actor.id}`);
    if (q.search?.trim()) where.push(this.searchSql(q.search));
    if (q.passed) {
      const reviewerOnly =
        !can(actor, 'finance.approve') && can(actor, 'finance.review');
      where.push(
        reviewerOnly
          ? Prisma.sql`"approval_status" IN ('REVIEWED', 'MANAGER_APPROVED', 'APPROVED')`
          : Prisma.sql`"approval_status" = 'APPROVED'`,
      );
    }
    if (q.waiting) {
      const turns = this.turnsOf(actor);
      if (!turns.length)
        return { items: [], total: 0, page: q.page, pageSize: q.pageSize };
      where.push(Prisma.sql`(${Prisma.join(turns, ' OR ')})`);
    }
    if (!canSeeRestricted(actor)) {
      where.push(Prisma.sql`"type" NOT IN (${Prisma.join(RESTRICTED_TYPES)})`);
    }
    if (!seesSpecial(actor)) where.push(Prisma.sql`NOT ${SPECIAL_INVOICE}`);
    // someone who only records documents sees their own
    if (
      !APPROVAL_PERMISSIONS.some((p) => can(actor, p)) &&
      !can(actor, 'finance.approved.edit') &&
      !can(actor, 'finance.edit.approved')
    ) {
      where.push(Prisma.sql`"created_by" = ${actor.id}`);
    }
    const filter = where.length
      ? Prisma.sql`WHERE ${Prisma.join(where, ' AND ')}`
      : Prisma.empty;
    const [rows, [{ total }]] = await Promise.all([
      this.prisma.$queryRaw<
        (FinancialOperation & {
          created_by_email: string;
          created_by_name: string;
        })[]
      >`
        SELECT v.*, u."email" AS "created_by_email", COALESCE(ue."full_name", uc."full_name", split_part(u."email", '@', 1)) AS "created_by_name"
          FROM "financial_operations_v" v JOIN "users" u ON u."id" = v."created_by"
          LEFT JOIN "employees" ue ON ue."id" = u."employee_id" LEFT JOIN "clearers" uc ON uc."id" = u."clearer_id"
          ${filter}
         ORDER BY v."acted_at" DESC, v."created_at" DESC, v."id" DESC
         LIMIT ${q.pageSize} OFFSET ${(q.page - 1) * q.pageSize}`,
      this.prisma.$queryRaw<{ total: bigint }[]>`
        SELECT count(*) AS "total" FROM "financial_operations_v" v ${filter}`,
    ]);
    // a payment to a permit-copy clearer that is his custody shows as one
    const feeIds = rows
      .filter((r) => r.type === 'FEE_PAYMENT')
      .map((r) => r.id);
    const custodyPayments = new Set(
      feeIds.length
        ? (
            await this.prisma.clearerFeePayment.findMany({
              where: { id: { in: feeIds }, kind: 'CUSTODY' },
              select: { id: true },
            })
          ).map((p) => p.id)
        : [],
    );
    // a transfer to a shipping line is kept with the custodies, but is not one
    const custodyIds = rows
      .filter((r) => r.type === 'CUSTODY')
      .map((r) => r.id);
    // a USD cash-box spend (WAY_OUT) is closed when recorded too
    const directTransfers = new Map(
      custodyIds.length
        ? (
            await this.prisma.custody.findMany({
              where: { id: { in: custodyIds }, directTransfer: true },
              select: { id: true, holderType: true },
            })
          ).map((c) => [c.id, directLabel(c.holderType)])
        : [],
    );
    // a bank's interest (عائد دائن) is kept with the other operations
    const otherIds = rows.filter((r) => r.type === 'OTHER').map((r) => r.id);
    const interest = new Set(
      otherIds.length
        ? (
            await this.prisma.otherMovement.findMany({
              where: { id: { in: otherIds }, kind: 'INTEREST' },
              select: { id: true },
            })
          ).map((o) => o.id)
        : [],
    );
    // إكراميات الصرف are kept with the permit copies, but are not one
    const copyIds = rows
      .filter((r) => r.type === 'PERMIT_COPY')
      .map((r) => r.id);
    const releaseTips = new Set(
      copyIds.length
        ? (
            await this.prisma.permitCopy.findMany({
              where: { id: { in: copyIds }, kind: 'TIPS' },
              select: { id: true },
            })
          ).map((c) => c.id)
        : [],
    );
    const charges = await bankChargesOf(this.prisma, rows);
    const misplaced = await misplacedCards(this.prisma, rows);
    const special = await this.specialInvoices(
      this.prisma,
      rows.filter((r) => r.type === 'INVOICE').map((r) => r.id),
    );
    const isSpecial = (r: { type: ApprovableType; id: number }) =>
      r.type === 'INVOICE' && special.has(r.id);
    return {
      items: rows.map((r) => ({
        type: r.type,
        typeLabel:
          r.type === 'FEE_PAYMENT' && custodyPayments.has(r.id)
            ? 'عهدة نسخ سماح'
            : r.type === 'CUSTODY' && directTransfers.has(r.id)
              ? directTransfers.get(r.id)!
              : r.type === 'OTHER' && interest.has(r.id)
                ? 'عائد دائن'
                : r.type === 'PERMIT_COPY' && releaseTips.has(r.id)
                  ? 'إكراميات صرف'
                  : APPROVABLE[r.type].label,
        party: r.party,
        fileNo: r.file_no,
        id: r.id,
        currency: r.currency,
        amount: r.amount,
        // the bank's charges on top of the amount, or null
        bankCharges: charges.get(`${r.type}:${r.id}`)?.toFixed(2) ?? null,
        // a visa spent outside its use: allowed, told to the reviewers
        warning: misplaced.get(`${r.type}:${r.id}`) ?? null,
        date: r.operation_date,
        approvalStatus: r.approval_status,
        createdBy: {
          id: r.created_by,
          email: r.created_by_email,
          name: r.created_by_name,
        },
        createdAt: r.created_at,
        version: r.version,
        rejectionReason: r.rejection_reason,
        // what this user may do with it now
        flow: isSpecial(r) ? 'FINAL_ONLY' : APPROVABLE[r.type].flow,
        // فك الاعتماد: who holds the step just taken (short of the final approval)
        canUnapprove:
          r.type !== 'INVOICE' &&
          (Object.values(STEPS[APPROVABLE[r.type].flow]) as Step[]).some(
            (s) =>
              s.to === r.approval_status &&
              s.to !== 'APPROVED' &&
              can(actor, s.permission),
          ),
        canAct: isSpecial(r)
          ? r.created_by !== actor.id &&
            r.approval_status === 'PENDING' &&
            can(actor, 'finance.special.approve')
          : (r.created_by !== actor.id ||
              ownAllowed(turnOf(r.type, r.approval_status))) &&
            !!turnOf(r.type, r.approval_status) &&
            can(actor, turnOf(r.type, r.approval_status)!),
      })),
      total: Number(total),
      page: q.page,
      pageSize: q.pageSize,
    };
  }

  /**
   * The search box: the operation as shown («تحصيل #2», «#2»), the party, the file
   * number, the amount, who recorded it, and each document's own numbers (a custody, a
   * settlement, an invoice or its tax serial, a receipt, a cheque, a reference); the
   * Arabic letter forms and digits folded, the codes without spaces or dashes.
   */
  private searchSql(raw: string): Prisma.Sql {
    const term = westernDigits(raw.trim());
    const escape = (t: string) => t.replace(/[\\%_]/g, (c) => `\\${c}`);
    const like = `%${escape(foldArabic(term))}%`;
    const code = `%${escape(term.toUpperCase().replace(/[\s-]/g, ''))}%`;
    const codeOf = (col: string) =>
      Prisma.sql`translate(upper(coalesce(${Prisma.raw(`"${col}"`)}, '')), ' -', '') LIKE ${code}`;
    const or: Prisma.Sql[] = [
      Prisma.sql`${foldSql(Prisma.sql`coalesce(v."party", '')`)} ILIKE ${like}`,
      Prisma.sql`translate(upper(coalesce(v."file_no", '')), ' -', '') LIKE ${code}`,
      // who recorded it
      Prisma.sql`v."created_by" IN (SELECT u."id" FROM "users" u
        LEFT JOIN "employees" e ON e."id" = u."employee_id"
        LEFT JOIN "clearers" c ON c."id" = u."clearer_id"
        WHERE ${foldSql(Prisma.sql`coalesce(e."full_name", c."full_name", u."email")`)} ILIKE ${like})`,
    ];
    // the amount, with or without its thousands commas
    const amount = Number(term.replace(/,/g, ''));
    if (/^[\d,]+(\.\d+)?$/.test(term) && Number.isFinite(amount))
      or.push(Prisma.sql`v."amount" = ${amount}`);
    // the operation as the list shows it: its kind, its number, or both («تحصيل #2»)
    const [, words, number] = /^(.*?)\s*#?\s*(\d+)?$/.exec(term) ?? [];
    const kinds = (Object.keys(APPROVABLE) as ApprovableType[]).filter(
      (t) =>
        !!words?.trim() &&
        foldArabic(APPROVABLE[t].label).includes(foldArabic(words.trim())),
    );
    if (kinds.length && number)
      or.push(
        Prisma.sql`(v."type" IN (${Prisma.join(kinds)}) AND v."id" = ${Number(number)})`,
      );
    else if (kinds.length)
      or.push(Prisma.sql`v."type" IN (${Prisma.join(kinds)})`);
    else if (!words?.trim() && number)
      or.push(Prisma.sql`v."id" = ${Number(number)}`);
    // each document's own numbers
    for (const [type, cols] of Object.entries(SEARCH_NUMBERS)) {
      const table = APPROVABLE[type as ApprovableType].table;
      or.push(Prisma.sql`(v."type" = ${type} AND v."id" IN (
        SELECT "id" FROM ${Prisma.raw(`"${table}"`)} WHERE ${Prisma.join(cols.map(codeOf), ' OR ')}))`);
    }
    return Prisma.sql`(${Prisma.join(or, ' OR ')})`;
  }

  /** Which of these invoices are of special-case clients. */
  private async specialInvoices(
    db: Tx | PrismaService,
    ids: number[],
  ): Promise<Set<number>> {
    if (!ids.length) return new Set();
    const rows = await db.invoice.findMany({
      where: { id: { in: ids }, shipment: { client: { specialCase: true } } },
      select: { id: true },
    });
    return new Set(rows.map((r) => r.id));
  }

  /** The step that moves a document on from a status, in its type's flow. */
  nextAction(
    type: ApprovableType,
    status: ApprovalStatus,
  ): ApprovalAction | null {
    const flow = APPROVABLE[type].flow as ApprovalFlow;
    if (status === 'PENDING')
      return flow === 'FINAL_ONLY' ? 'approve' : 'review';
    if (status === 'REVIEWED')
      return flow === 'THREE_LEVELS' ? 'manager-approve' : 'approve';
    if (status === 'MANAGER_APPROVED') return 'approve';
    return null;
  }

  /**
   * The documents waiting for this user's step (not their own), oldest first, with
   * how many there are in all and how many came in today.
   */
  async queue(actor: AuthUser, limit = 8) {
    const turns = this.turnsOf(actor);
    if (!turns.length) return { total: 0, today: 0, items: [] };
    const filter = Prisma.sql`(${Prisma.join(turns, ' OR ')})`;
    const [rows, [counts]] = await Promise.all([
      this.prisma.$queryRaw<
        (FinancialOperation & {
          created_by_email: string;
          created_by_name: string;
        })[]
      >`
        SELECT v.*, u."email" AS "created_by_email", COALESCE(ue."full_name", uc."full_name", split_part(u."email", '@', 1)) AS "created_by_name"
          FROM "financial_operations_v" v JOIN "users" u ON u."id" = v."created_by"
          LEFT JOIN "employees" ue ON ue."id" = u."employee_id" LEFT JOIN "clearers" uc ON uc."id" = u."clearer_id"
         WHERE ${filter}
         ORDER BY v."acted_at" DESC, v."id" DESC
         LIMIT ${limit}`,
      this.prisma.$queryRaw<{ total: bigint; today: bigint }[]>`
        SELECT count(*) AS "total",
               count(*) FILTER (WHERE ("created_at" AT TIME ZONE 'UTC' AT TIME ZONE 'Africa/Cairo')::date
                                 = (now() AT TIME ZONE 'Africa/Cairo')::date) AS "today"
          FROM "financial_operations_v" v WHERE ${filter}`,
    ]);
    return {
      total: Number(counts.total),
      today: Number(counts.today),
      items: rows.map((r) => ({
        type: r.type,
        typeLabel: APPROVABLE[r.type].label,
        party: r.party,
        fileNo: r.file_no,
        id: r.id,
        currency: r.currency,
        amount: r.amount,
        date: r.operation_date,
        approvalStatus: r.approval_status,
        version: r.version,
        createdBy: {
          id: r.created_by,
          email: r.created_by_email,
          name: r.created_by_name,
        },
        action: this.nextAction(r.type, r.approval_status),
      })),
    };
  }

  /** Several documents moved on at once; each one alone, so one refusal stops no other. */
  async bulk(
    actor: AuthUser,
    items: { type: ApprovableType; id: number; version: number }[],
  ) {
    const results: {
      type: ApprovableType;
      id: number;
      ok: boolean;
      error?: string;
    }[] = [];
    // a shipment's invoices move together: the first one moves the rest
    const moved = new Set<number>();
    for (const item of items) {
      let shipmentId: number | undefined;
      if (item.type === 'INVOICE') {
        const [inv] = await this.prisma.$queryRaw<
          { shipment_id: number; supplement: number | null }[]
        >`
          SELECT "shipment_id", "supplement" FROM "invoices" WHERE "id" = ${item.id}`;
        // a supplementary one moves on its own
        shipmentId = inv?.supplement == null ? inv?.shipment_id : undefined;
        if (shipmentId !== undefined && moved.has(shipmentId)) {
          results.push({ type: item.type, id: item.id, ok: true });
          continue;
        }
      }
      try {
        const [doc] = await this.prisma.$queryRaw<
          { approval_status: ApprovalStatus }[]
        >`
          SELECT "approval_status"::text AS "approval_status"
            FROM ${Prisma.raw(`"${APPROVABLE[item.type].table}"`)} WHERE "id" = ${item.id}`;
        const action = doc
          ? this.nextAction(item.type, doc.approval_status)
          : null;
        if (!action) throw new BadRequestException('لا توجد خطوة اعتماد عليها');
        await this.act(actor, item.type, item.id, action, item.version);
        if (shipmentId !== undefined) moved.add(shipmentId);
        results.push({ type: item.type, id: item.id, ok: true });
      } catch (e) {
        results.push({
          type: item.type,
          id: item.id,
          ok: false,
          error: e instanceof Error ? e.message : 'حدثت مشكلة',
        });
      }
    }
    return {
      done: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
      results,
    };
  }

  private turnsOf(actor: AuthUser): Prisma.Sql[] {
    const turns: Prisma.Sql[] = [];
    for (const type of Object.keys(APPROVABLE) as ApprovableType[]) {
      if (RESTRICTED_TYPES.includes(type) && !canSeeRestricted(actor)) continue;
      for (const [status, permission] of Object.entries(
        TURNS[APPROVABLE[type].flow],
      )) {
        if (can(actor, permission)) {
          const own = ownAllowed(permission)
            ? Prisma.sql`("type" = ${type} AND "approval_status" = ${status})`
            : Prisma.sql`("type" = ${type} AND "approval_status" = ${status} AND "created_by" <> ${actor.id})`;
          // a special-case client's invoices are not in the usual flow
          turns.push(
            type === 'INVOICE'
              ? Prisma.sql`(${own} AND NOT ${SPECIAL_INVOICE})`
              : own,
          );
        }
      }
    }
    if (can(actor, 'finance.special.approve'))
      turns.push(
        Prisma.sql`("approval_status" = 'PENDING' AND "created_by" <> ${actor.id} AND ${SPECIAL_INVOICE})`,
      );
    return turns;
  }

  /** What waits for this user's step, per document type (not their own documents). */
  async waiting(actor: AuthUser) {
    const turns = this.turnsOf(actor);
    if (!turns.length) return [];
    const rows = await this.prisma.$queryRaw<
      { type: ApprovableType; status: ApprovalStatus; n: bigint }[]
    >`
      SELECT "type", "approval_status" AS status, count(*) AS n
        FROM "financial_operations_v" v
       WHERE (${Prisma.join(turns, ' OR ')})
       GROUP BY "type", "approval_status"`;
    return rows.map((r) => ({
      type: r.type,
      label: APPROVABLE[r.type].label,
      status: r.status,
      count: Number(r.n),
    }));
  }

  private async find(tx: Tx, table: string, id: number): Promise<DocumentRow> {
    const [doc] = await tx.$queryRaw<DocumentRow[]>`
      SELECT "id", "approval_status", "created_by", "version"
        FROM ${Prisma.raw(`"${table}"`)} WHERE "id" = ${id} FOR UPDATE`;
    if (!doc) throw new NotFoundException('الحركة غير موجودة');
    return doc;
  }
}

export const STATUS_LABELS: Record<ApprovalStatus, string> = {
  PENDING: 'قيد المراجعة',
  REVIEWED: 'تمت المراجعة',
  MANAGER_APPROVED: 'وافق مدير الحسابات',
  APPROVED: 'معتمدة',
  REJECTED: 'مرفوضة',
  CANCELLED: 'ملغاة',
};

/**
 * Who may edit a document and what an edit does to its approval. The one who recorded
 * it fixes it any day while the next step has not acted on it (or once it was rejected,
 * or given back by «فك الاعتماد»); the edit sends it back to review.
 * finance.approved.edit (the CEO) edits any time, an approved document staying approved;
 * finance.edit.approved edits any time too, and the edit sends it back to review.
 */
export function assertCanEdit(
  actor: AuthUser,
  doc: {
    createdById: number;
    approvalStatus: ApprovalStatus;
    /** when it was recorded (a settlement: its day) */
    createdAt?: Date | null;
  },
): { resetApproval: boolean } {
  if (doc.approvalStatus === 'CANCELLED')
    throw new BadRequestException('الحركة ملغاة، ولا تُعدَّل');
  if (doc.approvalStatus === 'APPROVED') {
    // the CEO's edit keeps it approved; the granted right sends it back to review
    if (can(actor, 'finance.approved.edit')) return { resetApproval: false };
    if (can(actor, 'finance.edit.approved')) return { resetApproval: true };
    throw new ForbiddenException(
      'تم اعتماد الحركة، والتعديل بعد الاعتماد لمن له صلاحية «تعديل الحركات المالية بعد اعتمادها»',
    );
  }
  if (
    can(actor, 'finance.approved.edit') ||
    can(actor, 'finance.edit.approved')
  )
    return { resetApproval: true };
  if (doc.createdById !== actor.id) {
    throw new ForbiddenException('التعديل لصاحب الحركة فقط');
  }
  if (doc.approvalStatus === 'REJECTED') return { resetApproval: true };
  // until the next step acts on it, any day; after that it is theirs to give back
  if (doc.approvalStatus !== 'PENDING') {
    throw new ForbiddenException(
      'اعتُمدت الحركة في المرحلة التالية: اطلب من صاحب المرحلة فك الاعتماد لتعود إليك',
    );
  }
  return { resetApproval: true };
}
