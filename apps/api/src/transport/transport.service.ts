import {
  assertNotSpecial,
  isSpecialShipment,
  markSpecialReleased,
} from '../shipments/special-case';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can, ownsClient } from '../auth/auth-user';
import { Permission } from '../auth/permissions';
import {
  APPROVAL_RESET,
  assertCanEdit,
} from '../finance/approvals/approval.service';
import {
  assertMayRecordOn,
  bankPayment,
  postBankCharges,
} from '../finance/bank-payment';
import { assertDayEditable, assertMonthOpen, openDate } from '../finance/days';
import { claimDocument } from '../finance/document-version';
import { LedgerService } from '../finance/ledger.service';
import { businessDate, decimal } from '../finance/money';
import {
  assertReceiptsFree,
  heldByNumber,
  receiptHeld,
  receiptKey,
} from '../finance/receipts';
import { DOCUMENT_INCLUDE } from '../finance/transfers.service';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { assertMayEdit, shipmentScope } from '../shipments/access-scope';
import { transportSupplierOf } from '../shipments/transport-supplier';
import {
  CreateClaimDto,
  CreateTransportPaymentDto,
  SupplierOpeningDto,
  TransportDocsQueryDto,
  TripDto,
  UpdateClaimDto,
  UpdateTransportPaymentDto,
  ReceiptItemDto,
} from './dto';
import { truckingDraft } from './trucking';

/** a tax invoice's total over its net: 1 + 14% */
const FREIGHT_VAT_DIVISOR = new Prisma.Decimal('1.14');
const ZERO = new Prisma.Decimal(0);
/** On the same day: the opening balance, then the invoices, then the payments. */
const ORDER = { OPENING: 0, CLAIM: 1, PAYMENT: 2 } as const;

/** Who sees a shipment's transport money: what its suppliers billed and the price. */
export const TRANSPORT_FINANCE: Permission[] = [
  'finance.custody.manage',
  'finance.bank.record',
  'finance.journal.view',
  'finance.shipment-account.view',
  'finance.statement.manage',
  'finance.review',
  'finance.approve',
];

const CLAIM_INCLUDE = {
  supplier: { select: { id: true, name: true } },
  items: {
    orderBy: { lineNo: 'asc' },
    include: { item: { select: { id: true, name: true } } },
  },
  shipment: {
    select: {
      id: true,
      fileNo: true,
      certificateNo: true,
      client: { select: { id: true, name: true } },
    },
  },
} as const;

const PAYMENT_INCLUDE = {
  supplier: { select: { id: true, name: true } },
  account: { select: { id: true, name: true, type: true, currency: true } },
} as const;

/**
 * A shipment's trucking (spec: transport): each container's trip to the factory and the
 * nights it waited there; the transport suppliers' invoices (claims), owed to them once
 * recorded and reviewed like the other documents; the payments to them out of a cash box
 * or a bank; and each supplier's statement.
 */
/**
 * A shipment billed already takes no transport supplier's invoice and no other supplier
 * (its statement is frozen) until its account is reopened.
 */
async function assertNotBilled(tx: Tx, shipmentId: number) {
  const account = await tx.shipmentAccount.findUnique({
    where: { shipmentId },
    select: { status: true },
  });
  if (account && account.status !== 'OPEN')
    throw new BadRequestException(
      'صدرت فواتير هذه الشحنة: لا يُغيَّر مورد النقل ولا تُسجَّل عليها فاتورة مورد إلا بعد إعادة فتح حساب الشحنة',
    );
}

