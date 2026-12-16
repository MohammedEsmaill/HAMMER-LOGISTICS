import {
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
  Body,
} from '@nestjs/common';
import { IsBoolean, IsOptional, Matches, MaxLength } from 'class-validator';
import { Trim } from '../common/validation';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission } from '../auth/decorators/permissions.decorator';
import { can } from '../auth/auth-user';
import { CollectionsService } from './collections.service';
import { CustodyRequestsService } from './custody-requests.service';
import { AWAITING_READ } from './shipment-account.controller';
import {
  PENDING_KINDS,
  PendingReceiptsService,
} from './pending-receipts.service';
import type { PendingKind } from './pending-receipts.service';

/** The receipt's number, written when the original is received. */
export class ReceiveReceiptDto {
  /** a receipt number already used on another shipment: the user confirmed it is another receipt */
  @IsOptional()
  @IsBoolean()
  confirmReceiptElsewhere?: boolean;

  @Trim()
  @Matches(/^[A-Za-z0-9/-]{1,30}$/, {
    message: 'رقم الإيصال إجباري (حروف وأرقام)',
  })
  @MaxLength(30)
  receiptNo!: string;
}

const kindPipe = new ParseEnumPipe(
  Object.fromEntries(PENDING_KINDS.map((k) => [k, k])),
);

/** Whoever records operations, and the managers who see them all. */
const WHO = [
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
  'finance.approved.edit',
  'finance.edit.approved',
  'finance.movements.create',
  'finance.bank.record',
  'finance.custody.manage',
  'finance.custody.settle',
  'finance.expenses.manage',
] as const;

/** «الحركات المعلقة»: how many deposits and receipts wait, as the user sees them. */
@Controller('finance/pending')
export class PendingCountsController {
  constructor(
    private readonly receipts: PendingReceiptsService,
    private readonly collections: CollectionsService,
    private readonly requests: CustodyRequestsService,
  ) {}

  @Get('counts')
  @RequireAnyPermission(...WHO, ...AWAITING_READ, 'custody.request')
  async counts(@CurrentUser() actor: AuthUser) {
    const seesDeposits = AWAITING_READ.some((p) => can(actor, p));
    const seesReceipts = WHO.some((p) => can(actor, p));
    const [deposits, receipts, requests] = await Promise.all([
      seesDeposits ? this.collections.awaitingCount(actor) : 0,
      seesReceipts ? this.receipts.list(actor).then((r) => r.length) : 0,
      this.requests.count(actor),
    ]);
    return { deposits, receipts, requests };
  }
}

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
    @Body() dto: ReceiveReceiptDto,
  ) {
    return this.receipts.receive(
      actor,
      kind,
      id,
      dto.receiptNo,
      dto.confirmReceiptElsewhere,
    );
  }
}
