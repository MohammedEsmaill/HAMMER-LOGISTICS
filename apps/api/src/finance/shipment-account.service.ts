import {
  assertSeesClientMoney,
  isSpecialShipment,
  seesSpecial,
} from '../shipments/special-case';
import { shownInvoiceNo } from './invoice-number';
import { shipmentSearch } from '../shipments/shipment-search';
import {
  phaseWhere,
  settlementOpen,
  settlementOpenedAt,
} from './settlement-opening';
import { clientAccount, recomputeClientPayments } from './client-allocation';
import * as QRCode from 'qrcode';
import { etaPublicUrl } from '../einvoice/eta-client';
import { alertUsers } from '../inbox/alert-users';
import { defaultIssuerId } from '../settings/issuing-companies';
import { quoteClearanceOn } from '../settings/settings.service';
import { missingDocuments } from '../shipments/shipment-documents.service';
import { finalStage, shipmentKind, stageLabel } from '../shipments/stages';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BillingSystem,
  Currency,
  CustodyItem,
  Direction,
  InvoiceType,
  Prisma,
  ReceiptKind,
  ShipmentAccount,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { LedgerService } from './ledger.service';
import { todayCairo } from './money';
import { AuthUser, can, ownsClient } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import {
  AccountsQueryDto,
  ExtraLineDto,
  FinishDto,
  ReopenDto,
  StatementExclusionDto,
  StatementLineDto,
  StatementOverrideDto,
  StatementPricingDto,
} from './dto/shipment-account.dto';
import { businessDate, decimal } from './money';
import { truckingDraft, tripsMissingDates } from '../transport/trucking';
import { statementNumber } from './supplementary';
import {
  BILLING_SYSTEM_LABEL,
  defaultTarget,
  INVOICE_LABEL,
  LineKind,
  pricingTarget,
  resolveTarget,
  targetsFor,
  vatRateOf,
} from './invoice-targets';
import { PendingReceiptsService } from './pending-receipts.service';
import { isDirect } from './direct-payments';
import { withChargesNote } from './bank-charges';
import { deliveryMissing } from '../shipments/export-containers';
import {
  describe as describePrecheck,
  nafezaOpen,
  notifyOwners,
  openCustodyRequests,
  precheck,
  rejectedRows,
  waitingApproval,
} from './invoice-precheck';

const ZERO = new Prisma.Decimal(0);
const CURRENCIES: Currency[] = ['EGP', 'USD'];

/** The statement line a receipt prints as (from the office's current statements). */
const RECEIPT_LINE: Record<ReceiptKind, (no: string) => string> = {
  PAYMENT_RECEIPT: (no) => `PAYMENT RECEIPT NO-${no}`,
  PAYMENT: (no) => `PAYMENT NO ${no}`,
  VAT: (no) => `VAT NO-${no}`,
};

export function defaultLine(
  item: Pick<CustodyItem, 'receiptNo' | 'receiptKind' | 'description'> & {
    expenseType: { name: string };
  },
  /** paid through the agencies' representative: the item's name and its receipt */
  byRep = false,
) {
  if (item.receiptNo && byRep)
    // the number kept left to right beside the Arabic name (5590-26, not 26-5590)
    return `${item.expenseType.name} \u2066${item.receiptNo}\u2069`;
  if (item.receiptNo)
    return RECEIPT_LINE[item.receiptKind ?? 'PAYMENT_RECEIPT'](item.receiptNo);
  return item.description ?? item.expenseType.name;
}

export interface DraftLine {
  /** CARD: a receipt paid with the visa card; CARD_FEE: its commission; PERMIT: نسخة السماح */
  source:
    | 'ITEM'
    | 'EXTRA'
    | 'CARD'
    | 'CARD_FEE'
    | 'PERMIT'
    /** a transport supplier's بياتات (the client's accountant may change the price) */
    | 'T_DEMURRAGE'
    /** a receipt on a transport supplier's invoice (its price as paid) */
    | 'T_ITEM';
  id: number;
  description: string;
  defaultDescription?: string;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  amount: Prisma.Decimal;
  actualAmount?: Prisma.Decimal;
  excluded: boolean;
  overridden: boolean;
  custodyNo?: string;
  /** the bank's charges inside the amount (a transfer's, on the client) */
  charges?: Prisma.Decimal;
  expenseType?: string;
  /** a customs offer from the clearer's list */
  offer?: boolean;
  /** what the client accountant may change: the unit price, or the count and the price */
  priceEditable: 'UNIT' | 'BOTH' | null;
  /** the invoice it goes on, the system's default, and the ones it may go on */
  target: InvoiceType;
  defaultTarget: InvoiceType;
  targets: InvoiceType[];
}

/** One of our own price lines on the statement: CLEARANCE (first container, the others), TRUCKING. */
export interface PricingLine {
  key: 'CLEARANCE_BASE' | 'CLEARANCE_EXTRA' | 'TRUCKING';
  description: string;
  note: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
  amount: Prisma.Decimal;
  overridden: boolean;
  suggested: { quantity: number; unitPrice: Prisma.Decimal };
  target: InvoiceType;
  /** the quote does not price CLEARANCE (company settings): it must be typed */
  needsPrice?: boolean;
}

/** A line as written on an issued invoice. */
interface IssueLine {
  description: string;
  quantity: Prisma.Decimal;
  unitPrice: Prisma.Decimal;
  total: Prisma.Decimal;
  custodyItemId?: number | null;
  revenue: 'CLEARANCE' | 'TRUCKING' | null;
}

/** What one invoice will carry when the invoices are issued. */
export interface InvoicePreview {
  type: InvoiceType;
  lines: number;
  subtotal: Prisma.Decimal;
  vatRate: Prisma.Decimal;
  vat: Prisma.Decimal;
  total: Prisma.Decimal;
}

/** The invoices of the statement in one currency: the lines grouped on their invoice. */
export function previewInvoices(
  system: BillingSystem,
  direction: Direction,
  currency: Currency,
  lines: DraftLine[],
  pricing: PricingLine[],
): InvoicePreview[] {
  return targetsFor(system, currency).flatMap((type) => {
    const amounts = [
      ...pricing.filter((p) => p.target === type && p.amount.gt(0)),
      ...lines.filter((l) => !l.excluded && l.target === type),
    ].map((l) => l.amount);
    if (!amounts.length) return [];
    const subtotal = amounts.reduce((t, a) => t.plus(a), ZERO);
    const vatRate = vatRateOf(type, direction);
    const vat = subtotal.times(vatRate).dividedBy(100).toDecimalPlaces(2);
    return [
      {
        type,
        lines: amounts.length,
        subtotal,
        vatRate,
        vat,
        total: subtotal.plus(vat),
      },
    ];
  });
}

const SHIPMENT_HEADER = {
  id: true,
  fileNo: true,
  direction: true,
  mode: true,
  loadType: true,
  customsRegime: true,
  containersCount: true,
  hblNumber: true,
  mblNumber: true,
  // a second house bill delivered: on the invoices beside the main one
  extraBills: {
    where: { kind: 'HBL' },
    orderBy: { seq: 'asc' },
    select: { number: true },
  },
  vesselName: true,
  commodity: true,
  consignee: true,
  certificateNo: true,
  releaseDate: true,
  totalWeight: true,
  clientId: true,
  client: { select: { id: true, name: true, specialCase: true } },
  // the CLEARANCE quotation is the factory's own
  factory: {
    select: {
      id: true,
      name: true,
      taxNumber: true,
      address: true,
      quoteFinalBase: true,
      quoteTemporaryBase: true,
      billingSystem: true,
      issuingCompanyId: true,
      quoteImportExtraContainer: true,
      quoteExportBase: true,
      quoteExportExtraContainer: true,
    },
  },
  loadingPort: { select: { name: true } },
  dischargePort: { select: { name: true } },
  freeZone: { select: { name: true } },
  containers: {
    select: { containerNo: true, type: true },
    orderBy: { seq: 'asc' },
  },
} satisfies Prisma.ShipmentSelect;

type HeaderShipment = Prisma.ShipmentGetPayload<{
  select: typeof SHIPMENT_HEADER;
}>;

const INVOICE_INCLUDE = {
  lines: { orderBy: { lineNo: 'asc' } },
  createdBy: { select: { id: true, email: true } },
  voidedBy: { select: { id: true, email: true } },
} satisfies Prisma.InvoiceInclude;

/**
 * The shipment account (spec section 14): the actual expenses are the custody
 * items; the client statement is built from them (drop / re-word / re-price / add
 * lines), and "finish" freezes it into STATEMENT (EGP, USD) and CLEARANCE invoices.
 */
