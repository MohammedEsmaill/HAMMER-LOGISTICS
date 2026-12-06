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
import { AuditService } from '../../audit/audit.service';
import { AuthUser, can } from '../../auth/auth-user';
import { Permission } from '../../auth/permissions';
import { PrismaService, Tx } from '../../prisma/prisma.service';
import { ApprovalQueryDto } from './approval.dto';
import { todayCairo } from '../money';
import {
  APPROVABLE,
  ApprovableType,
  ApprovalFlow,
  RESTRICTED_TYPES,
} from './approvable';

export { APPROVABLE, APPROVABLE_TYPES } from './approvable';
export type { ApprovableType } from './approvable';

export type ApprovalAction =
  'review' | 'manager-approve' | 'approve' | 'reject';

interface Step {
  from: ApprovalStatus | ApprovalStatus[];
  to: ApprovalStatus;
  permission: Permission;
  by: string;
}

/** Each step: the status it starts from, the one it leads to, who may take it. */
const THREE_LEVEL_STEPS: Partial<
  Record<Exclude<ApprovalAction, 'reject'>, Step>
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
  Record<Exclude<ApprovalAction, 'reject'>, Step>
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
  Record<Exclude<ApprovalAction, 'reject'>, Step>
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
      const turn = turnOf(type, doc.approval_status);
      const needed =
        action === 'reject'
          ? turn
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
        const step = STEPS[APPROVABLE[type].flow][action];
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
    const [{ shipment_id: shipmentId }] = await tx.$queryRaw<
      { shipment_id: number }[]
    >`SELECT "shipment_id" FROM "invoices" WHERE "id" = ${id}`;
    await tx.$executeRaw`
      UPDATE "invoices"
         SET "approval_status" = ${to}::"ApprovalStatus", ${set},
             "version" = "version" + 1, "updated_at" = now()
       WHERE "shipment_id" = ${shipmentId} AND "id" <> ${id}
         AND "voided_at" IS NULL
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
        where: { shipmentId, voidedAt: null },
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
    // someone who only records documents sees their own
    if (
      !APPROVAL_PERMISSIONS.some((p) => can(actor, p)) &&
      !can(actor, 'finance.approved.edit')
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
        SELECT count(*) AS "total" FROM "financial_operations_v" ${filter}`,
    ]);
    return {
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
        createdBy: {
          id: r.created_by,
          email: r.created_by_email,
          name: r.created_by_name,
        },
        createdAt: r.created_at,
        version: r.version,
        rejectionReason: r.rejection_reason,
        // what this user may do with it now
        flow: APPROVABLE[r.type].flow,
        canAct:
          (r.created_by !== actor.id ||
            ownAllowed(turnOf(r.type, r.approval_status))) &&
          !!turnOf(r.type, r.approval_status) &&
          can(actor, turnOf(r.type, r.approval_status)!),
      })),
      total: Number(total),
      page: q.page,
      pageSize: q.pageSize,
    };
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
          FROM "financial_operations_v" WHERE ${filter}`,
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
        const [inv] = await this.prisma.$queryRaw<{ shipment_id: number }[]>`
          SELECT "shipment_id" FROM "invoices" WHERE "id" = ${item.id}`;
        shipmentId = inv?.shipment_id;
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
          turns.push(
            ownAllowed(permission)
              ? Prisma.sql`("type" = ${type} AND "approval_status" = ${status})`
              : Prisma.sql`("type" = ${type} AND "approval_status" = ${status} AND "created_by" <> ${actor.id})`,
          );
        }
      }
    }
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
        FROM "financial_operations_v"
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
};

/**
 * Who may edit a document and what an edit does to its approval. The one who recorded
 * it fixes it the same day, while nobody has reviewed it yet (or when it was rejected
 * back to them); the edit sends it back to review. finance.approved.edit edits any
 * time; an approved document stays approved.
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
  if (doc.approvalStatus === 'APPROVED') {
    if (!can(actor, 'finance.approved.edit')) {
      throw new ForbiddenException(
        'تم اعتماد الحركة، والتعديل بعد الاعتماد للمدير التنفيذي فقط',
      );
    }
    return { resetApproval: false };
  }
  if (can(actor, 'finance.approved.edit')) return { resetApproval: true };
  if (doc.createdById !== actor.id) {
    throw new ForbiddenException('التعديل لصاحب الحركة فقط');
  }
  if (doc.approvalStatus === 'REJECTED') return { resetApproval: true };
  if (doc.approvalStatus !== 'PENDING') {
    throw new ForbiddenException(
      'تمت مراجعة الحركة بالفعل، والتعديل الآن للمدير التنفيذي. أو اطلب من المراجع رفضها لتعود إليك',
    );
  }
  if (
    doc.createdAt &&
    todayCairo(doc.createdAt).getTime() !== todayCairo().getTime()
  ) {
    throw new ForbiddenException(
      'الحركة ليست من اليوم، وتعديلها للمدير التنفيذي',
    );
  }
  return { resetApproval: true };
}
