import { assertNotSpecial } from '../shipments/special-case';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import { claimDocument } from './document-version';
import {
  CreatePermitCopyDto,
  UpdatePermitCopyDto,
} from './dto/permit-copy.dto';
import { decimal } from './money';
import { assertDayEditable, openDate } from './days';
import { assertReceiptsFree, receiptHeld, receiptKey } from './receipts';
import { DOCUMENT_INCLUDE } from './transfers.service';

const INCLUDE = {
  clearer: { select: { id: true, fullName: true } },
  // إكراميات الصرف: their lines by item
  tipLines: {
    orderBy: { lineNo: 'asc' },
    include: { item: { select: { id: true, name: true } } },
  },
  shipment: {
    select: {
      id: true,
      fileNo: true,
      certificateNo: true,
      client: { select: { id: true, name: true } },
    },
  },
} as const;

/**
 * نسخة السماح: a temporary-admission shipment's copy, got by a clearer (عمرو السيد) and paid
 * from his own card. The copy is billed to the client; the tip is ours («إكراميات تخليص»).
 * Both are owed to the clearer: his dues go up by them. Reviewed then approved like the rest.
 */
@Injectable()
export class PermitCopiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** The shipment's copies, and the clearer who got the last copy anywhere (the default). */
  async ofShipment(shipmentId: number) {
    const [items, last] = await Promise.all([
      this.prisma.permitCopy.findMany({
        where: { shipmentId, approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] } },
        include: INCLUDE,
        orderBy: [{ copyDate: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.permitCopy.findFirst({
        orderBy: { id: 'desc' },
        select: { clearerId: true },
      }),
    ]);
    return { items, lastClearerId: last?.clearerId ?? null };
  }

  async get(id: number) {
    const copy = await this.prisma.permitCopy.findUnique({
      where: { id },
      include: { ...INCLUDE, ...DOCUMENT_INCLUDE },
    });
    if (!copy) throw new NotFoundException('نسخة السماح غير موجودة');
    return copy;
  }

  async create(actor: AuthUser, dto: CreatePermitCopyDto) {
    const id = await this.prisma.$transaction(async (tx) => {
      await this.openTemporary(tx, dto.shipmentId);
      await assertNotSpecial(tx, dto.shipmentId, 'نسخ سماح');
      await this.assertClearer(tx, dto.clearerId);
      await assertReceiptsFree(tx, [dto.reference], {}, {
        shipmentId: dto.shipmentId,
        confirmed: dto.confirmReceiptElsewhere,
      });
      const copy = await tx.permitCopy.create({
        data: {
          shipmentId: dto.shipmentId,
          clearerId: dto.clearerId,
          amount: decimal(dto.amount),
          tip: decimal(dto.tip ?? 0),
          copyDate: await openDate(tx, dto.copyDate, 'التاريخ'),
          reference: dto.reference ? receiptKey(dto.reference) : null,
          ...receiptHeld(dto.receiptHeld, null, actor.id, !!dto.reference),
          notes: dto.notes,
          createdById: actor.id,
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'permit_copy',
          entityId: copy.id,
          after: copy,
        },
        tx,
      );
      return copy.id;
    });
    return this.get(id);
  }

  async update(actor: AuthUser, id: number, dto: UpdatePermitCopyDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'PERMIT_COPY', id, dto.version);
      const before = await tx.permitCopy.findUniqueOrThrow({ where: { id } });
      if (before.kind === 'TIPS')
        throw new BadRequestException('عدّل إكراميات الصرف من نموذجها');
      const { resetApproval } = assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.copyDate);
      await this.openTemporary(tx, before.shipmentId);
      // a correction of the shipment: the right one, open, not a special client's
      const shipmentId = dto.shipmentId ?? before.shipmentId;
      if (shipmentId !== before.shipmentId) {
        await this.openTemporary(tx, shipmentId);
        await assertNotSpecial(tx, shipmentId, 'نسخ سماح');
      }
      if (dto.clearerId) await this.assertClearer(tx, dto.clearerId);
      const reference = dto.reference ?? (shipmentId !== before.shipmentId ? before.reference : null);
      if (reference)
        await assertReceiptsFree(
          tx,
          [reference],
          { permitCopyId: id },
          { shipmentId, confirmed: dto.confirmReceiptElsewhere },
        );
      const after = await tx.permitCopy.update({
        where: { id },
        data: {
          shipmentId,
          clearerId: dto.clearerId,
          amount: dto.amount !== undefined ? decimal(dto.amount) : undefined,
          tip: dto.tip !== undefined ? decimal(dto.tip) : undefined,
          copyDate:
            dto.copyDate !== undefined
              ? await openDate(tx, dto.copyDate, 'التاريخ', actor)
              : undefined,
          reference:
            dto.reference === undefined
              ? undefined
              : dto.reference
                ? receiptKey(dto.reference)
                : null,
          ...receiptHeld(
            dto.receiptHeld,
            before,
            actor.id,
            !!(dto.reference === undefined ? before.reference : dto.reference),
          ),
          notes: dto.notes === undefined ? undefined : dto.notes,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'permit_copy',
          entityId: id,
          before,
          after,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** Taken off before it is approved (its recorder, or the CEO). */
  async remove(actor: AuthUser, id: number, version: number) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'PERMIT_COPY', id, version);
      const before = await tx.permitCopy.findUniqueOrThrow({ where: { id } });
      if (before.approvalStatus === 'APPROVED')
        throw new ForbiddenException('تم اعتماد النسخة: لا يمكن حذفها');
      assertCanEdit(actor, before);
      // a copy of a closed day is deleted as it is edited: by who may edit closed days
      await assertDayEditable(tx, actor, before.copyDate);
      // إكراميات الصرف are on any shipment
      await this.openTemporary(tx, before.shipmentId, before.kind === 'TIPS');
      await tx.permitCopy.delete({ where: { id } });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'permit_copy',
          entityId: id,
          before,
        },
        tx,
      );
    });
  }

  /** A temporary-admission shipment whose account is still open. */
  private async openTemporary(tx: Tx, shipmentId: number, anyRegime = false) {
    const shipment = await tx.shipment.findUnique({
      where: { id: shipmentId },
      select: {
        id: true,
        customsRegime: true,
        account: { select: { status: true } },
      },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    if (!anyRegime && shipment.customsRegime !== 'TEMPORARY')
      throw new BadRequestException('نسخة السماح لشحنات السماح المؤقت فقط');
    if (shipment.account && shipment.account.status !== 'OPEN')
      throw new BadRequestException(
        'أُغلق حساب الشحنة (صدرت فواتيره): افتحه أولاً لتسجّل عليه',
      );
    return shipment;
  }

  private async assertClearer(tx: Tx, id: number) {
    const clearer = await tx.clearer.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!clearer) throw new BadRequestException('المستخلص غير موجود');
  }
}
