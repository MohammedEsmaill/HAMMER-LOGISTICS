import {
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import {
  PENDING_KINDS,
  PendingReceiptsService,
} from './pending-receipts.service';
import type { PendingKind } from './pending-receipts.service';

const kindPipe = new ParseEnumPipe(
  Object.fromEntries(PENDING_KINDS.map((k) => [k, k])),
);

/** Whoever records operations, and the managers who see them all. */
const WHO = [
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
  'finance.approved.edit',
  'finance.movements.create',
  'finance.bank.record',
  'finance.custody.manage',
  'finance.custody.settle',
  'finance.expenses.manage',
] as const;

@Controller('finance/receipts')
export class PendingReceiptsController {
  constructor(private readonly receipts: PendingReceiptsService) {}

  /** The original receipts not received yet (the managers: everyone's; the rest: their own). */
  @Get('pending')
  @RequireAnyPermission(...WHO)
  pending(@CurrentUser() actor: AuthUser) {
    return this.receipts.list(actor);
  }

  @Post(':kind/:id/received')
  @RequireAnyPermission(...WHO)
  received(
    @CurrentUser() actor: AuthUser,
    @Param('kind', kindPipe) kind: PendingKind,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.receipts.receive(actor, kind, id);
  }
}
