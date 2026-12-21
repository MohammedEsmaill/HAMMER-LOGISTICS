import { PrismaService } from '../prisma/prisma.service';
import {
  assertSeesClientMoney,
  assertSeesShipmentMoney,
  seesSpecial,
} from '../shipments/special-case';
import {
  BadRequestException,
  ForbiddenException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  NotFoundException,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { can, ownsClient, type AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import { ClientLedgerService } from './client-ledger.service';
import { CollectionsService } from './collections.service';
import {
  AccountsQueryDto,
  ClientLedgerQueryDto,
  ClientProfitQueryDto,
  BounceCollectionDto,
  CollectionVersionDto,
  DepositCollectionDto,
  CreateCollectionDto,
  ExtraLineDto,
  TaxSerialDto,
  FinishDto,
  PrecheckNotifyDto,
  ReopenDto,
  InvoiceAdjustmentDto,
  RejectAdjustmentDto,
  StatementExclusionDto,
  StatementLineDto,
  StatementPricingDto,
  StatementOverrideDto,
  UpdateCollectionDto,
} from './dto/shipment-account.dto';
import { ShipmentAccountService } from './shipment-account.service';
import { InvoiceAdjustmentsService } from './invoice-adjustments.service';
import { ShipmentProfitService } from './shipment-profit.service';
import { ClientProfitService } from './client-profit.service';
import { EinvoiceService } from '../einvoice/einvoice.service';
import type { Response } from 'express';

/** A kept PDF, opened in the browser under its own name. */
const sendPdf = (res: Response, pdf: { bytes: Buffer; name: string }) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${pdf.name.replace(/[^A-Za-z0-9._-]/g, '_')}"`,
  );
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(pdf.bytes);
};

/** The client's side of a shipment: its statement, invoices and collections. */
const BILLING = [
  'finance.shipment-account.view',
  'finance.statement.manage',
  'finance.collections.manage',
  'finance.manager_approve',
  'finance.approve',
] as const;
/**
 * The general auditor and the treasury manager open the accounts too, for the shipment's
 * data and its costs (clearance, transport) only.
 */
const READ = [...BILLING, 'finance.review', 'finance.custody.manage'] as const;
const seesBilling = (user: AuthUser) => BILLING.some((p) => can(user, p));

