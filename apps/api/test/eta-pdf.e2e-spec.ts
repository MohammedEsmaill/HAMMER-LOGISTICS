import { EtaClient } from '../src/einvoice/eta-client';
import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('The tax portal’s PDF of a valid invoice, kept with the shipment (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let eta: EtaClient;
  let invoiceId: number;
  const asked: string[] = [];
  const TAX = '927000001';

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '27', '27');
    const shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '2700000000000000001',
            mblNumber: 'QA27MBL1',
          }),
        )
        .expect(201)
    ).body.id as number;
    const company = await ctx.prisma.issuingCompany.upsert({
      where: { name: 'PDF TEST CO' },
      update: {},
      create: { name: 'PDF TEST CO', taxNumber: TAX },
    });
    invoiceId = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/extra-invoices', {
          shipmentId,
          issuingCompanyId: company.id,
          invoiceNo: 'PD0001',
          vatRate: 14,
          lines: [{ description: 'خدمة', quantity: 1, unitPrice: 100 }],
        })
        .expect(201)
    ).body.id;
    process.env[`ETA_CLIENT_ID_${TAX}`] = 'id';
    process.env[`ETA_CLIENT_SECRET_${TAX}`] = 'secret';
    eta = ctx.app.get(EtaClient);
    eta.fetcher = (url) => {
      asked.push(url);
      if (url.endsWith('/connect/token'))
        return Promise.resolve(
          new Response(
            JSON.stringify({ access_token: 'T', expires_in: 3600 }),
            {
              headers: { 'Content-Type': 'application/json' },
            },
          ),
        );
      if (url.endsWith('/pdf'))
        return Promise.resolve(
          new Response(Buffer.from('%PDF-1.4 portal copy')),
        );
      return Promise.resolve(new Response('{}', { status: 404 }));
    };
  });

  afterAll(async () => {
    delete process.env[`ETA_CLIENT_ID_${TAX}`];
    delete process.env[`ETA_CLIENT_SECRET_${TAX}`];
    await closeTestContext(ctx);
  });

  it('only for a valid invoice; fetched once, then served as kept', async () => {
    await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/invoices/${invoiceId}/eta-pdf`)
      .expect(400);
    await ctx.prisma.invoice.update({
      where: { id: invoiceId },
      data: { etaStatus: 'VALID', etaUuid: 'U-PDF-1' },
    });
    const first = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/invoices/${invoiceId}/eta-pdf`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(first.headers['content-type']).toContain('application/pdf');
    expect((first.body as Buffer).toString()).toContain('portal copy');
    expect(asked.filter((u) => u.endsWith('/U-PDF-1/pdf'))).toHaveLength(1);
    expect(
      await ctx.prisma.etaPdf.count({ where: { etaUuid: 'U-PDF-1' } }),
    ).toBe(1);
    // the portal is not asked again
    await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/invoices/${invoiceId}/eta-pdf`)
      .expect(200);
    expect(asked.filter((u) => u.endsWith('/U-PDF-1/pdf'))).toHaveLength(1);
  });
});
