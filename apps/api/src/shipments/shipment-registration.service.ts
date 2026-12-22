import { isScanOnly } from './access-scope';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can } from '../auth/auth-user';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateShipmentDto } from './dto/create-shipment.dto';
import { FileNumberService } from './file-number.service';
import { ShipmentValidator, billNumbers } from './shipment-validator.service';
import { ShipmentsService } from './shipments.service';
import { StageHistoryEntry } from './stage-history';
import { STAGE_FLOWS } from './stages';

@Injectable()
export class ShipmentRegistrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly validator: ShipmentValidator,
    private readonly fileNumbers: FileNumberService,
    private readonly shipments: ShipmentsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async register(actor: AuthUser, dto: CreateShipmentDto) {
    // SCAN alone registers the shipments of the clients marked for it (WAY OUT)
    if (isScanOnly(actor)) {
      const client = await this.prisma.client.findUnique({ where: { id: dto.clientId ?? 0 }, select: { scanRegisters: true } });
      if (!client?.scanRegisters) {
        throw new ForbiddenException('يسجّل الـ SCAN شحنات العملاء المحددين فقط (مثل WAY OUT)');
      }
    }
    const rules = this.validator.rulesFor(dto.direction, dto.mode);
    this.validator.assertFields(rules, dto);

    const id = await this.prisma.$transaction(async (tx) => {
      await this.validator.assertReferences(tx, rules, dto);
      const team = await this.validator.teamFor(tx, rules, dto.clientId);
      const operationEmployeeId = team.operation;
      // who sees only their own shipments registers only for the clients they work on
      if (
        !can(actor, 'shipments.view.all') &&
        actor.employeeId !== team.operation &&
        actor.employeeId !== team.reviewer
      ) {
        throw new ForbiddenException(
          'لا يمكنك تسجيل شحنة لعميل غير مسؤول عنه في هذا الاتجاه',
        );
      }
      await this.validator.assertNoDuplicates(tx, dto);

      const fileNo = await this.fileNumbers.next(tx);
      const containers = rules.containers ? (dto.containers ?? []) : [];
      const firstStage = STAGE_FLOWS[rules.kind][0].stage;
      const history: StageHistoryEntry[] = [
        {
          from: null,
          to: firstStage,
          movement: 'FORWARD',
          at: new Date().toISOString(),
          by: actor.id,
        },
      ];

      const shipment = await tx.shipment.create({
        data: {
          ...this.validator.basicData(rules, dto),
          fileNo,
          direction: rules.direction,
          mode: rules.mode,
          operationEmployeeId,
          vesselName: dto.vesselName,
          eta: dto.eta,
          ...(dto.eta ? { etaUpdatedAt: new Date(), etaUpdatedById: actor.id } : {}),
          currentStage: firstStage,
          stageHistory: history as unknown as Prisma.InputJsonArray,
          createdById: actor.id,
          containers: {
            create: containers.map((c, i) => ({
              seq: i + 1,
              containerNo: c.containerNo,
              type: c.type,
              weight: new Prisma.Decimal((c.weight ?? 0).toFixed(3)),
            })),
          },
          billNumbers: {
            create: billNumbers(dto).map((number) => ({ number })),
          },
          extraBills: {
            create: (dto.extraBills ?? []).map((b, i) => ({
              seq: i + 1,
              kind: b.kind,
              number: b.number,
            })),
          },
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'shipment',
          entityId: shipment.id,
          after: { ...shipment, containers },
        },
        tx,
      );
      await this.notifications.newShipment(tx, shipment.id, actor.id);
      return shipment.id;
    });
    return this.shipments.get(actor, id);
  }
}
