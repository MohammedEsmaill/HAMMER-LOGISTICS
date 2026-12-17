import { idsLike } from '../common/arabic-search';
import { isScanOnly } from '../shipments/access-scope';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Direction, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can, isTopManager } from '../auth/auth-user';
import { recomputeClientPayments } from '../finance/client-allocation';
import { todayCairo } from '../finance/money';
import { Page, pageArgs } from '../common/dto/list-query.dto';
import { toDecimal } from '../common/validation';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { activeShipmentWhere } from '../shipments/stages';
import { ClientTeamIds, operationClientWhere } from './operation-team';
import { lookupsVersion } from '../lookups/lookups-version';
import {
  ClientsQueryDto,
  CreateClientDto,
  CreateFactoryDto,
  UpdateClientDto,
  UpdateFactoryDto,
} from './dto/client.dto';

const QUOTE_FIELDS = [
  'quoteFinalBase',
  'quoteTemporaryBase',
  'quoteImportExtraContainer',
  'quoteExportBase',
  'quoteExportExtraContainer',
] as const;

const FACTORY_SELECT = {
  id: true,
  clientId: true,
  name: true,
  taxNumber: true,
  commercialRegister: true,
  address: true,
  zone: { select: { id: true, name: true } },
  unloadingFrom: true,
  unloadingTo: true,
  contactName: true,
  contactMobile: true,
} satisfies Prisma.FactorySelect;

/** The factory's CLEARANCE quotation: seen by who manages the clients (and the CEO). */
const QUOTE_SELECT = {
  quoteFinalBase: true,
  quoteTemporaryBase: true,
  quoteImportExtraContainer: true,
  quoteExportBase: true,
  quoteExportExtraContainer: true,
  billingSystem: true,
  issuingCompanyId: true,
  etaGovernorate: true,
  etaCity: true,
  etaStreet: true,
  etaBuildingNumber: true,
} satisfies Prisma.FactorySelect;
const WITH_QUOTE = { ...FACTORY_SELECT, ...QUOTE_SELECT };
const factorySelect = (actor: AuthUser) =>
  can(actor, 'clients.manage') ? WITH_QUOTE : FACTORY_SELECT;

/** The balance from before the system: seen by who manages the clients (and the CEO). */
const OPENING_SELECT = {
  openingEgp: true,
  openingUsd: true,
  openingDate: true,
  demurrageRate: true,
} satisfies Prisma.ClientSelect;

const OPERATION_EMPLOYEE = { select: { id: true, fullName: true } } as const;

/** حالة خاصة: the CEO alone marks a client (left out for anyone else: as it was). */
const specialCaseOf = (actor: AuthUser, wanted: boolean | undefined) =>
  actor.role.isSystem ? wanted : undefined;

