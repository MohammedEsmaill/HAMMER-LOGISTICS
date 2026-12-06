import { idsLike } from '../common/arabic-search';
import {
  assertContactFree,
  contactSearch,
} from '../common/crypto/contact-unique';
import {
  encrypt,
  hashOf,
  openContact,
  sealContact,
} from '../common/crypto/personal-data';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, isTopManager } from '../auth/auth-user';
import { Page, pageArgs } from '../common/dto/list-query.dto';
import { toDecimal } from '../common/validation';
import { PrismaService } from '../prisma/prisma.service';
import { activeShipmentWhere } from '../shipments/stages';
import {
  ClearerOpeningDto,
  ClearerPricesDto,
  ClearersQueryDto,
  CreateClearerDto,
  UpdateClearerDto,
} from './dto/clearer.dto';

const PRICE_FIELDS = [
  'importFinalBase',
  'importTemporaryBase',
  'importExtraContainer',
  'exportBase',
  'exportExtraContainer',
] as const;

const CLEARER_SELECT = {
  id: true,
  fullName: true,
  phone: true,
  nationalId: true,
  ports: { select: { port: { select: { id: true, name: true, kind: true } } } },
  freeZones: { select: { freeZone: { select: { id: true, name: true } } } },
  importFinalBase: true,
  importTemporaryBase: true,
  importExtraContainer: true,
  exportBase: true,
  exportExtraContainer: true,
  isActive: true,
  notes: true,
  permitCopiesOnly: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ClearerSelect;

type ClearerRow = Prisma.ClearerGetPayload<{ select: typeof CLEARER_SELECT }>;

/** جهة التخليص as plain lists: ports and free zones. */
const flat = ({ ports, freeZones, ...c }: ClearerRow) => ({
  ...openContact(c),
  ports: ports.map((p) => p.port),
  freeZones: freeZones.map((z) => z.freeZone),
});

@Injectable()
export class ClearersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(query: ClearersQueryDto): Promise<Page<unknown>> {
    const where: Prisma.ClearerWhereInput = {
      deletedAt: null,
      ...(query.portId ? { ports: { some: { portId: query.portId } } } : {}),
      ...(query.freeZoneId
        ? { freeZones: { some: { freeZoneId: query.freeZoneId } } }
        : {}),
      ...(query.search
        ? {
            OR: [
              {
                id: {
                  in: await idsLike(
                    this.prisma,
                    'clearers',
                    ['full_name'],
                    query.search,
                  ),
                },
              },
              // national IDs and phones are encrypted: a whole number is found by its hash
              ...(contactSearch(query.search)
                ? [contactSearch(query.search)!]
                : []),
            ],
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.clearer.findMany({
        where,
        select: CLEARER_SELECT,
        orderBy: { fullName: 'asc' },
        ...pageArgs(query),
      }),
      this.prisma.clearer.count({ where }),
    ]);
    return {
      items: items.map(flat),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  /** Active clearers for the shipment form, with where they work (to list the matching first). */
  async options() {
    const rows = await this.prisma.clearer.findMany({
      where: { deletedAt: null, isActive: true },
      select: {
        id: true,
        fullName: true,
        permitCopiesOnly: true,
        ports: { select: { portId: true } },
        freeZones: { select: { freeZoneId: true } },
      },
      orderBy: { fullName: 'asc' },
    });
    return rows.map((c) => ({
      id: c.id,
      fullName: c.fullName,
      // a permit-copy clearer is picked on the permit copies, not on a shipment
      permitCopiesOnly: c.permitCopiesOnly,
      portIds: c.ports.map((p) => p.portId),
      freeZoneIds: c.freeZones.map((z) => z.freeZoneId),
    }));
  }

  async get(id: number) {
    const clearer = await this.prisma.clearer.findFirst({
      where: { id, deletedAt: null },
      select: CLEARER_SELECT,
    });
    if (!clearer) throw new NotFoundException('المستخلص غير موجود');
    return flat(clearer);
  }

  /** The workplaces must be Egyptian ports / airports and existing free zones. */
  private async workplaces(
    tx: Prisma.TransactionClient,
    id: number,
    dto: { portIds?: number[]; freeZoneIds?: number[] },
  ) {
    if (dto.portIds) {
      const ids = [...new Set(dto.portIds)];
      const found = await tx.port.count({
        where: { id: { in: ids }, isEgyptian: true },
      });
      if (found !== ids.length) {
        throw new BadRequestException(
          'يجب أن تكون جهة التخليص ميناءً أو مطاراً مصرياً',
        );
      }
      await tx.clearerPort.deleteMany({ where: { clearerId: id } });
      await tx.clearerPort.createMany({
        data: ids.map((portId) => ({ clearerId: id, portId })),
      });
    }
    if (dto.freeZoneIds) {
      const ids = [...new Set(dto.freeZoneIds)];
      const found = await tx.freeZone.count({ where: { id: { in: ids } } });
      if (found !== ids.length) {
        throw new BadRequestException('المنطقة الحرة غير موجودة');
      }
      await tx.clearerFreeZone.deleteMany({ where: { clearerId: id } });
      await tx.clearerFreeZone.createMany({
        data: ids.map((freeZoneId) => ({ clearerId: id, freeZoneId })),
      });
    }
  }

  async create(actor: AuthUser, dto: CreateClearerDto) {
    const prices = Object.fromEntries(
      PRICE_FIELDS.map((f) => [f, toDecimal(dto[f])]),
    ) as Record<(typeof PRICE_FIELDS)[number], Prisma.Decimal>;

    return this.prisma.$transaction(async (tx) => {
      await assertContactFree(tx, dto);
      const created = await tx.clearer.create({
        data: {
          fullName: dto.fullName,
          phone: encrypt(dto.phone),
          phoneHash: hashOf(dto.phone),
          nationalId: encrypt(dto.nationalId),
          nationalIdHash: hashOf(dto.nationalId),
          notes: dto.notes,
          permitCopiesOnly: dto.permitCopiesOnly ?? false,
          ...prices,
        },
        select: { id: true },
      });
      await this.workplaces(tx, created.id, dto);
      const clearer = flat(
        await tx.clearer.findUniqueOrThrow({
          where: { id: created.id },
          select: CLEARER_SELECT,
        }),
      );
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'clearer',
          entityId: clearer.id,
          after: clearer,
        },
        tx,
      );
      return clearer;
    });
  }

  async update(actor: AuthUser, id: number, dto: UpdateClearerDto) {
    const before = await this.get(id);
    return this.prisma.$transaction(async (tx) => {
      const { portIds, freeZoneIds, ...data } = dto;
      await assertContactFree(tx, data, { clearerId: id });
      await tx.clearer.update({
        where: { id },
        data: { ...data, ...sealContact(data) },
      });
      await this.workplaces(tx, id, { portIds, freeZoneIds });
      const clearer = flat(
        await tx.clearer.findUniqueOrThrow({
          where: { id },
          select: CLEARER_SELECT,
        }),
      );
      if (dto.isActive === false) {
        await tx.user.updateMany({
          where: { clearerId: id, deletedAt: null },
          data: { isActive: false, sessionId: null },
        });
      }
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'clearer',
          entityId: id,
          before,
          after: clearer,
        },
        tx,
      );
      return clearer;
    });
  }

  /** New prices apply to fees calculated from now on; fees already calculated keep theirs. */
  /** الرصيد الافتتاحي: the CEO writes it from the office's sheet. */
  async setOpening(actor: AuthUser, id: number, dto: ClearerOpeningDto) {
    if (!isTopManager(actor))
      throw new ForbiddenException(
        'الرصيد الافتتاحي للمستخلص من صلاحية المدير التنفيذي فقط',
      );
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.clearer.findFirst({
        where: { id, deletedAt: null },
        select: { openingBalance: true, openingDate: true },
      });
      if (!before) throw new NotFoundException('المستخلص غير موجود');
      const after = await tx.clearer.update({
        where: { id },
        data: {
          openingBalance: new Prisma.Decimal(dto.openingBalance),
          openingDate:
            dto.openingDate ??
            before.openingDate ??
            new Date(
              new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Africa/Cairo',
              }).format(new Date()),
            ),
        },
        select: { openingBalance: true, openingDate: true },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'clearer_opening',
          entityId: id,
          before,
          after,
        },
        tx,
      );
      return after;
    });
  }

  async updatePrices(actor: AuthUser, id: number, dto: ClearerPricesDto) {
    const before = await this.get(id);
    return this.prisma.$transaction(async (tx) => {
      const clearer = flat(
        await tx.clearer.update({
          where: { id },
          data: Object.fromEntries(
            PRICE_FIELDS.map((f) => [f, toDecimal(dto[f])]),
          ),
          select: CLEARER_SELECT,
        }),
      );
      await this.audit.log(
        {
          userId: actor.id,
          action: 'PRICES_UPDATE',
          entity: 'clearer',
          entityId: id,
          before,
          after: clearer,
        },
        tx,
      );
      return clearer;
    });
  }

  async remove(actor: AuthUser, id: number) {
    const before = await this.get(id);
    await this.prisma.$transaction(async (tx) => {
      const active = await tx.shipment.count({
        where: { clearerId: id, ...activeShipmentWhere() },
      });
      if (active > 0) {
        throw new ConflictException(
          `المستخلص لديه ${active} شحنة جارية، انقلها إلى مستخلص آخر أولاً`,
        );
      }
      const now = new Date();
      await tx.clearer.update({
        where: { id },
        data: { deletedAt: now, deletedById: actor.id, isActive: false },
      });
      await tx.user.updateMany({
        where: { clearerId: id, deletedAt: null },
        data: {
          deletedAt: now,
          deletedById: actor.id,
          isActive: false,
          sessionId: null,
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'clearer',
          entityId: id,
          before,
        },
        tx,
      );
    });
  }
}
