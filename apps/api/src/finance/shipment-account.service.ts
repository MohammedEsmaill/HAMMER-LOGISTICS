import { idsLike, idsLikeCode, westernDigits } from '../common/arabic-search';
import {
  phaseWhere,
  settlementOpen,
  settlementOpenedAt,
} from './settlement-opening';
import { recomputeClientPayments } from './client-allocation';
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
  Currency,
  CustodyItem,
  Prisma,
  ReceiptKind,
  ShipmentAccount,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can, ownsClient } from '../auth/auth-user';
import { PrismaService, Tx } from '../prisma/prisma.service';
import {
  AccountsQueryDto,
  ExtraLineDto,
  FinishDto,
  ReopenDto,
  StatementExclusionDto,
  StatementOverrideDto,
} from './dto/shipment-account.dto';
import { businessDate, decimal } from './money';
import { TRUCKING_VAT_RATE, truckingDraft } from '../transport/trucking';

const ZERO = new Prisma.Decimal(0);
const VAT_RATE = new Prisma.Decimal(10);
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
  amount: Prisma.Decimal;
  actualAmount?: Prisma.Decimal;
  excluded: boolean;
  overridden: boolean;
  custodyNo?: string;
  expenseType?: string;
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
  vesselName: true,
  commodity: true,
  consignee: true,
  certificateNo: true,
  releaseDate: true,
  totalWeight: true,
  clientId: true,
  client: { select: { id: true, name: true } },
  // the CLEARANCE quotation is the factory's own
  factory: {
    select: {
      id: true,
      name: true,
      taxNumber: true,
      address: true,
      quoteFinalBase: true,
      quoteTemporaryBase: true,
      invoicesWithVat: true,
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
  ) {
    if (actor.clientIds === null) return;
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
    // not found: the endpoint itself says so
    if (clientId !== undefined && !ownsClient(actor, clientId))
      throw new ForbiddenException('هذا الحساب لعميل ليس من عملائك');
  }

  async list(q: AccountsQueryDto, clientIds: number[] | null = null) {
    const openAccount: Prisma.ShipmentWhereInput = {
      OR: [{ account: null }, { account: { status: 'OPEN' } }],
    };
    const and: Prisma.ShipmentWhereInput[] = [];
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
    if (q.search) {
      const term = westernDigits(q.search.trim());
      const code = term.toUpperCase().replace(/[\s-]/g, '');
      and.push({
        OR: [
          { fileNo: { contains: term.toUpperCase() } },
          // the file number and the bills, spaces and dashes left out on both sides
          {
            id: {
              in: await idsLikeCode(
                this.prisma,
                'shipments',
                ['file_no', 'hbl_number', 'mbl_number'],
                term,
              ),
            },
          },
          {
            id: {
              in: await idsLikeCode(
                this.prisma,
                'bill_numbers',
                ['number'],
                term,
                'shipment_id',
              ),
            },
          },
          { certificateNo: { contains: term, mode: 'insensitive' } },
          { mblNumber: { contains: term, mode: 'insensitive' } },
          { hblNumber: { contains: term, mode: 'insensitive' } },
          {
            billNumbers: {
              some: { number: { contains: code, mode: 'insensitive' } },
            },
          },
          {
            containers: {
              some: { containerNo: { contains: code, mode: 'insensitive' } },
            },
          },
          // the client and the clearer, the Arabic letter forms loose
          {
            clientId: {
              in: await idsLike(this.prisma, 'clients', ['name'], term),
            },
          },
          {
            clearerId: {
              in: await idsLike(this.prisma, 'clearers', ['full_name'], term),
            },
          },
          {
            invoices: {
              some: { taxSerial: { contains: term, mode: 'insensitive' } },
            },
          },
        ],
      });
    }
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
          cardPayments: { select: { amount: true, commission: true } },
          permitCopies: {
            where: { approvalStatus: { not: 'REJECTED' } },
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
    return { items, total, page: q.page, pageSize: q.pageSize };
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
      withVat: shipment.factory.invoicesWithVat,
      // off: the CLEARANCE amount is typed at issuing, the quote only suggests it
      quoteClearance: await quoteClearanceOn(this.prisma),
      trucking: await this.truckingSummary(shipmentId),
      // invoices before the shipment is released: the issuing asks to confirm
      release: await this.releaseState(shipmentId),
      // تصفية العهدة: open by itself from the permit (import) or registration (export)
      opening: await this.openingState(shipmentId),
      invoices,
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

  async invoice(id: number) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        ...INVOICE_INCLUDE,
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
    return {
      ...invoice,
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
   * receipts paid with the visa card (each with its commission), the permit copies, then
   * the extra lines. The lines not billed to the client (إكراميات, a copy's tip) are left out.
   */
  async draft(db: Tx | PrismaService, shipmentId: number) {
    const [items, extras, cards, copies, tips, claims, exclusions] =
      await Promise.all([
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
              custody: {
                select: { custodyNo: true, currency: true, repId: true },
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
              // a settlement is in EGP
              custody: i.custody ?? {
                custodyNo: i.settlement!.settlementNo,
                currency: 'EGP' as Currency,
                repId: null,
              },
            })),
          ),
        db.statementExtraLine.findMany({
          where: { shipmentId },
          orderBy: { id: 'asc' },
        }),
        db.cardPayment.findMany({
          where: { shipmentId, voidedAt: null },
          include: { expenseType: { select: { name: true } } },
          orderBy: [{ paymentDate: 'asc' }, { id: 'asc' }],
        }),
        db.permitCopy.findMany({
          where: { shipmentId, approvalStatus: { not: 'REJECTED' } },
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
          where: { shipmentId, approvalStatus: { not: 'REJECTED' } },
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
      ]);
    const off = new Set(exclusions.map((e) => `${e.source}:${e.refId}`));
    const isOff = (source: string, id: number) => off.has(`${source}:${id}`);
    const claimLines = (currency: Currency): DraftLine[] =>
      currency !== 'EGP'
        ? []
        : claims.flatMap((c) => [
            ...(c.demurrage.gt(0)
              ? [
                  {
                    source: 'T_DEMURRAGE' as const,
                    id: c.id,
                    description: c.demurrageCount
                      ? `DEMURRAGE (${c.demurrageCount})`
                      : 'DEMURRAGE',
                    amount: c.demurrageBilled ?? c.demurrage,
                    actualAmount: c.demurrage,
                    excluded: isOff('T_DEMURRAGE', c.id),
                    overridden: c.demurrageBilled !== null,
                    expenseType: 'بياتات',
                  },
                ]
              : []),
            ...c.items
              .filter((i) => !i.notBillable)
              .map((i) => ({
                source: 'T_ITEM' as const,
                id: i.id,
                description: i.receiptNo
                  ? RECEIPT_LINE.PAYMENT_RECEIPT(i.receiptNo)
                  : i.item.name,
                amount: i.amount,
                actualAmount: i.amount,
                excluded: isOff('T_ITEM', i.id),
                overridden: false,
                expenseType: `نقل · ${i.item.name}`,
              })),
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
    // نسخة السماح: the copy only (its tip is ours), in EGP
    const copyLines = (currency: Currency): DraftLine[] =>
      currency !== 'EGP'
        ? []
        : copies.map((c) => ({
            source: 'PERMIT' as const,
            id: c.id,
            description: c.reference
              ? RECEIPT_LINE.PAYMENT_RECEIPT(c.reference)
              : 'TEMPORARY ADMISSION COPY',
            amount: c.amount,
            actualAmount: c.amount,
            excluded: isOff('PERMIT', c.id),
            overridden: false,
            expenseType: 'نسخة سماح',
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
              amount: c.amount,
              actualAmount: c.amount,
              excluded: isOff('CARD', c.id),
              overridden: false,
              expenseType: c.expenseType.name,
            },
            ...(c.commission.gt(0)
              ? [
                  {
                    source: 'CARD_FEE' as const,
                    id: c.id,
                    description: 'VISA COMMISSION',
                    amount: c.commission,
                    actualAmount: c.commission,
                    excluded: isOff('CARD_FEE', c.id),
                    overridden: false,
                    expenseType: `عمولة فيزا · ${c.expenseType.name}`,
                  },
                ]
              : []),
          ]);
    const result = {} as Record<
      Currency,
      {
        lines: DraftLine[];
        total: Prisma.Decimal;
        actualTotal: Prisma.Decimal;
        tips: Prisma.Decimal;
      }
    >;
    for (const currency of CURRENCIES) {
      const lines: DraftLine[] = [
        ...items
          .filter((i) => i.custody.currency === currency)
          .map((i) => {
            const o = i.statementOverride;
            const fallback = defaultLine(i, !!i.custody.repId);
            return {
              source: 'ITEM' as const,
              id: i.id,
              description: o?.description ?? fallback,
              defaultDescription: fallback,
              amount: o?.amount ?? i.amount,
              actualAmount: i.amount,
              excluded: o?.excluded ?? false,
              overridden:
                !!o &&
                (o.excluded || o.description !== null || o.amount !== null),
              custodyNo: i.custody.custodyNo,
              expenseType: i.expenseType.name,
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
            amount: e.amount,
            excluded: false,
            overridden: false,
          })),
      ];
      result[currency] = {
        lines,
        total: lines
          .filter((l) => !l.excluded)
          .reduce((t, l) => t.plus(l.amount), ZERO),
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
      };
    }
    return result;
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
      const line = await tx.statementExtraLine.create({
        data: {
          shipmentId,
          currency: dto.currency,
          description: dto.description,
          amount: decimal(dto.amount),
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
      const open = await tx.custody.findMany({
        where: { shipmentId, status: 'OPEN' },
        select: { custodyNo: true },
      });
      if (open.length) {
        throw new BadRequestException(
          `توجد عهد لم تُصفَّ بعد: ${open.map((c) => c.custodyNo).join('، ')}`,
        );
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
      if (!settlement) {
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

      const draft = await this.draft(tx, shipmentId);
      for (const currency of CURRENCIES) {
        const lines = draft[currency].lines.filter((l) => !l.excluded);
        if (!lines.length) continue;
        const subtotal = lines.reduce((t, l) => t.plus(l.amount), ZERO);
        await tx.invoice.create({
          data: {
            ...common,
            type: 'STATEMENT',
            currency,
            invoiceNo: await this.statementNo(
              tx,
              shipment,
              currency,
              invoiceDate,
            ),
            subtotal,
            total: subtotal,
            lines: {
              create: lines.map((l, i) => ({
                lineNo: i + 1,
                description: l.description,
                quantity: 1,
                unitPrice: l.amount,
                total: l.amount,
                custodyItemId: l.source === 'ITEM' ? l.id : null,
              })),
            },
          },
        });
      }

      const quoted = await quoteClearanceOn(tx);
      if (!quoted && dto.clearanceAmount === undefined) {
        throw new BadRequestException('أدخل مبلغ التخليص (CLEARANCE)');
      }
      const clearanceLines = [
        {
          description: quoted
            ? 'CLEARANCE'
            : (dto.clearanceDescription ?? 'CLEARANCE'),
          quantity: new Prisma.Decimal(1),
          unitPrice: quoted
            ? this.clearanceQuote(shipment).amount
            : decimal(dto.clearanceAmount!),
        },
        ...(dto.clearanceLines ?? []).map((l) => ({
          description: l.description,
          quantity: new Prisma.Decimal(l.quantity),
          unitPrice: decimal(l.unitPrice),
        })),
      ].map((l, i) => ({
        ...l,
        lineNo: i + 1,
        total: l.quantity.times(l.unitPrice).toDecimalPlaces(2),
      }));
      const subtotal = clearanceLines.reduce((t, l) => t.plus(l.total), ZERO);
      // the factory's invoices with VAT or without
      const clearanceVat = shipment.factory.invoicesWithVat ? VAT_RATE : ZERO;
      const vatAmount = subtotal
        .times(clearanceVat)
        .dividedBy(100)
        .toDecimalPlaces(2);
      const { invoiceNo, cycle } = await this.clearanceNo(tx, shipmentId);
      await tx.invoice.create({
        data: {
          ...common,
          type: 'CLEARANCE',
          currency: 'EGP',
          invoiceNo,
          cycle,
          subtotal,
          vatRate: clearanceVat,
          vatAmount,
          wht: ZERO,
          total: subtotal.plus(vatAmount),
          lines: { create: clearanceLines },
        },
      });
      await this.issueTrucking(tx, shipment, common, dto);

      // issued: the general auditor reviews, then the accounts manager finishes it
      await tx.shipmentAccount.update({
        where: { shipmentId },
        data: { status: 'ISSUED', version: { increment: 1 } },
      });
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
        account.paymentStatus === 'UNPAID'
          ? can(actor, 'finance.statement.manage')
          : can(actor, 'finance.collections.manage');
      if (!allowed) {
        throw new ForbiddenException(
          account.paymentStatus === 'UNPAID'
            ? 'إعادة فتح الحساب للمحاسب'
            : 'على الشحنة تحصيل، وإعادة فتحها لمدير العلاقات المالية فقط',
        );
      }
      await tx.invoice.updateMany({
        where: { shipmentId, voidedAt: null },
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
      client: { id: s.client.id, name: s.client.name },
      // the invoice is issued in the factory's name; the account stays the client's
      factory: {
        id: s.factory.id,
        name: s.factory.name,
        taxNumber: s.factory.taxNumber,
        address: s.factory.address,
      },
      hblNumber: s.hblNumber ?? s.mblNumber,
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

  /** IMP / EXP + certificate / year (file number without a certificate), + -USD; kept on a reissue. */
  private async statementNo(
    tx: Tx,
    s: HeaderShipment,
    currency: Currency,
    date: Date,
  ) {
    const previous = await tx.invoice.findFirst({
      where: { shipmentId: s.id, type: 'STATEMENT', currency },
      orderBy: { id: 'desc' },
    });
    if (previous) return previous.invoiceNo;
    const base = s.certificateNo
      ? `${s.direction === 'IMPORT' ? 'IMP' : 'EXP'}${s.certificateNo}/${date.getUTCFullYear()}`
      : s.fileNo;
    return currency === 'USD' ? `${base}-USD` : base;
  }

  /**
   * The TRUCKING invoice (HT0001 …): the trucking price (the suppliers' invoices + 15%
   * unless typed); VAT 14% (a factory invoiced with VAT), less the tax the client
   * withholds. None without a price.
   */
  private async issueTrucking(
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
  ) {
    const draft = await truckingDraft(tx, shipment.id);
    const price =
      dto.truckingAmount !== undefined
        ? decimal(dto.truckingAmount)
        : draft.suggested;
    const lines = [
      ...(price.greaterThan(0)
        ? [
            {
              description: 'TRUCKING',
              quantity: new Prisma.Decimal(1),
              unitPrice: price,
            },
          ]
        : []),
      // البياتات are on the STATEMENT now, from the supplier's invoice (Dec 2026)
    ].map((l, i) => ({
      ...l,
      lineNo: i + 1,
      total: l.quantity.times(l.unitPrice).toDecimalPlaces(2),
    }));
    if (!lines.length) {
      if (dto.truckingWht)
        throw new BadRequestException('لا توجد فاتورة نقل ليُخصم منها W.H.T');
      return;
    }
    const subtotal = lines.reduce((t, l) => t.plus(l.total), ZERO);
    const truckingVat = shipment.factory.invoicesWithVat
      ? TRUCKING_VAT_RATE
      : ZERO;
    const vatAmount = subtotal
      .times(truckingVat)
      .dividedBy(100)
      .toDecimalPlaces(2);
    const wht = decimal(dto.truckingWht ?? 0);
    if (wht.greaterThan(subtotal.plus(vatAmount)))
      throw new BadRequestException('الـ W.H.T أكبر من فاتورة النقل');
    const { invoiceNo, cycle } = await this.numbered(
      tx,
      shipment.id,
      'TRUCKING',
      'trucking_no',
      'HT',
    );
    await tx.invoice.create({
      data: {
        ...common,
        type: 'TRUCKING',
        currency: 'EGP',
        invoiceNo,
        cycle,
        subtotal,
        vatRate: truckingVat,
        vatAmount,
        wht,
        total: subtotal.plus(vatAmount).minus(wht),
        lines: { create: lines },
      },
    });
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
