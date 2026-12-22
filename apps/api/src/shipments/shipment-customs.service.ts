import { syncAgencyCommission } from '../finance/agency-commissions';
import { isSpecialShipment } from './special-case';
import { assertShipmentDataEditable } from './invoiced-lock';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Shipment, ShipmentStage } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { assertMayWorkOn, shipmentScope } from './access-scope';
import {
  AddInspectionDto,
  InspectionItem,
  UpdateCustomsDto,
  UpdateInspectionDto,
} from './dto/customs.dto';
import { claimVersion } from './shipment-version';
import { ShipmentsService } from './shipments.service';
import { FIELD_LABELS, LAST_STAGE, missingNafeza } from './nafeza-check';
import { StageHistoryEntry } from './stage-history';
import { GROUP_PERMISSION } from './shipment-stage.service';
import { STAGE_FLOWS, shipmentKind } from './stages';
import {
  CUSTOMS_FIELDS,
  CustomsField,
  SHIPMENT_TYPES,
} from './types/shipment-type';
import { deliveryMissing, needsDeliveryData } from './export-containers';


/**
 * The stage each date stands for: writing the date moves the shipment there, forward
 * only (a later stage stays; a cleared date moves nothing back).
 */
export const DATE_STAGES: Partial<Record<CustomsField, ShipmentStage>> = {
  arrivalDate: 'ARRIVED',
  deliveryOrderDate: 'DO_COLLECTED',
  examinationDate: 'EXAMINATION',
  inspectionDate: 'VALUATION',
  approvalDate: 'APPROVED',
  paymentDate: 'DUTIES_PAID',
  releaseDate: 'CLEARED',
  deliveredToPortDate: 'DELIVERED_TO_PORT',
  // an export: submitted once its certificate has a number and a date
  certificateDate: 'SUBMITTED',
  releaseReceivedDate: 'RELEASE_RECEIVED',
  shippedDate: 'SHIPPED',
};

/** The dates of the stages before the release (an import's, an export's): none after it. */
const BEFORE_RELEASE: CustomsField[] = [
  'arrivalDate',
  'deliveryOrderDate',
  'examinationDate',
  'inspectionDate',
  'approvalDate',
  'paymentDate',
  'deliveredToPortDate',
  'certificateDate',
];

