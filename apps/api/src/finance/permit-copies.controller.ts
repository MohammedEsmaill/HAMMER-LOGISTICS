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
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import {
  CreatePermitCopyDto,
  DeletePermitCopyDto,
  UpdatePermitCopyDto,
} from './dto/permit-copy.dto';
import { PermitCopiesService } from './permit-copies.service';
import {
  CreateReleaseTipsDto,
  ReleaseTipItemDto,
  UpdateReleaseTipItemDto,
  UpdateReleaseTipsDto,
} from './dto/release-tips.dto';
import { ReleaseTipsService } from './release-tips.service';

/** As the visa receipts: the treasury manager and the accountant record; the reviewers read. */
const RECORD = ['finance.custody.manage', 'finance.bank.record'] as const;
const READ = [
  ...RECORD,
  'finance.journal.view',
  'finance.shipment-account.view',
  'finance.statement.manage',
  'finance.review',
  'finance.approve',
] as const;

@Controller('finance/permit-copies')
export class PermitCopiesController {
  constructor(
    private readonly copies: PermitCopiesService,
    private readonly tips: ReleaseTipsService,
  ) {}

  /** «بنود إكراميات الصرف»: read by who records them, kept in the fixed lists. */
  @Get('tip-items')
  @RequireAnyPermission(...READ, 'lookups.manage')
  tipItems() {
    return this.tips.items();
  }

  @Post('tip-items')
  @RequirePermissions('lookups.manage')
  createTipItem(
    @CurrentUser() actor: AuthUser,
    @Body() dto: ReleaseTipItemDto,
  ) {
    return this.tips.createItem(actor, dto);
  }

  @Patch('tip-items/:id')
  @RequirePermissions('lookups.manage')
  updateTipItem(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReleaseTipItemDto,
  ) {
    return this.tips.updateItem(actor, id, dto);
  }

  @Delete('tip-items/:id')
  @RequirePermissions('lookups.manage')
  removeTipItem(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.tips.removeItem(actor, id);
  }

  /** إكراميات الصرف: recorded as the copies are. */
  @Post('tips')
  @RequireAnyPermission(...RECORD)
  createTips(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateReleaseTipsDto,
  ) {
    return this.tips.create(actor, dto);
  }

  @Patch(':id/tips')
  @RequireAnyPermission(
    ...RECORD,
    'finance.approved.edit',
    'finance.edit.approved',
  )
  updateTips(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReleaseTipsDto,
  ) {
    return this.tips.update(actor, id, dto);
  }

  @Get('shipment/:shipmentId')
  @RequireAnyPermission(...READ)
  ofShipment(@Param('shipmentId', ParseIntPipe) shipmentId: number) {
    return this.copies.ofShipment(shipmentId);
  }

  @Get(':id')
  @RequireAnyPermission(...READ)
  get(@Param('id', ParseIntPipe) id: number) {
    return this.copies.get(id);
  }

  @Post()
  @RequireAnyPermission(...RECORD)
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreatePermitCopyDto) {
    return this.copies.create(actor, dto);
  }

  @Patch(':id')
  @RequireAnyPermission(
    ...RECORD,
    'finance.approved.edit',
    'finance.edit.approved',
  )
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePermitCopyDto,
  ) {
    return this.copies.update(actor, id, dto);
  }

  @Delete(':id')
  @RequireAnyPermission(
    ...RECORD,
    'finance.approved.edit',
    'finance.edit.approved',
  )
  remove(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Query() dto: DeletePermitCopyDto,
  ) {
    return this.copies.remove(actor, id, dto.version);
  }
}
