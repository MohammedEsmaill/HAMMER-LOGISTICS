import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ClearerWhatsappService } from './clearer-whatsapp.service';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import { BeneficiariesService } from './beneficiaries.service';
import { ClearerFeesService } from './clearer-fees.service';
import {
  BeneficiariesQueryDto,
  CreateBeneficiaryDto,
  UpdateBeneficiaryDto,
} from './dto/beneficiary.dto';
import { CustodiesService } from './custodies.service';
import {
  AdjustFeeDto,
  UpdateFeeAdjustmentDto,
  ClearerReportQueryDto,
  CustodiesQueryDto,
  FeesQueryDto,
  CancelCustodyDto,
  IssueCustodyDto,
  NotBillableDto,
  ShipmentTypeDto,
  PayFeeDto,
  SettleCustodyDto,
  UpdateFeePaymentDto,
  UpdateIssueDto,
} from './dto/custody.dto';
import { ExpensesService } from './expenses.service';
import { HolderLedgerService } from './holder-ledger.service';

const READ = [
  'finance.custody.manage',
  'finance.custody.settle',
  'finance.fees.pay',
  'finance.ledgers.view',
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
  'finance.bank.record',
] as const;
/** Issuing: cash custodies the treasury manager; by bank the accountant too (the service checks). */
const ISSUE = ['finance.custody.manage', 'finance.bank.record'] as const;
/** Settling a custody: the accountant (or the CEO after approval). */
// the treasury manager (custody.manage) settles the bank transfers only: the service checks
const SETTLE = [
  'finance.custody.settle',
  'finance.approved.edit',
  'finance.edit.approved',
  'finance.custody.manage',
] as const;
/** Paying clearers' fees: the treasury manager and the accounts manager. */
const PAY_FEES = [
  'finance.fees.pay',
  'finance.bank.record',
  'finance.approved.edit',
  'finance.edit.approved',
] as const;

@Controller('finance/custodies')
export class CustodiesController {
  constructor(
    private readonly custodies: CustodiesService,
    private readonly expenses: ExpensesService,
  ) {}

  /** The shipment expense types, for the settlement items. */
  /** Before a clearer's custody: the custodies already on the shipment and the clearer's numbers. */
  @Get('clearer-check/:shipmentId')
  @RequireAnyPermission(...ISSUE)
  clearerCheck(@Param('shipmentId', ParseIntPipe) shipmentId: number) {
    return this.custodies.clearerCheck(shipmentId);
  }

  @Get('expense-types')
  // the clearer picks items in his own settlement draft
  @RequireAnyPermission(...READ, 'finance.ledger.own')
  types() {
    return this.expenses.types('SHIPMENT');
  }

  /** A new shipment item (the fixed lists). */
  @Post('expense-types')
  @RequirePermissions('lookups.manage')
  createType(@CurrentUser() actor: AuthUser, @Body() dto: ShipmentTypeDto) {
    return this.expenses.createShipmentType(actor, dto.name!);
  }

  /** Renamed, stopped, or إكراميات and the like: a shipment item off the client's statement. */
  @Patch('expense-types/:id')
  @RequirePermissions('lookups.manage')
  updateType(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: NotBillableDto,
  ) {
    return this.expenses.updateShipmentType(actor, id, dto);
  }

  /** Deletes a shipment item nothing was recorded on. */
  @Delete('expense-types/:id')
  @RequirePermissions('lookups.manage')
  removeType(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.expenses.removeShipmentType(actor, id);
  }

  @Get()
  @RequireAnyPermission(...READ)
  list(@Query() q: CustodiesQueryDto) {
    return this.custodies.list(q);
  }

  @Get(':id')
  @RequireAnyPermission(...READ)
  get(@Param('id', ParseIntPipe) id: number) {
    return this.custodies.get(id);
  }

  @Post()
  @RequireAnyPermission(...ISSUE)
  issue(@CurrentUser() actor: AuthUser, @Body() dto: IssueCustodyDto) {
    return this.custodies.issue(actor, dto);
  }

  /** Changing an open custody's data: the treasury manager; who recorded it by bank the same day (the service checks). */
  @Patch(':id')
  @RequireAnyPermission(
    ...ISSUE,
    'finance.approved.edit',
    'finance.edit.approved',
  )
  updateIssue(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateIssueDto,
  ) {
    return this.custodies.updateIssue(actor, id, dto);
  }

