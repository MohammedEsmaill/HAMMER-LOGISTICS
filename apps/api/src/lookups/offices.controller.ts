import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import { Trim } from '../common/validation';
import { PrismaService, Tx } from '../prisma/prisma.service';

class OfficeDto {
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب اسم المكتب' })
  @MaxLength(80)
  name!: string;

  /** who answers for it (and, by default, for its assets) */
  @IsOptional()
  @IsInt()
  @Min(1)
  managerEmployeeId?: number | null;

  /** who works in it: each employee works in one office */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  memberIds?: number[];

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  notes?: string | null;
}

class UpdateOfficeDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب اسم المكتب' })
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsInt()
  managerEmployeeId?: number | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  memberIds?: number[];

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  notes?: string | null;
}

const PERSON = { select: { id: true, fullName: true, code: true } } as const;
const INCLUDE = {
  manager: PERSON,
  members: {
    where: { deletedAt: null },
    select: { id: true, fullName: true, code: true, jobTitle: true },
    orderBy: { fullName: 'asc' },
  },
} as const;

/** Who sees the offices: who keeps the lists, and who keeps or books the assets. */
const READ = [
  'lookups.add',
  'lookups.manage',
  'assets.manage',
  'assets.transact',
  'finance.gl.view',
] as const;

/**
 * The company's offices and departments (the CEO's office, the buffet, the accounts
 * office …): a fixed list. Each has who answers for it and who works in it; the fixed
 * assets in it are counted here.
 */
@Controller('offices')
export class OfficesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @RequireAnyPermission(...READ)
  async list() {
    const [offices, sums] = await Promise.all([
      this.prisma.office.findMany({
        include: INCLUDE,
        orderBy: { name: 'asc' },
      }),
      this.prisma.fixedAsset.groupBy({
        by: ['officeId'],
        where: { status: 'ACTIVE', officeId: { not: null } },
        _count: { _all: true },
        _sum: { cost: true },
      }),
    ]);
    const by = new Map(sums.map((s) => [s.officeId, s]));
    return offices.map((o) => ({
      ...o,
      assets: {
        count: by.get(o.id)?._count._all ?? 0,
        cost: (by.get(o.id)?._sum.cost ?? new Prisma.Decimal(0)).toFixed(2),
      },
    }));
  }

  @Post()
  @RequirePermissions('lookups.add')
  async create(@CurrentUser() actor: AuthUser, @Body() dto: OfficeDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertName(tx, dto.name);
      await this.assertEmployees(tx, [
        ...(dto.managerEmployeeId ? [dto.managerEmployeeId] : []),
        ...(dto.memberIds ?? []),
      ]);
      const office = await tx.office.create({
        data: {
          name: dto.name,
          managerEmployeeId: dto.managerEmployeeId ?? null,
          notes: dto.notes || null,
        },
      });
      if (dto.memberIds) await this.setMembers(tx, office.id, dto.memberIds);
      const after = await tx.office.findUniqueOrThrow({
        where: { id: office.id },
        include: INCLUDE,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'office',
          entityId: office.id,
          after,
        },
        tx,
      );
      return after;
    });
  }

  @Patch(':id')
  @RequirePermissions('lookups.manage')
  async update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOfficeDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.office.findUnique({
        where: { id },
        include: INCLUDE,
      });
      if (!before) throw new NotFoundException('المكتب غير موجود');
      if (dto.name !== undefined && dto.name !== before.name)
        await this.assertName(tx, dto.name, id);
      await this.assertEmployees(tx, [
        ...(dto.managerEmployeeId ? [dto.managerEmployeeId] : []),
        ...(dto.memberIds ?? []),
      ]);
      await tx.office.update({
        where: { id },
        data: {
          name: dto.name,
          managerEmployeeId: dto.managerEmployeeId,
          notes: dto.notes === undefined ? undefined : dto.notes || null,
        },
      });
      if (dto.memberIds) await this.setMembers(tx, id, dto.memberIds);
      const after = await tx.office.findUniqueOrThrow({
        where: { id },
        include: INCLUDE,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'office',
          entityId: id,
          before,
          after,
        },
        tx,
      );
      return after;
    });
  }

  /** Only an office with no assets (its workers are left without one). */
  @Delete(':id')
  @RequirePermissions('lookups.manage')
  async remove(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.office.findUnique({
        where: { id },
        include: INCLUDE,
      });
      if (!before) throw new NotFoundException('المكتب غير موجود');
      const assets = await tx.fixedAsset.count({ where: { officeId: id } });
      if (assets)
        throw new BadRequestException(
          `على المكتب ${assets} أصل: انقلها لمكتب آخر أولاً`,
        );
      await tx.office.delete({ where: { id } });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'office',
          entityId: id,
          before,
        },
        tx,
      );
    });
    return { ok: true };
  }

  private async assertName(tx: Tx, name: string, id?: number) {
    const same = await tx.office.findFirst({
      where: { name: { equals: name, mode: 'insensitive' }, id: { not: id } },
    });
    if (same) throw new BadRequestException('يوجد مكتب بهذا الاسم');
  }

  private async assertEmployees(tx: Tx, ids: number[]) {
    const unique = [...new Set(ids)];
    if (!unique.length) return;
    const found = await tx.employee.count({
      where: { id: { in: unique }, deletedAt: null },
    });
    if (found !== unique.length)
      throw new BadRequestException('الموظف غير موجود');
  }

  /** The office's workers become exactly these (one moved from another office leaves it). */
  private async setMembers(tx: Tx, id: number, memberIds: number[]) {
    await tx.employee.updateMany({
      where: { officeId: id, id: { notIn: memberIds } },
      data: { officeId: null },
    });
    if (memberIds.length)
      await tx.employee.updateMany({
        where: { id: { in: memberIds } },
        data: { officeId: id },
      });
  }
}
