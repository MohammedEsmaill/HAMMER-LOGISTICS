import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Direction, Prisma, ShipmentMode } from '@prisma/client';
import { teamFor } from '../clients/operation-team';
import { Tx } from '../prisma/prisma.service';
import { CreateShipmentDto } from './dto/create-shipment.dto';
import { shipmentKind } from './stages';
import { checkFields } from './types/check-fields';
import {
  PortRule,
  SHIPMENT_TYPES,
  ShipmentTypeRules,
} from './types/shipment-type';

/** A container seen again within these days is asked about (it returns with another shipment later). */
export const CONTAINER_REUSE_DAYS = 60;
export const CONTAINER_ELSEWHERE = 'CONTAINER_ELSEWHERE';

/** The shipment fields a registration or a basic-data edit writes. */
export type BasicShipmentData = Pick<
  Prisma.ShipmentUncheckedCreateInput,
  | 'clientId'
  | 'factoryId'
  | 'clearerId'
  | 'foreignPartyName'
  | 'countryId'
  | 'consignee'
  | 'commodity'
  | 'customsRegime'
  | 'packagesCount'
  | 'totalWeight'
  | 'notificationDate'
  | 'carrierId'
  | 'hblNumber'
  | 'mblNumber'
  | 'referenceNumber'
  | 'contractTermId'
  | 'voyageNo'
  | 'bookingNo'
  | 'loadingPortId'
  | 'dischargePortId'
  | 'freeZoneId'
  | 'loadType'
  | 'containersCount'
>;

/**
 * The rules a shipment's basic data must satisfy, shared by registration and editing
 * so both enforce exactly the same thing.
 */
@Injectable()
export class ShipmentValidator {
  rulesFor(direction: Direction, mode: ShipmentMode): ShipmentTypeRules {
    try {
      return SHIPMENT_TYPES[shipmentKind(direction, mode)];
    } catch {
      throw new BadRequestException(
        'هذا النوع من الشحنات غير موجود (صادر مناطق حرة)',
      );
    }
  }

  /** Request-only checks; throws 400 with every problem found. */
  assertFields(rules: ShipmentTypeRules, dto: CreateShipmentDto): void {
    const errors = checkFields(rules, dto);
    if (errors.length) throw new BadRequestException(errors);
  }

  /** Every referenced row must exist, be live and fit the shipment type. */
  async assertReferences(
    tx: Tx,
    rules: ShipmentTypeRules,
    dto: CreateShipmentDto,
  ): Promise<void> {
    const [client, factory, clearer, country, carrier, ports, freeZone] =
      await Promise.all([
        tx.client.findFirst({
          where: { id: dto.clientId, deletedAt: null },
          select: { id: true },
        }),
        tx.factory.findFirst({
          where: { id: dto.factoryId, clientId: dto.clientId, deletedAt: null },
          select: { id: true },
        }),
        tx.clearer.findFirst({
          // a permit-copy clearer works on the permit copies, not as a shipment's clearer
          where: {
            id: dto.clearerId,
            deletedAt: null,
            isActive: true,
            permitCopiesOnly: false,
          },
          select: { id: true },
        }),
        tx.country.findUnique({ where: { id: dto.countryId } }),
        dto.carrierId
          ? tx.carrier.findUnique({ where: { id: dto.carrierId } })
          : null,
        tx.port.findMany({
          where: {
            id: {
              in: [dto.loadingPortId, dto.dischargePortId].filter(
                (p): p is number => !!p,
              ),
            },
          },
        }),
        dto.freeZoneId
          ? tx.freeZone.findUnique({ where: { id: dto.freeZoneId } })
          : null,
      ]);

    const errors: string[] = [];
    if (!client) errors.push('العميل غير موجود');
    if (client && !factory) errors.push('هذا المصنع ليس من مصانع العميل');
    if (!clearer) errors.push('المستخلص غير موجود أو موقوف');
    if (!country) errors.push('الدولة غير موجودة');
    if (rules.carrierKind && carrier?.kind !== rules.carrierKind) {
      errors.push(
        rules.carrierKind === 'SEA'
          ? 'يجب اختيار خط ملاحي'
          : 'يجب اختيار شركة طيران',
      );
    }
    if (rules.freeZone && !freeZone) {
      errors.push('المنفذ الجمركي للمنطقة الحرة غير موجود');
    }
    if (rules.route) {
      const check = (id: number | undefined, rule: PortRule, name: string) => {
        const port = ports.find((p) => p.id === id);
        if (
          !port ||
          port.kind !== rule.kind ||
          port.isEgyptian !== rule.egyptian
        ) {
          errors.push(`يجب أن يكون ${name} ${rule.label}`);
        }
      };
      check(dto.loadingPortId, rules.route.loading, 'ميناء الشحن');
      check(dto.dischargePortId, rules.route.discharge, 'ميناء الوصول');
    }
    if (errors.length) throw new BadRequestException(errors);
  }

  /** The client's operation employee for this direction (export falls back to import). */
  async operationEmployeeFor(
    tx: Tx,
    rules: ShipmentTypeRules,
    clientId: number,
  ): Promise<number> {
    return (await this.teamFor(tx, rules, clientId)).operation;
  }

