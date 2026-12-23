import {
  AgencyCommissionsController,
  AgencyCommissionsService,
} from './agency-commissions';
import { LookupsModule } from '../lookups/lookups.module';
import {
  PartiesController,
  PartyBoxController,
  PartyBoxEntriesController,
  PartyBoxesController,
  PartyMovementsController,
} from './parties.controller';
import { PartiesService } from './parties.service';
import { PartyBoxesService } from './party-boxes.service';
import { Module } from '@nestjs/common';
import { ApprovalService } from './approvals/approval.service';
import { ApprovalsController } from './approvals/approvals.controller';
import {
  PendingCountsController,
  PendingReceiptsController,
} from './pending-receipts.controller';
import { PendingReceiptsService } from './pending-receipts.service';
import { TransferPurposesController } from './transfer-purposes.controller';
import { CustodyRequestsController } from './custody-requests.controller';
import { CustodyRequestsService } from './custody-requests.service';
import { BeneficiariesService } from './beneficiaries.service';
import { ClearerFeesService } from './clearer-fees.service';
import { CardsController } from './cards.controller';
import { CardsService } from './cards.service';
import { ClientLedgerService } from './client-ledger.service';
import { CollectionsService } from './collections.service';
import {
  ClientLedgerController,
  CollectionsController,
  InvoiceAdjustmentsController,
  InvoicesController,
  ShipmentAccountsController,
} from './shipment-account.controller';
import { ShipmentAccountService } from './shipment-account.service';
import { InvoiceAdjustmentsService } from './invoice-adjustments.service';
import { ShipmentProfitService } from './shipment-profit.service';
import { ClientProfitService } from './client-profit.service';
import {
  BeneficiariesController,
  ClearerFeesController,
  CustodiesController,
  LedgersController,
} from './custodies.controller';
import { CustodiesService } from './custodies.service';
import { ExpensesController } from './expenses.controller';
import { HolderLedgerService } from './holder-ledger.service';
import { ExpensesService } from './expenses.service';
import { LedgerService } from './ledger.service';
import { PayrollController } from './payroll.controller';
import { PayrollService } from './payroll.service';
import { MoneyAccountsController } from './money-accounts.controller';
import { MoneyAccountsService } from './money-accounts.service';
import {
  OtherMovementsController,
  TransfersController,
} from './movements.controller';
import { OtherMovementsService } from './other-movements.service';
import { TransfersService } from './transfers.service';
import { JournalController } from './journal.controller';
import { JournalService } from './journal.service';
import { ReportsService } from './reports.service';
import { PricesController } from './prices.controller';
import { PricesService } from './prices.service';
import { JournalDaysService } from './journal-days.service';
import { GeneralLedgerController } from './general-ledger.controller';
import { GeneralLedgerService } from './general-ledger.service';
import { FinancialStatementsService } from './financial-statements.service';
import { FiscalMonthsController } from './fiscal-months.controller';
import { FiscalMonthsService } from './fiscal-months.service';
import { BankReconciliationController } from './bank-reconciliation.controller';
import { BankReconciliationService } from './bank-reconciliation.service';
import {
  AssetsController,
  AssetTransactionsController,
} from './assets.controller';
import { AssetsService } from './assets.service';
import { CardPaymentsController } from './card-payments.controller';
import { WhatsappModule } from '../notifications/whatsapp.module';
import { ClearerWhatsappService } from './clearer-whatsapp.service';
import { PermitCopiesController } from './permit-copies.controller';
import { PermitCopiesService } from './permit-copies.service';
import { ReleaseTipsService } from './release-tips.service';
import { EinvoiceModule } from '../einvoice/einvoice.module';
import { ExtraInvoicesController } from './extra-invoices.controller';
import { ExtraInvoicesService } from './extra-invoices.service';
import { ClearerSettlementsController } from './clearer-settlements.controller';
import { ClearerSettlementsService } from './clearer-settlements.service';
import { CardPaymentsService } from './card-payments.service';
import {
  ShipmentTransportController,
  TransportFinanceController,
} from '../transport/transport.controller';
import { TransportService } from '../transport/transport.service';
import { AttachmentsController } from './attachments.controller';
import { AttachmentsService } from './attachments.service';
import { CancellationsController } from './cancellations/cancellations.controller';
import { CancellationsService } from './cancellations/cancellations.service';

@Module({
  imports: [LookupsModule, WhatsappModule, EinvoiceModule],
  controllers: [
    CardsController,
    AgencyCommissionsController,
    MoneyAccountsController,
    TransfersController,
    OtherMovementsController,
    ApprovalsController,
    PendingReceiptsController,
    PendingCountsController,
    TransferPurposesController,
    CustodyRequestsController,
    PayrollController,
    ExpensesController,
    CustodiesController,
    ClearerFeesController,
    LedgersController,
    BeneficiariesController,
    ShipmentAccountsController,
    InvoicesController,
    InvoiceAdjustmentsController,
    CollectionsController,
    ClientLedgerController,
    JournalController,
    PricesController,
    PartiesController,
    PartyBoxesController,
    PartyBoxController,
    PartyBoxEntriesController,
    PartyMovementsController,
    GeneralLedgerController,
    FiscalMonthsController,
    BankReconciliationController,
    AssetsController,
    AssetTransactionsController,
    CardPaymentsController,
    PermitCopiesController,
    ExtraInvoicesController,
    ClearerSettlementsController,
    ShipmentTransportController,
    TransportFinanceController,
    AttachmentsController,
    CancellationsController,
  ],
  providers: [
    CardsService,
    AgencyCommissionsService,
    PendingReceiptsService,
    CustodyRequestsService,
    LedgerService,
    MoneyAccountsService,
    TransfersService,
    OtherMovementsService,
    ApprovalService,
    PayrollService,
    ExpensesService,
    CustodiesService,
    ClearerSettlementsService,
    ClearerFeesService,
    HolderLedgerService,
    BeneficiariesService,
    ShipmentAccountService,
    InvoiceAdjustmentsService,
    ShipmentProfitService,
    ClientProfitService,
    CollectionsService,
    ClientLedgerService,
    JournalService,
    ReportsService,
    PricesService,
    JournalDaysService,
    PartiesService,
    PartyBoxesService,
    GeneralLedgerService,
    FinancialStatementsService,
    FiscalMonthsService,
    BankReconciliationService,
    AssetsService,
    CardPaymentsService,
    PermitCopiesService,
    ReleaseTipsService,
    ExtraInvoicesService,
    ClearerWhatsappService,
    TransportService,
    AttachmentsService,
    CancellationsService,
  ],
  exports: [
    ShipmentAccountService,
    PendingReceiptsService,
    LedgerService,
    ApprovalService,
    ClearerFeesService,
    JournalService,
    JournalDaysService,
    ClientLedgerService,
    HolderLedgerService,
    PartiesService,
    GeneralLedgerService,
    FiscalMonthsService,
  ],
})
export class FinanceModule {}
