import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Portal } from '../auth/decorators/portal.decorator';
import { PortalService } from './portal.service';

/** A date from the query (YYYY-MM-DD), or nothing. */
const day = (v?: string) =>
  v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00Z`) : undefined;

/** The client portal: a client's account only, its own client only. */
@Controller('portal')
@Portal('only')
export class PortalController {
  constructor(private readonly portal: PortalService) {}

  private client(user: AuthUser) {
    return user.portalClientId!;
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.portal.me(this.client(user));
  }

  @Get('company')
  company() {
    return this.portal.company();
  }

  @Get('shipments')
  shipments(@CurrentUser() user: AuthUser) {
    return this.portal.shipments(this.client(user));
  }

  @Get('shipments/:id')
  shipment(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.portal.shipment(this.client(user), id);
  }

  @Get('invoices')
  invoices(@CurrentUser() user: AuthUser) {
    return this.portal.invoices(this.client(user));
  }

  @Get('invoices/:id')
  invoice(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.portal.invoice(this.client(user), id);
  }

  @Get('statement')
  statement(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.portal.statement(this.client(user), day(from), day(to));
  }
}
