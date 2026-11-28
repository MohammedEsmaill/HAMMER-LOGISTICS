import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('The scan desk (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let mine: number;
  let theirs: number;
  let n = 0;
  // numbers of its own: another file counts from 1000000000000000001
  const ship = (extra: object = {}) => {
    n++;
    return fx.seaImport({ referenceNumber: `77${String(n).padStart(17, '0')}`, mblNumber: `SCAN77MBL${n}`, ...extra });
  };

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '1', '77');
    mine = (await ctx.api(fx.tokens.scan).post('/api/shipments', ship()).expect(201)).body.id;
    // the operation employee registers one for the same client
    theirs = (await ctx.api(fx.tokens.opsA).post('/api/shipments', ship()).expect(201)).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('registers only for the clients marked for it (WAY OUT)', async () => {
    const other = await ctx
      .api(ctx.ceoToken)
      .post('/api/clients', { name: 'NOT WAY OUT 77', mobile: '01012345678', email: 'n@n.com', importOperationEmployeeId: fx.employees.opsA, quoteFinalBase: 1, quoteTemporaryBase: 1, quoteImportExtraContainer: 1, quoteExportBase: 1, quoteExportExtraContainer: 1, factories: [{ name: 'F77', taxNumber: '877000001', commercialRegister: '1', address: 'Alex' }] })
      .expect(201);
    const res = await ctx.api(fx.tokens.scan).post('/api/shipments', { ...ship(), clientId: other.body.id, factoryId: other.body.factories[0].id }).expect(403);
    expect(res.body.message).toContain('WAY OUT');
    const options = await ctx.api(fx.tokens.scan).get('/api/clients/options').expect(200);
    expect(options.body.map((c: { id: number }) => c.id)).not.toContain(other.body.id);
  });

  it("sees the others' shipments, and works on its own only", async () => {
    await ctx.api(fx.tokens.scan).get(`/api/shipments/${theirs}`).expect(200);
    const version = async (id: number) => (await ctx.api(ctx.ceoToken).get(`/api/shipments/${id}`).expect(200)).body.version;
    const res = await ctx.api(fx.tokens.scan).patch(`/api/shipments/${theirs}/operation`, { vesselName: 'X', version: await version(theirs) }).expect(403);
    expect(res.body.message).toContain('للأوبريشن');
    await ctx.api(fx.tokens.scan).patch(`/api/shipments/${theirs}/customs`, { version: await version(theirs) }).expect(403);
    await ctx.api(fx.tokens.scan).patch(`/api/shipments/${mine}/operation`, { vesselName: 'MY VESSEL', version: await version(mine) }).expect(200);
  });

  it('the operation team edits its shipments', async () => {
    const version = (await ctx.api(ctx.ceoToken).get(`/api/shipments/${theirs}`).expect(200)).body.version;
    await ctx.api(fx.tokens.opsA).patch(`/api/shipments/${theirs}/operation`, { vesselName: 'OPS VESSEL', version }).expect(200);
  });
});
