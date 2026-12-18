import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AcidReservation, CustomsRegime } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';

/** An ACID is good for six months from its issue (or its last extension). */
export const ACID_MONTHS = 6;
/** «تقرب من 6 شهور»: this many days before. */
export const ACID_WARN_DAYS = 15;

export type AcidStatus = 'ISSUED' | 'NEAR' | 'EXTEND';
export const ACID_STATUS_LABELS: Record<AcidStatus, string> = {
  ISSUED: 'تم إصدار ACID',
  NEAR: 'تقرب من 6 شهور',
  EXTEND: 'مد فترة',
};

const DAY = 86_400_000;
const today = () => new Date(new Date().toISOString().slice(0, 10));

/** When the six months end: from the issue, or the last extension. */
export function acidDue(
  a: Pick<AcidReservation, 'issuedOn' | 'extendedOn'>,
): Date {
  const base = a.extendedOn ?? a.issuedOn;
  return new Date(
    Date.UTC(
      base.getUTCFullYear(),
      base.getUTCMonth() + ACID_MONTHS,
      base.getUTCDate(),
    ),
  );
}

export function acidStatus(
  a: Pick<AcidReservation, 'issuedOn' | 'extendedOn'>,
  now = today(),
): { status: AcidStatus; due: Date; daysLeft: number } {
  const due = acidDue(a);
  const daysLeft = Math.round((due.getTime() - now.getTime()) / DAY);
  const status: AcidStatus =
    daysLeft <= 0 ? 'EXTEND' : daysLeft <= ACID_WARN_DAYS ? 'NEAR' : 'ISSUED';
  return { status, due, daysLeft };
}

const INCLUDE = {
  client: { select: { id: true, name: true } },
  factory: { select: { id: true, name: true } },
  dischargePort: { select: { id: true, name: true } },
  createdBy: {
    select: { email: true, employee: { select: { fullName: true } } },
  },
  extendedBy: {
    select: { email: true, employee: { select: { fullName: true } } },
  },
} as const;

const who = (
  u: { email: string; employee: { fullName: string } | null } | null,
) => (u ? (u.employee?.fullName ?? u.email.split('@')[0]) : null);

export interface AcidInput {
  acidNo: string;
  clientId: number;
  factoryId: number;
  shipper: string;
  dischargePortId?: number | null;
  issuedOn: Date;
  regime: CustomsRegime;
  notes?: string | null;
}

export interface AcidQuery {
  status?: AcidStatus[];
  client?: number[];
  factory?: number[];
  port?: number[];
  regime?: CustomsRegime[];
  from?: Date;
  to?: Date;
  search?: string;
}

/**
 * «أرقام ACID»: the numbers booked on Nafeza when the client agrees a proforma invoice
 * with the supplier, before the shipment exists. Their data is provisional; registering
 * a shipment with the number removes the row (the registration does it).
 */