  /** The client's operation employee (must be active) and reviewer for the direction. */
  async teamFor(tx: Tx, rules: ShipmentTypeRules, clientId: number) {
    const client = await tx.client.findUniqueOrThrow({
      where: { id: clientId },
      select: {
        importOperationEmployeeId: true,
        exportOperationEmployeeId: true,
        importReviewerEmployeeId: true,
        exportReviewerEmployeeId: true,
      },
    });
    const team = teamFor(client, rules.direction);
    const employee = await tx.employee.findFirst({
      where: { id: team.operation, deletedAt: null, status: 'ACTIVE' },
      select: { id: true },
    });
    if (!employee) {
      throw new ConflictException(
        'موظف الأوبريشن المسؤول عن العميل لم يعد يعمل، حدّث بيانات العميل أولاً',
      );
    }
    return team;
  }

  /**
   * Friendly 409s naming the file that already holds the number. The database
   * enforces the same rules (unique reference, bill_numbers primary key).
   */
  async assertNoDuplicates(
    tx: Tx,
    dto: CreateShipmentDto,
    exceptShipmentId?: number,
    checkContainers = true,
  ): Promise<void> {
    const others = exceptShipmentId
      ? { NOT: { id: exceptShipmentId } }
      : undefined;
    if (dto.contractTermId) {
      const term = await tx.nafezaListItem.findFirst({
        where: { id: dto.contractTermId, list: 'CONTRACT_TERM' },
      });
      if (!term) throw new BadRequestException('نوع التعاقد غير موجود');
    }
    if (dto.referenceNumber) {
      const existing = await tx.shipment.findFirst({
        where: { referenceNumber: dto.referenceNumber, ...others },
        select: { fileNo: true },
      });
      if (existing) {
        throw new ConflictException(
          `الرقم التعريفي مسجّل على الملف ${existing.fileNo}`,
        );
      }
      // the number booked ahead on «أرقام ACID» is used now: its provisional row goes
      // (in this transaction: kept if the registration fails)
      await tx.acidReservation.deleteMany({
        where: { acidNo: dto.referenceNumber },
      });
    }
    const bills = billNumbers(dto);
    if (bills.length) {
      const existing = await tx.billNumber.findFirst({
        where: {
          number: { in: bills },
          ...(exceptShipmentId
            ? { NOT: { shipmentId: exceptShipmentId } }
            : {}),
        },
        select: { number: true, shipment: { select: { fileNo: true } } },
      });
      if (existing) {
        throw new ConflictException(
          `رقم البوليصة ${existing.number} مسجّل على الملف ${existing.shipment.fileNo}`,
        );
      }
    }
    // a container comes back in time with another shipment: the same one within
    // CONTAINER_REUSE_DAYS is likely a duplicate, asked before saving
    const numbers = (dto.containers ?? [])
      .map((c) => c.containerNo)
      .filter((n): n is string => !!n);
    if (checkContainers && numbers.length && !dto.confirmContainers) {
      const since = new Date(Date.now() - CONTAINER_REUSE_DAYS * 86400000);
      const twin = await tx.shipmentContainer.findFirst({
        where: {
          containerNo: { in: numbers },
          shipment: {
            createdAt: { gte: since },
            ...(exceptShipmentId ? { NOT: { id: exceptShipmentId } } : {}),
          },
        },
        select: { containerNo: true, shipment: { select: { fileNo: true } } },
      });
      if (twin)
        throw new ConflictException({
          code: CONTAINER_ELSEWHERE,
          message: `الحاوية ${twin.containerNo} مسجّلة على الملف ${twin.shipment.fileNo} خلال آخر ${CONTAINER_REUSE_DAYS} يوماً. تأكد أنها شحنة أخرى ثم أكّد التسجيل`,
        });
    }
  }

  /** The columns written from validated basic data; derived values computed here once. */
  basicData(
    rules: ShipmentTypeRules,
    dto: CreateShipmentDto,
  ): BasicShipmentData {
    const containers = rules.containers ? (dto.containers ?? []) : [];
    const totalWeight = rules.containers
      ? containers.reduce((sum, c) => sum + (c.weight ?? 0), 0)
      : (dto.totalWeight ?? 0);
    return {
      clientId: dto.clientId,
      factoryId: dto.factoryId,
      clearerId: dto.clearerId,
      foreignPartyName: dto.foreignPartyName,
      countryId: dto.countryId,
      consignee: dto.consignee,
      commodity: dto.commodity,
      customsRegime: dto.customsRegime ?? null,
      packagesCount: dto.packagesCount ?? null,
      totalWeight: new Prisma.Decimal(totalWeight.toFixed(3)),
      notificationDate: dto.notificationDate ?? new Date(),
      carrierId: dto.carrierId ?? null,
      hblNumber: dto.hblNumber ?? null,
      mblNumber: dto.mblNumber ?? null,
      referenceNumber: dto.referenceNumber ?? null,
      contractTermId: dto.contractTermId ?? null,
      voyageNo: dto.voyageNo ?? null,
      bookingNo: dto.bookingNo ?? null,
      loadingPortId: dto.loadingPortId ?? null,
      dischargePortId: dto.dischargePortId ?? null,
      freeZoneId: dto.freeZoneId ?? null,
      loadType: rules.containers ? dto.loadType : null,
      containersCount: rules.containers ? containers.length : null,
    };
  }
}

/** HB/L and MB/L, each once (the same number in both is stored once). */
export function billNumbers(dto: {
  hblNumber?: string | null;
  mblNumber?: string | null;
  extraBills?: { number: string }[];
}): string[] {
  return [
    ...new Set([
      dto.hblNumber,
      dto.mblNumber,
      ...(dto.extraBills ?? []).map((b) => b.number),
    ]),
  ].filter((n): n is string => !!n);
}
