import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('The «الفواتير» card of a shipment’s documents (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: string;
  let shipmentId: number;
  let invoices: { id: number; type: string; invoiceNo: string }[];

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '57', '57');
    const acc = await ctx.userWithRole('5707', 'CLIENT_ACCOUNTANT', 'ACCOUNTS');
    accountant = acc.token;
    await ctx.prisma.client.updateMany({
      where: { id: { in: [fx.ids.clientA, fx.ids.clientB] } },
      data: { accountantEmployeeId: acc.employeeId },
    });
    shipmentId = (
      (
        await ctx
          .api(fx.tokens.scan)
          .post(
            '/api/shipments',
            fx.seaImport({ referenceNumber: '5700000000000000001' }),
          )
          .expect(201)
      ).body as { id: number }
    ).id;
    const view = (
      await ctx
        .api(accountant)
        .get(`/api/finance/shipment-accounts/${shipmentId}`)
        .expect(200)
    ).body;
    invoices = (
      await ctx
        .api(accountant)
        .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
          noSettlement: true,
          version: view.account.version,
          confirmNoCertificate: true,
          confirmEarlyStage: true,
        })
        .expect(201)
    ).body.invoices;
  });
  afterAll(() => closeTestContext(ctx));

  const card = (token: string, status = 200) =>
    ctx
      .api(token)
      .get(`/api/finance/invoices/shipment/${shipmentId}`)
      .expect(status);

  it('shows the invoices only once through their whole approval, never a voided one', async () => {
    expect(invoices.length).toBeGreaterThan(0);
    expect((await card(accountant)).body).toEqual([]);
    const [first, second] = invoices;
    await ctx.prisma.invoice.update({
      where: { id: first.id },
      data: { approvalStatus: 'APPROVED' },
    });
    if (second)
      await ctx.prisma.invoice.update({
        where: { id: second.id },
        data: { approvalStatus: 'APPROVED', voidedAt: new Date() },
      });
    const shown = (await card(accountant)).body as {
      id: number;
      invoiceNo: string;
      total: string;
    }[];
    expect(shown.map((i) => i.id)).toEqual([first.id]);
    expect(shown[0].invoiceNo).toBe(first.invoiceNo);
    // and the invoice itself opens for whoever sees the card
    await ctx
      .api(accountant)
      .get(`/api/finance/invoices/${first.id}`)
      .expect(200);
  });

  it('only the roles given the card see it', async () => {
    await card(fx.tokens.scan, 403);
    await card(fx.tokens.opsA, 403);
    await card(fx.tokens.nafeza, 403);
  });
});