@Injectable()
export class TransportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
  ) {}

  // ───── a shipment's trucking ─────

  async overview(actor: AuthUser, shipmentId: number) {
    const shipment = await this.prisma.shipment.findFirst({
      where: { AND: [{ id: shipmentId }, shipmentScope(actor)] },
      select: {
        id: true,
        direction: true,
        mode: true,
        loadType: true,
        transportSupplierId: true,
        dischargePortId: true,
        loadingPortId: true,
        factory: {
          select: { name: true, contactName: true, contactMobile: true },
        },
      },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    const [supplier, draft, account] = await Promise.all([
      transportSupplierOf(this.prisma, shipment),
      truckingDraft(this.prisma, shipmentId),
      this.prisma.shipmentAccount.findUnique({
        where: { shipmentId },
        select: { status: true },
      }),
    ]);
    const money = TRANSPORT_FINANCE.some((p) => can(actor, p));
    const base = {
      supplier,
      factory: shipment.factory,
      route: draft.route,
      trips: draft.trips,
      // its invoices are issued: no trip dates, no supplier change and no supplier
      // invoice until its account is reopened
      billed: !!account && account.status !== 'OPEN',
    };
    if (!money) return { ...base, finance: null };
    const [claims, invoice] = await Promise.all([
      this.prisma.transportClaim.findMany({
        where: { shipmentId },
        include: { ...CLAIM_INCLUDE, ...DOCUMENT_INCLUDE },
        orderBy: { id: 'asc' },
      }),
      this.prisma.invoice.findFirst({
        where: { shipmentId, type: 'TRUCKING', voidedAt: null },
        select: {
          id: true,
          invoiceNo: true,
          subtotal: true,
          total: true,
          approvalStatus: true,
        },
      }),
    ]);
    return {
      ...base,
      finance: {
        cost: draft.cost,
        supplierDemurrage: draft.supplierDemurrage,
        suggested: draft.suggested,
        claims,
        invoice,
      },
    };
  }

  /** A container's arrival at the factory and its leaving (the operation team, SCAN). */
  async setTrip(
    actor: AuthUser,
    shipmentId: number,
    seq: number,
    dto: TripDto,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const shipment = await tx.shipment.findFirst({
        where: { AND: [{ id: shipmentId }, shipmentScope(actor)] },
        select: {
          id: true,
          createdById: true,
          containers: { where: { seq }, select: { seq: true } },
          trips: { where: { seq } },
        },
      });
      if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
      assertMayEdit(actor, shipment);
      // the dates close with the invoices (they priced the بياتات)
      const account = await tx.shipmentAccount.findUnique({
        where: { shipmentId },
        select: { status: true },
      });
      if (account && account.status !== 'OPEN')
        throw new BadRequestException(
          'صدرت فواتير هذه الشحنة: تُعدَّل تواريخ النقلات بعد إعادة فتح حساب الشحنة',
        );
      if (!shipment.containers.length)
        throw new NotFoundException('الحاوية غير مسجلة على الشحنة');
      const before = shipment.trips[0] ?? null;
      // a special-case client's (حالة خاصة): the trip without times, and the shipment is released
      const special = await isSpecialShipment(tx, shipmentId);
      if (special && (dto.portLeftAt || dto.arrivedAt || dto.leftAt))
        throw new BadRequestException(
          'شحنة عميل حالة خاصة: يُسجَّل النقل بدون مواعيد',
        );
      const pick = <T>(sent: T | null | undefined, kept: T | null) =>
        sent === undefined ? kept : sent;
      const portLeftAt = pick(dto.portLeftAt, before?.portLeftAt ?? null);
      const arrivedAt = pick(dto.arrivedAt, before?.arrivedAt ?? null);
      const leftAt = pick(dto.leftAt, before?.leftAt ?? null);
      const notes = pick(dto.notes, before?.notes ?? null);
      // a few minutes of clock difference are let through
      const soon = Date.now() + 10 * 60_000;
      if ([portLeftAt, arrivedAt, leftAt].some((d) => d && d.getTime() > soon))
        throw new BadRequestException('لا يمكن تسجيل ميعاد في المستقبل');
      if (arrivedAt && !portLeftAt)
        throw new BadRequestException(
          'يجب تسجيل خروج الحاوية من الميناء أولاً',
        );
      if (leftAt && !arrivedAt)
        throw new BadRequestException(
          'يجب تسجيل وصول الحاوية إلى المصنع أولاً',
        );
      if (portLeftAt && arrivedAt && arrivedAt < portLeftAt)
        throw new BadRequestException(
          'لا يمكن أن يسبق الوصول إلى المصنع الخروج من الميناء',
        );
      if (arrivedAt && leftAt && leftAt < arrivedAt)
        throw new BadRequestException(
          'لا يمكن أن تسبق المغادرة الوصول إلى المصنع',
        );
      const after = await tx.shipmentTrip.upsert({
        where: { shipmentId_seq: { shipmentId, seq } },
        update: { portLeftAt, arrivedAt, leftAt, notes, updatedById: actor.id },
        create: {
          shipmentId,
          seq,
          portLeftAt,
          arrivedAt,
          leftAt,
          notes,
          updatedById: actor.id,
        },
      });
      if (special)
        await markSpecialReleased(tx, shipmentId, actor.id, 'من تسجيل النقل');
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'shipment_trip',
          entityId: after.id,
          before,
          after,
        },
        tx,
      );
    });
    return this.overview(actor, shipmentId);
  }

  /** The shipment's transport supplier picked by hand (the accountant); null: the zone's rule. */
  async setShipmentSupplier(
    actor: AuthUser,
    shipmentId: number,
    supplierId: number | null,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.shipment.findUnique({
        where: { id: shipmentId },
        select: { id: true, transportSupplierId: true },
      });
      if (!before) throw new NotFoundException('الشحنة غير موجودة');
      await assertNotBilled(tx, shipmentId);
      if (supplierId) {
        const supplier = await tx.transportSupplier.findUnique({
          where: { id: supplierId },
        });
        if (!supplier) throw new NotFoundException('مورد النقل غير موجود');
        if (!supplier.isActive)
          throw new BadRequestException(`المورد ${supplier.name} موقوف`);
      }
      await tx.shipment.update({
        where: { id: shipmentId },
        data: { transportSupplierId: supplierId },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'shipment',
          entityId: shipmentId,
          before: { transportSupplierId: before.transportSupplierId },
          after: { transportSupplierId: supplierId },
        },
        tx,
      );
    });
    return this.overview(actor, shipmentId);
  }

  // ───── the suppliers' invoices ─────

  async listClaims(q: TransportDocsQueryDto) {
    const where: Prisma.TransportClaimWhereInput = {
      shipmentId: q.shipmentId,
      supplierId: q.supplierId,
      approvalStatus: q.status,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.transportClaim.findMany({
        where,
        include: CLAIM_INCLUDE,
        orderBy: { id: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.transportClaim.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async getClaim(id: number) {
    const claim = await this.prisma.transportClaim.findUnique({
      where: { id },
      include: { ...CLAIM_INCLUDE, ...DOCUMENT_INCLUDE },
    });
    if (!claim) throw new NotFoundException('فاتورة مورد النقل غير موجودة');
    return claim;
  }

  async createClaim(actor: AuthUser, dto: CreateClaimDto) {
    const id = await this.prisma
      .$transaction(async (tx) => {
        const shipment = await tx.shipment.findUnique({
          where: { id: dto.shipmentId },
          select: {
            id: true,
            direction: true,
            mode: true,
            loadType: true,
            transportSupplierId: true,
            dischargePortId: true,
            loadingPortId: true,
          },
        });
        if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
        await assertNotSpecial(
          tx,
          shipment.id,
          'فاتورة مورد نقل (النقل يُسجَّل نقلات فقط)',
        );
        await assertNotBilled(tx, shipment.id);
        const supplierId =
          dto.supplierId ?? (await transportSupplierOf(tx, shipment))?.id;
        if (!supplierId) throw new BadRequestException('اختر مورد النقل');
        await this.assertSupplier(tx, supplierId);
        // the supplier's own date, often past: not in a closed month
        await assertMonthOpen(
          tx,
          actor,
          businessDate(dto.invoiceDate, 'تاريخ الفاتورة'),
        );
        const claim = await tx.transportClaim.create({
          data: {
            shipmentId: shipment.id,
            supplierId,
            invoiceNo: dto.invoiceNo.toUpperCase(),
            invoiceDate: businessDate(dto.invoiceDate, 'تاريخ الفاتورة'),
            amount: decimal(dto.amount),
            demurrage: decimal(dto.demurrage ?? 0),
            notes: dto.notes,
            createdById: actor.id,
          },
        });
        const after = await this.writeParts(tx, claim, dto, actor.id);
        await this.audit.log(
          {
            userId: actor.id,
            action: 'CREATE',
            entity: 'transport_claim',
            entityId: claim.id,
            after,
          },
          tx,
        );
        return claim.id;
      })
      .catch(duplicateInvoice);
    return this.getClaim(id);
  }

  async updateClaim(actor: AuthUser, id: number, dto: UpdateClaimDto) {
    await this.prisma
      .$transaction(async (tx) => {
        await claimDocument(tx, 'TRANSPORT_CLAIM', id, dto.version);
        const before = await tx.transportClaim.findUniqueOrThrow({
          where: { id },
        });
        const { resetApproval } = assertCanEdit(actor, before);
        await assertNotBilled(tx, before.shipmentId);
        await assertMonthOpen(
          tx,
          actor,
          before.invoiceDate,
          dto.invoiceDate !== undefined
            ? businessDate(dto.invoiceDate, 'تاريخ الفاتورة')
            : null,
        );
        if (dto.supplierId) await this.assertSupplier(tx, dto.supplierId);
        const after = await tx.transportClaim.update({
          where: { id },
          data: {
            supplierId: dto.supplierId,
            invoiceNo: dto.invoiceNo?.toUpperCase(),
            invoiceDate:
              dto.invoiceDate !== undefined
                ? businessDate(dto.invoiceDate, 'تاريخ الفاتورة')
                : undefined,
            amount: dto.amount !== undefined ? decimal(dto.amount) : undefined,
            demurrage:
              dto.demurrage !== undefined ? decimal(dto.demurrage) : undefined,
            notes: dto.notes === undefined ? undefined : dto.notes,
            ...(resetApproval ? APPROVAL_RESET : {}),
          },
        });
        await this.writeParts(tx, after, dto, actor.id);
        await this.audit.log(
          {
            userId: actor.id,
            action: 'UPDATE',
            entity: 'transport_claim',
            entityId: id,
            before,
            after,
          },
          tx,
        );
      })
      .catch(duplicateInvoice);
    return this.getClaim(id);
  }

  /**
   * The invoice's parts: the freight's VAT when its tax invoice includes 14%, the بياتات
   * count, and the receipts (a list sent replaces the old). The parts must add up to the
   * invoice's total when it is sent, and to more than nothing.
   */
  private async writeParts(
    tx: Tx,
    claim: Prisma.TransportClaimGetPayload<object>,
    dto: CreateClaimDto | UpdateClaimDto,
    actorId: number,
  ) {
    const included = dto.freightVatIncluded ?? claim.freightVatIncluded;
    const freightVat = included
      ? claim.amount.minus(
          claim.amount.dividedBy(FREIGHT_VAT_DIVISOR).toDecimalPlaces(2),
        )
      : ZERO;
    let itemsTotal = claim.itemsTotal;
    let tipsTotal = claim.tipsTotal;
    if (dto.items !== undefined) {
      await assertReceiptsFree(
        tx,
        dto.items.map((l) => l.receiptNo),
        { transportClaimId: claim.id },
        {
          shipmentId: claim.shipmentId,
          confirmed: dto.confirmReceiptElsewhere,
        },
      );
      // each receipt keeps its state (held, awaited) by its number
      const held = heldByNumber(
        await tx.transportClaimItem.findMany({ where: { claimId: claim.id } }),
      );
      await tx.transportClaimItem.deleteMany({ where: { claimId: claim.id } });
      itemsTotal = ZERO;
      tipsTotal = ZERO;
      for (const [i, line] of dto.items.entries()) {
        const item = line.itemId
          ? await tx.transportReceiptItem.findUnique({
              where: { id: line.itemId },
            })
          : line.name
            ? await tx.transportReceiptItem.upsert({
                where: { name: line.name.replace(/\s+/g, ' ').trim() },
                update: {},
                create: { name: line.name.replace(/\s+/g, ' ').trim() },
              })
            : null;
        if (!item)
          throw new BadRequestException(`الإيصال ${i + 1}: اختر البند`);
        const unitPrice = decimal(line.unitPrice);
        const amount = unitPrice.times(line.quantity).toDecimalPlaces(2);
        await tx.transportClaimItem.create({
          data: {
            claimId: claim.id,
            lineNo: i + 1,
            itemId: item.id,
            quantity: line.quantity,
            unitPrice,
            amount,
            receiptNo: line.receiptNo ? receiptKey(line.receiptNo) : null,
            ...receiptHeld(
              line.receiptHeld,
              held.get(receiptKey(line.receiptNo)),
              actorId,
              !!line.receiptNo,
            ),
            notBillable: item.notBillable,
          },
        });
        itemsTotal = itemsTotal.plus(amount);
        if (item.notBillable) tipsTotal = tipsTotal.plus(amount);
      }
    }
    const all = claim.amount.plus(claim.demurrage).plus(itemsTotal);
    if (!all.greaterThan(0))
      throw new BadRequestException(
        'الفاتورة فارغة: أدخل النولون أو البياتات أو الإيصالات',
      );
    if (dto.total !== undefined && !all.equals(decimal(dto.total)))
      throw new BadRequestException(
        `المتبقي من إجمالي الفاتورة ${decimal(dto.total).minus(all).toFixed(2)}: يجب أن يساوي صفراً`,
      );
    return tx.transportClaim.update({
      where: { id: claim.id },
      data: {
        freightVatIncluded: included,
        freightVat,
        taxInvoiceNo:
          dto.taxInvoiceNo === undefined ? undefined : dto.taxInvoiceNo || null,
        demurrageCount:
          dto.demurrageCount === undefined ? undefined : dto.demurrageCount,
        itemsTotal,
        tipsTotal,
      },
      include: { items: true },
    });
  }

  /** The client's price for a claim's بياتات (the STATEMENT), while the account is open. */
  async setDemurrageBilled(actor: AuthUser, id: number, amount: number | null) {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.transportClaim.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('فاتورة مورد النقل غير موجودة');
      // the client accountant: their own clients only
      const { clientId } = await tx.shipment.findUniqueOrThrow({
        where: { id: before.shipmentId },
        select: { clientId: true },
      });
      if (!ownsClient(actor, clientId))
        throw new ForbiddenException('هذا الحساب لعميل ليس من عملائك');
      const account = await tx.shipmentAccount.findUnique({
        where: { shipmentId: before.shipmentId },
      });
      if (account && account.status !== 'OPEN')
        throw new BadRequestException('حساب الشحنة مغلق: يجب إعادة فتحه أولاً');
      await tx.transportClaim.update({
        where: { id },
        data: { demurrageBilled: amount === null ? null : decimal(amount) },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'transport_claim',
          entityId: id,
          before: { demurrageBilled: before.demurrageBilled },
          after: { demurrageBilled: amount },
        },
        tx,
      );
    });
  }

  // ───── the receipt names ─────

  receiptItems() {
    return this.prisma.transportReceiptItem.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
  }

  async saveReceiptItem(
    actor: AuthUser,
    id: number | null,
    dto: ReceiptItemDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const name = dto.name.replace(/\s+/g, ' ').trim();
      const clash = await tx.transportReceiptItem.findUnique({
        where: { name },
      });
      if (clash && clash.id !== id)
        throw new BadRequestException(`«${name}» موجود مسبقاً`);
      const data = {
        name,
        notBillable: dto.notBillable,
        isActive: dto.isActive,
        price:
          dto.price === undefined
            ? undefined
            : dto.price === null
              ? null
              : decimal(dto.price),
        perContainer: dto.perContainer,
      };
      const after = id
        ? await tx.transportReceiptItem.update({ where: { id }, data })
        : await tx.transportReceiptItem.create({
            data: { ...data, notBillable: !!dto.notBillable },
          });
      await this.audit.log(
        {
          userId: actor.id,
          action: id ? 'UPDATE' : 'CREATE',
          entity: 'transport_receipt_item',
          entityId: after.id,
          after,
        },
        tx,
      );
      return after;
    });
  }

  /** Deleted when no invoice used it; otherwise only taken off the list. */
  async removeReceiptItem(actor: AuthUser, id: number) {
    const used = await this.prisma.transportClaimItem.count({
      where: { itemId: id },
    });
    if (used) {
      await this.prisma.transportReceiptItem.update({
        where: { id },
        data: { isActive: false },
      });
    } else {
      await this.prisma.transportReceiptItem.delete({ where: { id } });
    }
    await this.audit.log({
      userId: actor.id,
      action: 'DELETE',
      entity: 'transport_receipt_item',
      entityId: id,
    });
    return { deleted: !used };
  }

  // ───── paying the suppliers ─────

  async listPayments(q: TransportDocsQueryDto) {
    const where: Prisma.TransportPaymentWhereInput = {
      supplierId: q.supplierId,
      approvalStatus: q.status,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.transportPayment.findMany({
        where,
        include: PAYMENT_INCLUDE,
        orderBy: { id: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.transportPayment.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async getPayment(id: number) {
    const payment = await this.prisma.transportPayment.findUnique({
      where: { id },
      include: { ...PAYMENT_INCLUDE, ...DOCUMENT_INCLUDE },
    });
    if (!payment) throw new NotFoundException('الصرف لمورد النقل غير موجود');
    return payment;
  }

  async createPayment(actor: AuthUser, dto: CreateTransportPaymentDto) {
    const id = await this.prisma.$transaction(async (tx) => {
      const account = await tx.moneyAccount.findUnique({
        where: { id: dto.accountId },
      });
      if (
        !account ||
        account.type === 'CARD' ||
        account.ownership !== 'COMPANY'
      )
        throw new BadRequestException('اختر الخزنة أو البنك الذي تم الصرف منه');
      if (!account.isActive)
        throw new BadRequestException(`${account.name} موقوف`);
      if (account.currency !== 'EGP')
        throw new BadRequestException(
          'يجب أن يكون الصرف لمورد النقل بالجنيه المصري',
        );
      assertMayRecordOn(actor, account, 'finance.custody.manage');
      await this.assertSupplier(tx, dto.supplierId);
      const bank = bankPayment(account, dto);
      const payment = await tx.transportPayment.create({
        data: {
          supplierId: dto.supplierId,
          accountId: account.id,
          amount: decimal(dto.amount),
          bankCharges: bank.bankCharges,
          paymentMethod: bank.paymentMethod,
          reference: bank.reference,
          paymentDate: await openDate(tx, dto.paymentDate, 'تاريخ الصرف'),
          notes: dto.notes,
          createdById: actor.id,
        },
      });
      await this.post(tx, payment, actor.id);
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'transport_payment',
          entityId: payment.id,
          after: payment,
        },
        tx,
      );
      return payment.id;
    });
    return this.getPayment(id);
  }

  async updatePayment(
    actor: AuthUser,
    id: number,
    dto: UpdateTransportPaymentDto,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'TRANSPORT', id, dto.version);
      const before = await tx.transportPayment.findUniqueOrThrow({
        where: { id },
        include: { account: true },
      });
      const { resetApproval } = assertCanEdit(actor, before);
      await assertDayEditable(tx, actor, before.paymentDate);
      const bank = bankPayment(before.account, {
        paymentMethod:
          dto.paymentMethod !== undefined
            ? dto.paymentMethod
            : before.paymentMethod,
        bankCharges:
          dto.bankCharges !== undefined ? dto.bankCharges : before.bankCharges,
        reference:
          dto.reference !== undefined ? dto.reference : before.reference,
      });
      const amount =
        dto.amount !== undefined ? decimal(dto.amount) : before.amount;
      const paymentDate =
        dto.paymentDate !== undefined
          ? await openDate(tx, dto.paymentDate, 'تاريخ الصرف', actor)
          : before.paymentDate;
      const moneyChanged =
        !amount.equals(before.amount) ||
        !bank.bankCharges.equals(before.bankCharges) ||
        paymentDate.getTime() !== before.paymentDate.getTime();
      if (moneyChanged)
        await this.ledger.reverseDocument(
          tx,
          'TRANSPORT_PAYMENT',
          id,
          actor.id,
        );
      const after = await tx.transportPayment.update({
        where: { id },
        data: {
          amount,
          paymentDate,
          ...bank,
          notes: dto.notes === undefined ? undefined : dto.notes,
          ...(resetApproval ? APPROVAL_RESET : {}),
        },
      });
      if (moneyChanged) await this.post(tx, after, actor.id);
      const { account: _account, ...kept } = before;
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'transport_payment',
          entityId: id,
          before: kept,
          after,
        },
        tx,
      );
    });
    return this.getPayment(id);
  }

  // ───── the suppliers' accounts ─────

  /** Every supplier with what it billed, what it was paid and what it is still owed. */
  async suppliers() {
    const [suppliers, claims, payments] = await Promise.all([
      this.prisma.transportSupplier.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.transportClaim.groupBy({
        by: ['supplierId'],
        // on the supplier's account once approved
        where: { approvalStatus: 'APPROVED' },
        _sum: { amount: true, demurrage: true, itemsTotal: true },
      }),
      this.prisma.transportPayment.groupBy({
        by: ['supplierId'],
        where: { approvalStatus: { not: 'CANCELLED' } },
        _sum: { amount: true },
        _max: { paymentDate: true },
      }),
    ]);
    return suppliers.map((s) => {
      const c = claims.find((x) => x.supplierId === s.id);
      const p = payments.find((x) => x.supplierId === s.id);
      const billed = (c?._sum.amount ?? ZERO)
        .plus(c?._sum.demurrage ?? ZERO)
        .plus(c?._sum.itemsTotal ?? ZERO);
      const paid = p?._sum.amount ?? ZERO;
      return {
        id: s.id,
        name: s.name,
        isActive: s.isActive,
        openingBalance: s.openingBalance,
        openingDate: s.openingDate,
        billed,
        paid,
        balance: s.openingBalance.plus(billed).minus(paid),
        lastPayment: p?._max.paymentDate ?? null,
      };
    });
  }

  /** A supplier's statement: its invoices (owed to it) and the payments, by date. */
  async statement(supplierId: number, from?: Date, to?: Date) {
    const supplier = await this.prisma.transportSupplier.findUnique({
      where: { id: supplierId },
    });
    if (!supplier) throw new NotFoundException('مورد النقل غير موجود');
    const [claims, payments] = await Promise.all([
      this.prisma.transportClaim.findMany({
        // on the supplier's account once approved
        where: { supplierId, approvalStatus: 'APPROVED' },
        include: {
          // the receipts' numbers, found by the statement's search
          items: { select: { receiptNo: true } },
          shipment: {
            select: {
              id: true,
              fileNo: true,
              containersCount: true,
              containers: { select: { type: true } },
            },
          },
        },
      }),
      this.prisma.transportPayment.findMany({
        where: { supplierId, approvalStatus: { not: 'CANCELLED' } },
      }),
    ]);
    const op = supplier.openingBalance;
    const lines = [
      // the balance from before the system: owed to it (+), or paid in advance (-)
      ...(op.isZero()
        ? []
        : [
            {
              kind: 'OPENING' as const,
              id: supplier.id,
              date: supplier.openingDate ?? supplier.createdAt,
              fileNo: null,
              shipmentId: null,
              description: op.greaterThan(0)
                ? 'رصيد سابق (مستحق للمورد)'
                : 'رصيد سابق (مدفوع مقدم)',
              owed: op.greaterThan(0) ? op : ZERO,
              paid: op.lessThan(0) ? op.negated() : ZERO,
              approvalStatus: 'APPROVED' as const,
            },
          ]),
      ...claims.map((c) => ({
        kind: 'CLAIM' as const,
        id: c.id,
        date: c.invoiceDate,
        fileNo: c.shipment.fileNo,
        shipmentId: c.shipment.id,
        description: [
          `فاتورة ${c.invoiceNo}`,
          `${c.shipment.containers.length || c.shipment.containersCount || 0} حاوية`,
          c.amount.greaterThan(0) ? `نولون ${c.amount.toFixed(2)}` : null,
          c.demurrage.greaterThan(0)
            ? `بياتات ${c.demurrage.toFixed(2)}`
            : null,
          c.itemsTotal.greaterThan(0)
            ? `إيصالات ${c.itemsTotal.toFixed(2)}`
            : null,
        ]
          .filter(Boolean)
          .join(' · '),
        // the numbers the statement's search finds it by, beside what it shows
        refs: [
          c.invoiceNo,
          c.taxInvoiceNo,
          ...c.items.map((i) => i.receiptNo),
        ].filter((r): r is string => !!r),
        owed: c.amount.plus(c.demurrage).plus(c.itemsTotal),
        paid: ZERO,
        approvalStatus: c.approvalStatus,
      })),
      ...payments.map((p) => ({
        kind: 'PAYMENT' as const,
        id: p.id,
        date: p.paymentDate,
        fileNo: null,
        shipmentId: null,
        description: [
          p.paymentMethod === 'CHEQUE'
            ? 'صرف بشيك'
            : p.paymentMethod
              ? 'صرف تحويل بنكي'
              : 'صرف نقدي',
          p.reference,
          p.notes,
        ]
          .filter(Boolean)
          .join(' · '),
        owed: ZERO,
        paid: p.amount,
        approvalStatus: p.approvalStatus,
      })),
    ].sort(
      (a, b) =>
        a.date.getTime() - b.date.getTime() ||
        ORDER[a.kind] - ORDER[b.kind] ||
        a.id - b.id,
    );
    let balance = ZERO;
    let opening = ZERO;
    const shown: ((typeof lines)[number] & { balance: Prisma.Decimal })[] = [];
    for (const l of lines) {
      balance = balance.plus(l.owed).minus(l.paid);
      if (from && l.date < from) {
        opening = balance;
        continue;
      }
      if (to && l.date > to) continue;
      shown.push({ ...l, balance });
    }
    // the balance from before the system opens the statement; it is not an invoice
    const moves = shown.filter((l) => l.kind !== 'OPENING');
    const sum = (f: (l: (typeof shown)[number]) => Prisma.Decimal) =>
      moves.reduce((t, l) => t.plus(f(l)), ZERO);
    return {
      supplier,
      opening: shown.some((l) => l.kind === 'OPENING') ? op : opening,
      lines: shown,
      totals: {
        owed: sum((l) => l.owed),
        paid: sum((l) => l.paid),
        closing: shown.length ? shown[shown.length - 1].balance : opening,
      },
    };
  }

  /**
   * A supplier's balance from before the system and the day it stood at. Put in by who
   * records the suppliers' documents; once set, changed by the CEO only.
   */
  async setOpening(
    actor: AuthUser,
    supplierId: number,
    dto: SupplierOpeningDto,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.transportSupplier.findUnique({
        where: { id: supplierId },
      });
      if (!before) throw new NotFoundException('مورد النقل غير موجود');
      if (
        !before.openingBalance.isZero() &&
        !can(actor, 'finance.approved.edit')
      )
        throw new ForbiddenException(
          'تم تسجيل الرصيد السابق، ولا يعدّله إلا المدير التنفيذي',
        );
      const amount = decimal(dto.openingBalance);
      const after = await tx.transportSupplier.update({
        where: { id: supplierId },
        data: {
          openingBalance: amount,
          openingDate: amount.isZero()
            ? null
            : businessDate(dto.openingDate, 'تاريخ الرصيد السابق'),
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE_OPENING',
          entity: 'transport_supplier',
          entityId: supplierId,
          before: {
            openingBalance: before.openingBalance,
            openingDate: before.openingDate,
          },
          after: {
            openingBalance: after.openingBalance,
            openingDate: after.openingDate,
          },
        },
        tx,
      );
    });
    return this.statement(supplierId);
  }

  private async assertSupplier(tx: Tx, id: number) {
    const supplier = await tx.transportSupplier.findUnique({ where: { id } });
    if (!supplier) throw new BadRequestException('مورد النقل غير موجود');
    if (!supplier.isActive)
      throw new BadRequestException(`${supplier.name} موقوف`);
  }

  /** The payment out of its account, and the bank's charges as a second line. */
  private async post(
    tx: Tx,
    p: {
      id: number;
      accountId: number;
      amount: Prisma.Decimal;
      bankCharges: Prisma.Decimal;
      paymentDate: Date;
    },
    actorId: number,
  ) {
    const line = {
      accountId: p.accountId,
      date: p.paymentDate,
      source: 'TRANSPORT_PAYMENT' as const,
      documentId: p.id,
      actorId,
    };
    const of = await this.ledger.post(tx, {
      ...line,
      direction: 'OUT',
      amount: p.amount,
    });
    await postBankCharges(this.ledger, tx, {
      ...line,
      charges: p.bankCharges,
      of,
    });
  }
}

/** The same supplier invoice number twice (its unique index). */
function duplicateInvoice(e: unknown): never {
  const duplicate =
    (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') ||
    (e instanceof Error &&
      e.message.includes('transport_claims_supplier_invoice'));
  if (duplicate) throw new ConflictException('رقم فاتورة المورد مسجّل مسبقاً');
  throw e;
}
