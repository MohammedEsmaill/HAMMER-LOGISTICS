import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { pageArgs } from '../common/dto/list-query.dto';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { isSpecialShipment } from '../shipments/special-case';
import { APPROVAL_RESET, assertCanEdit } from './approvals/approval.service';
import { claimDocument } from './document-version';
import {
  CreateExtraInvoiceDto,
  ExtraInvoicesQueryDto,
  UpdateExtraInvoiceDto,
} from './dto/extra-invoice.dto';
import { typedSerial } from './invoice-number';
import { decimal } from './money';
import { openDate } from './days';

const INCLUDE = {
  lines: { orderBy: { lineNo: 'asc' } },
  issuingCompany: { select: { id: true, name: true } },
  shipment: {
    select: {
      id: true,
      fileNo: true,
      client: { select: { id: true, name: true } },
    },
  },
  createdBy: { select: { id: true, email: true } },
} satisfies Prisma.InvoiceInclude;

/** The number after another: its last digits one up, as wide as they were (HR0118 → HR0119). */
export function nextNumber(no: string): string | null {
  const m = /^(.*?)(\d+)$/.exec(no);
  if (!m) return null;
  const n = String(Number(m[2]) + 1).padStart(m[2].length, '0');
  return `${m[1]}${n}`;
}

/**
 * فاتورة إضافية: an invoice beside a shipment's own, for a regular client: its lines typed
 * by hand, from any of our issuing companies, VAT 0 or 14%, EGP. It goes on the shipment
 * (its invoices, documents and profit), the client's account once approved, and the tax
 * portal when it carries VAT. Its number continues the company's (its tax serial), and
 * the accountant may change it. It is approved on its own, not with the shipment's.
 */
@Injectable()
export class ExtraInvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser, q: ExtraInvoicesQueryDto) {
    const where: Prisma.InvoiceWhereInput = {
      type: 'EXTRA',
      voidedAt: null,
      ...(q.issuingCompanyId ? { issuingCompanyId: q.issuingCompanyId } : {}),
      ...(q.status
        ? {
            approvalStatus:
              q.status as Prisma.EnumApprovalStatusFilter['equals'],
          }
        : {}),
      shipment: {
        ...(q.clientId ? { clientId: q.clientId } : {}),
        // the client accountant: his own clients
        ...(actor.clientIds ? { clientId: { in: actor.clientIds } } : {}),
      },
      ...(q.search
        ? {
            OR: [
              { invoiceNo: { contains: q.search, mode: 'insensitive' } },
              { taxSerial: { contains: q.search, mode: 'insensitive' } },
              {
                shipment: {
                  fileNo: { contains: q.search, mode: 'insensitive' },
                },
              },
              {
                shipment: {
                  client: { name: { contains: q.search, mode: 'insensitive' } },
                },
              },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        include: INCLUDE,
        orderBy: [{ invoiceDate: 'desc' }, { id: 'desc' }],
        ...pageArgs(q),
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  async get(id: number) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, type: 'EXTRA' },
      include: INCLUDE,
    });
    if (!invoice) throw new NotFoundException('الفاتورة غير موجودة');
    return invoice;
  }

