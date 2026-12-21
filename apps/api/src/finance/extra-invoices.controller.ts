import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import {
  CreateExtraInvoiceDto,
  ExtraInvoiceVersionDto,
  ExtraInvoicesQueryDto,
  NextExtraNumberDto,
  UpdateExtraInvoiceDto,
} from './dto/extra-invoice.dto';
import { ExtraInvoicesService } from './extra-invoices.service';
import { ShipmentAccountService } from './shipment-account.service';

/** Who issues a shipment's invoices issues these; who reads the accounts reads them. */
const ISSUE = [
  'finance.statement.manage',
  'finance.collections.manage',
] as const;
const READ = [
  ...ISSUE,
  'finance.shipment-account.view',
  'finance.manager_approve',
  'finance.approve',
  'finance.review',
] as const;

@Controller('finance/extra-invoices')
export class ExtraInvoicesController {
  constructor(
    private readonly invoices: ExtraInvoicesService,
    private readonly accounts: ShipmentAccountService,
  ) {}

  @Get()
  @RequireAnyPermission(...READ)
  list(@CurrentUser() actor: AuthUser, @Query() q: ExtraInvoicesQueryDto) {
    return this.invoices.list(actor, q);
  }

  @Get('next-number')
  @RequireAnyPermission(...ISSUE)
  nextNo(@Query() q: NextExtraNumberDto) {
    return this.invoices.nextNo(q.issuingCompanyId);
  }

  @Get(':id')
  @RequireAnyPermission(...READ)
  async get(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.accounts.assertOwn(actor, { invoiceId: id });
    return this.invoices.get(id);
  }

  @Post()
  @RequireAnyPermission(...ISSUE)
  async create(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateExtraInvoiceDto,
  ) {
    await this.accounts.assertOwn(actor, { shipmentId: dto.shipmentId });
    return this.invoices.create(actor, dto);
  }

  @Patch(':id')
  @RequireAnyPermission(...ISSUE)
  async update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateExtraInvoiceDto,
  ) {
    await this.accounts.assertOwn(actor, { invoiceId: id });
    await this.accounts.assertOwn(actor, { shipmentId: dto.shipmentId });
    return this.invoices.update(actor, id, dto);
  }

  @Delete(':id')
  @RequireAnyPermission(...ISSUE)
  async remove(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Query() q: ExtraInvoiceVersionDto,
  ) {
    await this.accounts.assertOwn(actor, { invoiceId: id });
    return this.invoices.remove(actor, id, q.version);
  }
}
