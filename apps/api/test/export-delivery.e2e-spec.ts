import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('An export registered without its packages, completed before its delivery (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let cairo: number;
  let pudong: number;
  let egyptair: number;

  const get = async (id: number) =>
    (await ctx.api(fx.tokens.scan).get(`/api/shipments/${id}`).expect(200))
      .body as {
      version: number;
      currentStage: string;
      packagesCount: number | null;
      deliveryMissing: string[];
    };
  const move = async (id: number, to: string, status: number) =>
    ctx
      .api(fx.tokens.opsA)
      .post(`/api/shipments/${id}/stage`, {
        version: (await get(id)).version,
        to,
      })
      .expect(status);

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '26', '26');
    const port = (code: string) =>
      ctx.prisma.port.findFirstOrThrow({ where: { code } }).then((p) => p.id);
    cairo = await port('CAI');
    pudong = await port('PVG');
    egyptair = (
      await ctx.prisma.carrier.findFirstOrThrow({
        where: { name: 'EGYPTAIR CARGO' },
      })
    ).id;
  });

  afterAll(() => closeTestContext(ctx));

  it('an import still needs its packages', async () => {
    const res = await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          referenceNumber: '2600000000000000009',
          packagesCount: undefined,
        }),
      )
      .expect(400);
    expect(res.body.message).toContain('عدد الطرود مطلوب في وارد بحري');
  });

  it('a sea export: the packages with its containers, from the stage window by operations', async () => {
    const id = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            direction: 'EXPORT',
            customsRegime: undefined,
            mblNumber: undefined,
            loadingPortId: fx.ids.alexandria,
            dischargePortId: fx.ids.shanghai,
            referenceNumber: '2600000000000000001',
            packagesCount: undefined,
            containers: [{ type: 'HQ40' }],
          }),
        )
        .expect(201)
    ).body.id as number;
    expect((await get(id)).packagesCount).toBeNull();
    expect((await get(id)).deliveryMissing).toEqual([
      'عدد الطرود',
      'الحاوية 1: الرقم والوزن',
    ]);
    await ctx
      .api(fx.tokens.nafeza)
      .post(`/api/shipments/${id}/stage`, {
        version: (await get(id)).version,
        to: 'SUBMITTED',
      })
      .expect(201);
    const refused = await move(id, 'DELIVERED_TO_PORT', 400);
    expect(refused.body.message).toContain('عدد الطرود');

    // an air shipment's fields are not sea's
    await ctx
      .api(fx.tokens.opsA)
      .patch(`/api/shipments/${id}/delivery`, {
        version: (await get(id)).version,
        totalWeight: 10,
      })
      .expect(400);
    await ctx
      .api(fx.tokens.opsA)
      .patch(`/api/shipments/${id}/delivery`, {
        version: (await get(id)).version,
        packagesCount: 40,
        confirmContainers: true,
        containers: [
          { containerNo: 'HMLU2600016', type: 'HQ40', weight: 9000 },
        ],
      })
      .expect(200);
    const done = await get(id);
    expect(done.packagesCount).toBe(40);
    expect(done.deliveryMissing).toEqual([]);
    await move(id, 'DELIVERED_TO_PORT', 201);
  });

  it('an air export: packages, weight and MAWB before the airport', async () => {
    const id = (
      await ctx
        .api(fx.tokens.scan)
        .post('/api/shipments', {
          direction: 'EXPORT',
          mode: 'AIR',
          clientId: fx.ids.clientA,
          factoryId: fx.ids.factoryA,
          clearerId: fx.ids.clearer,
          foreignPartyName: 'Buyer',
          countryId: fx.ids.china,
          consignee: 'KNC',
          commodity: 'SPARE PARTS',
          carrierId: egyptair,
          loadingPortId: cairo,
          dischargePortId: pudong,
          referenceNumber: '2600000000000000002',
        })
        .expect(201)
    ).body.id as number;
    expect((await get(id)).deliveryMissing).toEqual([
      'عدد الطرود',
      'الوزن الإجمالي',
      'رقم MAWB',
    ]);
    await ctx
      .api(fx.tokens.nafeza)
      .post(`/api/shipments/${id}/stage`, {
        version: (await get(id)).version,
        to: 'SUBMITTED',
      })
      .expect(201);
    const refused = await move(id, 'DELIVERED_TO_PORT', 400);
    expect(refused.body.message).toContain('رقم MAWB');
    await ctx
      .api(fx.tokens.opsA)
      .patch(`/api/shipments/${id}/delivery`, {
        version: (await get(id)).version,
        containers: [{ type: 'HQ40' }],
      })
      .expect(400);
    await ctx
      .api(fx.tokens.opsA)
      .patch(`/api/shipments/${id}/delivery`, {
        version: (await get(id)).version,
        packagesCount: 6,
        totalWeight: 320.5,
        mblNumber: 'mawb 077-26',
      })
      .expect((r) => {
        if (r.status !== 200) throw new Error(JSON.stringify(r.body));
      });
    expect((await get(id)).deliveryMissing).toEqual([]);
    await move(id, 'DELIVERED_TO_PORT', 201);
    // an air shipment's own edit: no containers sent, none expected
    await ctx
      .api(fx.tokens.scan)
      .patch(`/api/shipments/${id}/basic`, {
        version: (await get(id)).version,
        commodity: 'SPARE PARTS AND TOOLS',
      })
      .expect(200);
  });
});