/** The customs (Nafeza) tab and the regulatory inspections list. */
@Injectable()
export class ShipmentCustomsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly shipments: ShipmentsService,
    private readonly audit: AuditService,
  ) {}

  async update(actor: AuthUser, id: number, dto: UpdateCustomsDto) {
    const before = await this.load(actor, id);
    const rules = SHIPMENT_TYPES[shipmentKind(before.direction, before.mode)];
    const sent = CUSTOMS_FIELDS.filter((f) => dto[f] !== undefined);
    const foreign = sent.filter((f) => !rules.customsFields.includes(f));
    // the inspection's description: only where the shipment type has an inspection
    if (dto.inspectionNote && !rules.customsFields.includes('inspectionDate'))
      throw new BadRequestException(`لا معاينة في ${rules.label}`);
    if (foreign.length) {
      throw new BadRequestException(
        foreign.map((f) => `${FIELD_LABELS[f]} غير موجود في ${rules.label}`),
      );
    }

    // a special-case client's (حالة خاصة): its certificate only, no dates nor stages
    const special = await isSpecialShipment(this.prisma, id);
    if (special) {
      const other = sent.filter(
        (f) =>
          f !== 'certificateNo' &&
          f !== 'certificateDate' &&
          // the permit's date: its agency commission (WAY OUT)
          f !== 'deliveryOrderDate',
      );
      if (other.length || dto.noInspection !== undefined || dto.inspectionNote !== undefined)
        throw new BadRequestException(
          'شحنة عميل حالة خاصة: يُسجَّل من النافذة رقم الشهادة وتاريخها وتاريخ سحب الإذن فقط',
        );
    }

    await this.prisma.$transaction(async (tx) => {
      await claimVersion(tx, id, dto.version);
      await assertShipmentDataEditable(tx, actor, id);
      if (dto.storageYardId)
        await this.assertYard(tx, before, dto.storageYardId);
      if (
        dto.declarantId &&
        !(await tx.declarant.findUnique({ where: { id: dto.declarantId } }))
      )
        throw new BadRequestException('مقدم البيان غير موجود في القائمة');
      // the number, or its date (its year), written: checked against that year's.
      // An import's certificate is dated by its form 46.
      const certificateNo =
        dto.certificateNo !== undefined
          ? dto.certificateNo
          : before.certificateNo;
      const pick = <K extends 'certificateDate' | 'form46Date'>(k: K) =>
        dto[k] !== undefined ? dto[k] : before[k];
      if (
        certificateNo &&
        (dto.certificateNo !== undefined ||
          dto.certificateDate !== undefined ||
          dto.form46Date !== undefined)
      )
        await this.assertCertificateFree(
          tx,
          id,
          certificateNo,
          pick('certificateDate') ?? pick('form46Date'),
          before.createdAt,
        );
      // the release closes the customs: no earlier stage's date comes after it
      const merged = (f: CustomsField) =>
        (dto[f] !== undefined ? dto[f] : before[f]) as Date | null | undefined;
      const release = rules.customsFields.includes('releaseDate')
        ? 'releaseDate'
        : rules.customsFields.includes('releaseReceivedDate')
          ? 'releaseReceivedDate'
          : null;
      const releasedOn = release ? merged(release) : null;
      if (release && releasedOn) {
        const late = BEFORE_RELEASE.filter(
          (f) => rules.customsFields.includes(f) && f !== release,
        ).find((f) => {
          const d = merged(f);
          return d instanceof Date && d.getTime() > releasedOn.getTime();
        });
        if (late)
          throw new BadRequestException(
            `${FIELD_LABELS[late]} (${merged(late)!.toISOString().slice(0, 10)}) بعد ${FIELD_LABELS[release]} (${releasedOn.toISOString().slice(0, 10)}): لا تسبق مرحلةَ الإفراج مرحلةٌ بتاريخ بعده`,
          );
      }
      const data = {
        ...Object.fromEntries(sent.map((f) => [f, dto[f]])),
        ...(dto.noInspection !== undefined ? { noInspection: dto.noInspection } : {}),
        ...(dto.inspectionNote !== undefined ? { inspectionNote: dto.inspectionNote || null } : {}),
      };
      await tx.shipment.update({ where: { id }, data });
      await this.log(tx, actor, 'UPDATE_CUSTOMS', id, before);
      if (!special) await this.moveByDates(tx, actor, before, sent, dto);
      // the permit collected: its agency commission (عمولات التوكيلات)
      if (sent.includes('deliveryOrderDate'))
        await syncAgencyCommission(tx, id);
    });
    return this.shipments.get(actor, id);
  }

  /**
   * A customs certificate belongs to one shipment in its year (the customs number them
   * again each year): the same number on another shipment of that year is refused. Its
   * year is the certificate's date's (an import's: its form 46's); before that date is
   * written, the shipment's own.
   */
  private async assertCertificateFree(
    tx: Tx,
    id: number,
    certificateNo: string,
    certificateDate: Date | null | undefined,
    registeredAt: Date,
  ) {
    const number = certificateNo.trim();
    const year = certificateDate
      ? certificateDate.getUTCFullYear()
      : Number(
          new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Africa/Cairo',
            year: 'numeric',
          }).format(registeredAt),
        );
    // two saving the same number at once: one after the other
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`certificate:${year}:${number.toUpperCase()}`}))`;
    const [other] = await tx.$queryRaw<{ fileNo: string }[]>`
      SELECT "file_no" AS "fileNo" FROM "shipments"
       WHERE "id" <> ${id}
         AND upper(trim("certificate_no")) = ${number.toUpperCase()}
         AND EXTRACT(YEAR FROM COALESCE("certificate_date", "form46_date", ("created_at" AT TIME ZONE 'UTC' AT TIME ZONE 'Africa/Cairo')::date)) = ${year}
       LIMIT 1`;
    if (other)
      throw new ConflictException(
        `رقم الشهادة ${number} مسجّل في سنة ${year} على الملف ${other.fileNo}`,
      );
  }

  /**
   * A date written (new or changed) moves the shipment to its stage when that stage is
   * ahead: the furthest one when several are written together. Who may not move it there
   * keeps the date, and the stage stays.
   */
  private async moveByDates(
    tx: Tx,
    actor: AuthUser,
    before: Shipment,
    sent: CustomsField[],
    dto: UpdateCustomsDto,
  ) {
    const flow = STAGE_FLOWS[shipmentKind(before.direction, before.mode)];
    const current = flow.findIndex((s) => s.stage === before.currentStage);
    let best: { index: number; field: CustomsField; day: Date } | null = null;
    const certificateNo = (
      dto.certificateNo !== undefined ? dto.certificateNo : before.certificateNo
    )?.trim();
    // the certificate's number written later still moves it by the date already there
    const fields =
      sent.includes('certificateNo') &&
      !sent.includes('certificateDate') &&
      !before.certificateNo?.trim()
        ? [...sent, 'certificateDate' as CustomsField]
        : sent;
    for (const field of fields) {
      const stage = DATE_STAGES[field];
      const value = (
        dto[field] !== undefined ? dto[field] : before[field]
      ) as Date | null | undefined;
      if (!stage || !value) continue;
      if (field === 'certificateDate' && !certificateNo) continue;
      const old = before[field] as Date | null;
      if (
        sent.includes(field) &&
        old &&
        old.getTime() === value.getTime()
      )
        continue;
      const index = flow.findIndex((s) => s.stage === stage);
      if (index > current && (!best || index > best.index))
        best = { index, field, day: value };
    }
    if (!best) return;
    // the last stage (تم الصرف / تم الشحن): the Nafeza tab complete first
    if (flow[best.index].stage === LAST_STAGE[before.direction].stage) {
      const after = await tx.shipment.findUniqueOrThrow({ where: { id: before.id } });
      const missing = missingNafeza(after);
      if (missing.length)
        throw new BadRequestException(
          `لا يمكن تسجيل ${FIELD_LABELS[LAST_STAGE[before.direction].field]} قبل باقي بيانات النافذة، البيانات الناقصة: ${missing.join('، ')}`,
        );
    }
    // an export: its packages (and containers, or weight and MAWB) before its delivery
    if (needsDeliveryData(before.direction, before.mode, flow[best.index].stage)) {
      const missing = await deliveryMissing(tx, before);
      if (missing.length)
        throw new BadRequestException(
          `لا يمكن تسجيل ${FIELD_LABELS[best.field]} قبل اكتمال بيانات الشحنة: ${missing.join('، ')}`,
        );
    }
    if (!can(actor, GROUP_PERMISSION[flow[best.index].group])) return;
    const now = new Date();
    const entry: StageHistoryEntry = {
      from: before.currentStage,
      to: flow[best.index].stage,
      movement: 'FORWARD',
      at: best.day.toISOString(),
      recordedAt: now.toISOString(),
      by: actor.id,
      reason: `من ${FIELD_LABELS[best.field]}`,
    };
    const history = [
      ...(before.stageHistory as unknown as StageHistoryEntry[]),
      entry,
    ];
    await tx.shipment.update({
      where: { id: before.id },
      data: {
        currentStage: entry.to,
        stageHistory: history as unknown as Prisma.InputJsonArray,
      },
    });
    await this.audit.log(
      {
        userId: actor.id,
        action: 'STAGE_MOVE',
        entity: 'shipment',
        entityId: before.id,
        before: { currentStage: before.currentStage },
        after: entry,
      },
      tx,
    );
  }

  async addInspection(actor: AuthUser, id: number, dto: AddInspectionDto) {
    const before = await this.load(actor, id);
    const item: InspectionItem = {
      id: randomUUID(),
      authorityId: dto.authorityId,
      requestedAt: dto.requestedAt.toISOString(),
      result: dto.result ?? 'PENDING',
      resultDate: dto.resultDate?.toISOString() ?? null,
      notes: dto.notes ?? null,
    };
    this.assertInspection(item);
    await this.writeInspections(actor, id, dto.version, before, async (tx) => {
      await this.assertAuthority(tx, item.authorityId);
      return [...this.inspections(before), item];
    });
    return this.shipments.get(actor, id);
  }

  async updateInspection(
    actor: AuthUser,
    id: number,
    itemId: string,
    dto: UpdateInspectionDto,
  ) {
    const before = await this.load(actor, id);
    const items = this.inspections(before);
    const current = items.find((i) => i.id === itemId);
    if (!current) throw new NotFoundException('العرض الرقابي غير موجود');
    const updated: InspectionItem = {
      ...current,
      requestedAt: dto.requestedAt?.toISOString() ?? current.requestedAt,
      result: dto.result ?? current.result,
      resultDate:
        dto.resultDate === undefined
          ? current.resultDate
          : (dto.resultDate?.toISOString() ?? null),
      notes: dto.notes === undefined ? current.notes : dto.notes,
    };
    this.assertInspection(updated);
    await this.writeInspections(actor, id, dto.version, before, () =>
      Promise.resolve(items.map((i) => (i.id === itemId ? updated : i))),
    );
    return this.shipments.get(actor, id);
  }

  async removeInspection(
    actor: AuthUser,
    id: number,
    itemId: string,
    version: number,
  ) {
    const before = await this.load(actor, id);
    const items = this.inspections(before);
    if (!items.some((i) => i.id === itemId)) {
      throw new NotFoundException('العرض الرقابي غير موجود');
    }
    await this.writeInspections(actor, id, version, before, () =>
      Promise.resolve(items.filter((i) => i.id !== itemId)),
    );
    return this.shipments.get(actor, id);
  }

  private async writeInspections(
    actor: AuthUser,
    id: number,
    version: number,
    before: Shipment,
    next: (tx: Tx) => Promise<InspectionItem[]>,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await claimVersion(tx, id, version);
      const inspections = await next(tx);
      await tx.shipment.update({
        where: { id },
        data: {
          inspections: inspections as unknown as Prisma.InputJsonArray,
        },
      });
      await this.log(tx, actor, 'UPDATE_INSPECTIONS', id, before);
    });
  }

  private inspections(shipment: Shipment): InspectionItem[] {
    return shipment.inspections as unknown as InspectionItem[];
  }

  private assertInspection(item: InspectionItem) {
    if (item.result === 'PENDING' && item.resultDate) {
      throw new BadRequestException('يُسجَّل تاريخ النتيجة عند ظهور النتيجة');
    }
    if (item.resultDate && item.resultDate < item.requestedAt) {
      throw new BadRequestException('لا يمكن أن يكون تاريخ النتيجة قبل تاريخ الطلب');
    }
  }

  private async assertAuthority(tx: Tx, authorityId: number) {
    const authority = await tx.inspectionAuthority.findUnique({
      where: { id: authorityId },
    });
    if (!authority) throw new BadRequestException('جهة العرض غير موجودة');
  }

  /** The yard must be of the shipment's transport and in its Egyptian port. */
  private async assertYard(tx: Tx, shipment: Shipment, yardId: number) {
    const yard = await tx.storageYard.findUnique({ where: { id: yardId } });
    const egyptianPortId =
      shipment.direction === 'IMPORT'
        ? shipment.dischargePortId
        : shipment.loadingPortId;
    if (
      !yard ||
      yard.kind !== shipment.mode ||
      (yard.portId !== null && yard.portId !== egyptianPortId)
    ) {
      throw new BadRequestException(
        'يجب أن تكون ساحة التخزين من ساحات الميناء المصري الخاص بالشحنة',
      );
    }
  }

  private async load(actor: AuthUser, id: number): Promise<Shipment> {
    const shipment = await this.prisma.shipment.findFirst({
      where: { AND: [{ id }, shipmentScope(actor)] },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    assertMayWorkOn(actor, shipment);
    return shipment;
  }

  private async log(
    tx: Tx,
    actor: AuthUser,
    action: string,
    id: number,
    before: Shipment,
  ) {
    const after = await tx.shipment.findUniqueOrThrow({ where: { id } });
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
