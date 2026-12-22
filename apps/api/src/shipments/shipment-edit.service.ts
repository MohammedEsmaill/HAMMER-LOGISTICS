import {
  assertClientChangeSafe,
  assertShipmentDataEditable,
  moveClientCollections,
} from './invoiced-lock';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  Shipment,
  ShipmentContainer,
  ShipmentExtraBill,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can } from '../auth/auth-user';
import { ClearerFeesService } from '../finance/clearer-fees.service';
import { InboxService } from '../inbox/inbox.service';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { assertMayEdit, shipmentScope } from './access-scope';
import { CreateShipmentDto } from './dto/create-shipment.dto';
import { UpdateDeliveryDto } from './dto/update-delivery.dto';
import {
  ReassignDto,
  UpdateBasicDto,
  UpdateNotesDto,
  UpdateOperationDto,
} from './dto/update-shipment.dto';
import { claimVersion } from './shipment-version';
import { ShipmentValidator, billNumbers } from './shipment-validator.service';
import { ShipmentsService } from './shipments.service';

type Stored = Shipment & {
  containers: ShipmentContainer[];
  extraBills: ShipmentExtraBill[];
};

@Injectable()
export class ShipmentEditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly validator: ShipmentValidator,
    private readonly shipments: ShipmentsService,
    private readonly audit: AuditService,
    private readonly fees: ClearerFeesService,
    private readonly inbox: InboxService,
  ) {}

  /** SCAN: basic data, shipping data and containers, checked by the registration rules. */
  async updateBasic(
    actor: AuthUser,
    id: number,
    patch: UpdateBasicDto,
    delivery = false,
  ) {
    // who may only move a shipment to another client changes nothing else
    if (!delivery && !can(actor, 'shipments.basic.update')) {
      const other = Object.keys(patch).filter(
        (k) => !['version', 'clientId', 'factoryId'].includes(k),
      );
      if (other.length || patch.clientId === undefined)
        throw new ForbiddenException(
          'لك نقل الشحنة إلى عميل آخر فقط، دون تعديل بياناتها',
        );
    }
    const before = await this.load(actor, id);
    const rules = this.validator.rulesFor(before.direction, before.mode);
    const merged = this.merge(before, patch);
    this.validator.assertFields(rules, merged);

    await this.prisma.$transaction(async (tx) => {
      await claimVersion(tx, id, patch.version);
      await assertShipmentDataEditable(tx, actor, id);
      await this.validator.assertReferences(tx, rules, merged);
      await this.validator.assertNoDuplicates(
        tx,
        merged,
        id,
        patch.containers !== undefined,
      );
      const clientChanged = merged.clientId !== before.clientId;
      const collections = clientChanged
        ? await assertClientChangeSafe(tx, actor, id)
        : [];

      await tx.shipment.update({
        where: { id },
        data: {
          ...this.validator.basicData(rules, merged),
          // a corrected client brings its own operation employee
          ...(clientChanged
            ? {
                operationEmployeeId: await this.validator.operationEmployeeFor(
                  tx,
                  rules,
                  merged.clientId,
                ),
              }
            : {}),
        },
      });
      if (patch.containers !== undefined) {
        await this.replaceContainers(tx, id, merged);
      }
      if (patch.extraBills !== undefined) {
        await tx.shipmentExtraBill.deleteMany({ where: { shipmentId: id } });
        await tx.shipmentExtraBill.createMany({
          data: (merged.extraBills ?? []).map((b, i) => ({
            shipmentId: id,
            seq: i + 1,
            kind: b.kind,
            number: b.number,
          })),
        });
      }
      await this.syncBillNumbers(tx, id, merged);
      const moved = await moveClientCollections(
        tx,
        id,
        before.clientId,
        merged.clientId,
        collections,
      );
      if (moved.length)
        await this.audit.log(
          {
            userId: actor.id,
            action: 'MOVE_CLIENT',
            entity: 'shipment',
            entityId: id,
            before: { clientId: before.clientId },
            after: { clientId: merged.clientId, collections: moved },
          },
          tx,
        );
      // the clearer's fee follows the containers count, and fixes the clearer
      const after = await tx.shipment.findUniqueOrThrow({ where: { id } });
      await this.fees.onShipmentEdited(tx, actor, before, after);
      await this.log(tx, actor, 'UPDATE_BASIC', before, id);
    });
    return this.shipments.get(actor, id);
  }

  /**
   * OPERATION and SCAN: an export's data completed before its delivery to the port or
   * airport (packages; containers for sea; weight and MAWB for air), by the registration
   * rules like any edit of the basic data.
   */
  async updateDelivery(actor: AuthUser, id: number, dto: UpdateDeliveryDto) {
    const stored = await this.load(actor, id);
    if (stored.direction !== 'EXPORT')
      throw new BadRequestException('تُكمَّل بيانات التسليم لشحنات الصادر فقط');
    const air = stored.mode === 'AIR';
    if (air && dto.containers !== undefined)
      throw new BadRequestException('الشحنة الجوية بلا حاويات');
    if (!air && (dto.totalWeight !== undefined || dto.mblNumber !== undefined))
      throw new BadRequestException(
        'وزن الشحنة البحرية من حاوياتها، ورقم MB/L من تعديل بياناتها',
      );
    const patch = Object.assign(new UpdateBasicDto(), {
      version: dto.version,
      packagesCount: dto.packagesCount,
      totalWeight: dto.totalWeight,
      mblNumber: dto.mblNumber,
      containers: dto.containers,
      confirmContainers: dto.confirmContainers,
    });
    return this.updateBasic(actor, id, patch, true);
  }

  /** OPERATION and SCAN: vessel name and ETA. */
  async updateOperation(actor: AuthUser, id: number, dto: UpdateOperationDto) {
    const before = await this.load(actor, id);
    await this.prisma.$transaction(async (tx) => {
      await claimVersion(tx, id, dto.version);
      const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
      // a new ETA: who wrote it and when, and the one it replaced («اتأخر 3 أيام»)
      const etaMoved = dto.eta !== undefined && day(dto.eta) !== day(before.eta);
      // the carrying line: a sea line, not a forwarder
      const lineMoved = dto.trackingCarrierId !== undefined && dto.trackingCarrierId !== before.trackingCarrierId;
      if (lineMoved && dto.trackingCarrierId) {
        const line = await tx.carrier.findUnique({ where: { id: dto.trackingCarrierId } });
        if (!line || line.kind !== 'SEA' || line.isForwarder) {
          throw new BadRequestException('اختر خطاً ملاحياً ناقلاً، لا وكيل شحن');
        }
      }
      await tx.shipment.update({
        where: { id },
        data: {
          vesselName: dto.vesselName,
          eta: dto.eta,
          transportSupplierId: dto.transportSupplierId,
          ...(etaMoved ? { etaPrevious: before.eta, etaUpdatedAt: new Date(), etaUpdatedById: actor.id } : {}),
          ...(lineMoved
            ? {
                trackingCarrierId: dto.trackingCarrierId,
                trackingCarrierAt: dto.trackingCarrierId ? new Date() : null,
                trackingCarrierById: dto.trackingCarrierId ? actor.id : null,
              }
            : {}),
        },
      });
      await this.log(tx, actor, 'UPDATE_OPERATION', before, id);
      // a vessel put back or brought forward, before it came: the shipment's team and Nafeza
      if (etaMoved && before.eta && dto.eta && !before.arrivalDate) {
        const shift = Math.round((dto.eta.getTime() - before.eta.getTime()) / 86_400_000);
        const dmy = (d: Date) => d.toISOString().slice(0, 10).split('-').reverse().join('/');
        const alert = {
          kind: 'SHIPMENT_ETA' as const,
          key: `ETA_MOVED:${id}:${day(dto.eta)}`,
          title: `${shift > 0 ? 'تأخر' : 'تقدّم'} ميعاد وصول ${before.fileNo}`,
          body: `${before.vesselName ?? dto.vesselName ?? ''}${before.vesselName || dto.vesselName ? ' · ' : ''}ETA ${dmy(dto.eta)} بدل ${dmy(before.eta)} (${Math.abs(shift)} ${Math.abs(shift) > 10 || Math.abs(shift) < 3 ? 'يوم' : 'أيام'})`,
        };
        await this.inbox.forShipment(tx, id, alert);
        if (before.direction === 'IMPORT' && before.mode === 'SEA') {
          const nafeza = await this.inbox.usersWith(tx, 'shipments.nafeza');
          await this.inbox.forUsers(tx, nafeza, { ...alert, link: `/shipments/${id}`, shipmentId: id });
        }
      }
    });
    return this.shipments.get(actor, id);
  }

  async updateNotes(actor: AuthUser, id: number, dto: UpdateNotesDto) {
    const before = await this.load(actor, id);
    await this.prisma.$transaction(async (tx) => {
      await claimVersion(tx, id, dto.version);
      await tx.shipment.update({
        where: { id },
        data: { notes: dto.notes?.trim() ? dto.notes.trim() : null },
      });
      await this.log(tx, actor, 'UPDATE_NOTES', before, id);
    });
    return this.shipments.get(actor, id);
  }

  /** CEO only: hand a shipment to another operation employee. */
  async reassign(actor: AuthUser, id: number, dto: ReassignDto) {
    const before = await this.load(actor, id);
    await this.prisma.$transaction(async (tx) => {
      await claimVersion(tx, id, dto.version);
      const employee = await tx.employee.findFirst({
        where: {
          id: dto.operationEmployeeId,
          deletedAt: null,
          status: 'ACTIVE',
          department: 'OPERATION',
        },
        select: { id: true },
      });
      if (!employee) {
        throw new BadRequestException(
          'يجب أن يكون الموظف من الموظفين العاملين في قسم OPERATION',
        );
      }
      await tx.shipment.update({
        where: { id },
        data: { operationEmployeeId: employee.id },
      });
      await this.log(tx, actor, 'REASSIGN', before, id);
    });
    return this.shipments.get(actor, id);
  }

  private async load(actor: AuthUser, id: number): Promise<Stored> {
    const shipment = await this.prisma.shipment.findFirst({
      where: { AND: [{ id }, shipmentScope(actor)] },
      include: {
        containers: { orderBy: { seq: 'asc' } },
        extraBills: { orderBy: { seq: 'asc' } },
      },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    assertMayEdit(actor, shipment);
    return shipment;
  }

  /** The stored shipment with the patch applied, in the registration DTO's shape. */
  private merge(stored: Stored, patch: UpdateBasicDto): CreateShipmentDto {
    // undefined = not sent (keep), null = clear. DTO fields always exist on the
    // instance (class fields), so "sent" cannot be told by `key in patch`.
    const value = <K extends keyof UpdateBasicDto, T>(key: K, current: T) => {
      const sent = patch[key] as T | null | undefined;
      if (sent === undefined) return current ?? undefined;
      return sent ?? undefined;
    };
    return {
      direction: stored.direction,
      mode: stored.mode,
      clientId: value('clientId', stored.clientId)!,
      factoryId: value('factoryId', stored.factoryId)!,
      clearerId: value('clearerId', stored.clearerId)!,
      foreignPartyName: value('foreignPartyName', stored.foreignPartyName)!,
      countryId: value('countryId', stored.countryId)!,
      consignee: value('consignee', stored.consignee)!,
      commodity: value('commodity', stored.commodity)!,
      customsRegime: value('customsRegime', stored.customsRegime),
      notificationDate: value('notificationDate', stored.notificationDate),
      packagesCount: value('packagesCount', stored.packagesCount)!,
      totalWeight: value('totalWeight', stored.totalWeight.toNumber()),
      carrierId: value('carrierId', stored.carrierId),
      loadingPortId: value('loadingPortId', stored.loadingPortId),
      dischargePortId: value('dischargePortId', stored.dischargePortId),
      freeZoneId: value('freeZoneId', stored.freeZoneId),
      referenceNumber: value('referenceNumber', stored.referenceNumber),
      contractTermId: value('contractTermId', stored.contractTermId),
      hblNumber: value('hblNumber', stored.hblNumber),
      mblNumber: value('mblNumber', stored.mblNumber),
      voyageNo: value('voyageNo', stored.voyageNo),
      bookingNo: value('bookingNo', stored.bookingNo),
      loadType: value('loadType', stored.loadType),
      confirmContainers: patch.confirmContainers,
      extraBills:
        patch.extraBills ??
        stored.extraBills.map((b) => ({ kind: b.kind, number: b.number })),
      // none stored and none sent (air, free zone): no containers, not an empty list
      containers:
        patch.containers ??
        (stored.containers.length === 0 ? undefined : stored.containers)?.map((c) => ({
          containerNo: c.containerNo ?? undefined,
          type: c.type,
          weight: c.weight.gt(0) ? c.weight.toNumber() : undefined,
        })),
    };
  }

  private async replaceContainers(tx: Tx, id: number, dto: CreateShipmentDto) {
    await tx.shipmentContainer.deleteMany({ where: { shipmentId: id } });
    await tx.shipmentContainer.createMany({
      data: (dto.containers ?? []).map((c, i) => ({
        shipmentId: id,
        seq: i + 1,
        containerNo: c.containerNo,
        type: c.type,
        weight: new Prisma.Decimal((c.weight ?? 0).toFixed(3)),
      })),
    });
  }

  private async syncBillNumbers(tx: Tx, id: number, dto: CreateShipmentDto) {
    await tx.billNumber.deleteMany({ where: { shipmentId: id } });
    await tx.billNumber.createMany({
      data: billNumbers(dto).map((number) => ({ number, shipmentId: id })),
    });
  }

  private async log(
    tx: Tx,
    actor: AuthUser,
    action: string,
    before: Stored,
    id: number,
  ) {
    const after = await tx.shipment.findUniqueOrThrow({
      where: { id },
      include: {
        containers: { orderBy: { seq: 'asc' } },
        extraBills: { orderBy: { seq: 'asc' } },
      },
    });
    await this.audit.log(
      {
        userId: actor.id,
        action,
        entity: 'shipment',
        entityId: id,
        before,
        after,
      },
      tx,
    );
  }
}