@Controller('finance/shipment-accounts')
export class ShipmentAccountsController {
  constructor(
    private readonly accounts: ShipmentAccountService,
    private readonly profit: ShipmentProfitService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @RequireAnyPermission(...READ)
  list(@CurrentUser() actor: AuthUser, @Query() q: AccountsQueryDto) {
    // the client accountant: their own clients' shipments
    return this.accounts.list(q, actor.clientIds, !seesSpecial(actor));
  }

  @Get(':shipmentId')
  @RequireAnyPermission(...READ)
  async get(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
  ) {
    await this.accounts.assertOwn(actor, { shipmentId }).catch((e: unknown) => {
      // another client accountant's: the costs view below decides
      if (!(e instanceof ForbiddenException)) throw e;
    });
    const view = await this.accounts.get(shipmentId);
    const own = ownsClient(actor, view.shipment.client.id);
    // a special-case client's: who keeps its accounts sees them whole
    const special = view.shipment.client.specialCase && seesSpecial(actor);
    if ((seesBilling(actor) || special) && own)
      return { ...view, billing: true };
    // another client's shipment: the costs only, for whoever reviews or holds custodies
    if (!own && !can(actor, 'finance.custody.manage'))
      throw new ForbiddenException('هذا الحساب لعميل ليس من عملائك');
    // the costs without the client's side: no statement lines, invoices or collections
    return {
      ...view,
      billing: false,
      draft: Object.fromEntries(
        Object.entries(view.draft).map(([c, d]) => [
          c,
          { ...d, lines: [], total: '0' },
        ]),
      ),
      clearanceQuote: { base: '0', extra: '0', containers: 0, amount: '0' },
      invoices: [],
      collections: [],
      totals: view.totals.map((t) => ({
        ...t,
        statement: '0',
        billed: '0',
        collected: '0',
        outstanding: '0',
      })),
    };
  }

  /** The shipment's revenue, cost and net profit (the CEO and the managers who hold the permission). */
  @Get(':shipmentId/profit')
  @RequirePermissions('finance.profit.view')
  async profitOf(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
  ) {
    await assertSeesShipmentMoney(this.prisma, actor, shipmentId);
    return this.profit.get(shipmentId);
  }

  /** Drop a settlement item from the client statement, or change its amount / line. */
  @Patch('items/:itemId')
  @RequireAnyPermission('finance.statement.manage', 'finance.special.clients')
  async override(
    @CurrentUser() actor: AuthUser,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() dto: StatementOverrideDto,
  ) {
    await this.accounts.assertOwn(actor, { itemId }, true);
    return this.accounts.setOverride(actor, itemId, dto);
  }

  /** Take a visa receipt, a permit copy or a transport line off the client's account. */
  @Patch(':shipmentId/lines')
  @RequireAnyPermission('finance.statement.manage', 'finance.special.clients')
  async exclude(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
    @Body() dto: StatementExclusionDto,
  ) {
    await this.accounts.assertOwn(actor, { shipmentId }, true);
    return this.accounts.setExclusion(actor, shipmentId, dto);
  }

  /** The invoice a statement line goes on, and a transport line's count × price. */
  @Patch(':shipmentId/line')
  @RequireAnyPermission('finance.statement.manage', 'finance.special.clients')
  async setLine(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
    @Body() dto: StatementLineDto,
  ) {
    await this.accounts.assertOwn(actor, { shipmentId }, true);
    return this.accounts.setLine(actor, shipmentId, dto);
  }

  /** The CLEARANCE and TRUCKING lines' counts and prices on the statement. */
  @Patch(':shipmentId/pricing')
  @RequireAnyPermission('finance.statement.manage', 'finance.special.clients')
  async setPricing(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
    @Body() dto: StatementPricingDto,
  ) {
    await this.accounts.assertOwn(actor, { shipmentId }, true);
    return this.accounts.setPricing(actor, shipmentId, dto);
  }

  @Post(':shipmentId/extra-lines')
  @RequireAnyPermission('finance.statement.manage', 'finance.special.clients')
  async addExtra(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
    @Body() dto: ExtraLineDto,
  ) {
    await this.accounts.assertOwn(actor, { shipmentId }, true);
    return this.accounts.addExtra(actor, shipmentId, dto);
  }

  @Delete('extra-lines/:id')
  @RequireAnyPermission('finance.statement.manage', 'finance.special.clients')
  async removeExtra(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.accounts.assertOwn(actor, { extraLineId: id }, true);
    return this.accounts.removeExtra(actor, id);
  }

  /** «مراجعة قبل الإصدار»: what stops the invoices, and who can solve it. */
  @Get(':shipmentId/precheck')
  @RequireAnyPermission('finance.statement.manage', 'finance.special.clients')
  async precheck(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
  ) {
    await this.accounts.assertOwn(actor, { shipmentId }, true);
    return this.accounts.precheck(shipmentId);
  }

  /** «نبّه»: each one who can solve a problem is told what is theirs. */
  @Post(':shipmentId/precheck/notify')
  @RequireAnyPermission('finance.statement.manage', 'finance.special.clients')
  async notifyPrecheck(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
    @Body() dto: PrecheckNotifyDto,
  ) {
    await this.accounts.assertOwn(actor, { shipmentId }, true);
    return this.accounts.notifyPrecheck(actor, shipmentId, dto.keys);
  }

  @Post(':shipmentId/finish')
  @RequireAnyPermission('finance.statement.manage', 'finance.special.clients')
  async finish(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
    @Body() dto: FinishDto,
  ) {
    await this.accounts.assertOwn(actor, { shipmentId }, true);
    return this.accounts.finish(actor, shipmentId, dto);
  }

  /** The service decides who: the accountant while unpaid, financial relations after. */
  @Post(':shipmentId/reopen')
  @RequireAnyPermission(
    'finance.statement.manage',
    'finance.collections.manage',
    'finance.invoices.edit',
  )
  async reopen(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
    @Body() dto: ReopenDto,
  ) {
    await this.accounts.assertOwn(actor, { shipmentId });
    return this.accounts.reopen(actor, shipmentId, dto);
  }
}

@Controller('finance/invoices')
export class InvoicesController {
  constructor(
    private readonly accounts: ShipmentAccountService,
    private readonly profit: ShipmentProfitService,
    private readonly adjustments: InvoiceAdjustmentsService,
    private readonly einvoice: EinvoiceService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * A line's price changed on an approved invoice: applied by financial relations, asked
   * for by the client accountant.
   */
  @Post(':id/adjustments')
  @RequireAnyPermission(
    'finance.collections.manage',
    'finance.statement.manage',
    'finance.invoices.edit',
  )
  async adjust(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: InvoiceAdjustmentDto,
  ) {
    await this.accounts.assertOwn(actor, { invoiceId: id });
    return this.adjustments.create(actor, id, dto);
  }

  /** A supplementary STATEMENT taken off (never one issued with the invoices, nor a collected one). */
  @Delete(':id')
  @RequireAnyPermission(
    'finance.review',
    'finance.approve',
    'finance.statement.manage',
    'finance.collections.manage',
  )
  async remove(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.accounts.assertOwn(actor, { invoiceId: id });
    return this.accounts.removeSupplementary(actor, id);
  }

  /**
   * A shipment's invoices through their whole approval (not voided): the «الفواتير» card
   * of its documents tab.
   */
  @Get('shipment/:shipmentId')
  @RequirePermissions('shipments.invoices.view')
  async ofShipment(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
  ) {
    await this.accounts.assertOwn(actor, { shipmentId });
    return this.accounts.approvedInvoices(shipmentId);
  }

  /** The tax portal's own PDF of a valid invoice, as kept (the «الفواتير» card). */
  @Get(':id/eta-pdf')
  @RequireAnyPermission(...READ, 'shipments.invoices.view')
  async etaPdf(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
  ) {
    await this.accounts.assertOwn(actor, { invoiceId: id });
    sendPdf(res, await this.einvoice.pdf('INVOICE', id));
  }

  /** A note's, on an invoice of the shipment. */
  @Get('notes/:noteId/eta-pdf')
  @RequireAnyPermission(...READ, 'shipments.invoices.view')
  async notePdf(
    @CurrentUser() actor: AuthUser,
    @Param('noteId', ParseIntPipe) noteId: number,
    @Res() res: Response,
  ) {
    const note = await this.prisma.invoiceAdjustment.findUnique({
      where: { id: noteId },
      select: { invoiceId: true },
    });
    if (!note) throw new NotFoundException('الإشعار غير موجود');
    await this.accounts.assertOwn(actor, { invoiceId: note.invoiceId });
    sendPdf(res, await this.einvoice.pdf('NOTE', noteId));
  }

  /** One invoice with the shipment header it prints with. */
  @Get(':id')
  @RequireAnyPermission(
    ...READ,
    'finance.client-ledger.view',
    'shipments.invoices.view',
  )
  async get(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.accounts.assertOwn(actor, { invoiceId: id });
    return this.accounts.invoice(id);
  }

  /** The e-invoice serial (the client accountant), before or after the approval. */
  @Patch(':id/tax-serial')
  @RequireAnyPermission('finance.statement.manage', 'finance.special.clients')
  async setTaxSerial(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TaxSerialDto,
  ) {
    await this.accounts.assertOwn(actor, { invoiceId: id }, true);
    return this.accounts.setTaxSerial(actor, id, dto.serial ?? null);
  }
}

/** Who sees the collections awaiting their deposit (the managers all; the rest their own). */
export const AWAITING_READ = [
  'finance.collections.deposit',
  'finance.collections.manage',
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
] as const;

@Controller('finance/collections')
export class CollectionsController {
  constructor(
    private readonly collections: CollectionsService,
    private readonly accounts: ShipmentAccountService,
  ) {}

