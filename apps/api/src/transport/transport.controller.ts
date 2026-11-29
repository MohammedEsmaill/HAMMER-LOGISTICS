import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsDate, IsOptional } from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import {
  CreateClaimDto,
  CreateTransportPaymentDto,
  SupplierOpeningDto,
  TransportDocsQueryDto,
  TripDto,
  UpdateClaimDto,
  UpdateTransportPaymentDto,
} from './dto';
import { TRANSPORT_FINANCE, TransportService } from './transport.service';

/** The treasury manager and the accountant record; the reviewers and the journal read. */
const RECORD = ['finance.custody.manage', 'finance.bank.record'] as const;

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
}

@Controller('finance')
export class TransportFinanceController {
  constructor(private readonly transport: TransportService) {}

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
  @RequireAnyPermission(...RECORD, 'finance.approved.edit')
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
  @RequireAnyPermission(...RECORD, 'finance.approved.edit')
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
  @RequireAnyPermission(...RECORD, 'finance.approved.edit')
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