@Injectable()
export class ClientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * An operation employee who sees only their own shipments picks only their own
   * clients: the import ones, or the export ones (whose export falls back to import).
   */
  options(actor: AuthUser, direction?: Direction) {
    // SCAN alone registers for the clients marked for it (WAY OUT)
    if (isScanOnly(actor)) {
      return this.prisma.client.findMany({
        where: { deletedAt: null, scanRegisters: true },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      });
    }
    const own =
      !can(actor, 'shipments.view.all') &&
      actor.accountType === 'EMPLOYEE' &&
      actor.employeeId
        ? operationClientWhere(actor.employeeId, direction)
        : {};
    return this.prisma.client.findMany({
      where: { deletedAt: null, ...own },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  /** Whether the user may register a shipment for the client in this direction. */
  async mayRegisterFor(
    actor: AuthUser,
    clientId: number,
    direction?: Direction,
  ) {
    const scope = isScanOnly(actor)
      ? { scanRegisters: true }
      : !can(actor, 'shipments.view.all') &&
          actor.accountType === 'EMPLOYEE' &&
          actor.employeeId
        ? operationClientWhere(actor.employeeId, direction)
        : {};
    const hit = await this.prisma.client.findFirst({
      where: { id: clientId, deletedAt: null, ...scope },
      select: { id: true },
    });
    return !!hit;
  }

  /**
   * The factory of an ACID: its first nine digits are the importer's tax number. With its
   * client, and whether the user may register a shipment for that client.
   */
  async byAcid(actor: AuthUser, acid: string, direction?: Direction) {
    const taxNumber = acid.slice(0, 9);
    const factory = await this.prisma.factory.findFirst({
      where: { taxNumber, deletedAt: null, client: { deletedAt: null } },
      select: {
        id: true,
        name: true,
        clientId: true,
        client: { select: { name: true } },
      },
      orderBy: { id: 'asc' },
    });
    if (!factory) return { taxNumber, found: false as const };
    return {
      taxNumber,
      found: true as const,
      factoryId: factory.id,
      factoryName: factory.name,
      clientId: factory.clientId,
      clientName: factory.client.name,
      allowed: await this.mayRegisterFor(actor, factory.clientId, direction),
    };
  }

  async list(actor: AuthUser, query: ClientsQueryDto): Promise<Page<unknown>> {
    const where: Prisma.ClientWhereInput = {
      deletedAt: null,
      ...(query.search
        ? {
            OR: [
              // the name with the Arabic letter forms loose (شركه = شركة)
              {
                id: {
                  in: await idsLike(
                    this.prisma,
                    'clients',
                    ['name'],
                    query.search,
                  ),
                },
              },
              { mobile: { contains: query.search.replace(/[\s-]/g, '') } },
              { email: { contains: query.search, mode: 'insensitive' } },
              // the operation employees shown beside the client
              ...(await idsLike(
                this.prisma,
                'employees',
                ['full_name'],
                query.search,
              ).then((ids) => [
                { importOperationEmployeeId: { in: ids } },
                { exportOperationEmployeeId: { in: ids } },
              ])),
            ],
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.client.findMany({
        where,
        select: {
          ...this.select(actor),
          _count: { select: { factories: { where: { deletedAt: null } } } },
        },
        orderBy: { name: 'asc' },
        ...pageArgs(query),
      }),
      this.prisma.client.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async get(actor: AuthUser, id: number) {
    const client = await this.prisma.client.findFirst({
      where: { id, deletedAt: null },
      select: {
        ...this.select(actor),
        factories: {
          where: { deletedAt: null },
          select: factorySelect(actor),
          orderBy: { name: 'asc' },
        },
      },
    });
    if (!client) throw new NotFoundException('العميل غير موجود');
    return client;
  }

  async factoryOptions(clientId: number) {
    await this.findClient(clientId);
    return this.prisma.factory.findMany({
      where: { clientId, deletedAt: null },
      select: { id: true, name: true, taxNumber: true },
      orderBy: { name: 'asc' },
    });
  }

  /** Factories of one client, with every field. */
  async factories(clientId: number) {
    await this.findClient(clientId);
    return this.prisma.factory.findMany({
      where: { clientId, deletedAt: null },
      select: FACTORY_SELECT,
      orderBy: { name: 'asc' },
    });
  }

  async create(actor: AuthUser, dto: CreateClientDto) {
    return this.prisma.$transaction(async (tx) => {
      const team = await this.assertTeam(tx, {
        importOperationEmployeeId: dto.importOperationEmployeeId,
        exportOperationEmployeeId: dto.exportOperationEmployeeId ?? null,
        importReviewerEmployeeId: dto.importReviewerEmployeeId ?? null,
        exportReviewerEmployeeId: dto.exportReviewerEmployeeId ?? null,
      });
      if (dto.accountantEmployeeId)
        await this.assertAccountant(tx, dto.accountantEmployeeId);
      const created = await tx.client.create({
        data: {
          name: dto.name,
          mobile: dto.mobile,
          email: dto.email,
          scanRegisters: dto.scanRegisters ?? false,
          specialCase: specialCaseOf(actor, dto.specialCase) ?? false,
          ...this.openingData(dto),
          demurrageRate: toDecimal(dto.demurrageRate ?? 0),
          ...team,
          accountantEmployeeId: dto.accountantEmployeeId ?? null,
          factories: dto.factories?.length
            ? {
                create: await Promise.all(
                  dto.factories.map(async (f) => ({
                    ...(await this.zoneData(tx, f)),
                    ...this.quoteData(f, true),
                  })),
                ),
              }
            : undefined,
        },
        select: { id: true, factories: { select: { id: true } } },
      });
      const client = await this.getIn(tx, actor, created.id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'client',
          entityId: client.id,
          after: client,
        },
        tx,
      );
      return client;
    });
  }

  async update(actor: AuthUser, id: number, dto: UpdateClientDto) {
    return this.prisma.$transaction(async (tx) => {
      const before = await this.getIn(tx, actor, id);
      const stored = await tx.client.findUniqueOrThrow({
        where: { id },
        select: {
          importOperationEmployeeId: true,
          exportOperationEmployeeId: true,
          importReviewerEmployeeId: true,
          exportReviewerEmployeeId: true,
          accountantEmployeeId: true,
          openingEgp: true,
          openingUsd: true,
          openingDate: true,
        },
      });
      const opening = this.openingData(dto, stored);
      if (opening && !isTopManager(actor))
        throw new ForbiddenException(
          'تعديل الرصيد السابق للعميل من صلاحية المدير التنفيذي فقط',
        );
      if (
        dto.accountantEmployeeId &&
        dto.accountantEmployeeId !== stored.accountantEmployeeId
      ) {
        await this.assertAccountant(tx, dto.accountantEmployeeId);
      }
      // undefined = keep, null = remove
      const pick = <K extends keyof typeof stored>(k: K) =>
        dto[k] === undefined ? stored[k] : dto[k];
      const team = await this.assertTeam(
        tx,
        {
          importOperationEmployeeId: pick('importOperationEmployeeId'),
          exportOperationEmployeeId: pick('exportOperationEmployeeId'),
          importReviewerEmployeeId: pick('importReviewerEmployeeId'),
          exportReviewerEmployeeId: pick('exportReviewerEmployeeId'),
        },
        stored,
      );
      // Shipments keep the operation employee they were registered with (spec section 4).
      await tx.client.update({
        where: { id },
        data: {
          name: dto.name,
          mobile: dto.mobile,
          email: dto.email,
          scanRegisters: dto.scanRegisters,
          specialCase: specialCaseOf(actor, dto.specialCase),
          ...opening,
          demurrageRate: toDecimal(dto.demurrageRate),
          ...team,
          accountantEmployeeId: dto.accountantEmployeeId,
        },
      });
      if (opening) await recomputeClientPayments(tx, id);
      const client = await this.getIn(tx, actor, id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'client',
          entityId: id,
          before,
          after: client,
        },
        tx,
      );
      return client;
    });
  }

  /** Soft-deletes the client and its factories together; refused while shipments are open. */
  async remove(actor: AuthUser, id: number) {
    await this.prisma.$transaction(async (tx) => {
      const before = await this.getIn(tx, actor, id);
      const active = await tx.shipment.count({
        where: { clientId: id, ...activeShipmentWhere() },
      });
      if (active > 0) {
        throw new ConflictException(`العميل لديه ${active} شحنة جارية`);
      }
      const stamp = { deletedAt: new Date(), deletedById: actor.id };
      await tx.factory.updateMany({
        where: { clientId: id, deletedAt: null },
        data: stamp,
      });
      await tx.client.update({ where: { id }, data: stamp });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'client',
          entityId: id,
          before,
        },
        tx,
      );
    });
  }

  async addFactory(actor: AuthUser, clientId: number, dto: CreateFactoryDto) {
    await this.findClient(clientId);
    return this.prisma.$transaction(async (tx) => {
      const factory = await tx.factory.create({
        data: {
          ...(await this.zoneData(tx, dto)),
          ...this.quoteData(dto, true),
          clientId,
        },
        select: WITH_QUOTE,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'factory',
          entityId: factory.id,
          after: factory,
        },
        tx,
      );
      return factory;
    });
  }

  /** A factory never moves to another client: shipments are tied to the pair. */
  async updateFactory(actor: AuthUser, id: number, dto: UpdateFactoryDto) {
    const before = await this.findFactory(id);
    return this.prisma.$transaction(async (tx) => {
      const factory = await tx.factory.update({
        where: { id },
        data: { ...(await this.zoneData(tx, dto)), ...this.quoteData(dto) },
        select: WITH_QUOTE,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'factory',
          entityId: id,
          before,
          after: factory,
        },
        tx,
      );
      return factory;
    });
  }

  async removeFactory(actor: AuthUser, id: number) {
    const before = await this.findFactory(id);
    await this.prisma.$transaction(async (tx) => {
      const active = await tx.shipment.count({
        where: { factoryId: id, ...activeShipmentWhere() },
      });
      if (active > 0) {
        throw new ConflictException(`المصنع لديه ${active} شحنة جارية`);
      }
      await tx.factory.update({
        where: { id },
        data: { deletedAt: new Date(), deletedById: actor.id },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'factory',
          entityId: id,
          before,
        },
        tx,
      );
    });
  }

  /**
   * The opening balance fields that change (undefined when none does). A date comes
   * with an amount: the day the balance stood at, today if not given.
   */
  private openingData(
    dto: { openingEgp?: number; openingUsd?: number; openingDate?: Date },
    stored?: {
      openingEgp: Prisma.Decimal;
      openingUsd: Prisma.Decimal;
      openingDate: Date | null;
    },
  ) {
    const egp =
      dto.openingEgp === undefined
        ? stored?.openingEgp
        : toDecimal(dto.openingEgp);
    const usd =
      dto.openingUsd === undefined
        ? stored?.openingUsd
        : toDecimal(dto.openingUsd);
    const any = (!!egp && !egp.isZero()) || (!!usd && !usd.isZero());
    const date = any
      ? (dto.openingDate ?? stored?.openingDate ?? todayCairo())
      : null;
    const next = {
      openingEgp: egp ?? new Prisma.Decimal(0),
      openingUsd: usd ?? new Prisma.Decimal(0),
      openingDate: date,
    };
    if (!stored) return next;
    const same =
      next.openingEgp.equals(stored.openingEgp) &&
      next.openingUsd.equals(stored.openingUsd) &&
      (next.openingDate?.getTime() ?? null) ===
        (stored.openingDate?.getTime() ?? null);
    return same ? undefined : next;
  }

  /**
   * The factory's fields with its area typed by name (المنطقة): the area of that name,
   * added when new; empty takes it off. Without a name, the zoneId sent (if any) stays.
   */
  private async zoneData<
    T extends { zone?: string | null; zoneId?: number | null },
  >(tx: Tx, f: T): Promise<Omit<T, 'zone'>> {
    const { zone, ...rest } = f;
    if (zone === undefined) return rest;
    const name = (zone ?? '').replace(/\s+/g, ' ').trim();
    if (!name) return { ...rest, zoneId: null };
    const found = await tx.zone.upsert({
      where: { name },
      update: {},
      create: { name },
      select: { id: true },
    });
    lookupsVersion.bump(); // a new zone may have been added to the list
    return { ...rest, zoneId: found.id };
  }

  private select(actor: AuthUser) {
    return {
      id: true,
      name: true,
      mobile: true,
      email: true,
      scanRegisters: true,
      specialCase: true,
      ...(can(actor, 'clients.manage') ? OPENING_SELECT : {}),
      importOperationEmployee: OPERATION_EMPLOYEE,
      exportOperationEmployee: OPERATION_EMPLOYEE,
      importReviewerEmployee: OPERATION_EMPLOYEE,
      exportReviewerEmployee: OPERATION_EMPLOYEE,
      accountantEmployee: OPERATION_EMPLOYEE,
      createdAt: true,
      updatedAt: true,
    } satisfies Prisma.ClientSelect;
  }

  private async getIn(tx: Tx, actor: AuthUser, id: number) {
    const client = await tx.client.findFirst({
      where: { id, deletedAt: null },
      select: {
        ...this.select(actor),
        factories: { where: { deletedAt: null }, select: factorySelect(actor) },
      },
    });
    if (!client) throw new NotFoundException('العميل غير موجود');
    return client;
  }

  /** Only the quote fields that were sent; the others stay as they are. */
  /** The quote fields sent; a new factory gets 0 for the others (the quote is optional). */
  private quoteData(
    dto: Partial<Record<(typeof QUOTE_FIELDS)[number], number>>,
    create: true,
  ): Record<(typeof QUOTE_FIELDS)[number], Prisma.Decimal>;
  private quoteData(
    dto: Partial<Record<(typeof QUOTE_FIELDS)[number], number>>,
  ): Partial<Record<(typeof QUOTE_FIELDS)[number], Prisma.Decimal>>;
  private quoteData(
    dto: Partial<Record<(typeof QUOTE_FIELDS)[number], number>>,
    create = false,
  ) {
    return Object.fromEntries(
      QUOTE_FIELDS.filter((f) => create || dto[f] !== undefined).map((f) => [
        f,
        toDecimal(dto[f] ?? 0),
      ]),
    );
  }

  private async findClient(id: number) {
    const client = await this.prisma.client.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!client) throw new NotFoundException('العميل غير موجود');
    return client;
  }

  private async findFactory(id: number) {
    const factory = await this.prisma.factory.findFirst({
      where: { id, deletedAt: null, client: { deletedAt: null } },
      select: WITH_QUOTE,
    });
    if (!factory) throw new NotFoundException('المصنع غير موجود');
    return factory;
  }

  /**
   * Checks the operation team: active OPERATION employees, a reviewer other than the
   * operation employee, and an export reviewer only with an export operation employee
   * (dropping the export operation employee drops its reviewer). Only the employees
   * newly put on the team are checked, so a stored one who left does not block an edit.
   */
  private async assertTeam(
    tx: Tx,
    team: ClientTeamIds,
    stored?: ClientTeamIds,
  ): Promise<ClientTeamIds> {
    const result = { ...team };
    if (!result.exportOperationEmployeeId)
      result.exportReviewerEmployeeId = null;
    if (result.importReviewerEmployeeId === result.importOperationEmployeeId) {
      throw new BadRequestException(
        'يجب أن يكون مراجع الوارد موظفاً غير المسؤول الأساسي',
      );
    }
    if (
      result.exportReviewerEmployeeId &&
      result.exportReviewerEmployeeId === result.exportOperationEmployeeId
    ) {
      throw new BadRequestException(
        'يجب أن يكون مراجع الصادر موظفاً غير المسؤول الأساسي',
      );
    }
    for (const key of Object.keys(result) as (keyof ClientTeamIds)[]) {
      const id = result[key];
      if (id && id !== stored?.[key])
        await this.assertOperationEmployee(tx, id);
    }
    return result;
  }

  /** The client's accountant: an active employee of the accounts department. */
  private async assertAccountant(tx: Tx, employeeId: number) {
    const employee = await tx.employee.findFirst({
      where: {
        id: employeeId,
        deletedAt: null,
        status: 'ACTIVE',
      },
      select: { id: true },
    });
    // any employee at work, whatever the department or the role: being named gives them
    // this client's account
    if (!employee) {
      throw new BadRequestException('يجب أن يكون المحاسب من الموظفين العاملين');
    }
  }

  private async assertOperationEmployee(tx: Tx, employeeId: number) {
    const employee = await tx.employee.findFirst({
      where: {
        id: employeeId,
        deletedAt: null,
        status: 'ACTIVE',
        department: 'OPERATION',
      },
      select: { id: true },
    });
    if (!employee) {
      throw new BadRequestException(
        'يجب أن يكون موظف الأوبريشن والمراجع من الموظفين العاملين في قسم OPERATION',
      );
    }
  }
}
