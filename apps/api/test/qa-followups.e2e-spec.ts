import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext, PURPOSE } from './helpers';

describe('After the full test: names, the party, the early-stage warning, agent and auditor reach (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let agent: { token: string; employeeId: number };
  let treasury: string;
  let auditor: string;
  let clientAccountant: string;
  let withCustody: number;
  let without: number;
  let funding: number;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '85', '85');
    agent = await ctx.userWithRole('8505', 'AGENT', 'AGENTS');
    treasury = (await ctx.userWithRole('8506', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    auditor = (await ctx.userWithRole('8507', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    const clientAcc = await ctx.userWithRole(
      '8508',
      'CLIENT_ACCOUNTANT',
      'ACCOUNTS',
    );
    clientAccountant = clientAcc.token;
    // the client accountant works on the clients named on them
    await ctx.prisma.client.updateMany({
      where: { id: { in: [fx.ids.clientA, fx.ids.clientB] } },
      data: { accountantEmployeeId: clientAcc.employeeId },
    });
    const ship = async (n: string) =>
      (
        await ctx
          .api(fx.tokens.scan)
          .post(
            '/api/shipments',
            fx.seaImport({
              referenceNumber: `850000000000000000${n}`,
              mblNumber: `QA85MBL${n}`,
            }),
          )
          .expect(201)
      ).body.id as number;
    withCustody = await ship('1');
    without = await ship('2');
    const cash = await ctx.prisma.moneyAccount.findFirstOrThrow({
      where: { type: 'CASH', currency: 'EGP' },
    });
    funding = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/other-movements', {
          accountId: cash.id,
          kind: 'FUNDING',
          amount: 5000,
          reason: 'تمويل',
        })
        .expect(201)
    ).body.id;
    await ctx
      .api(treasury)
      .post('/api/finance/custodies', {
        shipmentId: withCustody,
        holderType: 'AGENT',
        agentEmployeeId: agent.employeeId,
        purposeId: PURPOSE.RELEASE,
        amount: 500,
      })
      .expect(201);
  });

  afterAll(() => closeTestContext(ctx));

  it('the agent sees the shipments he holds a custody on, not the others', async () => {
    const list = await ctx.api(agent.token).get('/api/shipments').expect(200);
    expect(list.body.items.map((s: { id: number }) => s.id)).toEqual([
      withCustody,
    ]);
    await ctx.api(agent.token).get(`/api/shipments/${without}`).expect(404);
  });

  it('the approvals show who the document is with, and the name of who recorded it', async () => {
    const journal = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/journal')
      .query({
        types: 'CUSTODY',
        createdBy: (
          await ctx.prisma.user.findFirstOrThrow({
            where: { email: 'user8506@hammerline.com' },
          })
        ).id,
      })
      .expect(200);
    expect(journal.body.items[0].createdBy.name).toBe('Employee 8506');
    const other = await ctx
      .api(auditor)
      .get('/api/finance/approvals')
      .query({ type: 'OTHER', pageSize: 100 })
      .expect(200);
    expect(
      other.body.items.find((i: { id: number }) => i.id === funding),
    ).toMatchObject({ party: 'خزنة الجنيه', fileNo: null });
  });

  it('the general auditor reads a client statement', async () => {
    await ctx
      .api(auditor)
      .get(`/api/finance/clients/${fx.ids.clientA}/ledger`)
      .expect(200);
  });

  it('issuing the invoices before the shipment is released asks to confirm', async () => {
    const view = await ctx
      .api(clientAccountant)
      .get(`/api/finance/shipment-accounts/${without}`)
      .expect(200);
    expect(view.body.release).toMatchObject({
      released: false,
      finalStage: 'تم الصرف',
    });
    const res = await ctx
      .api(clientAccountant)
      .post(`/api/finance/shipment-accounts/${without}/finish`, {
        noSettlement: true,
        version: view.body.account.version,
        confirmNoCertificate: true,
      })
      .expect(409);
    expect(res.body.message).toContain('تم الصرف');
    await ctx
      .api(clientAccountant)
      .post(`/api/finance/shipment-accounts/${without}/finish`, {
        noSettlement: true,
        version: view.body.account.version,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
      })
      .expect(201);
  });
});
