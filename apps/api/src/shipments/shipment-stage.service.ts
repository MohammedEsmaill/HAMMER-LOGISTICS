import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can, isTopManager } from '../auth/auth-user';
import { LAST_STAGE, missingNafeza } from './nafeza-check';
import { Permission } from '../auth/permissions';
import { PrismaService } from '../prisma/prisma.service';
import { assertMayWorkOn, shipmentScope } from './access-scope';
import { MoveStageDto } from './dto/customs.dto';
import { StageHistoryEntry } from './stage-history';
import { claimVersion } from './shipment-version';
import { ShipmentsService } from './shipments.service';
import { STAGE_FLOWS, StageGroup, shipmentKind, stageLabel } from './stages';
import { deliveryMissing, needsDeliveryData } from './export-containers';
import { isSpecialShipment } from './special-case';

/** The permission that moves a shipment into a stage of each group. */
export const GROUP_PERMISSION: Record<StageGroup, Permission> = {
  // back to "registered": an operations correction
  AUTO: 'shipments.stage.operation',
  OPERATION: 'shipments.stage.operation',
  CUSTOMS: 'shipments.stage.customs',
};

/**
 * Stage moves (spec section 6): forward one stage at a time, back to any earlier
 * stage, reason optional. The stage and its history entry are written together.
 */
@Injectable()
export class ShipmentStageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly shipments: ShipmentsService,
    private readonly audit: AuditService,
  ) {}

  async move(actor: AuthUser, id: number, dto: MoveStageDto) {
    const shipment = await this.prisma.shipment.findFirst({
      where: { AND: [{ id }, shipmentScope(actor)] },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    assertMayWorkOn(actor, shipment);

    const kind = shipmentKind(shipment.direction, shipment.mode);
    const flow = STAGE_FLOWS[kind];
    const current = flow.findIndex((s) => s.stage === shipment.currentStage);
    const target = flow.findIndex((s) => s.stage === dto.to);

    if (target === -1) {
      throw new BadRequestException(
        'هذه المرحلة ليست من مراحل هذا النوع من الشحنات',
      );
    }
    if (target === current) {
      throw new BadRequestException('الشحنة في هذه المرحلة بالفعل');
    }
    // a special-case client's (حالة خاصة): no stages, «تم الصرف» by hand or back
    const special = await isSpecialShipment(this.prisma, id);
    if (
      special &&
      dto.to !== LAST_STAGE[shipment.direction].stage &&
      dto.to !== 'REGISTERED'
    )
      throw new BadRequestException(
        `شحنة عميل حالة خاصة: لا مراحل تشغيل عليها، فقط «${stageLabel(kind, LAST_STAGE[shipment.direction].stage)}» أو الرجوع إلى «${stageLabel(kind, 'REGISTERED')}»`,
      );
    if (target > current + 1 && !special) {
      throw new BadRequestException(
        `لا يمكن تخطي المراحل: المرحلة التالية هي "${stageLabel(kind, flow[current + 1].stage)}"`,
      );
    }
    if (!can(actor, GROUP_PERMISSION[flow[target].group])) {
      throw new ForbiddenException(
        `ليس لديك صلاحية تحريك الشحنة لمرحلة "${stageLabel(kind, dto.to)}"`,
      );
    }
    // the last stage the team records: every Nafeza field written first (the CEO may
    // move it all the same, with a reason)
    if (
      !special &&
      target > current &&
      dto.to === LAST_STAGE[shipment.direction].stage
    ) {
      const missing = missingNafeza(shipment);
      if (missing.length) {
        if (!dto.override || !isTopManager(actor))
          throw new BadRequestException(
            `لا يمكن النقل إلى «${stageLabel(kind, dto.to)}»، بيانات ناقصة في النافذة: ${missing.join('، ')}`,
          );
        if (!dto.reason)
          throw new BadRequestException('أدخل سبب النقل رغم البيانات الناقصة');
      }
    }
    // an export: its packages (and containers, or weight and MAWB) before its delivery
    if (
      target > current &&
      needsDeliveryData(shipment.direction, shipment.mode, dto.to) &&
      !special
    ) {
      const missing = await deliveryMissing(this.prisma, shipment);
      if (missing.length)
        throw new BadRequestException(
          `لا يمكن الانتقال إلى «${stageLabel(kind, dto.to)}»: أكمل بيانات الشحنة أولاً (${missing.join('، ')})`,
        );
    }
    const now = new Date();
    if (dto.occurredAt && dto.occurredAt > now) {
      throw new BadRequestException(
        'لا يمكن أن يكون تاريخ المرحلة في المستقبل',
      );
    }

    const entry: StageHistoryEntry = {
      from: shipment.currentStage,
      to: dto.to,
      movement: target > current ? 'FORWARD' : 'BACKWARD',
      at: (dto.occurredAt ?? now).toISOString(),
      recordedAt: now.toISOString(),
      by: actor.id,
      ...(dto.reason ? { reason: dto.reason } : {}),
    };
    const history = [
      ...(shipment.stageHistory as unknown as StageHistoryEntry[]),
      entry,
    ];

    await this.prisma.$transaction(async (tx) => {
      await claimVersion(tx, id, dto.version);
      await tx.shipment.update({
        where: { id },
        data: {
          currentStage: dto.to,
          stageHistory: history as unknown as Prisma.InputJsonArray,
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'STAGE_MOVE',
          entity: 'shipment',
          entityId: id,
          before: { currentStage: shipment.currentStage },
          after: entry,
        },
        tx,
      );
    });
    return this.shipments.get(actor, id);
  }
}
