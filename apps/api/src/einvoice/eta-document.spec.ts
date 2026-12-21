import { Prisma } from '@prisma/client';
import {
  etaCanonical,
  etaDocument,
  etaProblems,
  issuedAt,
} from './eta-document';

const D = (v: number | string) => new Prisma.Decimal(v);
const issuer = {
  taxNumber: '100000001',
  etaName: 'شركة تجريبية',
  activityCode: '4923',
  governorate: 'الاسكندرية',
  city: 'الاسكندرية',
  street: 'شارع تجريبي',
  buildingNumber: '1',
  branchId: '0',
  clearanceItemCode: 'EG-100000001-C',
  truckingItemCode: 'EG-100000001-N',
};
const receiver = {
  name: 'مصنع تجريبي',
  taxNumber: '200000002',
  governorate: 'الشرقية',
  city: 'العاشر من رمضان',
  street: 'المنطقة الصناعية',
  buildingNumber: '254',
};
const invoice = (
  type: 'CLEARANCE' | 'TRUCKING',
  rate: number,
  total: number,
) => ({
  type,
  invoiceNo: 'HL0002',
  invoiceDate: new Date('2026-12-02T00:00:00Z'),
  vatRate: D(rate),
  lines: [
    { description: type, quantity: D(1), unitPrice: D(total), total: D(total) },
  ],
  fileNo: 'HL26-0001',
  certificateNo: '632564',
});

describe('the e-invoice document', () => {
  it('issues at midnight in Cairo (22:00 UTC the day before, as the portal prints it)', () => {
    expect(issuedAt(new Date('2026-12-02T00:00:00Z'))).toBe(
      '2026-12-01T22:00:00Z',
    );
  });

  it("issued on its date: the moment it was issued (the whole of the portal's days kept)", () => {
    // 18:50 in Cairo on the invoice's date
    expect(
      issuedAt(
        new Date('2026-12-12T00:00:00Z'),
        new Date('2026-12-12T16:50:42.123Z'),
      ),
    ).toBe('2026-12-12T16:50:42Z');
  });

  it("issued after its date: the end of the invoice's day in Cairo", () => {
    expect(
      issuedAt(
        new Date('2026-12-06T00:00:00Z'),
        new Date('2026-12-12T09:00:00Z'),
      ),
    ).toBe('2026-12-06T21:59:59Z');
  });

  it('issued late in the evening in Cairo: still its date', () => {
    // 23:30 in Cairo on the 12th is 21:30 UTC
    expect(
      issuedAt(
        new Date('2026-12-12T00:00:00Z'),
        new Date('2026-12-12T21:30:00Z'),
      ),
    ).toBe('2026-12-12T21:30:00Z');
  });

  it('its number on the portal: the tax serial typed for it, else its own number', () => {
    const own = etaDocument(
      invoice('CLEARANCE', 10, 1000),
      issuer,
      receiver,
      '1.0',
    );
    expect(own.internalID).toBe(invoice('CLEARANCE', 10, 1000).invoiceNo);
    const typed = etaDocument(
      { ...invoice('CLEARANCE', 10, 1000), internalId: 'SI500' },
      issuer,
      receiver,
      '1.0',
    );
    expect(typed.internalID).toBe('SI500');
  });

  it('CLEARANCE: the table tax 10% (T2 Tbl01), like the office’s invoices on the portal', () => {
    const doc = etaDocument(
      invoice('CLEARANCE', 10, 6000),
      issuer,
      receiver,
      '1.0',
    );
    expect(doc.issuer).toMatchObject({ id: '100000001', type: 'B' });
    expect(doc.receiver).toMatchObject({ id: '200000002', type: 'B' });
    expect(doc.invoiceLines[0]).toMatchObject({
      itemType: 'EGS',
      itemCode: 'EG-100000001-C',
      salesTotal: 6000,
      netTotal: 6000,
      total: 6600,
      taxableItems: [
        { taxType: 'T2', subType: 'Tbl01', rate: 10, amount: 600 },
      ],
    });
    expect(doc.taxTotals).toEqual([{ taxType: 'T2', amount: 600 }]);
    expect(doc.totalAmount).toBe(6600);
    expect(doc.salesOrderDescription).toBe(
      'تخليص عملية HL26-0001 شهادة 632564',
    );
  });

  it('TRUCKING: VAT 14% (T1 V009)', () => {
    const doc = etaDocument(
      invoice('TRUCKING', 14, 21275),
      issuer,
      receiver,
      '1.0',
    );
    expect(doc.invoiceLines[0].taxableItems).toEqual([
      { taxType: 'T1', subType: 'V009', rate: 14, amount: 2978.5 },
    ]);
    expect(doc.totalAmount).toBe(24253.5);
  });

  it('an export shipment’s invoice: no tax line at all', () => {
    const doc = etaDocument(
      invoice('TRUCKING', 0, 21125),
      issuer,
      receiver,
      '0.9',
    );
    expect(doc.invoiceLines[0].taxableItems).toEqual([]);
    expect(doc.taxTotals).toEqual([]);
    expect(doc.totalAmount).toBe(21125);
    expect(doc.documentTypeVersion).toBe('0.9');
  });

  it('names what keeps it from being sent', () => {
    expect(etaProblems(issuer, receiver, 'CLEARANCE')).toEqual([]);
    expect(
      etaProblems(
        issuer,
        { ...receiver, taxNumber: '12', street: null },
        'STATEMENT',
      ),
    ).toEqual([
      'تُرسَل فواتير CLEARANCE وTRUCKING والفواتير الإضافية فقط',
      'الرقم الضريبي للمصنع ليس 9 أرقام',
      'عنوان المصنع للفاتورة الإلكترونية غير مكتمل (المحافظة، المدينة، الشارع، رقم المبنى)',
    ]);
  });
});

describe('the credit and debit notes', () => {
  it('a credit note references its invoice, its line the amount taken off', () => {
    const doc = etaDocument(
      {
        ...invoice('CLEARANCE', 10, 1000),
        invoiceNo: 'HL0002-C1',
        documentType: 'C',
        references: ['UUID-OF-HL0002'],
      },
      issuer,
      receiver,
      '1.0',
    );
    expect(doc.documentType).toBe('C');
    expect(doc.references).toEqual(['UUID-OF-HL0002']);
    expect(doc.totalAmount).toBe(1100);
  });
});

describe('the text the portal signs', () => {
  it('names in capitals, values in quotes, an array’s name before each item', () => {
    expect(
      etaCanonical({
        issuer: { type: 'B', id: '100' },
        documentType: 'I',
        totalAmount: 6600.5,
        taxTotals: [{ taxType: 'T2', amount: 600 }],
        references: ['U1', 'U2'],
        signatures: [{ value: 'x' }],
      }),
    ).toBe(
      '"ISSUER""TYPE""B""ID""100""DOCUMENTTYPE""I""TOTALAMOUNT""6600.5"' +
        '"TAXTOTALS""TAXTOTALS""TAXTYPE""T2""AMOUNT""600"' +
        '"REFERENCES""REFERENCES""U1""REFERENCES""U2"',
    );
  });
});
