import { LookupsService } from '../lookups/lookups.service';
import { CreateLookupDto, UpdateLookupDto } from '../lookups/dto/lookup.dto';
import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsDate, IsInt, IsOptional, Min } from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import {
  CreateClaimDto,
  CreateTransportPaymentDto,
  DemurrageBilledDto,
  ReceiptItemDto,
  SupplierOpeningDto,
  TransportDocsQueryDto,
  TripDto,
  UpdateClaimDto,
  UpdateTransportPaymentDto,
} from './dto';
import { TRANSPORT_FINANCE, TransportService } from './transport.service';

/** The treasury manager and the accountant record; the reviewers and the journal read. */
const RECORD = ['finance.custody.manage', 'finance.bank.record'] as const;

class ShipmentSupplierDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  supplierId?: number | null;
}

class PeriodDto {
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}

@Controller('shipments/:id')
export class ShipmentTransportController {
  constructor(private readonly transport: TransportService) {}

  @Get('transport')
  @RequireAnyPermission('shipments.view.all', 'shipments.view.own')
  overview(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.transport.overview(actor, id);
  }

  /** The operation team and SCAN record when each container reached the factory and left. */
  @Put('trips/:seq')
  @RequireAnyPermission('shipments.operation.update', 'shipments.basic.update')
  setTrip(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('seq', ParseIntPipe) seq: number,
    @Body() dto: TripDto,
  ) {
    return this.transport.setTrip(actor, id, seq, dto);
  }

  /** The accountant changes the shipment's transport supplier; none: back to the zone's rule. */
  @Put('transport-supplier')
  @RequireAnyPermission(...RECORD)
  setSupplier(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ShipmentSupplierDto,
  ) {
    return this.transport.setShipmentSupplier(
      actor,
      id,
      dto.supplierId ?? null,
    );
  }
}

/** The transport suppliers are added and renamed by the CEO and the accounts manager only. */
const mayManageSuppliers = (actor: AuthUser) =>
  actor.role.isSystem || actor.roles.includes('ACCOUNTS_MANAGER');
const assertSuppliers = (actor: AuthUser) => {
  if (!mayManageSuppliers(actor))
    throw new ForbiddenException(
      'لا يضيف موردي النقل إلا المدير التنفيذي ومدير الحسابات',
    );
};

@Controller('finance')
export class TransportFinanceController {
  constructor(
    private readonly transport: TransportService,
    private readonly lookups: LookupsService,
  ) {}

  @Post('transport-suppliers')
  @RequireAnyPermission(...TRANSPORT_FINANCE)
  addSupplier(@CurrentUser() actor: AuthUser, @Body() dto: CreateLookupDto) {
    assertSuppliers(actor);
    return this.lookups.create(actor, 'transport-suppliers', {
      name: dto.name,
    });
  }

  @Patch('transport-suppliers/:id')
  @RequireAnyPermission(...TRANSPORT_FINANCE)
  renameSupplier(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLookupDto,
  ) {
    assertSuppliers(actor);
    return this.lookups.update(actor, 'transport-suppliers', id, {
      name: dto.name,
    });
  }

  @Delete('transport-suppliers/:id')
  @RequireAnyPermission(...TRANSPORT_FINANCE)
  @HttpCode(HttpStatus.NO_CONTENT)
  removeSupplier(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    assertSuppliers(actor);
    return this.lookups.remove(actor, 'transport-suppliers', id);
  }

  /** The receipt names on the suppliers' invoices: who records reads, the fixed lists' managers edit. */
  @Get('transport-receipt-items')
  @RequireAnyPermission(...TRANSPORT_FINANCE, 'lookups.manage')
  receiptItems() {
    return this.transport.receiptItems();
  }

  @Post('transport-receipt-items')
  @RequireAnyPermission('lookups.manage')
  addReceiptItem(@CurrentUser() actor: AuthUser, @Body() dto: ReceiptItemDto) {
    return this.transport.saveReceiptItem(actor, null, dto);
  }

  @Patch('transport-receipt-items/:id')
  @RequireAnyPermission('lookups.manage')
  updateReceiptItem(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReceiptItemDto,
  ) {
    return this.transport.saveReceiptItem(actor, id, dto);
  }

  @Delete('transport-receipt-items/:id')
  @RequireAnyPermission('lookups.manage')
  removeReceiptItem(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.transport.removeReceiptItem(actor, id);
  }

  /** The client's price for the بياتات on the STATEMENT (the client's accountant). */
  @Patch('transport-claims/:id/demurrage-billed')
  @RequireAnyPermission('finance.statement.manage')
  setDemurrageBilled(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DemurrageBilledDto,
  ) {
    return this.transport.setDemurrageBilled(actor, id, dto.amount ?? null);
  }

  @Get('transport-claims')
  @RequireAnyPermission(...TRANSPORT_FINANCE)
  listClaims(@Query() q: TransportDocsQueryDto) {
    return this.transport.listClaims(q);
  }

  @Get('transport-claims/:id')
  @RequireAnyPermission(...TRANSPORT_FINANCE)
  getClaim(@Param('id', ParseIntPipe) id: number) {
    return this.transport.getClaim(id);
  }

  @Post('transport-claims')
  @RequireAnyPermission(...RECORD)
  createClaim(@CurrentUser() actor: AuthUser, @Body() dto: CreateClaimDto) {
    return this.transport.createClaim(actor, dto);
  }

  @Patch('transport-claims/:id')
  @RequireAnyPermission(
    ...RECORD,
    'finance.approved.edit',
    'finance.edit.approved',
  )
  updateClaim(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateClaimDto,
  ) {
    return this.transport.updateClaim(actor, id, dto);
  }

  @Get('transport-payments')
  @RequireAnyPermission(...TRANSPORT_FINANCE)
  listPayments(@Query() q: TransportDocsQueryDto) {
    return this.transport.listPayments(q);
  }

  @Get('transport-payments/:id')
  @RequireAnyPermission(...TRANSPORT_FINANCE)
  getPayment(@Param('id', ParseIntPipe) id: number) {
    return this.transport.getPayment(id);
  }

  @Post('transport-payments')
  @RequireAnyPermission(...RECORD)
  createPayment(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateTransportPaymentDto,
  ) {
    return this.transport.createPayment(actor, dto);
  }

  @Patch('transport-payments/:id')
  @RequireAnyPermission(
    ...RECORD,
    'finance.approved.edit',
    'finance.edit.approved',
  )
  updatePayment(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTransportPaymentDto,
  ) {
    return this.transport.updatePayment(actor, id, dto);
  }

  @Get('transport-suppliers')
  @RequireAnyPermission(...TRANSPORT_FINANCE)
  suppliers() {
    return this.transport.suppliers();
  }

  @Put('transport-suppliers/:id/opening')
  @RequireAnyPermission(
    ...RECORD,
    'finance.approved.edit',
    'finance.edit.approved',
  )
  setOpening(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SupplierOpeningDto,
  ) {
    return this.transport.setOpening(actor, id, dto);
  }

  @Get('transport-suppliers/:id/statement')
  @RequireAnyPermission(...TRANSPORT_FINANCE)
  statement(@Param('id', ParseIntPipe) id: number, @Query() q: PeriodDto) {
    return this.transport.statement(id, q.from, q.to);
  }
}