  /** One shipment's invoices and every collection that reached it (financial relations). */
  @Get('shipment/:shipmentId')
  @RequireAnyPermission(
    'finance.collections.manage',
    'finance.client-ledger.view',
  )
  async ofShipment(
    @CurrentUser() actor: AuthUser,
    @Param('shipmentId', ParseIntPipe) shipmentId: number,
  ) {
    await this.accounts.assertOwn(actor, { shipmentId });
    return this.collections.ofShipment(shipmentId);
  }

  /** The transfers and cheques waiting for their deposit to be confirmed. */
  @Get('awaiting')
  @RequireAnyPermission(...AWAITING_READ)
  awaiting(@CurrentUser() actor: AuthUser) {
    return this.collections.awaiting(actor);
  }

  /** «تأكيد الإيداع»: the accounts manager and financial relations, and who recorded it. */
  @Post(':id/deposit')
  @RequireAnyPermission(
    'finance.collections.deposit',
    'finance.collections.manage',
  )
  deposit(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DepositCollectionDto,
  ) {
    return this.collections.deposit(actor, id, dto);
  }

  @Post(':id/undeposit')
  @RequirePermissions('finance.collections.deposit')
  undeposit(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CollectionVersionDto,
  ) {
    return this.collections.undeposit(actor, id, dto.version);
  }

