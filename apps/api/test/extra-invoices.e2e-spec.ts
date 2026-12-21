import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('الفواتير الإضافية: an invoice beside a shipment’s, typed by hand (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: string;
  let horus: number;
  let n = 0;

  const register = async () => {
    n++;
    return (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `28${String(n).padStart(17, '0')}`,
            mblNumber: `QA28MBL${n}`,
          }),
        )
        .expect(201)
    ).body.id as number;
  };
  const body = (shipmentId: number, invoiceNo: string, extra = {}) => ({
    shipmentId,
    issuingCompanyId: horus,
    invoiceNo,
    vatRate: 14,
    lines: [
      { description: 'مصاريف خدمة إضافية', quantity: 1, unitPrice: 8000 },
      { description: 'نقل داخلي', quantity: 2, unitPrice: 1000 },
    ],
    ...extra,
  });

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '28', '28');
    accountant = (
      await ctx.userWithRole('2810', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    horus = (
      await ctx.prisma.issuingCompany.upsert({
        where: { name: 'EXTRA TEST CO' },
        update: {},
        create: { name: 'EXTRA TEST CO' },
      })
    ).id;
  });

  afterAll(() => closeTestContext(ctx));

  it('numbers after the company’s last, refuses a number in use, totals with VAT', async () => {
    const id = await register();
    const first = (
      await ctx
        .api(accountant)
        .get('/api/finance/extra-invoices/next-number')
        .query({ issuingCompanyId: horus })
        .expect(200)
    ).body.invoiceNo;
    expect(first).toBe('EX0001');
    const inv = (
      await ctx
        .api(accountant)
        .post('/api/finance/extra-invoices', body(id, 'XT0118'))
        .expect(201)
    ).body;
    expect(inv).toMatchObject({
      type: 'EXTRA',
      invoiceNo: 'XT0118',
      taxSerial: 'XT0118',
      subtotal: '10000',
      vatAmount: '1400',
      total: '11400',
      approvalStatus: 'PENDING',
    });
    expect(
      (
        await ctx
          .api(accountant)
          .get('/api/finance/extra-invoices/next-number')
          .query({ issuingCompanyId: horus })
          .expect(200)
      ).body.invoiceNo,
    ).toBe('XT0119');
    const dup = await ctx
      .api(accountant)
      .post('/api/finance/extra-invoices', body(id, 'xt0118'))
      .expect(409);
    expect(dup.body.message).toContain('مستخدم');
    const list = (
      await ctx
        .api(accountant)
        .get('/api/finance/extra-invoices')
        .query({ search: 'XT0118' })
        .expect(200)
    ).body;
    expect(list.total).toBe(1);
  });

  it('approved on its own: on the client’s account; the shipment’s invoices untouched', async () => {
    const id = await register();
    const inv = (
      await ctx
        .api(accountant)
        .post('/api/finance/extra-invoices', body(id, 'XT0200'))
        .expect(201)
    ).body;
    // rejected: it waits for its correction, then goes again
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/approvals/INVOICE/${inv.id}/reject`, {
        version: inv.version,
        reason: 'سعر خطأ',
      })
      .expect(201);
    const rejected = await ctx.prisma.invoice.findUniqueOrThrow({
      where: { id: inv.id },
    });
    expect(rejected).toMatchObject({
      approvalStatus: 'REJECTED',
      voidedAt: null,
    });
    const fixed = (
      await ctx
        .api(accountant)
        .patch(`/api/finance/extra-invoices/${inv.id}`, {
          ...body(id, 'XT0200', {
            vatRate: 0,
            lines: [{ description: 'خدمة', quantity: 1, unitPrice: 500 }],
          }),
          version: rejected.version,
        })
        .expect(200)
    ).body;
    expect(fixed).toMatchObject({ approvalStatus: 'PENDING', total: '500' });
    // reviewed, then approved (two levels, as the shipment's)
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/approvals/INVOICE/${inv.id}/review`, {
        version: fixed.version,
      })
      .expect(201);
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/approvals/INVOICE/${inv.id}/approve`, {
        version: fixed.version + 1,
      })
      .expect(201);
    const account = await ctx.prisma.shipmentAccount.findUnique({
      where: { shipmentId: id },
    });
    expect(account?.status ?? 'OPEN').toBe('OPEN');
    const ledger = (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/clients/${fx.ids.clientA}/ledger`)
        .expect(200)
    ).body;
    expect(JSON.stringify(ledger)).toContain('XT0200');
    // approved: kept as it is
    await ctx
      .api(accountant)
      .delete(`/api/finance/extra-invoices/${inv.id}`)
      .query({ version: fixed.version + 2 })
      .expect(403);
  });

  it('not for a special-case client; taken off before approval frees its number', async () => {
    const id = await register();
    const shipment = await ctx.prisma.shipment.findUniqueOrThrow({
      where: { id },
    });
    await ctx.prisma.client.update({
      where: { id: shipment.clientId },
      data: { specialCase: true },
    });
    const refused = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/extra-invoices', body(id, 'XT0300'))
      .expect(400);
    expect(refused.body.message).toContain('الحالة الخاصة');
    await ctx.prisma.client.update({
      where: { id: shipment.clientId },
      data: { specialCase: false },
    });
    const inv = (
      await ctx
        .api(accountant)
        .post('/api/finance/extra-invoices', body(id, 'XT0300'))
        .expect(201)
    ).body;
    await ctx
      .api(accountant)
      .delete(`/api/finance/extra-invoices/${inv.id}`)
      .query({ version: inv.version })
      .expect(200);
    await ctx
      .api(accountant)
      .post('/api/finance/extra-invoices', body(id, 'XT0300'))
      .expect(201);
  });
});
