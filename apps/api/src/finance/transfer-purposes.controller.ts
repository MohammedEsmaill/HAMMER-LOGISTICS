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
import { IsBoolean, IsOptional, IsString, Length } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import { Trim } from '../common/validation';
import { PrismaService } from '../prisma/prisma.service';

export class TransferPurposeDto {
  @Trim()
  @IsString()
  @Length(2, 60, { message: 'اسم الغرض من حرفين إلى 60 حرفاً' })
  name!: string;

  @IsOptional()
  @IsBoolean()
  forShippingLine?: boolean;

  @IsOptional()
  @IsBoolean()
  forUsd?: boolean;

  @IsOptional()
  @IsBoolean()
  forAgent?: boolean;
}

export class UpdateTransferPurposeDto {
  @IsOptional()
  @Trim()
  @IsString()
  @Length(2, 60, { message: 'اسم الغرض من حرفين إلى 60 حرفاً' })
  name?: string;

  @IsOptional()
  @IsBoolean()
  forShippingLine?: boolean;

  @IsOptional()
  @IsBoolean()
  forUsd?: boolean;

  @IsOptional()
  @IsBoolean()
  forAgent?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/** Whoever records a transfer, a USD spend or an agent's custody, and who keeps the lists. */
const READERS = [
  'lookups.manage',
  'finance.custody.manage',
  'finance.custody.settle',
  'finance.movements.create',
  'finance.bank.record',
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
] as const;

const SELECT = {
  id: true,
  name: true,
  forShippingLine: true,
  forUsd: true,
  forAgent: true,
  isActive: true,
  sortOrder: true,
  _count: { select: { custodies: true } },
} as const;

const clean = (name: string) => name.replace(/\s+/g, ' ').trim();

/**
 * «أغراض التحويل» (the fixed lists screen): one list for a transfer to a shipping line, a
 * USD spend and an agent's custody, each purpose saying where it is offered. Its name is
 * the line's name on the client's statement; one that was used is stopped, not deleted.
 */
@Controller('finance/transfer-purposes')
export class TransferPurposesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @RequireAnyPermission(...READERS)
  async list() {
    const rows = await this.prisma.transferPurpose.findMany({
      select: SELECT,
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return rows.map(({ _count, ...p }) => ({ ...p, used: _count.custodies }));
  }

  @Post()
  @RequirePermissions('lookups.manage')
  async create(
    @CurrentUser() actor: AuthUser,
    @Body() dto: TransferPurposeDto,
  ) {
    const name = clean(dto.name);
    if (!dto.forShippingLine && !dto.forUsd && !dto.forAgent)
      throw new BadRequestException(
        'اختر مكاناً واحداً على الأقل يظهر فيه الغرض',
      );
    return this.prisma.$transaction(async (tx) => {
      if (await tx.transferPurpose.findUnique({ where: { name } }))
        throw new BadRequestException(`«${name}» موجود في القائمة`);
      const last = await tx.transferPurpose.aggregate({
        _max: { sortOrder: true },
      });
      const created = await tx.transferPurpose.create({
        data: {
          name,
          forShippingLine: !!dto.forShippingLine,
          forUsd: !!dto.forUsd,
          forAgent: !!dto.forAgent,
          sortOrder: (last._max.sortOrder ?? 0) + 1,
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'transfer_purpose',
          entityId: created.id,
          after: created,
        },
        tx,
      );
      return created;
    });
  }

  @Patch(':id')
  @RequirePermissions('lookups.manage')
  async update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTransferPurposeDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.transferPurpose.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('الغرض غير موجود');
      const name = dto.name === undefined ? undefined : clean(dto.name);
      if (name && name !== before.name) {
        const taken = await tx.transferPurpose.findUnique({ where: { name } });
        if (taken) throw new BadRequestException(`«${name}» موجود في القائمة`);
      }
      const where = {
        forShippingLine: dto.forShippingLine ?? before.forShippingLine,
        forUsd: dto.forUsd ?? before.forUsd,
        forAgent: dto.forAgent ?? before.forAgent,
      };
      if (!where.forShippingLine && !where.forUsd && !where.forAgent)
        throw new BadRequestException(
          'اختر مكاناً واحداً على الأقل يظهر فيه الغرض',
        );
      const after = await tx.transferPurpose.update({
        where: { id },
        data: { name, ...where, isActive: dto.isActive },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'transfer_purpose',
          entityId: id,
          before,
          after,
        },
        tx,
      );
      return after;
    });
  }

  @Delete(':id')
  @RequirePermissions('lookups.manage')
  async remove(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.transferPurpose.findUnique({
        where: { id },
        include: { _count: { select: { custodies: true } } },
      });
      if (!before) throw new NotFoundException('الغرض غير موجود');
      if (before._count.custodies)
        throw new BadRequestException(
          `«${before.name}» مسجّل على ${before._count.custodies} عملية: أوقفه بدلاً من حذفه`,
        );
      await tx.transferPurpose.delete({ where: { id } });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'transfer_purpose',
          entityId: id,
          before: { name: before.name },
        },
        tx,
      );
      return { ok: true };
    });
  }
}
