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
import { ClearerSettlementsService } from './clearer-settlements.service';
import { SaveSettlementDto } from './dto/settlement.dto';
import { CollectionVersionDto as VersionDto } from './dto/shipment-account.dto';

const READ = [
  'finance.custody.settle',
  'finance.approved.edit',
  'finance.edit.approved',
  'finance.journal.view',
  'finance.review',
  'finance.approve',
  'finance.ledger.own',
  // the client accountant sees the receipts to choose what goes on the client (read only)
  'finance.statement.manage',
] as const;

@Controller('finance/settlements')
export class ClearerSettlementsController {
  constructor(private readonly settlements: ClearerSettlementsService) {}

  /** The form of a shipment's settlement: custodies, card receipts, the fee, the clearer's numbers. */
  @Get('shipment/:shipmentId')
  @RequireAnyPermission(...READ)
  form(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
  ) {
    return this.settlements.form(actor, shipmentId);
  }

  @Get(':id')
  @RequireAnyPermission(...READ)
  get(@Param('id', ParseIntPipe) id: number) {
    return this.settlements.get(id);
  }

  /** The accountant saves it: the custodies close, the difference goes to the clearer's balance. */
  @Post()
  @RequireAnyPermission(
    'finance.custody.settle',
    'finance.approved.edit',
    'finance.edit.approved',
  )
  save(@CurrentUser() actor: AuthUser, @Body() dto: SaveSettlementDto) {
    return this.settlements.save(actor, dto);
  }

  /** فك التصفية: back to the accountant, the custodies open again. */
  @Post(':id/unsettle')
  @RequirePermissions('finance.settlement.unsettle')
  unsettle(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: VersionDto,
  ) {
    return this.settlements.unsettle(actor, id, dto.version);
  }
}