  /** Cancels an open custody: the whole amount back to where it came from. */
  @Post(':id/cancel')
  @RequirePermissions('finance.custody.manage')
  cancel(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelCustodyDto,
  ) {
    return this.custodies.cancel(actor, id, dto);
  }

  /** Settles an open custody, or replaces the items of a settled one. */
  @Post(':id/settlement')
  @RequireAnyPermission(...SETTLE)
  settle(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SettleCustodyDto,
  ) {
    return this.custodies.settle(actor, id, dto);
  }
}

@Controller('finance/clearer-fees')
export class ClearerFeesController {
  constructor(private readonly fees: ClearerFeesService) {}

  @Get()
  @RequireAnyPermission(...READ)
  list(@Query() q: FeesQueryDto) {
    return this.fees.list(q);
  }

  @Get('payments/:id')
  @RequireAnyPermission(...READ)
  payment(@Param('id', ParseIntPipe) id: number) {
    return this.fees.getPayment(id);
  }

  @Get('adjustments/:id')
  @RequireAnyPermission(...READ)
  adjustment(@Param('id', ParseIntPipe) id: number) {
    return this.fees.getAdjustment(id);
  }

  @Get(':id')
  @RequireAnyPermission(...READ)
  get(@Param('id', ParseIntPipe) id: number) {
    return this.fees.get(id);
  }

  @Post('payments')
  @RequireAnyPermission('finance.fees.pay', 'finance.bank.record')
  pay(@CurrentUser() actor: AuthUser, @Body() dto: PayFeeDto) {
    return this.fees.pay(actor, dto);
  }

  @Patch('payments/:id')
  @RequireAnyPermission(...PAY_FEES)
  updatePayment(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateFeePaymentDto,
  ) {
    return this.fees.updatePayment(actor, id, dto);
  }

  /** CEO: change a fee by an amount, with its reason. */
  @Post('adjustments')
  @RequirePermissions('finance.fees.adjust')
  adjust(@CurrentUser() actor: AuthUser, @Body() dto: AdjustFeeDto) {
    return this.fees.adjust(actor, dto);
  }

  /** CEO: correct an adjustment (a rejected one goes back to review). */
  @Patch('adjustments/:id')
  @RequirePermissions('finance.fees.adjust')
  updateAdjustment(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateFeeAdjustmentDto,
  ) {
    return this.fees.updateAdjustment(actor, id, dto);
  }
}

@Controller('finance/ledgers')
export class LedgersController {
  constructor(
    private readonly ledgers: HolderLedgerService,
    private readonly whatsapp: ClearerWhatsappService,
  ) {}

