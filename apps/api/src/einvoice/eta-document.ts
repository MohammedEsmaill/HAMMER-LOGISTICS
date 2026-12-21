import { Prisma } from '@prisma/client';

/**
 * An invoice as the tax portal's e-invoice document (version 1.0, or 0.9 unsigned on
 * the test portal): the issuer (the company it went out in the name of), the receiver
 * (the factory), one line per invoice line with the issuer's EGS code, and the tax of
 * the invoice: the table tax 10% on CLEARANCE, VAT 14% on TRUCKING, none on an export
 * shipment's. Pure: everything it needs is passed in.
 */

export interface EtaIssuer {
  taxNumber: string;
  etaName: string;
  activityCode: string;
  governorate: string;
  city: string;
  street: string;
  buildingNumber: string;
  branchId: string;
  clearanceItemCode: string;
  truckingItemCode: string;
}

export interface EtaReceiver {
  name: string;
  taxNumber: string;
  governorate: string | null;
  city: string | null;
  street: string | null;
  buildingNumber: string | null;
}

export interface EtaInvoice {
  type: 'CLEARANCE' | 'TRUCKING' | 'EXTRA';
  /** I an invoice; C a credit note (less), D a debit note (more) on the invoice it references */
  documentType?: 'I' | 'C' | 'D';
  /** a note's invoice on the portal (its uuid) */
  references?: string[];
  invoiceNo: string;
  /** its number on the portal (internalID): the tax serial typed for it, else its number */
  internalId?: string;
  invoiceDate: Date;
  /** the moment it was issued: its time is sent when it is on the invoice's date */
  issuedOn?: Date;
  vatRate: Prisma.Decimal;
  lines: {
    description: string;
    quantity: Prisma.Decimal;
    unitPrice: Prisma.Decimal;
    total: Prisma.Decimal;
  }[];
  /** the shipment's file and certificate numbers: the sales order's text */
  fileNo: string;
  certificateNo: string | null;
}

/** The tax of each invoice on the portal: its type and sub type. */
const TAX = {
  CLEARANCE: { taxType: 'T2', subType: 'Tbl01' }, // ضريبة الجدول (نسبية)
  TRUCKING: { taxType: 'T1', subType: 'V009' }, // ضريبة القيمة المضافة، سلعة عامة
  // فاتورة إضافية: VAT, on the clearance item code (a service of ours)
  EXTRA: { taxType: 'T1', subType: 'V009' },
} as const;

const r5 = (d: Prisma.Decimal) => Number(d.toDecimalPlaces(5));

/** What keeps an invoice from being sent, in Arabic (empty when it can go). */
export function etaProblems(
  issuer: EtaIssuer | null,
  receiver: EtaReceiver,
  type: string,
): string[] {
  const problems: string[] = [];
  if (type !== 'CLEARANCE' && type !== 'TRUCKING' && type !== 'EXTRA')
    problems.push('تُرسَل فواتير CLEARANCE وTRUCKING والفواتير الإضافية فقط');
  if (!issuer) return [...problems, 'لا توجد شركة مُصدِرة'];
  if (!/^\d{9}$/.test(issuer.taxNumber))
    problems.push('رقم التسجيل الضريبي للشركة المُصدِرة غير مكتمل');
  if (!/^\d{4}$/.test(issuer.activityCode))
    problems.push('كود نشاط الشركة المُصدِرة غير مكتمل');
  if (
    !issuer.etaName ||
    !issuer.governorate ||
    !issuer.city ||
    !issuer.street ||
    !issuer.buildingNumber
  )
    problems.push('عنوان الشركة المُصدِرة في الإعدادات غير مكتمل');
  const code =
    type === 'TRUCKING' ? issuer.truckingItemCode : issuer.clearanceItemCode;
  if (!code)
    problems.push(
      `كود صنف ${type === 'TRUCKING' ? 'النقل' : 'التخليص'} غير مسجَّل للشركة المُصدِرة`,
    );
  if (!/^\d{9}$/.test(receiver.taxNumber))
    problems.push('الرقم الضريبي للمصنع ليس 9 أرقام');
  if (
    !receiver.governorate ||
    !receiver.city ||
    !receiver.street ||
    !receiver.buildingNumber
  )
    problems.push(
      'عنوان المصنع للفاتورة الإلكترونية غير مكتمل (المحافظة، المدينة، الشارع، رقم المبنى)',
    );
  return problems;
}

/** Midnight in Cairo of a day (YYYY-MM-DD), as a UTC moment. */
function cairoMidnight(day: string): Date {
  // Cairo is UTC+2 (or +3 in summer time): its midnight is the evening before in UTC
  const probe = new Date(`${day}T12:00:00Z`);
  const offset =
    Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'Africa/Cairo',
        hour: 'numeric',
        hourCycle: 'h23',
      }).format(probe),
    ) - 12;
  const utc = new Date(`${day}T00:00:00Z`);
  utc.setUTCHours(utc.getUTCHours() - offset);
  return utc;
}

const utcText = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

/**
 * The date and time it was issued, in UTC: the moment it was issued when that is on the
 * invoice's date (Cairo); the end of the invoice's day when it was issued later (a past
 * date); else, or without the moment, the start of the invoice's day. The portal takes a
 * document a few days after this, so the real time keeps the whole of its days.
 */