  /**
   * The company's next number: after its last tax serial (or extra invoice) here, else its
   * first letters and 0001.
   */
  async nextNo(issuingCompanyId: number) {
    const company = await this.prisma.issuingCompany.findUnique({
      where: { id: issuingCompanyId },
    });
    if (!company) throw new NotFoundException('الشركة المصدرة غير موجودة');
    const recent = await this.prisma.invoice.findMany({
      where: { issuingCompanyId, voidedAt: null },
      select: { type: true, invoiceNo: true, taxSerial: true, etaUuid: true },
      orderBy: { id: 'desc' },
      take: 50,
    });
    for (const i of recent) {
      const last = typedSerial(i) ?? (i.type === 'EXTRA' ? i.invoiceNo : null);
      const next = last ? nextNumber(last) : null;
      if (next && !(await this.taken(this.prisma, next)))
        return { invoiceNo: next };
    }
    const letters =
      company.name
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 2)
        .toUpperCase() || 'EX';
    let no = `${letters}0001`;
    while (await this.taken(this.prisma, no)) no = nextNumber(no)!;
    return { invoiceNo: no };
  }

  async create(actor: AuthUser, dto: CreateExtraInvoiceDto) {
    const id = await this.prisma.$transaction(async (tx) => {
      await this.checkShipment(tx, dto.shipmentId);
      await this.checkCompany(tx, dto.issuingCompanyId);
      const invoiceNo = dto.invoiceNo.toUpperCase();
      if (await this.taken(tx, invoiceNo))
        throw new ConflictException(
          `رقم الفاتورة ${invoiceNo} مستخدم من قبل: اختر رقماً آخر`,
        );
      const money = this.amounts(dto);
      const invoice = await tx.invoice.create({
        data: {
          shipmentId: dto.shipmentId,
          type: 'EXTRA',
          currency: 'EGP',
          invoiceNo,
          // the company's numbering on the tax portal
          taxSerial: invoiceNo,
          issuingCompanyId: dto.issuingCompanyId,
          invoiceDate: await openDate(tx, dto.invoiceDate, 'التاريخ'),
          vatRate: dto.vatRate,
          ...money.totals,
          notes: dto.notes,
          createdById: actor.id,
          lines: { create: money.lines },
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'CREATE',
          entity: 'invoice',
          entityId: invoice.id,
          after: { ...invoice, lines: dto.lines },
        },
        tx,
      );
      return invoice.id;
    });
    return this.get(id);
  }

  /** Until it is approved and before the tax portal has it: who made it, or the CEO. */
  async update(actor: AuthUser, id: number, dto: UpdateExtraInvoiceDto) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'INVOICE', id, dto.version);
      const before = await this.editable(tx, id);
      const { resetApproval } = assertCanEdit(actor, before);
      await this.checkShipment(tx, dto.shipmentId);
      await this.checkCompany(tx, dto.issuingCompanyId);
      const invoiceNo = dto.invoiceNo.toUpperCase();
      if (
        invoiceNo !== before.invoiceNo &&
        (await this.taken(tx, invoiceNo, id))
      )
        throw new ConflictException(
          `رقم الفاتورة ${invoiceNo} مستخدم من قبل: اختر رقماً آخر`,
        );
      const money = this.amounts(dto);
      await tx.invoiceLine.deleteMany({ where: { invoiceId: id } });
      const after = await tx.invoice.update({
        where: { id },
        data: {
          shipmentId: dto.shipmentId,
          invoiceNo,
          taxSerial: invoiceNo,
          issuingCompanyId: dto.issuingCompanyId,
          invoiceDate:
            dto.invoiceDate !== undefined
              ? await openDate(tx, dto.invoiceDate, 'التاريخ', actor)
              : undefined,
          vatRate: dto.vatRate,
          ...money.totals,
          notes: dto.notes ?? null,
          lines: { create: money.lines },
          // a rejected one goes back for approval once corrected
          ...(resetApproval || before.approvalStatus === 'REJECTED'
            ? APPROVAL_RESET
            : {}),
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'invoice',
          entityId: id,
          before,
          after: { ...after, lines: dto.lines },
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** Taken off before it is approved: kept in the record, voided. */
  async remove(actor: AuthUser, id: number, version: number) {
    await this.prisma.$transaction(async (tx) => {
      await claimDocument(tx, 'INVOICE', id, version);
      const before = await this.editable(tx, id);
      assertCanEdit(actor, before);
      await tx.invoice.update({
        where: { id },
        data: {
          voidedAt: new Date(),
          voidedById: actor.id,
          // its number is free again
          taxSerial: null,
          notes: 'مُسحت قبل الاعتماد',
        },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'DELETE',
          entity: 'invoice',
          entityId: id,
          before,
        },
        tx,
      );
    });
  }

  private async editable(tx: Tx, id: number) {
    const before = await tx.invoice.findFirst({
      where: { id, type: 'EXTRA' },
    });
    if (!before) throw new NotFoundException('الفاتورة غير موجودة');
    if (before.voidedAt) throw new BadRequestException('مُسحت هذه الفاتورة');
    if (before.approvalStatus === 'APPROVED')
      throw new ForbiddenException('اعتُمدت الفاتورة: لا تُعدَّل ولا تُمسح');
    if (before.etaStatus)
      throw new ForbiddenException(
        'الفاتورة على منظومة الفاتورة الإلكترونية: لا تُعدَّل',
      );
    return before;
  }

  /** A number in use: an invoice's own number or tax serial, not voided. */
  private async taken(db: Tx | PrismaService, no: string, except = 0) {
    const hit = await db.invoice.findFirst({
      where: {
        id: { not: except },
        OR: [
          { taxSerial: { equals: no, mode: 'insensitive' } },
          {
            invoiceNo: { equals: no, mode: 'insensitive' },
            voidedAt: null,
          },
        ],
      },
      select: { id: true },
    });
    return !!hit;
  }

  private async checkShipment(tx: Tx, shipmentId: number) {
    const shipment = await tx.shipment.findUnique({
      where: { id: shipmentId },
      select: { id: true },
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');
    if (await isSpecialShipment(tx, shipmentId))
      throw new BadRequestException(
        'الفاتورة الإضافية للعملاء العاديين، وليست لعملاء الحالة الخاصة',
      );
  }

  private async checkCompany(tx: Tx, id: number) {
    const company = await tx.issuingCompany.findUnique({ where: { id } });
    if (!company) throw new BadRequestException('الشركة المصدرة غير موجودة');
  }

  /** The lines with their totals, and the invoice's (our revenue, VAT on top). */
  private amounts(dto: CreateExtraInvoiceDto) {
    const lines = dto.lines.map((l, i) => {
      const quantity = new Prisma.Decimal(l.quantity);
      const unitPrice = decimal(l.unitPrice);
      return {
        lineNo: i + 1,
        description: l.description,
        quantity,
        unitPrice,
        total: quantity.times(unitPrice).toDecimalPlaces(2),
        revenue: 'CLEARANCE',
      };
    });
    const subtotal = lines.reduce(
      (s, l) => s.plus(l.total),
      new Prisma.Decimal(0),
    );
    const vatAmount = subtotal
      .times(dto.vatRate)
      .dividedBy(100)
      .toDecimalPlaces(2);
    return {
      lines,
      totals: { subtotal, vatAmount, total: subtotal.plus(vatAmount) },
    };
  }
}
