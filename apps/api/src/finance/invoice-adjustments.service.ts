import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvoiceAdjustment } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser, can } from '../auth/auth-user';
import { alertUsers, usersWithPermission } from '../inbox/alert-users';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { decimal, todayCairo } from './money';
import { ShipmentAccountService } from './shipment-account.service';

const RELATIONS = 'finance.collections.manage';

/**
 * A line's price changed on an approved invoice (a discount, or more). Financial relations
 * applies it at once; the client accountant asks for it and financial relations decides.
 * A shipment paid in full is changed by the CEO only. An invoice with an e-invoice serial
 * takes a new one. The VAT follows the invoice's rate; the books post the difference on
 * the day it is applied, and the client's running account follows.
 */
@Injectable()
export class InvoiceAdjustmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly accounts: ShipmentAccountService,
  ) {}

  async create(
    actor: AuthUser,
    invoiceId: number,
    dto: {
      lineId: number;
      unitPrice: number;
      reason: string;
      taxSerial?: string;
    },
  ) {
    const shipmentId = await this.prisma.$transaction(async (tx) => {
      const invoice = await this.editable(tx, actor, invoiceId);
      const line = invoice.lines.find((l) => l.id === dto.lineId);
      if (!line)
        throw new NotFoundException('البند غير موجود على هذه الفاتورة');
      const price = decimal(dto.unitPrice);
      if (price.equals(line.unitPrice))
        throw new BadRequestException('السعر الجديد هو السعر الحالي نفسه');
      const serial = await this.newSerial(tx, invoice, dto.taxSerial);
      const waiting = await tx.invoiceAdjustment.findFirst({
        where: { lineId: line.id, status: 'PENDING' },
      });
      if (waiting)
        throw new ConflictException(
          'على هذا البند طلب تعديل بانتظار قرار مدير العلاقات المالية',
        );
      const adjustment = await tx.invoiceAdjustment.create({
        data: {
          invoiceId,
          lineId: line.id,
          description: line.description,
          quantity: line.quantity,
          oldUnitPrice: line.unitPrice,
          newUnitPrice: price,
          revenue: line.revenue,
          reason: dto.reason,
          oldTaxSerial: invoice.taxSerial,
          newTaxSerial: serial,
          requestedById: actor.id,
        },
      });
      if (can(actor, RELATIONS)) {
        await this.apply(tx, actor, adjustment);
      } else {
        await alertUsers(tx, await usersWithPermission(tx, RELATIONS), {
          kind: 'INVOICE_ADJUSTMENT',
          key: `INVOICE_ADJUSTMENT:${adjustment.id}`,
          title: `طلب تعديل الفاتورة ${invoice.invoiceNo}`,
          body: `${line.description}: من ${line.unitPrice.toFixed(2)} إلى ${price.toFixed(2)} على الشحنة ${invoice.shipment.fileNo}. السبب: ${dto.reason}`,
          link: `/shipment-accounts/${invoice.shipmentId}`,
          shipmentId: invoice.shipmentId,
          exceptUserId: actor.id,
        });
      }
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'invoice_adjustment',
          entityId: adjustment.id,
          after: adjustment,
        },
        tx,
      );
      return invoice.shipmentId;
    });
    return this.accounts.get(shipmentId);
  }

  /** Financial relations' decision on a client accountant's request. */
  async decide(actor: AuthUser, id: number, approve: boolean, reason?: string) {
    const shipmentId = await this.prisma.$transaction(async (tx) => {
      const adjustment = await tx.invoiceAdjustment.findUnique({
        where: { id },
        include: { invoice: { select: { shipmentId: true, invoiceNo: true } } },
      });
      if (!adjustment) throw new NotFoundException('الطلب غير موجود');
      if (adjustment.status !== 'PENDING')
        throw new BadRequestException('تم البت في هذا الطلب من قبل');
      if (approve) {
        const invoice = await this.editable(tx, actor, adjustment.invoiceId);
        if (adjustment.newTaxSerial)
          await this.newSerial(tx, invoice, adjustment.newTaxSerial);
        await this.apply(tx, actor, adjustment);
      } else {
        if (!reason || reason.trim().length < 3)
          throw new BadRequestException('اكتب سبب الرفض');
        await tx.invoiceAdjustment.update({
          where: { id },
          data: {
            status: 'REJECTED',
            decidedById: actor.id,
            decidedAt: new Date(),
            rejectionReason: reason.trim(),
          },
        });
      }
      await alertUsers(tx, [adjustment.requestedById], {
        kind: 'INVOICE_ADJUSTMENT',
        key: `INVOICE_ADJUSTMENT_DECIDED:${id}`,
        title: approve
          ? `تمت الموافقة على تعديل الفاتورة ${adjustment.invoice.invoiceNo}`
          : `رُفض طلب تعديل الفاتورة ${adjustment.invoice.invoiceNo}`,
        body: approve
          ? `${adjustment.description}: ${adjustment.newUnitPrice.toFixed(2)}`
          : `السبب: ${reason?.trim() ?? ''}`,
        link: `/shipment-accounts/${adjustment.invoice.shipmentId}`,
        shipmentId: adjustment.invoice.shipmentId,
        exceptUserId: actor.id,
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: approve ? 'APPROVE' : 'REJECT',
          entity: 'invoice_adjustment',
          entityId: id,
          before: adjustment,
          ...(reason ? { after: { reason } } : {}),
        },
        tx,
      );
      return adjustment.invoice.shipmentId;
    });
    return this.accounts.get(shipmentId);
  }

  /** An approved, live invoice; a shipment paid in full by the CEO only. */
  private async editable(tx: Tx, actor: AuthUser, invoiceId: number) {
    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        lines: true,
        shipment: {
          select: {
            fileNo: true,
            account: { select: { paymentStatus: true } },
          },
        },
      },
    });
    if (!invoice) throw new NotFoundException('الفاتورة غير موجودة');
    if (invoice.voidedAt)
      throw new BadRequestException('هذه الفاتورة ممسوحة أو ملغاة');
    if (invoice.approvalStatus !== 'APPROVED')
      throw new BadRequestException(
        'تُعدَّل الفاتورة بعد اعتمادها، وقبل ذلك تُرفض لتعود إلى محاسب العميل',
      );
    if (
      invoice.shipment.account?.paymentStatus === 'PAID' &&
      !actor.role.isSystem &&
      !can(actor, 'finance.invoices.edit')
    )
      throw new ForbiddenException(
        'الشحنة مسددة بالكامل: تعديل فواتيرها لمن له صلاحية «تعديل فواتير الشحنة بعد اعتمادها»',
      );
    return invoice;
  }

  /**
   * An invoice with an e-invoice serial typed by hand takes a new one, not used on
   * another invoice. One on the tax portal takes it from there by itself.
   */
  private async newSerial(
    tx: Tx,
    invoice: { id: number; taxSerial: string | null; etaStatus: string | null },
    serial?: string | null,
  ) {
    const value = serial?.trim() || null;
    if (!invoice.taxSerial || invoice.etaStatus) return null;
    if (!value)
      throw new BadRequestException(
        `للفاتورة سيريال ضرائب (${invoice.taxSerial}): أدخل السيريال الجديد بعد التعديل`,
      );
    if (value.toLowerCase() === invoice.taxSerial.toLowerCase())
      throw new BadRequestException('أدخل سيريالاً جديداً غير السيريال الحالي');
    const taken = await tx.invoice.findFirst({
      where: {
        id: { not: invoice.id },
        taxSerial: { equals: value, mode: 'insensitive' },
      },
      select: { invoiceNo: true },
    });
    if (taken)
      throw new BadRequestException(
        `السيريال ${value} مسجّل على فاتورة ${taken.invoiceNo}`,
      );
    return value;
  }

  /** The line's new price on the invoice, its VAT again at the invoice's rate. */
  private async apply(tx: Tx, actor: AuthUser, adjustment: InvoiceAdjustment) {
    const invoice = await tx.invoice.findUniqueOrThrow({
      where: { id: adjustment.invoiceId },
    });
    const line = await tx.invoiceLine.findUniqueOrThrow({
      where: { id: adjustment.lineId },
    });
    if (!line.unitPrice.equals(adjustment.oldUnitPrice))
      throw new ConflictException(
        'تغيّر سعر البند بعد الطلب: اطلب التعديل من جديد',
      );
    const lineTotal = line.quantity
      .times(adjustment.newUnitPrice)
      .toDecimalPlaces(2);
    const deltaSubtotal = lineTotal.minus(line.total);
    const subtotal = invoice.subtotal.plus(deltaSubtotal);
    const vatAmount = subtotal
      .times(invoice.vatRate)
      .dividedBy(100)
      .toDecimalPlaces(2);
    const deltaVat = vatAmount.minus(invoice.vatAmount);
    const total = subtotal.plus(vatAmount).minus(invoice.wht);
    if (total.lessThan(0))
      throw new BadRequestException('لا تصبح الفاتورة بالسالب');
    await tx.invoiceLine.update({
      where: { id: line.id },
      data: { unitPrice: adjustment.newUnitPrice, total: lineTotal },
    });
    await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        subtotal,
        vatAmount,
        total,
        ...(adjustment.newTaxSerial
          ? { taxSerial: adjustment.newTaxSerial }
          : {}),
        version: { increment: 1 },
      },
    });
    await tx.invoiceAdjustment.update({
      where: { id: adjustment.id },
      data: {
        status: 'APPLIED',
        deltaSubtotal,
        deltaVat,
        adjustmentDate: todayCairo(),
        decidedById: actor.id,
        decidedAt: new Date(),
      },
    });
    await this.accounts.recomputePayment(tx, invoice.shipmentId);
  }
}
