import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { assertNotSpecial } from '../shipments/special-case';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import { assertDayEditable, openDate } from './days';
import { claimDocument } from './document-version';
import {
  CreateReleaseTipsDto,
  ReleaseTipItemDto,
  ReleaseTipLineDto,
  UpdateReleaseTipItemDto,
  UpdateReleaseTipsDto,
} from './dto/release-tips.dto';
import { decimal } from './money';
import { PermitCopiesService } from './permit-copies.service';

/**
 * إكراميات الصرف: what the permit clearer tips, by item, from his custody, on any shipment
 * (temporary or final). Kept as a permit copy with no copy (amount 0) and its tip the sum of
 * the lines: so it is owed to the clearer (his custody goes down), costs the shipment and
 * goes to «إكراميات تخليص» like a copy's tip, is approved and cancelled like one, and is
 * never on the client's statement. No receipt.
 */
@Injectable()
export class ReleaseTipsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly copies: PermitCopiesService,
  ) {}

  async create(actor: AuthUser, dto: CreateReleaseTipsDto) {
    const id = await this.prisma.$transaction(async (tx) => {
      await this.openShipment(tx, dto.shipmentId);
      await this.assertClearer(tx, dto.clearerId);
      const tip = await this.checkLines(tx, dto.lines);
      const copy = await tx.permitCopy.create({
        data: {
          kind: 'TIPS',
          shipmentId: dto.shipmentId,
          clearerId: dto.clearerId,
          amount: 0,
          tip,
          copyDate: await openDate(tx, dto.copyDate, 'التاريخ'),
          notes: dto.notes,
          createdById: actor.id,
        },
      });
      await this.writeLines(tx, copy.id, dto.lines);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'permit_copy',
          entityId: copy.id,
          after: { ...copy, lines: dto.lines },
        },
        tx,
      );
      return copy.id;
    });
    return this.copies.get(id);
  }

  async update(actor: AuthUser, id: number, dto: UpdateReleaseTipsDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'PERMIT_COPY', id, dto.version);
      const before = await tx.permitCopy.findUniqueOrThrow({
        where: { id },
        include: { tipLines: true },
      });
      if (before.kind !== 'TIPS')
        throw new BadRequestException('هذه نسخة سماح، وليست إكراميات صرف');
      const { resetApproval } = assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.copyDate);
      await this.openShipment(tx, before.shipmentId);
      const shipmentId = dto.shipmentId ?? before.shipmentId;
      if (shipmentId !== before.shipmentId)
        await this.openShipment(tx, shipmentId);
      if (dto.clearerId) await this.assertClearer(tx, dto.clearerId);
      const tip = dto.lines ? await this.checkLines(tx, dto.lines) : undefined;
      if (dto.lines) await this.writeLines(tx, id, dto.lines);
      const after = await tx.permitCopy.update({
        where: { id },
        data: {
          shipmentId,
          clearerId: dto.clearerId,
          tip,
          copyDate:
            dto.copyDate !== undefined
              ? await openDate(tx, dto.copyDate, 'التاريخ', actor)
              : undefined,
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
          after: { ...after, lines: dto.lines ?? before.tipLines },
        },
        tx,
      );
    });
    return this.copies.get(id);
  }

  /** «بنود إكراميات الصرف», in their order, each with how often it was used. */
  async items() {
    const [items, used] = await Promise.all([
      this.prisma.releaseTipItem.findMany({
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.permitTipLine.groupBy({
        by: ['itemId'],
        _count: { _all: true },
      }),
    ]);
    return items.map((i) => ({
      ...i,
      used: used.find((u) => u.itemId === i.id)?._count._all ?? 0,
    }));
  }

  async createItem(actor: AuthUser, dto: ReleaseTipItemDto) {
    await this.assertNameFree(dto.name);
    const last = await this.prisma.releaseTipItem.aggregate({
      _max: { sortOrder: true },
    });
    const item = await this.prisma.releaseTipItem.create({
      data: { name: dto.name, sortOrder: (last._max.sortOrder ?? 0) + 1 },
    });
    await this.audit.log({
      userId: actor.id,
      action: 'CREATE',
      entity: 'release_tip_item',
      entityId: item.id,
      after: item,
    });
    return item;
  }

  async updateItem(actor: AuthUser, id: number, dto: UpdateReleaseTipItemDto) {
    const before = await this.prisma.releaseTipItem.findUnique({
      where: { id },
    });
    if (!before) throw new NotFoundException('البند غير موجود');
    if (dto.name && dto.name !== before.name)
      await this.assertNameFree(dto.name);
    const after = await this.prisma.releaseTipItem.update({
      where: { id },
      data: { name: dto.name, isActive: dto.isActive },
    });
    await this.audit.log({
      userId: actor.id,
      action: 'UPDATE',
      entity: 'release_tip_item',
      entityId: id,
      before,
      after,
    });
    return after;
  }

  /** An item never used goes; a used one is stopped instead (it stays on what used it). */
  async removeItem(actor: AuthUser, id: number) {
    const item = await this.prisma.releaseTipItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('البند غير موجود');
    const used = await this.prisma.permitTipLine.count({
      where: { itemId: id },
    });
    if (used)
      throw new ConflictException(
        `«${item.name}» مستخدم في ${used} حركة، فلا يُحذف حتى لا يضيع من الكشوف: أوقفه بدلاً من الحذف`,
      );
    await this.prisma.releaseTipItem.delete({ where: { id } });
    await this.audit.log({
      userId: actor.id,
      action: 'DELETE',
      entity: 'release_tip_item',
      entityId: id,
      before: item,
    });
  }

  private async assertNameFree(name: string) {
    const taken = await this.prisma.releaseTipItem.findUnique({
      where: { name },
    });
    if (taken) throw new ConflictException(`«${name}» موجود في القائمة`);
  }

  /** The lines' items active (a stopped one kept where it already is), and their sum. */
  private async checkLines(tx: Tx, lines: ReleaseTipLineDto[]) {
    const ids = [...new Set(lines.map((l) => l.itemId))];
    const items = await tx.releaseTipItem.findMany({
      where: { id: { in: ids } },
    });
    for (const id of ids) {
      const item = items.find((i) => i.id === id);
      if (!item) throw new BadRequestException('البند غير موجود في القائمة');
      if (!item.isActive) throw new BadRequestException(`«${item.name}» موقوف`);
    }
    return lines.reduce(
      (s, l) => s.plus(decimal(l.amount)),
      new Prisma.Decimal(0),
    );
  }

  private async writeLines(
    tx: Tx,
    permitCopyId: number,
    lines: ReleaseTipLineDto[],
  ) {
    await tx.permitTipLine.deleteMany({ where: { permitCopyId } });
    await tx.permitTipLine.createMany({
      data: lines.map((l, i) => ({
        permitCopyId,
        itemId: l.itemId,
        amount: decimal(l.amount),
        lineNo: i + 1,
      })),
    });
  }

  /** Any shipment (temporary or final) whose account is still open, not a special client's. */
  private async openShipment(tx: Tx, shipmentId: number) {
    const shipment = await tx.shipment.findUnique({
      where: { id: shipmentId },
      select: { id: true, account: { select: { status: true } } },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    if (shipment.account && shipment.account.status !== 'OPEN')
      throw new BadRequestException(
        'أُغلق حساب الشحنة (صدرت فواتيره): افتحه أولاً لتسجّل عليه',
      );
    await assertNotSpecial(tx, shipmentId, 'إكراميات صرف');
  }

  private async assertClearer(tx: Tx, id: number) {
    const clearer = await tx.clearer.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!clearer) throw new BadRequestException('المستخلص غير موجود');
  }
}
