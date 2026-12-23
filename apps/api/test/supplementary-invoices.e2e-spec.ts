import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext, PURPOSE } from './helpers';

/** A valid ISO 6346 number for an owner code + 6 digits. */
function containerNo(prefix: string): string {
  const values: Record<string, number> = {};
  let n = 10;
  for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    if (n % 11 === 0) n++;
    values[l] = n++;
  }
  let sum = 0;
  for (let i = 0; i < 10; i++)
    sum += (values[prefix[i]] ?? Number(prefix[i])) * 2 ** i;
  return `${prefix}${(sum % 11) % 10}`;
}

interface Invoice {
  id: number;
  type: string;
  invoiceNo: string;
  supplement: number | null;
  vatRate: string;
  total: string;
  approvalStatus: string;
  voidedAt: string | null;
  notes: string | null;
  lines: { description: string; total: string }[];
}

/**
 * Dec 2026: once a shipment's invoices are issued nothing more is recorded on it, but a
 * transfer to a shipping line (by bank or the agencies' representative). Confirmed, it
 * goes on a supplementary STATEMENT (-2, -3 …, no VAT), through the approvals on its own;
 * it can be taken off (by who reviews, approves, bills or collects) unless collected.
 */
describe('Supplementary invoices: a transfer billed after the invoices (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: string;
  let clientAccountant: string;
  let auditor: string;
  let manager: string;
  let bank: number;
  let agency: number;
  let shipmentId: number;
  let supplementId: number;

  const view = async () =>
    (
      await ctx
        .api(clientAccountant)
        .get(`/api/finance/shipment-accounts/${shipmentId}`)
        .expect(200)
    ).body as { invoices: Invoice[]; account: { version: number } };
  const transfer = (extra: object = {}) =>
    ctx.api(accountant).post('/api/finance/custodies', {
      shipmentId,
      holderType: 'BANK_TRANSFER',
      purposeId: PURPOSE.DO_AMENDMENT,
      bankAccountId: bank,
      beneficiaryId: agency,
      paymentMethod: 'TRANSFER',
      receiptNo: '6701-26',
      amount: 4200,
      ...extra,
    });

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '67', '67');
    accountant = (await ctx.userWithRole('6710', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    auditor = (await ctx.userWithRole('6711', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    manager = (await ctx.userWithRole('6712', 'ACCOUNTS_MANAGER', 'ACCOUNTS'))
      .token;
    const acc = await ctx.userWithRole('6713', 'CLIENT_ACCOUNTANT', 'ACCOUNTS');
    clientAccountant = acc.token;
    await ctx.prisma.client.updateMany({
      where: { id: { in: [fx.ids.clientA, fx.ids.clientB] } },
      data: { accountantEmployeeId: acc.employeeId },
    });
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك الاستكمالي',
          bankName: 'QNB',
          accountNumber: 'EG6700',
          currency: 'EGP',
          openingBalance: 100000,
        })
        .expect(201)
    ).body.id;
    agency = (
      await ctx
        .api(accountant)
        .post('/api/finance/beneficiaries', {
          name: 'خط ملاحي 67',
          kind: 'SHIPPING_AGENCY',
        })
        .expect(201)
    ).body.id;
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '6700000000000000001',
            mblNumber: 'SP67MBL1',
            containers: [
              {
                containerNo: containerNo('MSKU670001'),
                type: 'HQ40',
                weight: 1000,
              },
            ],
          }),
        )
        .expect(201)
    ).body.id;
    await ctx.prisma.shipment.update({
      where: { id: shipmentId },
      data: { certificateNo: '667701' },
    });
  });
  afterAll(() => closeTestContext(ctx));

  it('the STATEMENT issued with the invoices is numbered -1', async () => {
    await ctx
      .api(clientAccountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/extra-lines`, {
        currency: 'EGP',
        description: 'THC',
        unitPrice: 300,
      })
      .expect(201);
    const done = await ctx
      .api(clientAccountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
        noSettlement: true,
        version: (await view()).account.version,
        confirmEarlyStage: true,
      })
      .expect(201);
    const statement = (done.body.invoices as Invoice[]).find(
      (i) => i.type === 'STATEMENT',
    )!;
    expect(statement).toMatchObject({
      invoiceNo: 'IMP667701-1',
      supplement: null,
    });
    // approved: the shipment finished
    await ctx.prisma.invoice.updateMany({
      where: { shipmentId },
      data: { approvalStatus: 'APPROVED' },
    });
    await ctx.prisma.shipmentAccount.update({
      where: { shipmentId },
      data: { status: 'FINISHED' },
    });
  });

  it('refuses anything but a transfer to a shipping line; the transfer asks first', async () => {
    const custody = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/custodies', {
        shipmentId,
        holderType: 'CLEARER',
        amount: 1000,
        confirmed: true,
      })
      .expect(400);
    expect(custody.body.message).toContain('تحويلات الخطوط الملاحية');
    const claim = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/transport-claims', {
        shipmentId,
        invoiceNo: 'T-67',
        invoiceDate: new Date().toISOString().slice(0, 10),
        amount: 1000,
        total: 1000,
      })
      .expect(400);
    expect(JSON.stringify(claim.body)).toContain('إعادة فتح حساب الشحنة');
    // nor another transport supplier, until the account is reopened
    const supplier = await ctx
      .api(ctx.ceoToken)
      .put(`/api/shipments/${shipmentId}/transport-supplier`, {
        supplierId: null,
      })
      .expect(400);
    expect(JSON.stringify(supplier.body)).toContain('إعادة فتح حساب الشحنة');
    const overview = await ctx
      .api(ctx.ceoToken)
      .get(`/api/shipments/${shipmentId}/transport`)
      .expect(200);
    expect(overview.body.billed).toBe(true);
    // and the trip dates close with the invoices
    const trip = await ctx
      .api(ctx.ceoToken)
      .put(`/api/shipments/${shipmentId}/trips/1`, {
        portLeftAt: new Date().toISOString(),
      })
      .expect(400);
    expect(JSON.stringify(trip.body)).toContain('تواريخ النقلات');
    const ask = await transfer().expect(409);
    expect(ask.body.message).toContain('فاتورة استكمالية');
    // its supplementary invoice goes out at once: the original receipt must be in hand
    const held = await transfer({
      confirmBilled: true,
      receiptHeld: false,
    }).expect(400);
    expect(held.body.message).toContain('والإيصال الأصلي معك');
  });

  it('confirmed, the transfer goes on a supplementary STATEMENT -2 without VAT, and the desks are told', async () => {
    // the bank's charges on the client: in the line's amount, named in its words
    await transfer({ confirmBilled: true, bankCharges: 25 }).expect(201);
    const supplement = (await view()).invoices.find(
      (i) => i.supplement !== null,
    )!;
    expect(supplement).toMatchObject({
      type: 'STATEMENT',
      invoiceNo: 'IMP667701-2',
      supplement: 2,
      vatRate: '0',
      total: '4225',
      approvalStatus: 'PENDING',
    });
    supplementId = supplement.id;
    const lines = await ctx.prisma.invoiceLine.findMany({
      where: { invoiceId: supplementId },
    });
    expect(lines[0].description).toContain(
      '(4,200.00 + BANK CHARGES 25.00)',
    );
    // an invoice issued before the words were written: named when read (and once)
    await ctx.prisma.invoiceLine.update({
      where: { id: lines[0].id },
      data: { description: 'PAYMENT RECEIPT NO-6701-26' },
    });
    const read = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/invoices/${supplementId}`)
      .expect(200);
    expect(read.body.lines[0].description).toBe(
      'PAYMENT RECEIPT NO-6701-26 (4,200.00 + BANK CHARGES 25.00)',
    );
    const told = await ctx.prisma.inboxItem.count({
      where: { kind: 'INVOICE_SUPPLEMENT', shipmentId },
    });
    expect(told).toBeGreaterThan(0);

    // it goes through the approvals on its own; the shipment stays finished
    const version = async () =>
      (
        await ctx.prisma.invoice.findUniqueOrThrow({
          where: { id: supplementId },
        })
      ).version;
    await ctx
      .api(auditor)
      .post(`/api/finance/approvals/INVOICE/${supplementId}/review`, {
        version: await version(),
      })
      .expect(201);
    await ctx
      .api(manager)
      .post(`/api/finance/approvals/INVOICE/${supplementId}/approve`, {
        version: await version(),
      })
      .expect(201);
    const after = await view();
    // the STATEMENT, the CLEARANCE and the supplementary one
    expect(after.invoices.filter((i) => !i.voidedAt)).toHaveLength(3);
    expect(
      after.invoices.find((i) => i.id === supplementId)?.approvalStatus,
    ).toBe('APPROVED');
  });

  it('takes off a supplementary one with who did it, never the first one, never a collected one', async () => {
    const base = (await view()).invoices.find(
      (i) => i.type === 'STATEMENT' && i.supplement === null,
    )!;
    const refused = await ctx
      .api(clientAccountant)
      .delete(`/api/finance/invoices/${base.id}`)
      .expect(400);
    expect(refused.body.message).toContain('الاستكمالية فقط');

    // a third one, collected in full: it stays
    await transfer({
      confirmBilled: true,
      receiptNo: '6702-26',
      amount: 500,
    }).expect(201);
    const third = (await view()).invoices.find((i) => i.supplement === 3)!;
    expect(third.invoiceNo).toBe('IMP667701-3');
    await ctx.prisma.invoice.update({
      where: { id: third.id },
      data: { approvalStatus: 'APPROVED' },
    });
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/collections', {
        clientId: fx.ids.clientA,
        currency: 'EGP',
        // the STATEMENT, the CLEARANCE (7000 + 10%) and both supplementary ones
        amount: 300 + 7700 + 4225 + 500,
        method: 'CASH',
      })
      .expect(201);
    const collected = await ctx
      .api(clientAccountant)
      .delete(`/api/finance/invoices/${third.id}`)
      .expect(400);
    expect(collected.body.message).toContain('حُصِّل');

    // a fourth one, not collected: taken off the same day with who did it, its transfer
    // cancelled and its money back in the bank
    await transfer({
      confirmBilled: true,
      receiptNo: '6703-26',
      amount: 250,
    }).expect(201);
    const fourth = (await view()).invoices.find((i) => i.supplement === 4)!;
    const gone = await ctx
      .api(clientAccountant)
      .delete(`/api/finance/invoices/${fourth.id}`)
      .expect(200);
    const removed = (gone.body.invoices as Invoice[]).find(
      (i) => i.id === fourth.id,
    )!;
    expect(removed.voidedAt).not.toBeNull();
    expect(removed.notes).toContain('مسحها');
    expect(removed.notes).toContain('أُلغي التحويل');
    const back = await ctx.prisma.custody.findFirstOrThrow({
      where: { shipmentId, items: { none: {} }, cancelledAt: { not: null } },
    });
    expect(back.returnedAmount.toString()).toBe('250');
    const balance = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id: bank },
    });
    // 100,000 less the three transfers kept (4,200 + 500): the cancelled one came back
    expect(balance.balance.toString()).toBe(String(100000 - 4225 - 500));
  });

  it('after its day, only financial relations takes one off; the transfer comes back too', async () => {
    await transfer({
      confirmBilled: true,
      receiptNo: '6704-26',
      amount: 150,
    }).expect(201);
    const fifth = (await view()).invoices.find((i) => i.supplement === 5)!;
    await ctx.prisma.invoice.update({
      where: { id: fifth.id },
      data: { createdAt: new Date(Date.now() - 2 * 86400000) },
    });
    const late = await ctx
      .api(clientAccountant)
      .delete(`/api/finance/invoices/${fifth.id}`)
      .expect(403);
    expect(late.body.message).toContain('مدير العلاقات المالية');
    const relations = (
      await ctx.userWithRole('6714', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    const gone = await ctx
      .api(relations)
      .delete(`/api/finance/invoices/${fifth.id}`)
      .expect(200);
    const removed = (gone.body.invoices as Invoice[]).find(
      (i) => i.id === fifth.id,
    )!;
    expect(removed.notes).toContain('أُلغي التحويل');
    // the two transfers on invoices still live are kept
    const kept = await ctx.prisma.custody.count({
      where: { shipmentId, cancelledAt: null, directTransfer: true },
    });
    expect(kept).toBe(2);
    // the books still balance, the cancelled transfers back in the bank
    const [books] = await ctx.prisma.$queryRaw<{ d: string; c: string }[]>`
      SELECT sum("debit")::text AS d, sum("credit")::text AS c FROM "gl_lines_v"`;
    expect(Number(books.d)).toBeCloseTo(Number(books.c), 2);
    const balance = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id: bank },
    });
    expect(balance.balance.toString()).toBe(String(100000 - 4225 - 500));
  });
});