export function issuedAt(invoiceDate: Date, issuedOn?: Date): string {
  const day = invoiceDate.toISOString().slice(0, 10);
  if (issuedOn) {
    const issuedDay = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
    }).format(issuedOn);
    if (issuedDay === day) return utcText(issuedOn);
    if (issuedDay > day) {
      const next = new Date(`${day}T12:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      const end = cairoMidnight(next.toISOString().slice(0, 10));
      end.setUTCSeconds(end.getUTCSeconds() - 1);
      return utcText(end);
    }
  }
  return utcText(cairoMidnight(day));
}

export function etaDocument(
  invoice: EtaInvoice,
  issuer: EtaIssuer,
  receiver: EtaReceiver,
  version: '1.0' | '0.9',
) {
  const rate = invoice.vatRate;
  const tax = TAX[invoice.type];
  const itemCode =
    invoice.type === 'TRUCKING'
      ? issuer.truckingItemCode
      : issuer.clearanceItemCode;
  const taxes = invoice.lines.map((l) =>
    rate.gt(0) ? l.total.times(rate).dividedBy(100) : new Prisma.Decimal(0),
  );
  const invoiceLines = invoice.lines.map((l, i) => {
    const salesTotal = l.total;
    const taxAmount = taxes[i];
    return {
      description: l.description,
      itemType: 'EGS',
      itemCode,
      unitType: 'EA',
      quantity: r5(l.quantity),
      internalCode: invoice.type,
      salesTotal: r5(salesTotal),
      total: r5(salesTotal.plus(taxAmount)),
      valueDifference: 0,
      totalTaxableFees: 0,
      netTotal: r5(salesTotal),
      itemsDiscount: 0,
      unitValue: { currencySold: 'EGP', amountEGP: r5(l.unitPrice) },
      discount: { rate: 0, amount: 0 },
      taxableItems: rate.gt(0)
        ? [
            {
              taxType: tax.taxType,
              amount: r5(taxAmount),
              subType: tax.subType,
              rate: r5(rate),
            },
          ]
        : [],
    };
  });
  const sales = invoice.lines.reduce(
    (t, l) => t.plus(l.total),
    new Prisma.Decimal(0),
  );
  const taxTotal = taxes.reduce((t, x) => t.plus(x), new Prisma.Decimal(0));
  const kind = invoice.type === 'TRUCKING' ? 'نقل' : 'تخليص';
  return {
    issuer: {
      address: {
        branchID: issuer.branchId || '0',
        country: 'EG',
        governate: issuer.governorate,
        regionCity: issuer.city,
        street: issuer.street,
        buildingNumber: issuer.buildingNumber,
      },
      type: 'B',
      id: issuer.taxNumber,
      name: issuer.etaName,
    },
    receiver: {
      address: {
        country: 'EG',
        governate: receiver.governorate ?? '',
        regionCity: receiver.city ?? '',
        street: receiver.street ?? '',
        buildingNumber: receiver.buildingNumber ?? '',
      },
      type: 'B',
      id: receiver.taxNumber,
      name: receiver.name,
    },
    documentType: invoice.documentType ?? 'I',
    ...(invoice.references?.length ? { references: invoice.references } : {}),
    documentTypeVersion: version,
    dateTimeIssued: issuedAt(invoice.invoiceDate, invoice.issuedOn),
    taxpayerActivityCode: issuer.activityCode,
    internalID: invoice.internalId ?? invoice.invoiceNo,
    salesOrderReference: invoice.fileNo,
    salesOrderDescription: [
      kind,
      'عملية',
      invoice.fileNo,
      ...(invoice.certificateNo ? ['شهادة', invoice.certificateNo] : []),
    ].join(' '),
    invoiceLines,
    totalDiscountAmount: 0,
    totalSalesAmount: r5(sales),
    netAmount: r5(sales),
    taxTotals: taxTotal.gt(0)
      ? [{ taxType: tax.taxType, amount: r5(taxTotal) }]
      : [],
    totalAmount: r5(sales.plus(taxTotal)),
    extraDiscountAmount: 0,
    totalItemsDiscountAmount: 0,
  };
}

export type EtaDocument = ReturnType<typeof etaDocument>;

/**
 * The document as the tax portal signs and checks it (its "serialization"): each
 * property's name in capitals in quotes, then its value; a value in quotes as it is in
 * the JSON sent (numbers as JSON writes them); an array's name once, then before each
 * of its items again. The signatures are left out. The signing service signs this text.
 */
export function etaCanonical(value: unknown): string {
  if (value === null || value === undefined) return '""';
  if (typeof value === 'string') return `"${value}"`;
  if (typeof value === 'number' || typeof value === 'boolean')
    return `"${String(value)}"`;
  if (typeof value !== 'object') return '""';
  let out = '';
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    if (key === 'signatures') continue;
    const name = `"${key.toUpperCase()}"`;
    if (Array.isArray(v)) {
      out += name;
      for (const item of v) out += name + etaCanonical(item);
    } else out += name + etaCanonical(v);
  }
  return out;
}