  @Post(':id/bounce')
  @RequireAnyPermission(
    'finance.collections.deposit',
    'finance.collections.manage',
    'finance.collections.bounce',
  )
  bounce(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BounceCollectionDto,
  ) {
    return this.collections.bounce(actor, id, dto);
  }

  /** A bounce recorded by mistake undone: the accounts manager or financial relations. */
  @Post(':id/unbounce')
  @RequirePermissions('finance.collections.bounce')
  unbounce(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CollectionVersionDto,
  ) {
    return this.collections.unbounce(actor, id, dto.version);
  }

  @Get(':id')
  @RequireAnyPermission(
    ...READ,
    'finance.client-ledger.view',
    'finance.journal.view',
  )
  async get(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.accounts.assertOwn(actor, { collectionId: id });
    return this.collections.get(id);
  }

  @Post()
  @RequireAnyPermission('finance.collections.manage', 'finance.bank.record')
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateCollectionDto) {
    return this.collections.create(actor, dto);
  }

  @Patch(':id')
  @RequireAnyPermission(
    'finance.collections.manage',
    'finance.bank.record',
    'finance.approved.edit',
    'finance.edit.approved',
  )
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCollectionDto,
  ) {
    return this.collections.update(actor, id, dto);
  }
}

@Controller('finance/clients')
export class ClientLedgerController {
  constructor(
    private readonly ledger: ClientLedgerService,
    private readonly profit: ClientProfitService,
    private readonly collections: CollectionsService,
    private readonly prisma: PrismaService,
  ) {}

  /** «أرباح وخسائر العملاء»: one client's shipments, or a line per client (and the company's). */
  @Get('profit')
  @RequirePermissions('finance.profit.view')
  async profitOf(
    @CurrentUser() actor: AuthUser,
    @Query() q: ClientProfitQueryDto,
  ) {
    if (q.from > q.to)
      throw new BadRequestException('بداية الفترة بعد نهايتها');
    if (q.clientId) await assertSeesClientMoney(this.prisma, actor, q.clientId);
    return this.profit.report(q.from, q.to, q.clientId, !seesSpecial(actor));
  }

  @Get('balances')
  @RequirePermissions('finance.client-ledger.view')
  async balances(@CurrentUser() actor: AuthUser) {
    const rows = await this.ledger.balances(!seesSpecial(actor));
    // the client accountant: their own clients
    return rows.filter((r) => ownsClient(actor, r.client.id));
  }

  /** The client's invoices still owed, with what is left on each: to collect on them. */
  @Get(':id/open-invoices')
  @RequireAnyPermission('finance.collections.manage', 'finance.bank.record')
  async openInvoices(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await assertSeesClientMoney(this.prisma, actor, id);
    return this.collections.openInvoices(id);
  }

  @Get(':id/ledger')
  @RequirePermissions('finance.client-ledger.view')
  async ledgerOf(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Query() q: ClientLedgerQueryDto,
  ) {
    if (!ownsClient(actor, id))
      throw new ForbiddenException('هذا العميل ليس من عملائك');
    await assertSeesClientMoney(this.prisma, actor, id);
    return this.ledger.ledger(id, { from: q.from, to: q.to });
  }
}

/** Financial relations decides on the client accountant's requests to change an invoice. */
@Controller('finance/invoice-adjustments')
export class InvoiceAdjustmentsController {
  constructor(private readonly adjustments: InvoiceAdjustmentsService) {}

  @Post(':id/approve')
  @RequirePermissions('finance.collections.manage')
  approve(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.adjustments.decide(actor, id, true);
  }

  @Post(':id/reject')
  @RequirePermissions('finance.collections.manage')
  reject(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectAdjustmentDto,
  ) {
    return this.adjustments.decide(actor, id, false, dto.reason);
  }
}
