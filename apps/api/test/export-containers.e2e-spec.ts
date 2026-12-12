import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('A sea export registered before its containers (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let id: number;

  const shipment = async () =>
    (await ctx.api(fx.tokens.scan).get(`/api/shipments/${id}`).expect(200))
      .body as { version: number; containersMissing: string[] };
  const move = async (token: string, to: string, status: number) =>
    ctx
      .api(token)
      .post(`/api/shipments/${id}/stage`, {
        version: (await shipment()).version,
        to,
      })
      .expect(status);
  const exportBody = (extra: object = {}) =>
    fx.seaImport({
      direction: 'EXPORT',
      customsRegime: undefined,
      mblNumber: undefined,
      loadingPortId: fx.ids.alexandria,
      dischargePortId: fx.ids.shanghai,
      referenceNumber: '4800000000000000001',
      containers: [],
      ...extra,
    });

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '48', '48');
  });

  afterAll(() => closeTestContext(ctx));

  it('a sea import still needs its containers; a sea export may come without them', async () => {
    await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          referenceNumber: '4800000000000000009',
          containers: [],
        }),
      )
      .expect(400);
    const res = await ctx
      .api(fx.tokens.scan)
      .post('/api/shipments', exportBody())
      .expect(201);
    id = res.body.id;
    expect((await shipment()).containersMissing).toEqual(['لم تُسجَّل حاويات']);
  });

  it('not delivered to the port while they lack, by the stage or by its date', async () => {
    await move(fx.tokens.nafeza, 'SUBMITTED', 201);
    const refused = await move(fx.tokens.opsA, 'DELIVERED_TO_PORT', 400);
    expect(refused.body.message).toContain('أكمل بيانات الحاويات');
    const byDate = await ctx
      .api(fx.tokens.nafeza)
      .patch(`/api/shipments/${id}/customs`, {
        version: (await shipment()).version,
        deliveredToPortDate: new Date().toISOString().slice(0, 10),
      })
      .expect(400);
    expect(byDate.body.message).toContain('بيانات الحاويات');
  });

  it('their count and type first, then their numbers and weights', async () => {
    await ctx
      .api(fx.tokens.scan)
      .patch(`/api/shipments/${id}/basic`, {
        version: (await shipment()).version,
        containers: [{ type: 'HQ40' }, { type: 'HQ40' }],
      })
      .expect(200);
    expect((await shipment()).containersMissing).toEqual([
      'الحاوية 1: الرقم والوزن',
      'الحاوية 2: الرقم والوزن',
    ]);
    await move(fx.tokens.opsA, 'DELIVERED_TO_PORT', 400);
    await ctx
      .api(fx.tokens.scan)
      .patch(`/api/shipments/${id}/basic`, {
        version: (await shipment()).version,
        containers: [
          { containerNo: 'MKLU4022447', type: 'HQ40', weight: 9000 },
          { containerNo: 'TCLU5965621', type: 'HQ40', weight: 8000 },
        ],
      })
      .expect(200);
    expect((await shipment()).containersMissing).toEqual([]);
    await move(fx.tokens.opsA, 'DELIVERED_TO_PORT', 201);
  });
});