  /** The clearer's statement to his WhatsApp: a summary, and the file made on the screen. */
  @Post('clearers/:id/whatsapp')
  @RequirePermissions('finance.ledgers.view')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 ** 2 } }),
  )
  sendStatement(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.whatsapp.send(actor, id, file);
  }

  @Get()
  @RequirePermissions('finance.ledgers.view')
  holders() {
    return this.ledgers.holders();
  }

  /** إحصائيات المستخلصين over a period, and the custodies late now. */
  @Get('clearer-stats')
  @RequirePermissions('finance.ledgers.view')
  clearerStats(@Query() q: ClearerReportQueryDto) {
    return this.ledgers.clearerStats(q);
  }

  /** The clearers' reports (open custodies, settlements, card payments, lines by item). */
  @Get('clearer-reports/:kind')
  @RequirePermissions('finance.ledgers.view')
  clearerReport(
    @Param(
      'kind',
      new ParseEnumPipe(['open', 'settlements', 'cards', 'items', 'dues']),
    )
    kind: 'open' | 'settlements' | 'cards' | 'items' | 'dues',
    @Query() q: ClearerReportQueryDto,
  ) {
    return this.ledgers.clearerReport(kind, q);
  }

  /** A clearer's own statement, from their own account. */
  @Get('me')
  @RequirePermissions('finance.ledger.own')
  mine(@CurrentUser() actor: AuthUser) {
    if (actor.accountType !== 'CLEARER' || !actor.clearerId) {
      throw new ForbiddenException('كشف الحساب هذا للمستخلص فقط');
    }
    return this.ledgers.clearerOwn(actor.clearerId);
  }

  /** His shipments and where each one's settlement stands. */
  @Get('me/shipments')
  @RequirePermissions('finance.ledger.own')
  myShipments(@CurrentUser() actor: AuthUser) {
    if (actor.accountType !== 'CLEARER' || !actor.clearerId) {
      throw new ForbiddenException('كشف الحساب هذا للمستخلص فقط');
    }
    return this.ledgers.clearerShipments(actor.clearerId);
  }

  /** «حسابي على الشحنة»: what he spent and was given on one shipment. */
  @Get('me/shipments/:shipmentId')
  @RequirePermissions('finance.ledger.own')
  myShipment(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
  ) {
    if (actor.accountType !== 'CLEARER' || !actor.clearerId) {
      throw new ForbiddenException('كشف الحساب هذا للمستخلص فقط');
    }
    return this.ledgers.clearerShipment(actor.clearerId, shipmentId);
  }

  @Get('clearers/:id')
  @RequirePermissions('finance.ledgers.view')
  clearer(@Param('id', ParseIntPipe) id: number) {
    return this.ledgers.clearer(id);
  }

  /** «كشف المستخلص»: his cards and his own accounts. */
  @Get('clearers/:id/accounts')
  @RequirePermissions('finance.ledgers.view')
  clearerAccounts(@Param('id', ParseIntPipe) id: number) {
    return this.ledgers.clearerAccounts(id);
  }

  /** One of them: a card's ledger, or what was paid into his account, in a period. */
  @Get('clearers/:id/accounts/:kind/:accountId')
  @RequirePermissions('finance.ledgers.view')
  clearerAccountMovements(
    @Param('id', ParseIntPipe) id: number,
    @Param('kind', new ParseEnumPipe({ card: 'card', account: 'account' }))
    kind: 'card' | 'account',
    @Param('accountId', ParseIntPipe) accountId: number,
    @Query() q: ClearerReportQueryDto,
  ) {
    return this.ledgers.clearerAccountMovements(id, kind, accountId, q);
  }

  /** His shipments, under way and finished: custodies, settlement items, visa receipts. */
  @Get('clearers/:id/shipments')
  @RequirePermissions('finance.ledgers.view')
  clearerShipmentsReport(@Param('id', ParseIntPipe) id: number) {
    return this.ledgers.clearerShipmentsReport(id);
  }

  @Get('agents/:id')
  @RequirePermissions('finance.ledgers.view')
  agent(@Param('id', ParseIntPipe) id: number) {
    return this.ledgers.agent(id);
  }

  @Get('way-out')
  @RequirePermissions('finance.ledgers.view')
  wayOut() {
    return this.ledgers.wayOut();
  }
}

@Controller('finance/beneficiaries')
export class BeneficiariesController {
  constructor(private readonly beneficiaries: BeneficiariesService) {}

  @Get()
  @RequireAnyPermission(
    ...READ,
    'users.manage',
    'clearers.manage',
    'employees.manage',
    'finance.payroll.manage',
    'finance.parties.view',
    'finance.parties.record',
    'finance.parties.manage',
  )
  list(@Query() q: BeneficiariesQueryDto) {
    return this.beneficiaries.list(q);
  }

  /** Who may add which kind of account is checked by the service. */
  @Post()
  @RequireAnyPermission(
    'finance.custody.manage',
    'finance.bank.record',
    'users.manage',
    'clearers.manage',
    'employees.manage',
    'finance.payroll.manage',
    'finance.fees.pay',
    'finance.parties.manage',
  )
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateBeneficiaryDto) {
    return this.beneficiaries.create(actor, dto);
  }

  @Patch(':id')
  @RequireAnyPermission(
    'finance.custody.manage',
    'finance.bank.record',
    'users.manage',
    'clearers.manage',
    'employees.manage',
    'finance.payroll.manage',
    'finance.fees.pay',
    'finance.parties.manage',
  )
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBeneficiaryDto,
  ) {
    return this.beneficiaries.update(actor, id, dto);
  }
}
