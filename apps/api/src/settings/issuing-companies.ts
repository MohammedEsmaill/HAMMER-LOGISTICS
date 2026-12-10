import {
  Body,
  Controller,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
} from '@nestjs/common';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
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

  @Patch(':id')
  @RequirePermissions('settings.manage')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateIssuingCompanyDto,
  ) {
    return this.companies.update(actor, id, dto);
  }
}
