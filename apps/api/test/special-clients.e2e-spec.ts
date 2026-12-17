import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * Dec 2026, a special-case client (حالة خاصة, H.E): it pays its shipments' costs and
 * settles with its clearer itself; we clear only. No clearer money, no stages, the
 * transport recorded without times or money releases it, the CLEARANCE invoice alone
 * (from the factory's quote), its invoices and account for who holds the right.
 */
describe('Special-case clients (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let treasury: string;
  let accountant: string;
  let relations: string;
  let issuer: string;
  let n = 0;

  const register = async () => {
    n++;
    return (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `49${String(n).padStart(17, '0')}`,
            mblNumber: `QA49MBL${n}`,
            clientId: fx.ids.clientB,
            factoryId: fx.ids.factoryB,
            customsRegime: 'TEMPORARY',
          }),
        )
        .expect(201)
    ).body.id as number;
  };
  const shipment = (id: number) =>
    ctx.prisma.shipment.findUniqueOrThrow({ where: { id } });
  const account = (id: number) =>
    ctx.prisma.shipmentAccount.findUnique({ where: { shipmentId: id } });
  const finish = async (token: string, id: number, status = 201) => {
    const view = await ctx
      .api(token)
      .get(`/api/finance/shipment-accounts/${id}`)
      .expect(200);
    return ctx
      .api(token)
      .post(`/api/finance/shipment-accounts/${id}/finish`, {
        version: view.body.account.version,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
      })
      .expect(status);
  };

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '49', '49');
    treasury = (await ctx.userWithRole('4981', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    accountant = (
      await ctx.userWithRole('4982', 'CLIENT_ACCOUNTANT', 'ACCOUNTS')
    ).token;
    relations = (
      await ctx.userWithRole('4983', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    // someone who keeps the special clients' accounts but does not approve them
    await ctx.prisma.role.create({
      data: {
        name: 'SPECIAL_ISSUER_49',
        permissions: [
          'finance.statement.manage',
          'finance.special.clients',
          'shipments.view.all',
        ],
      },
    });
    issuer = (await ctx.userWithRole('4984', 'SPECIAL_ISSUER_49', 'ACCOUNTS'))
      .token;
    await ctx.prisma.client.update({
      where: { id: fx.ids.clientB },
      data: { specialCase: true },
    });
  });
  afterAll(() => closeTestContext(ctx));

  it('no clearer money on its shipments: custodies, custody requests are refused', async () => {
    const id = await register();
    const custody = await ctx
      .api(treasury)
      .post('/api/finance/custodies', {
        shipmentId: id,
        holderType: 'CLEARER',
        amount: 500,
      })
      .expect(400);
    expect(custody.body.message).toContain('حالة خاصة');
    const asked = await ctx
      .api(fx.tokens.opsB)
      .post('/api/custody-requests', {
        shipmentId: id,
        amount: 500,
        reason: 'أرضيات',
      });
    expect([400, 403]).toContain(asked.status);
  });

  it('no stages: the certificate alone in Nafeza; its transport, with no times, releases it', async () => {
    const id = await register();
    const s = await shipment(id);
    const stage = await ctx
      .api(fx.tokens.nafeza)
      .post(`/api/shipments/${id}/stage`, { version: s.version, to: 'ARRIVED' })
      .expect(400);
    expect(stage.body.message).toContain('حالة خاصة');
    await ctx
      .api(fx.tokens.nafeza)
      .patch(`/api/shipments/${id}/customs`, {
        version: s.version,
        arrivalDate: new Date().toISOString().slice(0, 10),
      })
      .expect(400);
    await ctx
      .api(fx.tokens.nafeza)
      .patch(`/api/shipments/${id}/customs`, {
        version: s.version,
        certificateNo: '4949001',
      })
      .expect(200);
    // a time is refused; the trip alone is the transport
    await ctx
      .api(fx.tokens.scan)
      .put(`/api/shipments/${id}/trips/1`, { portLeftAt: new Date() })
      .expect(400);
    await ctx
      .api(fx.tokens.scan)
      .put(`/api/shipments/${id}/trips/1`, { notes: 'نُقلت' })
      .expect(200);
    expect((await shipment(id)).currentStage).toBe('CLEARED');
  });

  it('«تم الصرف» by hand, and back', async () => {
    const id = await register();
    let s = await shipment(id);
    await ctx
      .api(fx.tokens.nafeza)
      .post(`/api/shipments/${id}/stage`, { version: s.version, to: 'CLEARED' })
      .expect(201);
    s = await shipment(id);
    expect(s.currentStage).toBe('CLEARED');
    await ctx
      .api(fx.tokens.opsB)
      .post(`/api/shipments/${id}/stage`, {
        version: s.version,
        to: 'REGISTERED',
      })
      .expect(201);
  });

  it('its account and invoices: hidden from who has no right', async () => {
    const id = await register();
    await ctx
      .api(accountant)
      .get(`/api/finance/shipment-accounts/${id}`)
      .expect(404);
    const list = await ctx
      .api(accountant)
      .get('/api/finance/shipment-accounts?pageSize=100')
      .expect(200);
    expect(
      list.body.items.some((i: { shipmentId?: number; id?: number }) =>
        [i.shipmentId, i.id].includes(id),
      ),
    ).toBe(false);
    await ctx
      .api(accountant)
      .get(`/api/finance/clients/${fx.ids.clientB}/ledger`)
      .expect((r) => expect([403, 404]).toContain(r.status));
    // the shipment itself stays in sight
    await ctx.api(accountant).get(`/api/shipments/${id}`).expect(200);
  });

  it('issued by who approves them: the CLEARANCE invoice alone, from the quote, approved at once', async () => {
    const id = await register();
    await finish(relations, id);
    const invoices = await ctx.prisma.invoice.findMany({
      where: { shipmentId: id, voidedAt: null },
    });
    expect(invoices.map((i) => i.type)).toEqual(['CLEARANCE']);
    expect(Number(invoices[0].subtotal)).toBe(6500);
    expect(invoices[0].approvalStatus).toBe('APPROVED');
    expect((await account(id))?.status).toBe('FINISHED');
  });

  it('issued by another: financial relations approves it in one step', async () => {
    const id = await register();
    await finish(issuer, id);
    const [invoice] = await ctx.prisma.invoice.findMany({
      where: { shipmentId: id, voidedAt: null },
    });
    expect(invoice.approvalStatus).toBe('PENDING');
    expect((await account(id))?.status).toBe('ISSUED');
    // the general reviewers do not see it
    const auditor = (
      await ctx.userWithRole('4985', 'GENERAL_AUDITOR', 'ACCOUNTS')
    ).token;
    const seen = await ctx
      .api(auditor)
      .get(`/api/finance/approvals?type=INVOICE&pageSize=200`)
      .expect(200);
    expect(
      seen.body.items.some((i: { id: number }) => i.id === invoice.id),
    ).toBe(false);
    await ctx
      .api(relations)
      .post(`/api/finance/approvals/INVOICE/${invoice.id}/approve`, {
        version: invoice.version,
      })
      .expect(201);
    expect(
      (
        await ctx.prisma.invoice.findUniqueOrThrow({
          where: { id: invoice.id },
        })
      ).approvalStatus,
    ).toBe('APPROVED');
    expect((await account(id))?.status).toBe('FINISHED');
  });
});