@Injectable()
export class ShipmentAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly ledger: LedgerService,
  ) {}

  // ───── reading ─────

  /**
   * The client accountant works on their own clients' shipments only: the shipment behind
   * a shipment, a statement line, an extra line, an invoice, a transport claim or a
   * collection, checked against them (anyone else passes).
   */
  async assertOwn(
    actor: AuthUser,
    of:
      | { shipmentId: number }
      | { itemId: number }
      | { extraLineId: number }
      | { invoiceId: number }
      | { claimId: number }
      | { collectionId: number },
    /** a change to the account: who keeps only the special clients' does those alone */
    manage = false,
  ) {
    const keepsAll = can(actor, 'finance.statement.manage');
    if (actor.clientIds === null && seesSpecial(actor) && (keepsAll || !manage))
      return;
    const db = this.prisma;
    const shipment = { select: { clientId: true } } as const;
    const clientId =
      'shipmentId' in of
        ? (
            await db.shipment.findUnique({
              where: { id: of.shipmentId },
              ...shipment,
            })
          )?.clientId
        : 'itemId' in of
          ? await db.custodyItem
              .findUnique({
                where: { id: of.itemId },
                select: {
                  custody: { select: { shipment } },
                  settlement: { select: { shipment } },
                },
              })
              .then((i) => (i?.custody ?? i?.settlement)?.shipment.clientId)
          : 'extraLineId' in of
            ? (
                await db.statementExtraLine.findUnique({
                  where: { id: of.extraLineId },
                  select: { shipment },
                })
              )?.shipment.clientId
            : 'invoiceId' in of
              ? (
                  await db.invoice.findUnique({
                    where: { id: of.invoiceId },
                    select: { shipment },
                  })
                )?.shipment.clientId
              : 'claimId' in of
                ? (
                    await db.transportClaim.findUnique({
                      where: { id: of.claimId },
                      select: { shipment },
                    })
                  )?.shipment.clientId
                : (
                    await db.collection.findUnique({
                      where: { id: of.collectionId },
                      select: { clientId: true },
                    })
                  )?.clientId;
    // a special-case client's (حالة خاصة): as if it were not there
    if (clientId !== undefined)
      await assertSeesClientMoney(db, actor, clientId);
    if (clientId !== undefined && manage && !keepsAll) {
      const c = await db.client.findUnique({
        where: { id: clientId },
        select: { specialCase: true },
      });
      if (!c?.specialCase)
        throw new ForbiddenException('لك حسابات عملاء الحالة الخاصة فقط');
    }
    // not found: the endpoint itself says so
    if (clientId !== undefined && !ownsClient(actor, clientId))
      throw new ForbiddenException('هذا الحساب لعميل ليس من عملائك');
  }

  async list(
    q: AccountsQueryDto,
    clientIds: number[] | null = null,
    hideSpecial = false,
  ) {
    const openAccount: Prisma.ShipmentWhereInput = {
      OR: [{ account: null }, { account: { status: 'OPEN' } }],
    };
    const and: Prisma.ShipmentWhereInput[] = [];
    if (hideSpecial) and.push({ client: { specialCase: false } });
    // the client accountant: their own clients only
    if (clientIds) and.push({ clientId: { in: clientIds } });
    if (q.status === 'OPEN') and.push(openAccount);
    if (q.phase === 'OPERATING') and.push(openAccount, phaseWhere(false));
    if (q.phase === 'RELEASED') and.push(openAccount, phaseWhere(true));
    if (q.settlement === 'CLOSED')
      and.push({ clearerSettlement: { status: 'SAVED' } });
    if (q.settlement === 'NOT_CLOSED')
      and.push({
        OR: [
          { clearerSettlement: null },
          { clearerSettlement: { status: { not: 'SAVED' } } },
        ],
      });
    if (q.taxSerial === 'MISSING')
      and.push({
        invoices: {
          some: { voidedAt: null, vatRate: { gt: 0 }, taxSerial: null },
        },
      });
    const phaseStatus =
      q.phase === 'ISSUED' || q.phase === 'FINISHED' ? q.phase : undefined;
    const accountStatus =
      q.status === 'FINISHED' || q.status === 'ISSUED' ? q.status : phaseStatus;
    const where: Prisma.ShipmentWhereInput = {
      clientId: q.clientId,
      clearerId: q.clearerId,
      direction: q.direction,
      mode: q.mode,
      ...(q.from || q.to
        ? {
            createdAt: {
              ...(q.from ? { gte: q.from } : {}),
              ...(q.to ? { lt: new Date(q.to.getTime() + 86400000) } : {}),
            },
          }
        : {}),
      ...(q.accountantId
        ? { client: { accountantEmployeeId: q.accountantId } }
        : {}),
      ...(accountStatus || q.paymentStatus
        ? {
            account: {
              ...(accountStatus ? { status: accountStatus } : {}),
              ...(q.paymentStatus ? { paymentStatus: q.paymentStatus } : {}),
            },
          }
        : {}),
      ...(and.length ? { AND: and } : {}),
    };
    // the shipment's numbers, names or invoices as typed; nothing found: the near spellings
    let approximate = false;
    if (q.search?.trim()) {
      const exact = await shipmentSearch(this.prisma, q.search, 'exact', {
        invoices: true,
      });
      where.AND = [...and, exact];
      // (only when the typed text itself matches no shipment, whatever the other filters)
      const scope = clientIds ? { clientId: { in: clientIds } } : {};
      if (
        !(await this.prisma.shipment.count({ where: { AND: [scope, exact] } }))
      ) {
        where.AND = [
          ...and,
          await shipmentSearch(this.prisma, q.search, 'near', {
            invoices: true,
          }),
        ];
        approximate = true;
      }
    }
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.shipment.findMany({
        where,
        select: {
          id: true,
          fileNo: true,
          direction: true,
          mode: true,
          certificateNo: true,
          mblNumber: true,
          hblNumber: true,
          currentStage: true,
          createdAt: true,
          clearer: { select: { id: true, fullName: true } },
          clearerSettlement: {
            select: { settlementNo: true, status: true, approvalStatus: true },
          },
          client: {
            select: {
              id: true,
              name: true,
              accountantEmployee: { select: { id: true, fullName: true } },
            },
          },
          account: true,
          custodies: {
            select: { status: true, currency: true, spentAmount: true },
          },
          invoices: {
            where: { voidedAt: null },
            select: {
              type: true,
              currency: true,
              total: true,
              invoiceNo: true,
              approvalStatus: true,
            },
          },
          collections: {
            where: { depositStatus: 'DEPOSITED' },
            select: { currency: true, amount: true },
          },
          // a receipt taken off its settlement, or cancelled, is not spent on the shipment
          cardPayments: {
            where: { voidedAt: null, approvalStatus: { not: 'CANCELLED' } },
            select: { amount: true, commission: true },
          },
          permitCopies: {
            where: { approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] } },
            select: { amount: true, tip: true },
          },
        },
        orderBy: { id: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.shipment.count({ where }),
    ]);
    const items = rows.map((s) => ({
      id: s.id,
      fileNo: s.fileNo,
      direction: s.direction,
      mode: s.mode,
      certificateNo: s.certificateNo,
      mblNumber: s.mblNumber,
      hblNumber: s.hblNumber,
      createdAt: s.createdAt,
      stage: stageLabel(shipmentKind(s.direction, s.mode), s.currentStage),
      released:
        s.currentStage === finalStage(shipmentKind(s.direction, s.mode)),
      clearer: s.clearer,
      settlement: s.clearerSettlement
        ? s.clearerSettlement.status === 'SAVED'
          ? 'CLOSED'
          : 'DRAFT'
        : s.account?.noSettlement
          ? 'NONE_NEEDED'
          : settlementOpen(s.direction, s.mode, s.currentStage) ||
              s.custodies.length > 0
            ? 'OPEN'
            : 'NOT_YET',
      client: s.client,
      status: s.account?.status ?? 'OPEN',
      paymentStatus: s.account?.paymentStatus ?? 'UNPAID',
      openCustodies: s.custodies.filter((c) => c.status === 'OPEN').length,
      invoices: s.invoices,
      totals: CURRENCIES.map((currency) => ({
        currency,
        actual: s.custodies
          .filter((c) => c.currency === currency)
          .reduce((t, c) => t.plus(c.spentAmount), ZERO)
          .plus(
            currency === 'EGP'
              ? s.cardPayments
                  .reduce((t, c) => t.plus(c.amount).plus(c.commission), ZERO)
                  .plus(
                    s.permitCopies.reduce(
                      (t, c) => t.plus(c.amount).plus(c.tip),
                      ZERO,
                    ),
                  )
              : ZERO,
          ),
        billed: s.invoices
          .filter((i) => i.currency === currency)
          .reduce((t, i) => t.plus(i.total), ZERO),
        collected: s.collections
          .filter((c) => c.currency === currency)
          .reduce((t, c) => t.plus(c.amount), ZERO),
      })),
    }));
    return {
      items,
      total,
      page: q.page,
      pageSize: q.pageSize,
      ...(approximate && total ? { approximate } : {}),
    };
  }

  async get(shipmentId: number) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id: shipmentId },
      select: SHIPMENT_HEADER,
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    const [account, draft, custodies, invoices, collections, fee] =
      await Promise.all([
        this.prisma.shipmentAccount.findUnique({ where: { shipmentId } }),
        this.draft(this.prisma, shipmentId),
        this.prisma.custody.findMany({
          where: { shipmentId },
          select: {
            id: true,
            custodyNo: true,
            status: true,
            currency: true,
            amount: true,
            spentAmount: true,
            holderType: true,
            approvalStatus: true,
            // the customs duties' card: its day, account and single-window number
            issueDate: true,
            cancelledAt: true,
            sourceAccount: { select: { name: true } },
            items: {
              select: { receiptNo: true, notBillable: true },
              take: 1,
              orderBy: { lineNo: 'asc' },
            },
            // «مصاريف أخرى على الشحنة»: what each was for, to whom, and how it went
            purpose: { select: { name: true } },
            beneficiary: { select: { name: true } },
            rep: { select: { name: true } },
            agent: { select: { fullName: true } },
            transferRef: true,
            paymentMethod: true,
            bankCharges: true,
            chargesOnClient: true,
            notes: true,
          },
          orderBy: { id: 'asc' },
        }),
        this.prisma.invoice.findMany({
          where: { shipmentId },
          include: INVOICE_INCLUDE,
          orderBy: { id: 'desc' },
        }),
        this.prisma.collection.findMany({
          where: { shipmentId, depositStatus: 'DEPOSITED' },
          include: {
            account: { select: { id: true, name: true, type: true } },
            createdBy: { select: { id: true, email: true } },
          },
          orderBy: { id: 'desc' },
        }),
        this.prisma.clearerSettlement.findUnique({
          where: { shipmentId },
          select: {
            id: true,
            settlementNo: true,
            status: true,
            fee: true,
            cashTotal: true,
            cardTotal: true,
            custodyTotal: true,
            difference: true,
            approvalStatus: true,
            clearer: { select: { fullName: true } },
          },
        }),
      ]);
    const live = invoices.filter((i) => !i.voidedAt);
    const clearance = this.clearanceQuote(shipment);
    // the changes asked for and made on its invoices, newest first
    const adjustments = await this.prisma.invoiceAdjustment.findMany({
      where: { invoice: { shipmentId } },
      include: {
        invoice: { select: { id: true, invoiceNo: true, type: true } },
        requestedBy: {
          select: { email: true, employee: { select: { fullName: true } } },
        },
        decidedBy: {
          select: { email: true, employee: { select: { fullName: true } } },
        },
      },
      orderBy: { id: 'desc' },
    });
    return {
      shipment: this.header(shipment),
      account: account ?? {
        shipmentId,
        status: 'OPEN',
        paymentStatus: 'UNPAID',
        version: 0,
        reopenCount: 0,
        finishedAt: null,
        notes: null,
      },
      custodies,
      openCustodies: custodies
        .filter((c) => c.status === 'OPEN')
        .map((c) => c.custodyNo),
      draft,
      clearanceQuote: clearance,
      // the factory's invoices carry VAT (10% CLEARANCE, 14% TRUCKING) or not
      // none on an export shipment, whatever the factory's system
      withVat:
        shipment.factory.billingSystem !== 'NON_TAX' &&
        shipment.direction !== 'EXPORT',
      billingSystem: shipment.factory.billingSystem,
      // the company the invoices go out in the name of (chosen again when issuing)
      issuingCompanyId:
        shipment.factory.issuingCompanyId ??
        (await defaultIssuerId(this.prisma)),
      // off: the CLEARANCE amount is typed at issuing, the quote only suggests it
      quoteClearance: await quoteClearanceOn(this.prisma),
      trucking: await this.truckingSummary(shipmentId),
      // the containers whose trip dates are missing: the issuing warns (they close with it)
      tripsMissingDates: await tripsMissingDates(this.prisma, shipmentId),
      // the original receipts not received yet: the issuing stops (the CEO may confirm)
      pendingReceipts: (
        await new PendingReceiptsService(this.prisma, this.audit).rows(
          this.prisma,
          { shipmentId },
        )
      ).map((r) => ({ what: r.what, receiptNo: r.receiptNo })),
      // invoices before the shipment is released: the issuing asks to confirm
      release: await this.releaseState(shipmentId),
      // تصفية العهدة: open by itself from the permit (import) or registration (export)
      opening: await this.openingState(shipmentId),
      invoices,
      adjustments,
      collections,
      settlement: fee,
      totals: CURRENCIES.map((currency) => {
        const billed = live
          .filter((i) => i.currency === currency)
          .reduce((t, i) => t.plus(i.total), ZERO);
        const collected = collections
          .filter((c) => c.currency === currency)
          .reduce((t, c) => t.plus(c.amount), ZERO);
        return {
          currency,
          actual: draft[currency].actualTotal,
          statement: draft[currency].total,
          billed,
          collected,
          outstanding: billed.minus(collected),
        };
      }),
    };
  }

  /** Whether the clearer's custody settlement is open, since when, and his name. */
  private async openingState(shipmentId: number) {
    const s = await this.prisma.shipment.findUniqueOrThrow({
      where: { id: shipmentId },
      select: {
        direction: true,
        mode: true,
        currentStage: true,
        stageHistory: true,
        createdAt: true,
        clearer: { select: { id: true, fullName: true } },
        _count: { select: { custodies: true, cardPayments: true } },
      },
    });
    const since =
      settlementOpenedAt(
        s.direction,
        s.mode,
        s.currentStage,
        s.stageHistory,
        s.createdAt,
      ) ??
      // a custody or a visa receipt before the permit opens it too
      (s._count.custodies || s._count.cardPayments ? s.createdAt : null);
    return { open: since !== null, since, clearer: s.clearer };
  }

  /** The shipment's stage, and whether it reached its last one (released). */
  private async releaseState(shipmentId: number) {
    const s = await this.prisma.shipment.findUniqueOrThrow({
      where: { id: shipmentId },
      select: { direction: true, mode: true, currentStage: true },
    });
    const kind = shipmentKind(s.direction, s.mode);
    return {
      stage: stageLabel(kind, s.currentStage),
      finalStage: stageLabel(kind, finalStage(kind)),
      released: s.currentStage === finalStage(kind),
    };
  }

  /** What the TRUCKING invoice will carry: the suggested price on the suppliers' invoices. */
  private async truckingSummary(shipmentId: number) {
    const d = await truckingDraft(this.prisma, shipmentId);
    return {
      cost: d.cost,
      claims: d.claims,
      suggested: d.suggested,
      atFactory: d.trips.filter((t) => t.atFactory).length,
    };
  }

  /** One invoice, with the shipment header it prints with and its approval trail. */
  /**
   * The serial the client accountant uploads a VAT invoice with to the tax portal: once in
   * the system, and set or changed even after the invoice is approved (no new approval).
   */
  async setTaxSerial(actor: AuthUser, id: number, serial: string | null) {
    const value = serial?.trim() || null;
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.invoice.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('الفاتورة غير موجودة');
      if (before.voidedAt)
        throw new BadRequestException('تم إلغاء هذه الفاتورة');
      if (!before.vatRate.greaterThan(0))
        throw new BadRequestException('السيريال للفواتير الخاضعة للضريبة فقط');
      if (value) {
        const taken = await tx.invoice.findFirst({
          where: {
            id: { not: id },
            taxSerial: { equals: value, mode: 'insensitive' },
          },
          select: { invoiceNo: true },
        });
        if (taken)
          throw new BadRequestException(
            `السيريال ${value} مسجّل على فاتورة ${taken.invoiceNo}`,
          );
      }
      const after = await tx.invoice.update({
        where: { id },
        data: { taxSerial: value },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'invoice',
          entityId: id,
          before: { taxSerial: before.taxSerial },
          after: { taxSerial: after.taxSerial },
        },
        tx,
      );
    });
    return this.invoice(id);
  }

  /**
   * A supplementary STATEMENT taken off: the day it was issued by the general auditor, the
   * accounts manager, the client accountant or financial relations, after that day by
   * financial relations only. The transfer billed on it is cancelled and its money comes
   * back to the account it left, on today's journal. Kept in the record with who took it
   * off; never one issued with the invoices, nor a collected one.
   */
  async removeSupplementary(actor: AuthUser, id: number) {
    const shipmentId = await this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id },
        include: { shipment: { select: { clientId: true } } },
      });
      if (!invoice) throw new NotFoundException('الفاتورة غير موجودة');
      if (invoice.supplement === null)
        throw new BadRequestException(
          'تُمسح الفاتورة الاستكمالية فقط، والفواتير الأساسية تُعدَّل ولا تُمسح',
        );
      if (invoice.voidedAt)
        throw new BadRequestException('هذه الفاتورة ممسوحة بالفعل');
      const account = await clientAccount(tx, invoice.shipment.clientId);
      const paid = account[invoice.currency].lines.find(
        (l) => l.invoiceId === id,
      );
      if (paid?.covered.gt(0))
        throw new BadRequestException(
          'حُصِّل على هذه الفاتورة، ولا يُمسح ما حُصِّل عليه',
        );
      const cairoDay = (d: Date) =>
        new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(
          d,
        );
      const sameDay =
        cairoDay(invoice.createdAt) === todayCairo().toISOString().slice(0, 10);
      if (!sameDay && !can(actor, 'finance.collections.manage'))
        throw new ForbiddenException(
          'مرّ يوم إصدار هذه الفاتورة الاستكمالية: مسحها لمدير العلاقات المالية فقط',
        );
      const who = await tx.user.findUniqueOrThrow({
        where: { id: actor.id },
        select: { email: true, employee: { select: { fullName: true } } },
      });
      // the transfers on it are cancelled, their money back where it left (dated today:
      // a closed day's journal stays as it was)
      const cancelled = await this.cancelTransfers(tx, actor, id);
      await tx.invoice.update({
        where: { id },
        data: {
          voidedAt: new Date(),
          voidedById: actor.id,
          notes:
            `مسحها ${who.employee?.fullName ?? who.email}` +
            (cancelled.length
              ? `، وأُلغي التحويل ${cancelled.join('، ')} واسترد مبلغه`
              : ''),
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'invoice',
          entityId: id,
          before: invoice,
        },
        tx,
      );
      await this.recomputePayment(tx, invoice.shipmentId);
      return invoice.shipmentId;
    });
    return this.get(shipmentId);
  }

  /** The transfers to a shipping line billed on an invoice, cancelled: their money comes back. */
  private async cancelTransfers(tx: Tx, actor: AuthUser, invoiceId: number) {
    const lines = await tx.invoiceLine.findMany({
      where: { invoiceId, custodyItemId: { not: null } },
      select: { custodyItemId: true },
    });
    const custodies = await tx.custody.findMany({
      where: {
        directTransfer: true,
        holderType: 'BANK_TRANSFER',
        cancelledAt: null,
        items: { some: { id: { in: lines.map((l) => l.custodyItemId!) } } },
      },
    });
    const day = todayCairo();
    for (const c of custodies) {
      await tx.custodyItem.deleteMany({ where: { custodyId: c.id } });
      const after = await tx.custody.update({
        where: { id: c.id },
        data: {
          spentAmount: ZERO,
          returnedAmount: c.amount,
          settlementDate: day,
          settledById: actor.id,
          cancelledAt: new Date(),
          cancelledById: actor.id,
          cancelReason: 'أُلغي مع مسح الفاتورة الاستكمالية',
        },
      });
      // the transfer back into the account it left
      await this.ledger.post(tx, {
        accountId: after.sourceAccountId,
        date: day,
        source: 'CUSTODY',
        documentId: after.id,
        actorId: actor.id,
        direction: 'IN',
        amount: after.amount,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CANCEL',
          entity: 'custody',
          entityId: c.id,
          before: c,
          after,
        },
        tx,
      );
    }
    return custodies.map((c) => c.custodyNo);
  }

  /** A shipment's invoices through their whole approval and not voided, oldest first. */
  approvedInvoices(shipmentId: number) {
    return this.prisma.invoice.findMany({
      where: { shipmentId, approvalStatus: 'APPROVED', voidedAt: null },
      orderBy: [{ invoiceDate: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        type: true,
        invoiceNo: true,
        invoiceDate: true,
        currency: true,
        total: true,
        vatRate: true,
        taxSerial: true,
        etaStatus: true,
        supplement: true,
        // its credit and debit notes valid on the tax portal: their PDF beside it
        adjustments: {
          where: { etaStatus: 'VALID' },
          select: { id: true, etaNo: true, deltaSubtotal: true },
          orderBy: { id: 'asc' },
        },
      },
    });
  }

  async invoice(id: number) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        ...INVOICE_INCLUDE,
        issuingCompany: true,
        reviewedBy: { select: { id: true, email: true } },
        managerBy: { select: { id: true, email: true } },
        approvedBy: { select: { id: true, email: true } },
        rejectedBy: { select: { id: true, email: true } },
      },
    });
    if (!invoice) throw new NotFoundException('الفاتورة غير موجودة');
    const [shipment, people] = await Promise.all([
      this.prisma.shipment.findUniqueOrThrow({
        where: { id: invoice.shipmentId },
        select: SHIPMENT_HEADER,
      }),
      this.prisma.user.findMany({
        where: {
          id: {
            in: [
              invoice.createdById,
              invoice.reviewedById,
              invoice.approvedById,
            ].filter((x): x is number => x !== null),
          },
        },
        select: {
          id: true,
          email: true,
          signatureName: true,
          employee: { select: { fullName: true } },
        },
      }),
    ]);
    // the three boxes at the foot: who issued, reviewed and approved it, with their
    // signature name (written in Ruqaa when printed); empty until the step is done
    const signer = (userId: number | null, at: Date | null) => {
      const u = people.find((p) => p.id === userId);
      if (!u) return null;
      const name = u.employee?.fullName ?? u.email.split('@')[0];
      // the signature is the name in Ruqaa: the one set for it, else the employee's
      return { name, signature: u.signatureName ?? name, at };
    };
    // valid on the tax portal: its page there, and the QR code printed on the invoice
    const etaUrl =
      invoice.etaStatus === 'VALID' && invoice.etaUuid && invoice.etaLongId
        ? etaPublicUrl(invoice.etaUuid, invoice.etaLongId)
        : null;
    return {
      ...invoice,
      etaUrl,
      etaQr: etaUrl
        ? await QRCode.toDataURL(etaUrl, { margin: 1, width: 240 })
        : null,
      shipment: this.header(shipment),
      signers: {
        issued: signer(invoice.createdById, invoice.createdAt),
        reviewed: signer(invoice.reviewedById, invoice.reviewedAt),
        approved: signer(invoice.approvedById, invoice.approvedAt),
      },
    };
  }

  /**
   * The client statement as it stands: settled custody items with their overrides, the
   * receipts paid with the visa card (each with its commission), the permit copies, the
   * transport suppliers' lines, then the extra lines; each on its invoice (the factory's
   * billing system's default, or as the client accountant chose). Our own price lines
   * (CLEARANCE, TRUCKING) come apart. The lines not billed to the client (إكراميات, a
   * copy's tip) are left out.
   */
  async draft(db: Tx | PrismaService, shipmentId: number) {
    const [
      shipment,
      account,
      items,
      extras,
      cards,
      copies,
      tips,
      claims,
      exclusions,
      settings,
      quoted,
      truck,
    ] = await Promise.all([
      db.shipment.findUniqueOrThrow({
        where: { id: shipmentId },
        select: SHIPMENT_HEADER,
      }),
      db.shipmentAccount.findUnique({ where: { shipmentId } }),
      // the settled custodies' lines (agent, bank transfer) and the clearer's settlement's (cash)
      db.custodyItem
        .findMany({
          where: {
            notBillable: false,
            OR: [
              { custody: { shipmentId, status: 'SETTLED' } },
              { settlement: { shipmentId, status: 'SAVED' } },
            ],
          },
          include: {
            statementOverride: true,
            expenseType: { select: { name: true } },
            settlementItem: { select: { kind: true } },
            custody: {
              select: {
                custodyNo: true,
                currency: true,
                repId: true,
                // a direct payment's bank charges, in its line when on the client
                holderType: true,
                bankCharges: true,
                chargesOnClient: true,
              },
            },
            settlement: { select: { settlementNo: true } },
          },
          orderBy: [
            { settlementId: 'asc' },
            { custodyId: 'asc' },
            { lineNo: 'asc' },
          ],
        })
        .then((rows) =>
          rows.map((i) => ({
            ...i,
            fromSettlement: !i.custody,
            // a settlement is in EGP
            custody: i.custody ?? {
              custodyNo: i.settlement!.settlementNo,
              currency: 'EGP',
              repId: null,
              holderType: 'CLEARER' as const,
              bankCharges: ZERO,
              chargesOnClient: false,
            },
          })),
        ),
      db.statementExtraLine.findMany({
        where: { shipmentId },
        orderBy: { id: 'asc' },
      }),
      db.cardPayment.findMany({
        where: {
          shipmentId,
          voidedAt: null,
          approvalStatus: { not: 'CANCELLED' },
        },
        include: { expenseType: { select: { name: true } } },
        orderBy: [{ paymentDate: 'asc' }, { id: 'asc' }],
      }),
      db.permitCopy.findMany({
        where: {
          shipmentId,
          approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
        },
        orderBy: [{ copyDate: 'asc' }, { id: 'asc' }],
      }),
      // not on the statement, but spent all the same
      db.custodyItem.findMany({
        where: {
          notBillable: true,
          OR: [
            { custody: { shipmentId, status: 'SETTLED' } },
            { settlement: { shipmentId, status: 'SAVED' } },
          ],
        },
        select: { amount: true, custody: { select: { currency: true } } },
      }),
      // the transport suppliers' بياتات and receipts
      db.transportClaim.findMany({
        where: {
          shipmentId,
          approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] },
        },
        include: {
          items: {
            orderBy: { lineNo: 'asc' },
            include: { item: { select: { name: true } } },
          },
        },
        orderBy: { id: 'asc' },
      }),
      // the lines the client accountant took off the client's account
      db.statementExclusion.findMany({
        where: { shipmentId },
        select: { source: true, refId: true },
      }),
      // the invoice chosen for a line, and a transport line's count × price
      db.statementLineSetting.findMany({ where: { shipmentId } }),
      quoteClearanceOn(db),
      truckingDraft(db, shipmentId),
    ]);
    const system = shipment.factory.billingSystem;
    const off = new Set(exclusions.map((e) => `${e.source}:${e.refId}`));
    const isOff = (source: string, id: number) => off.has(`${source}:${id}`);
    const settingOf = (source: string, id: number) =>
      settings.find((s) => s.source === source && s.refId === id);
    /** the line's invoice (as chosen, else the system's default) and the ones it may go on */
    const placed = (
      source: string,
      id: number,
      currency: Currency,
      kind: LineKind,
      chosen?: InvoiceType | null,
    ) => ({
      target: resolveTarget(
        system,
        currency,
        kind,
        chosen ?? settingOf(source, id)?.target,
      ),
      defaultTarget: defaultTarget(system, currency, kind),
      targets: targetsFor(system, currency),
    });
    const unitOf = (amount: Prisma.Decimal, quantity: Prisma.Decimal.Value) =>
      new Prisma.Decimal(quantity).isZero()
        ? amount
        : amount.dividedBy(quantity).toDecimalPlaces(2);

    const claimLines = (currency: Currency): DraftLine[] =>
      currency !== 'EGP'
        ? []
        : claims.flatMap((c) => [
            ...(c.demurrage.gt(0)
              ? [
                  (() => {
                    // the بياتات as billed: the count × price set on the statement, else as paid
                    const s = settingOf('T_DEMURRAGE', c.id);
                    const billed = c.demurrageBilled ?? c.demurrage;
                    const quantity =
                      s?.quantity ?? new Prisma.Decimal(c.demurrageCount || 1);
                    const unitPrice = s?.unitPrice ?? unitOf(billed, quantity);
                    const amount = s?.unitPrice
                      ? unitPrice.times(quantity).toDecimalPlaces(2)
                      : billed;
                    return {
                      source: 'T_DEMURRAGE' as const,
                      id: c.id,
                      description: 'بياتات',
                      quantity,
                      unitPrice,
                      amount,
                      actualAmount: c.demurrage,
                      excluded: isOff('T_DEMURRAGE', c.id),
                      overridden: !!s?.unitPrice || c.demurrageBilled !== null,
                      expenseType: 'بياتات',
                      priceEditable: 'BOTH' as const,
                      ...placed('T_DEMURRAGE', c.id, 'EGP', 'DEMURRAGE'),
                    };
                  })(),
                ]
              : []),
            ...c.items
              .filter((i) => !i.notBillable)
              .map((i) => {
                const s = settingOf('T_ITEM', i.id);
                const quantity = s?.quantity ?? new Prisma.Decimal(i.quantity);
                const unitPrice = s?.unitPrice ?? i.unitPrice;
                return {
                  source: 'T_ITEM' as const,
                  id: i.id,
                  description: i.receiptNo
                    ? RECEIPT_LINE.PAYMENT_RECEIPT(i.receiptNo)
                    : i.item.name,
                  quantity,
                  unitPrice,
                  amount: s?.unitPrice
                    ? unitPrice.times(quantity).toDecimalPlaces(2)
                    : i.amount,
                  actualAmount: i.amount,
                  excluded: isOff('T_ITEM', i.id),
                  overridden: !!s?.unitPrice,
                  expenseType: `نقل · ${i.item.name}`,
                  priceEditable: 'BOTH' as const,
                  ...placed(
                    'T_ITEM',
                    i.id,
                    'EGP',
                    i.receiptNo ? 'RECEIPT' : 'TRANSPORT_NO_RECEIPT',
                  ),
                };
              }),
          ]);
    const tipsIn = (currency: Currency) =>
      tips
        .filter((t) => (t.custody?.currency ?? 'EGP') === currency)
        .reduce((s, t) => s.plus(t.amount), ZERO)
        .plus(
          currency === 'EGP'
            ? copies
                .reduce((s, c) => s.plus(c.tip), ZERO)
                .plus(claims.reduce((s, c) => s.plus(c.tipsTotal), ZERO))
            : ZERO,
        );
    const one = new Prisma.Decimal(1);
    // نسخة السماح: the copy only (its tip is ours), in EGP
    const copyLines = (currency: Currency): DraftLine[] =>
      currency !== 'EGP'
        ? []
        : // إكراميات الصرف have no copy: their tips are ours, off the statement
          copies
            .filter((c) => c.kind === 'COPY')
            .map((c) => ({
              source: 'PERMIT' as const,
              id: c.id,
              description: c.reference
                ? RECEIPT_LINE.PAYMENT_RECEIPT(c.reference)
                : 'TEMPORARY ADMISSION COPY',
              quantity: one,
              unitPrice: c.amount,
              amount: c.amount,
              actualAmount: c.amount,
              excluded: isOff('PERMIT', c.id),
              overridden: false,
              expenseType: 'نسخة سماح',
              priceEditable: null,
              ...placed('PERMIT', c.id, 'EGP', 'RECEIPT'),
            }));
    // the card pays in EGP
    const cardLines = (currency: Currency): DraftLine[] =>
      currency !== 'EGP'
        ? []
        : cards.flatMap((c) => [
            {
              source: 'CARD' as const,
              id: c.id,
              description: c.reference
                ? RECEIPT_LINE.PAYMENT_RECEIPT(c.reference)
                : c.expenseType.name.toUpperCase(),
              quantity: one,
              unitPrice: c.amount,
              amount: c.amount,
              actualAmount: c.amount,
              excluded: isOff('CARD', c.id),
              overridden: false,
              expenseType: c.expenseType.name,
              priceEditable: null,
              ...placed('CARD', c.id, 'EGP', 'RECEIPT'),
            },
            ...(c.commission.gt(0)
              ? [
                  {
                    source: 'CARD_FEE' as const,
                    id: c.id,
                    description: 'VISA COMMISSION',
                    quantity: one,
                    unitPrice: c.commission,
                    amount: c.commission,
                    actualAmount: c.commission,
                    excluded: isOff('CARD_FEE', c.id),
                    overridden: false,
                    expenseType: `عمولة فيزا · ${c.expenseType.name}`,
                    priceEditable: null,
                    ...placed('CARD_FEE', c.id, 'EGP', 'RECEIPT'),
                  },
                ]
              : []),
          ]);
    // a special-case client's (حالة خاصة): its transport is its own, never billed by us
    const pricing = this.pricing(
      shipment,
      account,
      quoted,
      system,
      truck.suggested,
    ).filter((p) => !(shipment.client.specialCase && p.key === 'TRUCKING'));
    const result = {} as Record<
      Currency,
      {
        lines: DraftLine[];
        /** our own price lines (EGP): CLEARANCE, TRUCKING */
        pricing: PricingLine[];
        /** the expense lines billed back (our price lines apart) */
        total: Prisma.Decimal;
        pricingTotal: Prisma.Decimal;
        actualTotal: Prisma.Decimal;
        tips: Prisma.Decimal;
        /** what each invoice will carry */
        invoices: InvoicePreview[];
      }
    >;
    for (const currency of CURRENCIES) {
      const lines: DraftLine[] = [
        ...items
          .filter((i) => i.custody.currency === currency)
          .map((i) => {
            const o = i.statementOverride;
            const fallback = defaultLine(i, !!i.custody.repId);
            const amount = o?.amount ?? i.amount;
            const quantity = new Prisma.Decimal(i.quantity || 1);
            // a transfer or an agent's receipt is billed on the STATEMENT; the clearer's
            // lines by their receipt: an offer or a line without a number goes elsewhere
            const kind: LineKind =
              !i.fromSettlement ||
              (i.receiptNo && i.settlementItem?.kind !== 'OFFER')
                ? 'RECEIPT'
                : 'NO_RECEIPT';
            return {
              source: 'ITEM' as const,
              id: i.id,
              description: o?.description ?? fallback,
              defaultDescription: fallback,
              quantity,
              unitPrice: unitOf(amount, quantity),
              amount,
              actualAmount: i.amount,
              excluded: o?.excluded ?? false,
              overridden:
                !!o &&
                (o.excluded || o.description !== null || o.amount !== null),
              custodyNo: i.custody.custodyNo,
              // a transfer's bank charges billed with its receipt: in the amount, shown apart
              charges:
                !o?.amount &&
                isDirect(i.custody.holderType) &&
                i.custody.chargesOnClient &&
                i.custody.bankCharges.gt(0)
                  ? i.custody.bankCharges
                  : undefined,
              expenseType: i.expenseType.name,
              offer: i.settlementItem?.kind === 'OFFER',
              priceEditable: 'UNIT' as const,
              ...placed('ITEM', i.id, currency, kind),
            };
          }),
        ...cardLines(currency),
        ...copyLines(currency),
        ...claimLines(currency),
        ...extras
          .filter((e) => e.currency === currency)
          .map((e) => ({
            source: 'EXTRA' as const,
            id: e.id,
            description: e.description,
            quantity: e.quantity,
            unitPrice: unitOf(e.amount, e.quantity),
            amount: e.amount,
            excluded: false,
            overridden: false,
            priceEditable: null,
            ...placed('EXTRA', e.id, currency, 'RECEIPT', e.target),
          })),
      ];
      const mine = currency === 'EGP' ? pricing : [];
      result[currency] = {
        lines,
        pricing: mine,
        total: lines
          .filter((l) => !l.excluded)
          .reduce((t, l) => t.plus(l.amount), ZERO),
        pricingTotal: mine.reduce((t, p) => t.plus(p.amount), ZERO),
        actualTotal: items
          .filter((i) => i.custody.currency === currency)
          .reduce((t, i) => t.plus(i.amount), ZERO)
          .plus(cardLines(currency).reduce((t, l) => t.plus(l.amount), ZERO))
          .plus(copyLines(currency).reduce((t, l) => t.plus(l.amount), ZERO))
          .plus(
            claimLines(currency).reduce(
              (t, l) => t.plus(l.actualAmount ?? l.amount),
              ZERO,
            ),
          )
          .plus(tipsIn(currency)),
        /** إكراميات and copy tips: spent, not billed */
        tips: tipsIn(currency),
        invoices: previewInvoices(
          system,
          shipment.direction,
          currency,
          lines,
          mine,
        ),
      };
    }
    return result;
  }

  /**
   * Our own price lines on the statement: CLEARANCE for the first container and for the
   * others (the factory's quote), TRUCKING as the containers × the price (the suppliers'
   * invoices + 15%); the client accountant may set each count and price.
   */
  private pricing(
    shipment: HeaderShipment,
    account: ShipmentAccount | null,
    quoted: boolean,
    system: BillingSystem,
    truckingTotal: Prisma.Decimal,
  ): PricingLine[] {
    const q = this.clearanceQuote(shipment);
    const line = (
      key: PricingLine['key'],
      note: string,
      quantity: number,
      unitPrice: Prisma.Decimal,
      overridden: boolean,
      suggested: { quantity: number; unitPrice: Prisma.Decimal },
    ): PricingLine => ({
      key,
      description: key === 'TRUCKING' ? 'TRUCKING' : 'CLEARANCE',
      note,
      quantity,
      unitPrice,
      amount: unitPrice.times(quantity).toDecimalPlaces(2),
      overridden,
      suggested,
      target: pricingTarget(
        system,
        key === 'TRUCKING' ? 'TRUCKING' : 'CLEARANCE',
      ),
    });
    const out: PricingLine[] = [];
    const basePrice = account?.clearanceBasePrice ?? null;
    out.push({
      ...line(
        'CLEARANCE_BASE',
        q.containers > 1 ? 'الحاوية الأولى' : '',
        1,
        basePrice ?? new Prisma.Decimal(q.base),
        basePrice !== null,
        { quantity: 1, unitPrice: new Prisma.Decimal(q.base) },
      ),
      // the quote does not price it (company settings): typed on the statement
      needsPrice: !quoted && basePrice === null,
    });
    const extraCount = account?.clearanceExtraCount ?? q.containers - 1;
    const extraPrice =
      account?.clearanceExtraPrice ?? new Prisma.Decimal(q.extra);
    if (extraCount > 0 || account?.clearanceExtraCount != null)
      out.push(
        line(
          'CLEARANCE_EXTRA',
          'حاويات إضافية',
          extraCount,
          extraPrice,
          account?.clearanceExtraCount != null ||
            account?.clearanceExtraPrice != null,
          {
            quantity: q.containers - 1,
            unitPrice: new Prisma.Decimal(q.extra),
          },
        ),
      );
    const trucking = this.truckingSuggested(shipment, truckingTotal);
    if (account?.truckingPrice != null) {
      out.push(
        line(
          'TRUCKING',
          '',
          account.truckingCount ?? 1,
          account.truckingPrice,
          true,
          trucking,
        ),
      );
    } else {
      // none on the suppliers' invoices yet: shown at 0, the client accountant may price it
      out.push(
        line(
          'TRUCKING',
          '',
          trucking.quantity,
          trucking.unitPrice,
          false,
          trucking,
        ),
      );
    }
    return out;
  }

  /** The TRUCKING price suggested: the containers × an equal share, else 1 × the total. */
  private truckingSuggested(shipment: HeaderShipment, total: Prisma.Decimal) {
    const count = Math.max(shipment.containers.length, 1);
    const share = total.dividedBy(count).toDecimalPlaces(2);
    return share.times(count).equals(total)
      ? { quantity: count, unitPrice: share }
      : { quantity: 1, unitPrice: total };
  }

  // ───── editing the client statement (while the account is open) ─────

  async setOverride(
    actor: AuthUser,
    itemId: number,
    dto: StatementOverrideDto,
  ) {
    const shipmentId = await this.prisma.$transaction(async (tx) => {
      const found = await tx.custodyItem.findUnique({
        where: { id: itemId },
        include: { custody: true, settlement: true },
      });
      if (!found) throw new NotFoundException('البند غير موجود');
      const item = {
        ...found,
        custody: {
          shipmentId: (found.custody ?? found.settlement)!.shipmentId,
        },
      };
      await this.assertOpen(tx, item.custody.shipmentId);
      const before = await tx.statementOverride.findUnique({
        where: { custodyItemId: itemId },
      });
      const data = {
        excluded: dto.excluded ?? before?.excluded ?? false,
        description:
          dto.description === undefined
            ? (before?.description ?? null)
            : dto.description || null,
        amount:
          dto.amount === undefined
            ? (before?.amount ?? null)
            : dto.amount === null
              ? null
              : decimal(dto.amount),
      };
      const after = await tx.statementOverride.upsert({
        where: { custodyItemId: itemId },
        update: { ...data, updatedById: actor.id },
        create: { custodyItemId: itemId, ...data, updatedById: actor.id },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'statement_override',
          entityId: itemId,
          before,
          after,
        },
        tx,
      );
      return item.custody.shipmentId;
    });
    return this.get(shipmentId);
  }

  /**
   * A visa receipt or its commission, a permit copy, a transport receipt or بياتات taken
   * off the client's account (or put back) by the client accountant, while it is open.
   */
  async setExclusion(
    actor: AuthUser,
    shipmentId: number,
    dto: StatementExclusionDto,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await this.assertOpen(tx, shipmentId);
      // the line must be one of this shipment's
      const ref = { id: dto.id, shipmentId };
      const found =
        dto.source === 'CARD' || dto.source === 'CARD_FEE'
          ? await tx.cardPayment.findFirst({
              where: { ...ref, voidedAt: null },
            })
          : dto.source === 'PERMIT'
            ? await tx.permitCopy.findFirst({ where: ref })
            : dto.source === 'T_DEMURRAGE'
              ? await tx.transportClaim.findFirst({ where: ref })
              : await tx.transportClaimItem.findFirst({
                  where: { id: dto.id, claim: { shipmentId } },
                });
      if (!found) throw new NotFoundException('البند غير موجود على هذه الشحنة');
      const key = { source_refId: { source: dto.source, refId: dto.id } };
      const before = await tx.statementExclusion.findUnique({ where: key });
      if (dto.excluded && !before)
        await tx.statementExclusion.create({
          data: {
            shipmentId,
            source: dto.source,
            refId: dto.id,
            createdById: actor.id,
          },
        });
      if (!dto.excluded && before)
        await tx.statementExclusion.delete({ where: key });
      if (dto.excluded !== !!before)
        await this.audit.log(
          {
            userId: actor.id,
            action: 'UPDATE',
            entity: 'statement_exclusion',
            entityId: dto.id,
            before: { source: dto.source, excluded: !!before },
            after: { source: dto.source, excluded: dto.excluded },
          },
          tx,
        );
    });
    return this.get(shipmentId);
  }

  async addExtra(actor: AuthUser, shipmentId: number, dto: ExtraLineDto) {
    await this.prisma.$transaction(async (tx) => {
      await this.assertOpen(tx, shipmentId);
      const quantity = new Prisma.Decimal(dto.quantity ?? 1);
      const amount =
        dto.unitPrice !== undefined
          ? decimal(dto.unitPrice).times(quantity).toDecimalPlaces(2)
          : dto.amount !== undefined
            ? decimal(dto.amount)
            : null;
      if (!amount?.greaterThan(0))
        throw new BadRequestException('أدخل سعر البند');
      const target = dto.target ?? 'STATEMENT';
      await this.assertTarget(tx, shipmentId, dto.currency, target);
      const line = await tx.statementExtraLine.create({
        data: {
          shipmentId,
          currency: dto.currency,
          description: dto.description,
          quantity,
          amount,
          target,
          createdById: actor.id,
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'statement_extra_line',
          entityId: line.id,
          after: line,
        },
        tx,
      );
    });
    return this.get(shipmentId);
  }

  /** A line's invoice must be one of the factory's billing system (EGP lines: any of them). */
  private async assertTarget(
    tx: Tx,
    shipmentId: number,
    currency: Currency,
    target: InvoiceType,
  ) {
    const { factory } = await tx.shipment.findUniqueOrThrow({
      where: { id: shipmentId },
      select: { factory: { select: { billingSystem: true } } },
    });
    if (!targetsFor(factory.billingSystem, currency).includes(target))
      throw new BadRequestException(
        currency !== 'EGP'
          ? 'البنود بغير الجنيه على الـ STATEMENT فقط'
          : `${INVOICE_LABEL[target]} ليست من فواتير هذا المصنع (${BILLING_SYSTEM_LABEL[factory.billingSystem]})`,
      );
  }

  /**
   * The invoice a statement line goes on, and a transport line's count × price as billed;
   * null puts it back (the system's default, the supplier's invoice).
   */
  async setLine(actor: AuthUser, shipmentId: number, dto: StatementLineDto) {
    await this.prisma.$transaction(async (tx) => {
      await this.assertOpen(tx, shipmentId);
      const pricedHere =
        dto.source === 'T_ITEM' || dto.source === 'T_DEMURRAGE';
      if (
        !pricedHere &&
        dto.source !== 'EXTRA' &&
        (dto.quantity != null || dto.unitPrice != null)
      )
        throw new BadRequestException('لا يُعدَّل العدد والسعر لهذا البند هنا');

      if (dto.source === 'EXTRA') {
        const before = await tx.statementExtraLine.findFirst({
          where: { id: dto.id, shipmentId },
        });
        if (!before) throw new NotFoundException('البند غير موجود');
        const target =
          dto.target === undefined
            ? before.target
            : (dto.target ?? 'STATEMENT');
        await this.assertTarget(tx, shipmentId, before.currency, target);
        const quantity =
          dto.quantity != null
            ? new Prisma.Decimal(dto.quantity)
            : before.quantity;
        const amount =
          dto.unitPrice != null
            ? decimal(dto.unitPrice).times(quantity).toDecimalPlaces(2)
            : dto.quantity != null
              ? before.amount
                  .dividedBy(before.quantity)
                  .times(quantity)
                  .toDecimalPlaces(2)
              : before.amount;
        if (!amount.greaterThan(0))
          throw new BadRequestException('يجب أن يكون المبلغ أكبر من صفر');
        const after = await tx.statementExtraLine.update({
          where: { id: dto.id },
          data: { target, quantity, amount },
        });
        await this.audit.log(
          {
            userId: actor.id,
            action: 'UPDATE',
            entity: 'statement_extra_line',
            entityId: dto.id,
            before,
            after,
          },
          tx,
        );
        return;
      }

      // the line must be one of this shipment's
      const ref = { id: dto.id, shipmentId };
      let currency: Currency = 'EGP';
      if (dto.source === 'ITEM') {
        const item = await tx.custodyItem.findFirst({
          where: {
            id: dto.id,
            OR: [{ custody: { shipmentId } }, { settlement: { shipmentId } }],
          },
          select: { custody: { select: { currency: true } } },
        });
        if (!item)
          throw new NotFoundException('البند غير موجود على هذه الشحنة');
        currency = item.custody?.currency ?? 'EGP';
      } else {
        const found =
          dto.source === 'CARD' || dto.source === 'CARD_FEE'
            ? await tx.cardPayment.findFirst({
                where: { ...ref, voidedAt: null },
              })
            : dto.source === 'PERMIT'
              ? await tx.permitCopy.findFirst({ where: ref })
              : dto.source === 'T_DEMURRAGE'
                ? await tx.transportClaim.findFirst({ where: ref })
                : await tx.transportClaimItem.findFirst({
                    where: { id: dto.id, claim: { shipmentId } },
                  });
        if (!found)
          throw new NotFoundException('البند غير موجود على هذه الشحنة');
      }
      if (dto.target)
        await this.assertTarget(tx, shipmentId, currency, dto.target);
      const key = { source_refId: { source: dto.source, refId: dto.id } };
      const before = await tx.statementLineSetting.findUnique({ where: key });
      const data = {
        target:
          dto.target === undefined ? (before?.target ?? null) : dto.target,
        quantity:
          dto.quantity === undefined
            ? (before?.quantity ?? null)
            : dto.quantity === null
              ? null
              : new Prisma.Decimal(dto.quantity),
        unitPrice:
          dto.unitPrice === undefined
            ? (before?.unitPrice ?? null)
            : dto.unitPrice === null
              ? null
              : decimal(dto.unitPrice),
      };
      // a count alone keeps the price per unit as it was
      if (data.quantity && !data.unitPrice)
        throw new BadRequestException('أدخل السعر مع العدد');
      const empty = !data.target && !data.quantity && !data.unitPrice;
      if (empty) {
        if (before) await tx.statementLineSetting.delete({ where: key });
      } else {
        await tx.statementLineSetting.upsert({
          where: key,
          update: { ...data, updatedById: actor.id },
          create: {
            shipmentId,
            source: dto.source,
            refId: dto.id,
            ...data,
            updatedById: actor.id,
          },
        });
      }
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'statement_line_setting',
          entityId: dto.id,
          before: { source: dto.source, ...before },
          after: { source: dto.source, ...data },
        },
        tx,
      );
    });
    return this.get(shipmentId);
  }

  /** The CLEARANCE and TRUCKING lines' counts and prices; null: back to the quote / suggestion. */
  async setPricing(
    actor: AuthUser,
    shipmentId: number,
    dto: StatementPricingDto,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await this.assertOpen(tx, shipmentId);
      const before = await tx.shipmentAccount.upsert({
        where: { shipmentId },
        update: {},
        create: { shipmentId },
      });
      const money = (v: number | null | undefined) =>
        v === undefined ? undefined : v === null ? null : decimal(v);
      const data = {
        clearanceBasePrice: money(dto.clearanceBasePrice),
        clearanceExtraCount: dto.clearanceExtraCount,
        clearanceExtraPrice: money(dto.clearanceExtraPrice),
        truckingCount: dto.truckingCount,
        truckingPrice: money(dto.truckingPrice),
      };
      const after = await tx.shipmentAccount.update({
        where: { shipmentId },
        data,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'shipment_account',
          entityId: shipmentId,
          before,
          after,
        },
        tx,
      );
    });
    return this.get(shipmentId);
  }

  async removeExtra(actor: AuthUser, id: number) {
    const shipmentId = await this.prisma.$transaction(async (tx) => {
      const line = await tx.statementExtraLine.findUnique({ where: { id } });
      if (!line) throw new NotFoundException('البند غير موجود');
      await this.assertOpen(tx, line.shipmentId);
      await tx.statementExtraLine.delete({ where: { id } });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'statement_extra_line',
          entityId: id,
          before: line,
        },
        tx,
      );
      return line.shipmentId;
    });
    return this.get(shipmentId);
  }

  // ───── finish / reopen ─────

  /** «مراجعة قبل الإصدار»: what stops the invoices or asks to be confirmed, and who solves it. */
  async precheck(shipmentId: number) {
    const account = await this.prisma.shipmentAccount.findUnique({
      where: { shipmentId },
      select: { noSettlement: true },
    });
    const found = await precheck(this.prisma, this.audit, shipmentId, {
      noSettlement: account?.noSettlement ?? false,
    });
    return describePrecheck(this.prisma, shipmentId, found);
  }

  /** «نبّه»: tells each one who can solve a problem what is theirs (once an hour). */
  async notifyPrecheck(actor: AuthUser, shipmentId: number, keys?: string[]) {
    const account = await this.prisma.shipmentAccount.findUnique({
      where: { shipmentId },
      select: { noSettlement: true },
    });
    const found = await precheck(this.prisma, this.audit, shipmentId, {
      noSettlement: account?.noSettlement ?? false,
    });
    const [shipment, me] = await Promise.all([
      this.prisma.shipment.findUniqueOrThrow({
        where: { id: shipmentId },
        select: { fileNo: true },
      }),
      this.prisma.user.findUniqueOrThrow({
        where: { id: actor.id },
        select: { email: true, employee: { select: { fullName: true } } },
      }),
    ]);
    await notifyOwners(this.prisma, found, keys, {
      shipmentId,
      fileNo: shipment.fileNo,
      actorId: actor.id,
      actorName: me.employee?.fullName ?? me.email,
    });
    return describePrecheck(this.prisma, shipmentId, found);
  }

  /**
   * "إنهاء": refused while a custody is open; warns (409) when the certificate number
   * is missing unless confirmed. Freezes the statement into STATEMENT invoices (one
   * per currency with lines) and issues the CLEARANCE invoice from the client quote.
   */
  async finish(actor: AuthUser, shipmentId: number, dto: FinishDto) {
    await this.prisma.$transaction(async (tx) => {
      const account = await this.lockAccount(tx, shipmentId);
      this.checkVersion(account, dto.version);
      if (account.status !== 'OPEN')
        throw new BadRequestException(
          account.status === 'ISSUED'
            ? 'تم إصدار الفواتير بالفعل وهي بانتظار الاعتماد'
            : 'حساب الشحنة منتهٍ بالفعل',
        );
      // an export: its packages and containers (or weight and MAWB) complete first
      const missingContainers = await deliveryMissing(
        tx,
        await tx.shipment.findUniqueOrThrow({
          where: { id: shipmentId },
          select: { id: true, direction: true, mode: true, loadType: true },
        }),
      );
      if (missingContainers.length)
        throw new BadRequestException(
          `لا تصدر فواتير الشحنة قبل اكتمال بيانات الشحنة: ${missingContainers.join('، ')}`,
        );
      const open = await tx.custody.findMany({
        where: { shipmentId, status: 'OPEN' },
        select: { custodyNo: true },
      });
      if (open.length) {
        throw new BadRequestException(
          `توجد عهد لم تُصفَّ بعد: ${open.map((c) => c.custodyNo).join('، ')}`,
        );
      }
      // the original receipts first: none billed while awaited (the CEO may go on, confirming)
      const awaited = await new PendingReceiptsService(
        this.prisma,
        this.audit,
      ).rows(tx, { shipmentId });
      if (awaited.length) {
        const list = awaited
          .map((r) => (r.receiptNo ? `${r.what} (${r.receiptNo})` : r.what))
          .join('، ');
        if (!actor.role.isSystem)
          throw new BadRequestException(
            `لا تصدر فواتير الشحنة وعليها إيصالات أصلية لم تُستلم بعد: ${list}. استلمها من «الحركات المعلقة» أولاً`,
          );
        if (!dto.confirmPendingReceipts)
          throw new ConflictException(
            `على الشحنة إيصالات أصلية لم تُستلم بعد: ${list}. أكّد لإصدار الفواتير رغم ذلك`,
          );
        await this.audit.log(
          {
            userId: actor.id,
            action: 'UPDATE',
            entity: 'shipment_account',
            entityId: shipmentId,
            after: {
              issuedWithPendingReceipts: awaited.map((r) => ({
                what: r.what,
                receiptNo: r.receiptNo,
              })),
            },
          },
          tx,
        );
      }
      // a special-case client's (حالة خاصة): no settlement, no transport invoice; issued by
      // who keeps its accounts, approved at once
      const special = await isSpecialShipment(tx, shipmentId);
      if (special) {
        if (!seesSpecial(actor))
          throw new NotFoundException('حساب الشحنة غير موجود');
        if (!account.noSettlement)
          await tx.shipmentAccount.update({
            where: { shipmentId },
            data: { noSettlement: true },
          });
      }
      // the clearer's settlement first, or «no settlement» (no clearer expenses on it)
      const settlement = await tx.clearerSettlement.findUnique({
        where: { shipmentId },
        select: { status: true },
      });
      if (settlement?.status === 'DRAFT')
        throw new BadRequestException(
          'توجد تصفية من المستخلص بانتظار المراجعة: احفظها أولاً',
        );
      if (!settlement && !special) {
        if (dto.noSettlement)
          await tx.shipmentAccount.update({
            where: { shipmentId },
            data: { noSettlement: true },
          });
        else if (!account.noSettlement)
          throw new BadRequestException(
            'لم تُصفَّ الشحنة بعد: صفّها أولاً، أو حدّد «بدون تصفية» إذا لم تكن عليها مصاريف مستخلص',
          );
      }
      // a rejected operation on the shipment is corrected or cancelled before it is billed
      const rejected = (await rejectedRows(tx, shipmentId)).map((r) => r.ref);
      if (rejected.length)
        throw new BadRequestException(
          `معاملات مرفوضة على الشحنة تحتاج تصحيحاً أو إلغاءً قبل إصدار الفواتير: ${rejected.join('، ')}`,
        );
      // not approved yet: their amounts could still change, so they are approved first
      const waiting = await waitingApproval(tx, shipmentId);
      if (waiting.length)
        throw new BadRequestException(
          `معاملات على الشحنة لم تُعتمد بعد: ${waiting.map((w) => w.what).join('، ')}. تُصدر الفواتير بعد مراجعتها واعتمادها`,
        );
      // custodies asked for and not paid yet: paid after the invoices, they need a supplement
      const requests = await openCustodyRequests(tx, shipmentId);
      if (requests.length && !dto.confirmOpenRequests)
        throw new ConflictException(
          requests.length === 1
            ? 'على الشحنة طلب عهدة لم يُصرف بعد. أكّد لإصدار الفواتير رغم ذلك'
            : `على الشحنة ${requests.length} طلبات عهدة لم تُصرف بعد. أكّد لإصدار الفواتير رغم ذلك`,
        );
      // a sea import's Nafeza work not finished
      const nafeza = await nafezaOpen(tx, shipmentId);
      if ((nafeza.holds.length || nafeza.docs.length) && !dto.confirmNafeza)
        throw new ConflictException(
          `النافذة لم تكتمل: ${[
            ...nafeza.holds.map((h) => `عائق «${h.name}»`),
            ...(nafeza.docs.length
              ? [`مستندات لم تُرفع: ${nafeza.docs.join('، ')}`]
              : []),
          ].join('، ')}. أكّد لإصدار الفواتير رغم ذلك`,
        );
      // the required papers are on the shipment before it is billed
      const missing = await missingDocuments(tx, shipmentId);
      if (missing.length) {
        throw new BadRequestException(
          `مستندات إجبارية ناقصة على الشحنة: ${missing.map((m) => m.name).join('، ')}`,
        );
      }
      const shipment = await tx.shipment.findUniqueOrThrow({
        where: { id: shipmentId },
        select: SHIPMENT_HEADER,
      });
      if (!shipment.certificateNo && !dto.confirmNoCertificate) {
        throw new ConflictException(
          'رقم الشهادة غير مسجّل، وسيأخذ الـ STATEMENT رقم الملف. أكّد للمتابعة',
        );
      }
      // billed before it is released: a warning, the accountant may go on
      const stage = await tx.shipment.findUniqueOrThrow({
        where: { id: shipmentId },
        select: { direction: true, mode: true, currentStage: true },
      });
      const kind = shipmentKind(stage.direction, stage.mode);
      if (stage.currentStage !== finalStage(kind) && !dto.confirmEarlyStage) {
        throw new ConflictException(
          `ما زالت الشحنة في مرحلة «${stageLabel(kind, stage.currentStage)}» ولم تصل إلى «${stageLabel(kind, finalStage(kind))}». أكّد لإصدار الفواتير`,
        );
      }
      const invoiceDate = businessDate(dto.invoiceDate, 'تاريخ الفاتورة');
      const common = {
        shipmentId,
        invoiceDate,
        valueDate: dto.valueDate ?? invoiceDate,
        customerRef: dto.customerRef ?? null,
        createdById: actor.id,
      };

      await this.issueAll(tx, shipment, common, dto, special);

      // trip dates still missing: they close with the invoices, so who records them is told
      const missingTrips = special
        ? []
        : await tripsMissingDates(tx, shipmentId);
      if (missingTrips.length) {
        const ops = await tx.shipment.findUniqueOrThrow({
          where: { id: shipmentId },
          select: {
            operationEmployee: {
              select: {
                users: {
                  where: { deletedAt: null, isActive: true },
                  select: { id: true },
                },
              },
            },
          },
        });
        await alertUsers(
          tx,
          ops.operationEmployee.users.map((u) => u.id),
          {
            kind: 'TRIP_DATES_MISSING',
            key: `TRIP_DATES_MISSING:${shipmentId}:${account.version}`,
            title: `تواريخ نقلات ناقصة: ${shipment.fileNo}`,
            body: `صدرت فواتير الشحنة وتواريخ النقل ناقصة للحاويات: ${missingTrips.join('، ')}. لا تُسجَّل بعد الآن إلا بإعادة فتح حساب الشحنة`,
            link: `/shipments/${shipmentId}`,
            shipmentId,
            exceptUserId: actor.id,
          },
        );
      }

      // issued: the general auditor reviews, then the accounts manager finishes it. A
      // special-case client's: who approves them (finance.special.approve) waits for, unless
      // they issued it themselves: approved and finished at once
      const selfApproved = special && can(actor, 'finance.special.approve');
      await tx.shipmentAccount.update({
        where: { shipmentId },
        data: selfApproved
          ? {
              status: 'FINISHED',
              finishedAt: new Date(),
              finishedById: actor.id,
              version: { increment: 1 },
            }
          : { status: 'ISSUED', version: { increment: 1 } },
      });
      if (selfApproved) {
        await tx.invoice.updateMany({
          where: {
            shipmentId,
            voidedAt: null,
            approvalStatus: 'PENDING',
            type: { not: 'EXTRA' },
          },
          data: {
            approvalStatus: 'APPROVED',
            approvedById: actor.id,
            approvedAt: new Date(),
          },
        });
        await recomputeClientPayments(tx, shipment.client.id);
      }
      await this.recomputePayment(tx, shipmentId);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'ISSUE_INVOICES',
          entity: 'shipment_account',
          entityId: shipmentId,
          before: account,
        },
        tx,
      );
    });
    return this.get(shipmentId);
  }

  /**
   * Reopens a finished account: the accountant while nothing is paid, the financial
   * relations manager once anything is. The invoices are voided (kept in the record);
   * the next finish reissues them with the same numbers.
   */
  async reopen(actor: AuthUser, shipmentId: number, dto: ReopenDto) {
    await this.prisma.$transaction(async (tx) => {
      const account = await this.lockAccount(tx, shipmentId);
      this.checkVersion(account, dto.version);
      if (account.status !== 'FINISHED')
        throw new BadRequestException('حساب الشحنة مفتوح بالفعل');
      const allowed =
        can(actor, 'finance.invoices.edit') ||
        (account.paymentStatus === 'UNPAID'
          ? can(actor, 'finance.statement.manage')
          : can(actor, 'finance.collections.manage'));
      if (!allowed) {
        throw new ForbiddenException(
          account.paymentStatus === 'UNPAID'
            ? 'إعادة فتح الحساب للمحاسب'
            : 'على الشحنة تحصيل، وإعادة فتحها لمدير العلاقات المالية فقط',
        );
      }
      // an invoice on the tax portal is cancelled there first (or corrected by a note):
      // voided here only, it would stay valid on the portal
      // a فاتورة إضافية is the shipment's beside its account: it stays
      const sent = await tx.invoice.findMany({
        where: {
          shipmentId,
          voidedAt: null,
          type: { not: 'EXTRA' },
          etaStatus: { in: ['SUBMITTED', 'VALID'] },
        },
        select: { invoiceNo: true, taxSerial: true, etaUuid: true },
      });
      if (sent.length)
        throw new BadRequestException(
          `الفاتورة ${sent.map((i) => shownInvoiceNo(i)).join('، ')} مرسلة لمنظومة الفاتورة الإلكترونية: ألغها من المنظومة أولاً، أو صحّح بنودها بتعديل الفاتورة (إشعار دائن/مدين)`,
        );
      await tx.invoice.updateMany({
        where: { shipmentId, voidedAt: null, type: { not: 'EXTRA' } },
        data: {
          voidedAt: new Date(),
          voidedById: actor.id,
          notes: `أُلغيت بإعادة فتح الحساب: ${dto.reason}`,
        },
      });
      await tx.shipmentAccount.update({
        where: { shipmentId },
        data: {
          status: 'OPEN',
          reopenCount: { increment: 1 },
          version: { increment: 1 },
        },
      });
      await this.recomputePayment(tx, shipmentId);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'REOPEN',
          entity: 'shipment_account',
          entityId: shipmentId,
          before: account,
          after: { reason: dto.reason },
        },
        tx,
      );
    });
    return this.get(shipmentId);
  }

  /** The payment status of the shipment, and of the client's others: one running account. */
  async recomputePayment(tx: Tx, shipmentId: number) {
    const account = await tx.shipmentAccount.upsert({
      where: { shipmentId },
      update: {},
      create: { shipmentId },
      select: { shipment: { select: { clientId: true } } },
    });
    await recomputeClientPayments(tx, account.shipment.clientId);
  }

  // ───── helpers ─────

  /** The CLEARANCE line from the factory's quote: base by direction and regime, + the extra container price for each FCL container after the first. */
  clearanceQuote(s: HeaderShipment) {
    const q = s.factory;
    const fcl = s.mode === 'SEA' && s.loadType === 'FCL';
    const containers = fcl ? Math.max(s.containersCount ?? 1, 1) : 1;
    const base =
      s.direction === 'EXPORT'
        ? q.quoteExportBase
        : s.customsRegime === 'TEMPORARY'
          ? q.quoteTemporaryBase
          : q.quoteFinalBase;
    const extra = fcl
      ? s.direction === 'EXPORT'
        ? q.quoteExportExtraContainer
        : q.quoteImportExtraContainer
      : ZERO;
    return {
      base,
      extra,
      containers,
      amount: new Prisma.Decimal(base).plus(
        new Prisma.Decimal(extra).times(containers - 1),
      ),
    };
  }

  /** What the printed header needs, in the order of the current invoices. */
  private header(s: HeaderShipment) {
    const count = (t: string) =>
      s.containers.filter((c) => c.type === t).length;
    return {
      id: s.id,
      fileNo: s.fileNo,
      direction: s.direction,
      mode: s.mode,
      customsRegime: s.customsRegime,
      client: {
        id: s.client.id,
        name: s.client.name,
        specialCase: s.client.specialCase,
      },
      // the invoice is issued in the factory's name; the account stays the client's
      factory: {
        id: s.factory.id,
        name: s.factory.name,
        taxNumber: s.factory.taxNumber,
        address: s.factory.address,
      },
      // a second house bill delivered: printed beside the main one
      hblNumber: [
        s.hblNumber ?? s.mblNumber,
        ...s.extraBills.map((b) => b.number),
      ]
        .filter(Boolean)
        .join(' / '),
      mblNumber: s.mblNumber,
      pod: s.dischargePort?.name ?? s.freeZone?.name ?? null,
      pol: s.loadingPort?.name ?? null,
      containerNumbers: s.containers.map((c) => c.containerNo).filter(Boolean),
      containers: {
        HQ40: count('HQ40'),
        HQ20: count('HQ20'),
        LCL: count('LCL'),
      },
      vessel: s.vesselName,
      commodity: s.commodity,
      consignee: s.consignee,
      certificateNo: s.certificateNo,
      releaseDate: s.releaseDate,
      weight: s.totalWeight,
    };
  }

  /** IMP / EXP + certificate (file number without one) -1, + -USD; kept on a reissue. */
  private async statementNo(tx: Tx, s: HeaderShipment, currency: Currency) {
    const previous = await tx.invoice.findFirst({
      where: {
        shipmentId: s.id,
        type: 'STATEMENT',
        currency,
        supplement: null,
      },
      orderBy: { id: 'desc' },
    });
    if (previous) return previous.invoiceNo;
    return statementNumber(s, currency, 1);
  }

  /**
   * The invoices from the statement, each line on the invoice it was placed on: STATEMENT
   * (EGP, USD), CLEARANCE 10% and TRUCKING 14% less the tax the client withholds, and the
   * بيان سعر without VAT (numbered with the file number); none without lines. Our own
   * price lines (CLEARANCE, TRUCKING) are marked as revenue, the rest are expenses billed
   * back.
   */
  private async issueAll(
    tx: Tx,
    shipment: HeaderShipment,
    common: {
      shipmentId: number;
      invoiceDate: Date;
      valueDate: Date;
      customerRef: string | null;
      createdById: number;
    },
    dto: FinishDto,
    special = false,
  ) {
    const draft = await this.draft(tx, shipment.id);
    const system = shipment.factory.billingSystem;
    const pricing = draft.EGP.pricing;
    // the company they go out in the name of: chosen now, else the factory's, else the first
    const issuingCompanyId =
      dto.issuingCompanyId ??
      shipment.factory.issuingCompanyId ??
      (await defaultIssuerId(tx));
    if (
      dto.issuingCompanyId !== undefined &&
      !(await tx.issuingCompany.count({ where: { id: dto.issuingCompanyId } }))
    )
      throw new BadRequestException('الشركة المُصدِرة غير موجودة');
    const priced = (
      p: PricingLine | undefined,
      revenue: 'CLEARANCE' | 'TRUCKING',
    ): IssueLine[] =>
      p && p.amount.gt(0)
        ? [
            {
              description: p.description,
              quantity: new Prisma.Decimal(p.quantity),
              unitPrice: p.unitPrice,
              total: p.amount,
              revenue,
            },
          ]
        : [];
    const quoted = await quoteClearanceOn(tx);
    const base = pricing.find((p) => p.key === 'CLEARANCE_BASE');
    let clearance: IssueLine[];
    if (!quoted && dto.clearanceAmount !== undefined) {
      // typed at issuing (the quote does not price it)
      const amount = decimal(dto.clearanceAmount);
      clearance = [
        {
          description: dto.clearanceDescription ?? 'CLEARANCE',
          quantity: new Prisma.Decimal(1),
          unitPrice: amount,
          total: amount,
          revenue: 'CLEARANCE',
        },
      ];
    } else {
      if (base?.needsPrice)
        throw new BadRequestException('أدخل مبلغ التخليص (CLEARANCE)');
      clearance = [
        ...priced(base, 'CLEARANCE'),
        ...priced(
          pricing.find((p) => p.key === 'CLEARANCE_EXTRA'),
          'CLEARANCE',
        ),
      ];
    }
    // lines added to the CLEARANCE invoice when issuing
    clearance.push(
      ...(dto.clearanceLines ?? []).map((l) => {
        const quantity = new Prisma.Decimal(l.quantity);
        const unitPrice = decimal(l.unitPrice);
        return {
          description: l.description,
          quantity,
          unitPrice,
          total: quantity.times(unitPrice).toDecimalPlaces(2),
          revenue: 'CLEARANCE' as const,
        };
      }),
    );
    // a special-case client's: its transport is the client's own, never billed by us
    const trucking: IssueLine[] = special
      ? []
      : dto.truckingAmount !== undefined
        ? priced(
            {
              ...pricing.find((p) => p.key === 'TRUCKING')!,
              description: 'TRUCKING',
              quantity: 1,
              unitPrice: decimal(dto.truckingAmount),
              amount: decimal(dto.truckingAmount),
            },
            'TRUCKING',
          )
        : priced(
            pricing.find((p) => p.key === 'TRUCKING'),
            'TRUCKING',
          );

    let truckingIssued = false;
    for (const currency of CURRENCIES) {
      for (const type of targetsFor(system, currency)) {
        const own: IssueLine[] =
          currency !== 'EGP'
            ? []
            : [
                ...(pricingTarget(system, 'TRUCKING') === type ? trucking : []),
                ...(pricingTarget(system, 'CLEARANCE') === type
                  ? clearance
                  : []),
              ];
        const lines: IssueLine[] = [
          ...own,
          ...draft[currency].lines
            .filter((l) => !l.excluded && l.target === type)
            .map((l) => ({
              description: withChargesNote(l.description, l.amount, l.charges),
              quantity: l.quantity,
              unitPrice: l.unitPrice,
              total: l.amount,
              custodyItemId: l.source === 'ITEM' ? l.id : null,
              revenue: null,
            })),
        ];
        if (!lines.length) continue;
        const subtotal = lines.reduce((t, l) => t.plus(l.total), ZERO);
        const vatRate = vatRateOf(type, shipment.direction);
        const vatAmount = subtotal
          .times(vatRate)
          .dividedBy(100)
          .toDecimalPlaces(2);
        const wht = type === 'TRUCKING' ? decimal(dto.truckingWht ?? 0) : ZERO;
        if (wht.greaterThan(subtotal.plus(vatAmount)))
          throw new BadRequestException('الـ W.H.T أكبر من فاتورة النقل');
        if (type === 'TRUCKING') truckingIssued = true;
        const { invoiceNo, cycle } =
          type === 'STATEMENT'
            ? {
                invoiceNo: await this.statementNo(tx, shipment, currency),
                cycle: 1,
              }
            : type === 'CLEARANCE'
              ? await this.clearanceNo(tx, shipment.id)
              : type === 'TRUCKING'
                ? await this.numbered(
                    tx,
                    shipment.id,
                    'TRUCKING',
                    'trucking_no',
                    'HT',
                  )
                : await this.priceStatementNo(tx, shipment);
        await tx.invoice.create({
          data: {
            ...common,
            type,
            currency,
            invoiceNo,
            cycle,
            issuingCompanyId,
            subtotal,
            vatRate,
            vatAmount,
            wht,
            total: subtotal.plus(vatAmount).minus(wht),
            lines: {
              create: lines.map((l, i) => ({
                lineNo: i + 1,
                description: l.description,
                quantity: l.quantity,
                unitPrice: l.unitPrice,
                total: l.total,
                custodyItemId: l.custodyItemId ?? null,
                revenue: l.revenue,
              })),
            },
          },
        });
      }
    }
    if (dto.truckingWht && !truckingIssued)
      throw new BadRequestException('لا توجد فاتورة نقل ليُخصم منها W.H.T');
  }

  /** The بيان سعر: the file number, kept on a reissue. */
  private async priceStatementNo(tx: Tx, s: HeaderShipment) {
    const previous = await tx.invoice.findFirst({
      where: { shipmentId: s.id, type: 'PRICE_STATEMENT' },
      orderBy: { id: 'desc' },
    });
    return { invoiceNo: previous?.invoiceNo ?? s.fileNo, cycle: 1 };
  }

  /** HL0001 … HL9999, then from HL0001 again with the next cycle; kept on a reissue. */
  private clearanceNo(tx: Tx, shipmentId: number) {
    return this.numbered(tx, shipmentId, 'CLEARANCE', 'clearance_no', 'HL');
  }

  /** The next number of its own series (kept on a reissue), 0001 … 9999 then again. */
  private async numbered(
    tx: Tx,
    shipmentId: number,
    type: 'CLEARANCE' | 'TRUCKING',
    key: string,
    prefix: string,
  ) {
    const previous = await tx.invoice.findFirst({
      where: { shipmentId, type },
      orderBy: { id: 'desc' },
    });
    if (previous)
      return { invoiceNo: previous.invoiceNo, cycle: previous.cycle };
    const [{ value }] = await tx.$queryRaw<{ value: number }[]>`
      INSERT INTO "sequences" ("key", "value") VALUES (${key}, 1)
      ON CONFLICT ("key") DO UPDATE SET "value" = "sequences"."value" + 1
      RETURNING "value"`;
    return {
      invoiceNo: `${prefix}${String(((value - 1) % 9999) + 1).padStart(4, '0')}`,
      cycle: Math.floor((value - 1) / 9999) + 1,
    };
  }

  private async lockAccount(
    tx: Tx,
    shipmentId: number,
  ): Promise<ShipmentAccount> {
    const exists = await tx.shipment.count({ where: { id: shipmentId } });
    if (!exists) throw new NotFoundException('الشحنة غير موجودة');
    await tx.shipmentAccount.upsert({
      where: { shipmentId },
      update: {},
      create: { shipmentId },
    });
    await tx.$queryRaw`SELECT 1 FROM "shipment_accounts" WHERE "shipment_id" = ${shipmentId} FOR UPDATE`;
    return tx.shipmentAccount.findUniqueOrThrow({ where: { shipmentId } });
  }

  private checkVersion(account: ShipmentAccount, version: number) {
    if (account.version !== version) {
      throw new ConflictException(
        'عدّل شخص آخر حساب الشحنة بعد أن فتحته، حدّث الصفحة وحاول مرة أخرى',
      );
    }
  }

  private async assertOpen(tx: Tx, shipmentId: number) {
    const account = await tx.shipmentAccount.findUnique({
      where: { shipmentId },
    });
    if (account?.status === 'FINISHED') {
      throw new BadRequestException(
        'حساب الشحنة منتهٍ، افتحه أولاً لتعدّل الكشف',
      );
    }
    if (account?.status === 'ISSUED') {
      throw new BadRequestException(
        'صدرت الفواتير وهي بانتظار الاعتماد: لا يمكن تعديل الكشف إلا إذا رُفضت',
      );
    }
  }
}