@Injectable()
export class AcidsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(q: AcidQuery) {
    const rows = await this.prisma.acidReservation.findMany({
      where: {
        clientId: q.client?.length ? { in: q.client } : undefined,
        factoryId: q.factory?.length ? { in: q.factory } : undefined,
        dischargePortId: q.port?.length ? { in: q.port } : undefined,
        regime: q.regime?.length ? { in: q.regime } : undefined,
        issuedOn: q.from || q.to ? { gte: q.from, lte: q.to } : undefined,
        ...(q.search?.trim()
          ? {
              OR: [
                { acidNo: { contains: q.search.trim() } },
                { shipper: { contains: q.search.trim(), mode: 'insensitive' } },
                {
                  client: {
                    name: { contains: q.search.trim(), mode: 'insensitive' },
                  },
                },
                {
                  factory: {
                    name: { contains: q.search.trim(), mode: 'insensitive' },
                  },
                },
              ],
            }
          : {}),
      },
      include: INCLUDE,
      orderBy: { issuedOn: 'asc' },
    });
    const all = rows.map((r) => {
      const s = acidStatus(r);
      return {
        id: r.id,
        acidNo: r.acidNo,
        client: r.client,
        factory: r.factory,
        shipper: r.shipper,
        dischargePort: r.dischargePort,
        issuedOn: r.issuedOn,
        regime: r.regime,
        notes: r.notes,
        extendedOn: r.extendedOn,
        extendedBy: who(r.extendedBy),
        createdBy: who(r.createdBy),
        createdAt: r.createdAt,
        status: s.status,
        due: s.due,
        daysLeft: s.daysLeft,
      };
    });
    const items = q.status?.length
      ? all.filter((r) => q.status!.includes(r.status))
      : all;
    return {
      items,
      counts: {
        all: all.length,
        ISSUED: all.filter((r) => r.status === 'ISSUED').length,
        NEAR: all.filter((r) => r.status === 'NEAR').length,
        EXTEND: all.filter((r) => r.status === 'EXTEND').length,
      },
    };
  }

  async create(actor: AuthUser, dto: AcidInput) {
    const row = await this.prisma.$transaction(async (tx) => {
      await this.check(tx, dto);
      const created = await tx.acidReservation.create({
        data: {
          acidNo: dto.acidNo,
          clientId: dto.clientId,
          factoryId: dto.factoryId,
          shipper: dto.shipper.trim(),
          dischargePortId: dto.dischargePortId ?? null,
          issuedOn: dto.issuedOn,
          regime: dto.regime,
          notes: dto.notes?.trim() || null,
          createdById: actor.id,
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'acid_reservation',
          entityId: created.id,
          after: created,
        },
        tx,
      );
      return created;
    });
    return row;
  }

  async update(actor: AuthUser, id: number, dto: Partial<AcidInput>) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.acidReservation.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('رقم ACID غير موجود');
      const merged: AcidInput = {
        acidNo: dto.acidNo ?? before.acidNo,
        clientId: dto.clientId ?? before.clientId,
        factoryId: dto.factoryId ?? before.factoryId,
        shipper: dto.shipper ?? before.shipper,
        dischargePortId:
          dto.dischargePortId === undefined
            ? before.dischargePortId
            : dto.dischargePortId,
        issuedOn: dto.issuedOn ?? before.issuedOn,
        regime: dto.regime ?? before.regime,
        notes: dto.notes === undefined ? before.notes : dto.notes,
      };
      await this.check(tx, merged, id);
      const after = await tx.acidReservation.update({
        where: { id },
        data: {
          ...merged,
          shipper: merged.shipper.trim(),
          notes: merged.notes?.trim() || null,
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'acid_reservation',
          entityId: id,
          before,
          after,
        },
        tx,
      );
      return after;
    });
  }

  /** «تم المد»: extended on Nafeza; the six months count again from that day. */
  async extend(actor: AuthUser, id: number, on?: Date) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.acidReservation.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('رقم ACID غير موجود');
      const day = on ?? today();
      if (day > today())
        throw new BadRequestException('تاريخ المد لا يكون في المستقبل');
      if (day < before.issuedOn)
        throw new BadRequestException('تاريخ المد قبل تاريخ الإصدار');
      const after = await tx.acidReservation.update({
        where: { id },
        data: { extendedOn: day, extendedById: actor.id },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'EXTEND',
          entity: 'acid_reservation',
          entityId: id,
          before,
          after,
        },
        tx,
      );
      return after;
    });
  }

  /** The deal fell through: removed by hand, kept in the record history. */
  async remove(actor: AuthUser, id: number) {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.acidReservation.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('رقم ACID غير موجود');
      await tx.acidReservation.delete({ where: { id } });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'acid_reservation',
          entityId: id,
          before,
        },
        tx,
      );
    });
  }

  private async check(tx: Tx, dto: AcidInput, exceptId?: number) {
    if (!/^[0-9]{19}$/.test(dto.acidNo))
      throw new BadRequestException('رقم ACID يجب أن يكون 19 رقماً');
    if (dto.issuedOn > today())
      throw new BadRequestException('تاريخ الإصدار لا يكون في المستقبل');
    const same = await tx.acidReservation.findFirst({
      where: {
        acidNo: dto.acidNo,
        id: exceptId ? { not: exceptId } : undefined,
      },
    });
    if (same) throw new ConflictException('رقم ACID مسجّل بالفعل في الصفحة');
    const shipment = await tx.shipment.findFirst({
      where: { referenceNumber: dto.acidNo },
      select: { fileNo: true },
    });
    if (shipment)
      throw new ConflictException(
        `رقم ACID مسجّل على الشحنة ${shipment.fileNo}`,
      );
    const factory = await tx.factory.findFirst({
      where: { id: dto.factoryId, clientId: dto.clientId },
    });
    if (!factory)
      throw new BadRequestException('المصنع ليس من مصانع هذا العميل');
    if (!dto.shipper?.trim())
      throw new BadRequestException('اكتب اسم الشاحن (المورد)');
  }
}
