import {
  Body,
  Controller,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  ConflictException,
} from '@nestjs/common';
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import { Trim } from '../common/validation';
import { PrismaService, Tx } from '../prisma/prisma.service';

export class UpdateIssuingCompanyDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  address?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(30)
  crNumber?: string;

  @IsOptional()
  @Trim()
  @Matches(/^(\d{9})?$/, { message: 'رقم التسجيل الضريبي 9 أرقام' })
  taxNumber?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200)
  etaName?: string;

  @IsOptional()
  @Trim()
  @Matches(/^(\d{4})?$/, { message: 'كود النشاط 4 أرقام' })
  activityCode?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  governorate?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200)
  street?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(50)
  buildingNumber?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(20)
  branchId?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  clearanceItemCode?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  truckingItemCode?: string;
}

export class CreateIssuingCompanyDto extends UpdateIssuingCompanyDto {
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب اسم الشركة' })
  @MaxLength(150)
  declare name: string;
}

/** The company an invoice goes out in the name of when none was chosen: the first. */
export async function defaultIssuerId(db: Tx | PrismaService) {
  const first = await db.issuingCompany.findFirst({
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    select: { id: true },
  });
  return first?.id ?? null;
}

/** The companies the invoices are issued in the name of (HAMMER LINE, HORUS NEW). */
@Injectable()
export class IssuingCompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.prisma.issuingCompany.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
  }

  /** Another company the invoices may go out in the name of, after the others. */
  async create(actor: AuthUser, dto: CreateIssuingCompanyDto) {
    return this.prisma.$transaction(async (tx) => {
      if (await tx.issuingCompany.findUnique({ where: { name: dto.name } }))
        throw new ConflictException('توجد شركة بهذا الاسم');
      if (
        dto.taxNumber &&
        (await tx.issuingCompany.findFirst({
          where: { taxNumber: dto.taxNumber },
        }))
      )
        throw new ConflictException('توجد شركة بهذا الرقم الضريبي');
      const last = await tx.issuingCompany.findFirst({
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      const after = await tx.issuingCompany.create({
        data: { ...dto, sortOrder: (last?.sortOrder ?? 0) + 1 },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'issuing_company',
          entityId: after.id,
          after,
        },
        tx,
      );
      return after;
    });
  }

  async update(actor: AuthUser, id: number, dto: UpdateIssuingCompanyDto) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.issuingCompany.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('الشركة غير موجودة');
      const after = await tx.issuingCompany.update({
        where: { id },
        data: dto,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'issuing_company',
          entityId: id,
          before,
          after,
        },
        tx,
      );
      return after;
    });
  }
}

@Controller('settings/issuing-companies')
export class IssuingCompaniesController {
  constructor(private readonly companies: IssuingCompaniesService) {}

  /** Printed on the invoices and picked on the factory: any signed-in user may read. */
  @Get()
  list() {
    return this.companies.list();
  }

  @Post()
  @RequireAnyPermission('settings.manage', 'settings.issuers')
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateIssuingCompanyDto) {
    return this.companies.create(actor, dto);
  }

  @Patch(':id')
  @RequireAnyPermission('settings.manage', 'settings.issuers')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateIssuingCompanyDto,
  ) {
    return this.companies.update(actor, id, dto);
  }
}
