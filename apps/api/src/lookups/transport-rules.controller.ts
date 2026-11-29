import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Put,
} from '@nestjs/common';
import { Direction, LoadType, ShipmentMode } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import { Trim } from '../common/validation';
import { PrismaService } from '../prisma/prisma.service';

class RuleDto {
  @IsOptional()
  @IsEnum(Direction)
  direction?: Direction | null;

  @IsOptional()
  @IsEnum(ShipmentMode)
  mode?: ShipmentMode | null;

  @IsOptional()
  @IsEnum(LoadType)
  loadType?: LoadType | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  portGroup?: string | null;

  @IsInt()
  @Min(1)
  supplierId!: number;
}

class RulesDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => RuleDto)
  rules!: RuleDto[];
}

const INCLUDE = { supplier: { select: { id: true, name: true } } } as const;

/**
 * Which supplier trucks a shipment: the rules in order, the first that matches (an empty
 * condition matches anything). Saved as a whole list, in its order.
 */
@Controller('transport-rules')
export class TransportRulesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @RequireAnyPermission(
    'lookups.manage',
    'shipments.view.all',
    'shipments.view.own',
  )
  list() {
    return this.prisma.transportRule.findMany({
      include: INCLUDE,
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Put()
  @RequirePermissions('lookups.manage')
  async save(@CurrentUser() actor: AuthUser, @Body() dto: RulesDto) {
    return this.prisma.$transaction(async (tx) => {
      const ids = [...new Set(dto.rules.map((r) => r.supplierId))];
      const found = await tx.transportSupplier.count({
        where: { id: { in: ids } },
      });
      if (found !== ids.length)
        throw new BadRequestException('مورد النقل غير موجود');
      const before = await tx.transportRule.findMany({
        orderBy: { sortOrder: 'asc' },
      });
      await tx.transportRule.deleteMany();
      await tx.transportRule.createMany({
        data: dto.rules.map((r, i) => ({
          sortOrder: i + 1,
          direction: r.direction ?? null,
          mode: r.mode ?? null,
          loadType: r.loadType ?? null,
          portGroup: r.portGroup || null,
          supplierId: r.supplierId,
        })),
      });
      const after = await tx.transportRule.findMany({
        include: INCLUDE,
        orderBy: { sortOrder: 'asc' },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'transport_rules',
          entityId: 0,
          before,
          after,
        },
        tx,
      );
      return after;
    });
  }

  /** The transport groups the ports are in (to pick from in a rule). */
  @Get('groups')
  @RequireAnyPermission(
    'lookups.manage',
    'shipments.view.all',
    'shipments.view.own',
  )
  async groups() {
    const rows = await this.prisma.port.findMany({
      where: { transportGroup: { not: null } },
      distinct: ['transportGroup'],
      select: { transportGroup: true },
    });
    return rows.map((r) => r.transportGroup!).sort();
  }
}
