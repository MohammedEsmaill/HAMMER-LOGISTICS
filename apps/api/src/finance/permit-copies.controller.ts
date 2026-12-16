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
  CreatePermitCopyDto,
  DeletePermitCopyDto,
  UpdatePermitCopyDto,
} from './dto/permit-copy.dto';
import { PermitCopiesService } from './permit-copies.service';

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
  constructor(private readonly copies: PermitCopiesService) {}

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
