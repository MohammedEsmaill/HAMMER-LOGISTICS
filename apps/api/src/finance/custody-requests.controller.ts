import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import { CustodyRequestsService } from './custody-requests.service';
import {
  CancelCustodyRequestDto,
  CreateCustodyRequestDto,
  ForwardCustodyRequestDto,
  PayCustodyRequestDto,
  RejectCustodyRequestDto,
} from './dto/custody-request.dto';

/** Who asks, who reviews, who pays. */
const ANY = [
  'custody.request',
  'finance.review',
  'finance.custody.manage',
  'finance.bank.record',
] as const;

/** «طلب عهدة»: asked from a shipment, given by the general auditor or the treasury. */
@Controller('custody-requests')
export class CustodyRequestsController {
  constructor(private readonly requests: CustodyRequestsService) {}

  @Get()
  @RequireAnyPermission(...ANY)
  waiting(@CurrentUser() actor: AuthUser) {
    return this.requests.waiting(actor);
  }

  /** the asker's own requests, every status (the operation's «طلبات العهد») */
  @Get('mine')
  @RequireAnyPermission('custody.request')
  mine(@CurrentUser() actor: AuthUser) {
    return this.requests.mine(actor);
  }

  @Get('accounts')
  @RequireAnyPermission(
    'finance.review',
    'finance.custody.manage',
    'finance.bank.record',
  )
  accounts() {
    return this.requests.accounts();
  }

  @Get('shipment/:shipmentId')
  @RequireAnyPermission(...ANY)
  forShipment(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
  ) {
    return this.requests.forShipment(actor, shipmentId);
  }

  @Post()
  @RequirePermissions('custody.request')
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateCustodyRequestDto) {
    return this.requests.create(actor, dto);
  }

  @Post(':id/cancel')
  @RequirePermissions('custody.request')
  cancel(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelCustodyRequestDto,
  ) {
    return this.requests.cancel(actor, id, dto.version);
  }

  @Post(':id/reject')
  @RequirePermissions('finance.review')
  reject(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectCustodyRequestDto,
  ) {
    return this.requests.reject(actor, id, dto);
  }

  @Post(':id/forward')
  @RequirePermissions('finance.review')
  forward(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ForwardCustodyRequestDto,
  ) {
    return this.requests.forward(actor, id, dto);
  }

  @Post(':id/pay')
  @RequireAnyPermission(
    'finance.review',
    'finance.custody.manage',
    'finance.bank.record',
  )
  pay(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PayCustodyRequestDto,
  ) {
    return this.requests.pay(actor, id, dto);
  }
}
