import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TransportKind } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { assertUnused, lookupUses } from './lookup-usage';
import {
  CreateLookupDto,
  CreatePortDto,
  KindQueryDto,
  PortsQueryDto,
  UpdateLookupDto,
  UpdatePortDto,
} from './dto/lookup.dto';

/** Lists whose rows are just a name; carriers and storage yards also carry a SEA / AIR kind. */
export const SIMPLE_LOOKUPS = [
  'carriers',
  'free-zones',
  'storage-yards',
  'inspection-authorities',
  'document-types',
  'declarants',
  'zones',
  'transport-suppliers',
] as const;
export type SimpleLookup = (typeof SIMPLE_LOOKUPS)[number];

const KIND_LOOKUPS: ReadonlySet<SimpleLookup> = new Set([
  'carriers',
  'storage-yards',
]);

const contains = (search?: string) =>
  search ? { contains: search, mode: 'insensitive' as const } : undefined;

@Injectable()
export class LookupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  countries(search?: string) {
    return this.prisma.country.findMany({
      where: search
        ? {
            OR: [
              { nameAr: contains(search) },
              { nameEn: contains(search) },
              { code: search.toUpperCase() },
            ],
          }
        : undefined,
      orderBy: { nameAr: 'asc' },
    });
  }

  /**
   * How many shipments each port (loading or discharge) and each carrier had in the
   * last 12 months: the lists show the busiest first.
   */
  private async usage(): Promise<{
    ports: Map<number, number>;
    carriers: Map<number, number>;
  }> {
    const since = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    const where = { createdAt: { gte: since } };
    const [loading, discharge, carriers] = await Promise.all([
      this.prisma.shipment.groupBy({
        by: ['loadingPortId'],
        where,
        _count: { _all: true },
      }),
      this.prisma.shipment.groupBy({
        by: ['dischargePortId'],
        where,
        _count: { _all: true },
      }),
      this.prisma.shipment.groupBy({
        by: ['carrierId'],
        where,
        _count: { _all: true },
      }),
    ]);
    const ports = new Map<number, number>();
    for (const r of loading)
      if (r.loadingPortId !== null) ports.set(r.loadingPortId, r._count._all);
    for (const r of discharge)
      if (r.dischargePortId !== null)
        ports.set(
          r.dischargePortId,
          (ports.get(r.dischargePortId) ?? 0) + r._count._all,
        );
    const byCarrier = new Map<number, number>();
    for (const r of carriers)
      if (r.carrierId !== null) byCarrier.set(r.carrierId, r._count._all);
    return { ports, carriers: byCarrier };
  }

  /** Egypt's first, then the busiest in the last 12 months, then by name. */
  async ports(query: PortsQueryDto) {
    const [rows, { ports }, uses] = await Promise.all([
      this.prisma.port.findMany({
        where: {
          kind: query.kind,
          isEgyptian: query.egyptian,
          ...(query.search
            ? {
                OR: [
                  { name: contains(query.search) },
                  { code: query.search.toUpperCase() },
                ],
              }
            : {}),
        },
        include: {
          country: { select: { code: true, nameAr: true, nameEn: true } },
        },
        orderBy: [{ isEgyptian: 'desc' }, { name: 'asc' }],
      }),
      this.usage(),
      lookupUses(this.prisma, 'ports'),
    ]);
    return rows
      .map((p) => ({
        ...p,
        shipments: ports.get(p.id) ?? 0,
        uses: uses.get(p.id) ?? 0,
      }))
      .sort(
        (a, b) =>
          Number(b.isEgyptian) - Number(a.isEgyptian) ||
          b.shipments - a.shipments,
      );
  }

  /**
   * The busiest in the last 12 months first; the others keep their order (the global
   * lines by fleet size), then by name.
   */
  private async carriers(
    kind: TransportKind | undefined,
    name: ReturnType<typeof contains>,
  ) {
    const [rows, { carriers }] = await Promise.all([
      this.prisma.carrier.findMany({
        where: { kind, name },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.usage(),
    ]);
    return rows
      .map((c) => ({ ...c, shipments: carriers.get(c.id) ?? 0 }))
      .sort((a, b) => b.shipments - a.shipments);
  }

  /** Each row with how many records use it (the screen offers delete only when none). */
  async list(lookup: SimpleLookup, query: KindQueryDto) {
    const rows: { id: number }[] = await this.rows(lookup, query);
    if (lookup === 'transport-suppliers') return rows;
    const uses = await lookupUses(this.prisma, lookup);
    return rows.map((r) => ({ ...r, uses: uses.get(r.id) ?? 0 }));
  }

  private rows(lookup: SimpleLookup, query: KindQueryDto) {
    const { kind, portId } = query;
    const name = contains(query.search);
    const orderBy = { name: 'asc' } as const;
    switch (lookup) {
      case 'carriers':
        return this.carriers(kind, name);
      case 'storage-yards':
        return this.prisma.storageYard.findMany({
          where: { kind, name, portId },
          include: { port: { select: { id: true, name: true, code: true } } },
          orderBy,
        });
      case 'free-zones':
        return this.prisma.freeZone.findMany({ where: { name }, orderBy });
      case 'inspection-authorities':
        return this.prisma.inspectionAuthority.findMany({
          where: { name },
          orderBy,
        });
      case 'document-types':
        return this.prisma.partyDocumentType.findMany({
          where: { name },
          orderBy,
        });
      case 'declarants':
        return this.prisma.declarant.findMany({ where: { name }, orderBy });
      case 'zones':
        return this.prisma.zone.findMany({ where: { name }, orderBy });
      case 'transport-suppliers':
        return this.prisma.transportSupplier.findMany({ where: { name }, orderBy });
    }
  }

  async createPort(actor: AuthUser, dto: CreatePortDto) {
    return this.prisma.$transaction(async (tx) => {
      const country = await tx.country.findUnique({
        where: { id: dto.countryId },
      });
      if (!country) throw new NotFoundException('الدولة غير موجودة');
      const port = await tx.port.create({
        data: { ...dto, isEgyptian: country.code === 'EG' },
      });
      await this.log(tx, actor, 'CREATE', 'port', port.id, null, port);
      return port;
    });
  }

  async updatePort(actor: AuthUser, id: number, dto: UpdatePortDto) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.port.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('الميناء غير موجود');
      const port = await tx.port.update({ where: { id }, data: dto });
      await this.log(tx, actor, 'UPDATE', 'port', id, before, port);
      return port;
    });
  }

  async create(actor: AuthUser, lookup: SimpleLookup, dto: CreateLookupDto) {
    if (KIND_LOOKUPS.has(lookup) && !dto.kind) {
      throw new BadRequestException('حدد النوع: بحري أو جوي');
    }
    this.assertFieldsFit(lookup, dto);
    return this.prisma.$transaction(async (tx) => {
      if (dto.portId) await this.assertYardPort(tx, dto.portId, dto.kind!);
      const row = await this.createRow(tx, lookup, dto);
      await this.log(tx, actor, 'CREATE', lookup, row.id, null, row);
      return row;
    });
  }

  async update(
    actor: AuthUser,
    lookup: SimpleLookup,
    id: number,
    dto: UpdateLookupDto,
  ) {
    this.assertFieldsFit(lookup, dto);
    return this.prisma.$transaction(async (tx) => {
      const before = await this.findRow(tx, lookup, id);
      if (dto.portId) {
        // assertFieldsFit guarantees this is a storage yard
        const yard = await tx.storageYard.findUniqueOrThrow({ where: { id } });
        await this.assertYardPort(tx, dto.portId, yard.kind);
      }
      const row = await this.updateRow(tx, lookup, id, dto);
      await this.log(tx, actor, 'UPDATE', lookup, id, before, row);
      return row;
    });
  }

  /** sortOrder belongs to carriers, portId to storage yards. */
  private assertFieldsFit(
    lookup: SimpleLookup,
    dto: {
      sortOrder?: number;
      portId?: number | null;
      storageFreeDays?: number | null;
      trackingUrl?: string | null;
      isForwarder?: boolean;
    },
  ) {
    if (dto.sortOrder !== undefined && lookup !== 'carriers') {
      throw new BadRequestException(
        'الترتيب للخطوط الملاحية وشركات الطيران فقط',
      );
    }
    if (dto.portId !== undefined && lookup !== 'storage-yards') {
      throw new BadRequestException('الميناء للساحات فقط');
    }
    if (
      (dto.trackingUrl !== undefined || dto.isForwarder !== undefined) &&
      lookup !== 'carriers'
    ) {
      throw new BadRequestException('رابط التتبّع للخطوط الملاحية فقط');
    }
    if (dto.storageFreeDays !== undefined && lookup !== 'storage-yards') {
      throw new BadRequestException('سماح الحراسة للساحات فقط');
    }
  }

  /** A yard sits in an Egyptian port (sea) or airport (air) of its own kind. */
  private async assertYardPort(tx: Tx, portId: number, kind: TransportKind) {
    const port = await tx.port.findUnique({ where: { id: portId } });
    if (!port || !port.isEgyptian || port.kind !== kind) {
      throw new BadRequestException(
        kind === 'SEA'
          ? 'يجب أن تتبع الساحة ميناءً مصرياً'
          : 'يجب أن يتبع المخزن مطاراً مصرياً',
      );
    }
  }

  /** Refused with 409 by the foreign keys while any shipment uses the row. */
  async remove(actor: AuthUser, lookup: SimpleLookup | 'ports', id: number) {
    await this.prisma.$transaction(async (tx) => {
      if (lookup === 'ports') {
        const before = await tx.port.findUnique({ where: { id } });
        if (!before) throw new NotFoundException('الميناء غير موجود');
        await assertUnused(tx, 'ports', id, before.name);
        await tx.port.delete({ where: { id } });
        await this.log(tx, actor, 'DELETE', 'port', id, before, null);
        return;
      }
      const before = await this.findRow(tx, lookup, id);
      if (lookup !== 'transport-suppliers')
        await assertUnused(tx, lookup, id, before.name);
      await this.deleteRow(tx, lookup, id);
      await this.log(tx, actor, 'DELETE', lookup, id, before, null);
    });
  }

  private createRow(tx: Tx, lookup: SimpleLookup, dto: CreateLookupDto) {
    const { name } = dto;
    switch (lookup) {
      case 'carriers':
        return tx.carrier.create({
          data: {
            name,
            kind: dto.kind!,
            sortOrder: dto.sortOrder,
            trackingUrl: dto.trackingUrl,
            isForwarder: dto.isForwarder,
          },
        });
      case 'storage-yards':
        return tx.storageYard.create({
          data: {
            name,
            kind: dto.kind!,
            portId: dto.portId,
            storageFreeDays: dto.storageFreeDays,
          },
        });
      case 'free-zones':
        return tx.freeZone.create({ data: { name } });
      case 'inspection-authorities':
        return tx.inspectionAuthority.create({ data: { name } });
      case 'document-types':
        return tx.partyDocumentType.create({ data: { name } });
      case 'declarants':
        return tx.declarant.create({ data: { name } });
      case 'zones':
        return tx.zone.create({ data: { name } });
      case 'transport-suppliers':
        return tx.transportSupplier.create({ data: { name } });
    }
  }

  private async findRow(tx: Tx, lookup: SimpleLookup, id: number) {
    const where = { where: { id } };
    const row =
      lookup === 'carriers'
        ? await tx.carrier.findUnique(where)
        : lookup === 'storage-yards'
          ? await tx.storageYard.findUnique(where)
          : lookup === 'free-zones'
            ? await tx.freeZone.findUnique(where)
            : lookup === 'document-types'
              ? await tx.partyDocumentType.findUnique(where)
              : lookup === 'declarants'
                ? await tx.declarant.findUnique(where)
                : lookup === 'zones'
                  ? await tx.zone.findUnique(where)
                  : lookup === 'transport-suppliers'
                    ? await tx.transportSupplier.findUnique(where)
                    : await tx.inspectionAuthority.findUnique(where);
    if (!row) throw new NotFoundException('غير موجود');
    return row;
  }

  private updateRow(
    tx: Tx,
    lookup: SimpleLookup,
    id: number,
    dto: UpdateLookupDto,
  ) {
    const where = { id };
    // stopped: off the pickers, kept on the old records
    const { name, isActive } = dto;
    switch (lookup) {
      case 'carriers':
        return tx.carrier.update({
          where,
          data: {
            name,
            isActive,
            sortOrder: dto.sortOrder,
            trackingUrl: dto.trackingUrl,
            isForwarder: dto.isForwarder,
          },
        });
      case 'storage-yards':
        return tx.storageYard.update({
          where,
          data: { name, isActive, portId: dto.portId, storageFreeDays: dto.storageFreeDays },
        });
      case 'free-zones':
        return tx.freeZone.update({ where, data: { name, isActive } });
      case 'inspection-authorities':
        return tx.inspectionAuthority.update({ where, data: { name, isActive } });
      case 'document-types':
        return tx.partyDocumentType.update({ where, data: { name, isActive } });
      case 'declarants':
        return tx.declarant.update({ where, data: { name, isActive } });
      case 'zones':
        return tx.zone.update({ where, data: { name, isActive } });
      case 'transport-suppliers':
        return tx.transportSupplier.update({ where, data: { name } });
    }
  }

  private deleteRow(tx: Tx, lookup: SimpleLookup, id: number) {
    const args = { where: { id } };
    switch (lookup) {
      case 'carriers':
        return tx.carrier.delete(args);
      case 'storage-yards':
        return tx.storageYard.delete(args);
      case 'free-zones':
        return tx.freeZone.delete(args);
      case 'inspection-authorities':
        return tx.inspectionAuthority.delete(args);
      case 'document-types':
        return tx.partyDocumentType.delete(args);
      case 'declarants':
        return tx.declarant.delete(args);
      case 'zones':
        return tx.zone.delete(args);
      case 'transport-suppliers':
        return tx.transportSupplier.delete(args);
    }
  }

  private log(
    tx: Tx,
    actor: AuthUser,
    action: string,
    entity: string,
    entityId: number,
    before: object | null,
    after: object | null,
  ) {
    return this.audit.log(
      { userId: actor.id, action, entity, entityId, before, after },
      tx,
    );
  }
}
