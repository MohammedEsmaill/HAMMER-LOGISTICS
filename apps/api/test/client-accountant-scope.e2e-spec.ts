import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * The client accountant works on their own clients only: the role sees the clients it is
 * named on, and an employee of any role named as a client's accountant gets that client's
 * shipment accounts, statement, invoices and ledger.
 */
describe('The client accountant: their own clients (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let roleUser: { token: string; employeeId: number };
  let named: { token: string; employeeId: number };
  let shipmentA: number;
  let shipmentB: number;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '64', '64');
    roleUser = await ctx.userWithRole('6411', 'CLIENT_ACCOUNTANT', 'ACCOUNTS');
    // an operation employee named as client B's accountant
    named = await ctx.userWithRole('6412', 'OPERATION', 'OPERATION');
    await ctx.prisma.client.update({
      where: { id: fx.ids.clientA },
      data: { accountantEmployeeId: roleUser.employeeId },
    });
    await ctx.prisma.client.update({
      where: { id: fx.ids.clientB },
      data: { accountantEmployeeId: named.employeeId },
    });
    shipmentA = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '6400000000000000001',
            mblNumber: 'CA64MBL1',
          }),
        )
        .expect(201)
    ).body.id;
    shipmentB = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '6400000000000000002',
            mblNumber: 'CA64MBL2',
            clientId: fx.ids.clientB,
            factoryId: fx.ids.factoryB,
          }),
        )
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  const ids = (body: { items: { id: number }[] }) =>
    body.items.map((i) => i.id).sort();

  it('the role sees its own clients only', async () => {
    const list = (
      await ctx
        .api(roleUser.token)
        .get('/api/finance/shipment-accounts?pageSize=100')
        .expect(200)
    ).body;
    expect(ids(list)).toEqual([shipmentA]);
    const own = (
      await ctx
        .api(roleUser.token)
        .get(`/api/finance/shipment-accounts/${shipmentA}`)
        .expect(200)
    ).body;
    expect(own.billing).toBe(true);
    await ctx
      .api(roleUser.token)
      .get(`/api/finance/shipment-accounts/${shipmentB}`)
      .expect(403);
    await ctx
      .api(roleUser.token)
      .post(`/api/finance/shipment-accounts/${shipmentB}/extra-lines`, {
        currency: 'EGP',
        description: 'NOT MINE',
        amount: 10,
      })
      .expect(403);
    await ctx
      .api(roleUser.token)
      .get(`/api/finance/clients/${fx.ids.clientB}/ledger`)
      .expect(403);
    await ctx
      .api(roleUser.token)
      .get(`/api/finance/clients/${fx.ids.clientA}/ledger`)
      .expect(200);
  });

  it('an employee of another role named on a client works on its account', async () => {
    const me = (await ctx.api(named.token).get('/api/auth/me').expect(200))
      .body;
    expect(me.permissions).toEqual(
      expect.arrayContaining([
        'finance.shipment-account.view',
        'finance.statement.manage',
        'finance.client-ledger.view',
      ]),
    );
    const list = (
      await ctx
        .api(named.token)
        .get('/api/finance/shipment-accounts?pageSize=100')
        .expect(200)
    ).body;
    expect(ids(list)).toEqual([shipmentB]);
    const added = (
      await ctx
        .api(named.token)
        .post(`/api/finance/shipment-accounts/${shipmentB}/extra-lines`, {
          currency: 'EGP',
          description: 'CLEARANCE EXTRA',
          amount: 150,
        })
        .expect(201)
    ).body;
    expect(added.draft.EGP.total).toBe('150');
    await ctx
      .api(named.token)
      .get(`/api/finance/shipment-accounts/${shipmentA}`)
      .expect(403);
    // no longer named: the account is gone with the name
    await ctx.prisma.client.update({
      where: { id: fx.ids.clientB },
      data: { accountantEmployeeId: null },
    });
    await ctx
      .api(named.token)
      .get('/api/finance/shipment-accounts')
      .expect(403);
  });

  it('the managers still see every client', async () => {
    const list = (
      await ctx
        .api(ctx.ceoToken)
        .get('/api/finance/shipment-accounts?pageSize=100')
        .expect(200)
    ).body;
    expect(ids(list)).toEqual(
      expect.arrayContaining([shipmentA, shipmentB].sort()),
    );
  });
});
