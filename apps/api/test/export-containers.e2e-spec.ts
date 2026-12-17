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

  it('not delivered to the port while they lack (an export keeps no such date)', async () => {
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
    expect(byDate.body.message).toEqual([
      'تاريخ تسليم الحاويات للميناء غير موجود في صادر بحري',
    ]);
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
        // the same test containers on many shipments within 60 days
        confirmContainers: true,
        containers: [
          { containerNo: 'MKLU4022447', type: 'HQ40', weight: 9000 },
          { containerNo: 'TCLU5965621', type: 'HQ40', weight: 8000 },
        ],
      })
      .expect(200);
    expect((await shipment()).containersMissing).toEqual([]);
    await move(fx.tokens.opsA, 'DELIVERED_TO_PORT', 201);
  });

  it('the Nafeza tab: submitted by the certificate, then the release and the shipping by their dates; «تم الشحن» is the last', async () => {
    const day = (n: number) =>
      new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
    const other = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          exportBody({ referenceNumber: '4800000000000000002' }),
        )
        .expect(201)
    ).body.id as number;
    const get = async () =>
      (await ctx.api(fx.tokens.scan).get(`/api/shipments/${other}`).expect(200))
        .body as {
        version: number;
        currentStage: string;
        stages: { stage: string }[];
      };
    const customs = async (body: object, status = 200) =>
      ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${other}/customs`, {
          version: (await get()).version,
          ...body,
        })
        .expect(status);
    expect((await get()).stages.map((s) => s.stage)).toEqual([
      'REGISTERED',
      'SUBMITTED',
      'DELIVERED_TO_PORT',
      'RELEASE_RECEIVED',
      'SHIPPED',
    ]);
    // the fields taken off an export
    await customs({ storageFreeDays: 7 }, 400);
    await customs({ examinationDate: day(-1) }, 400);

    // the date alone does not submit it; its number with it does
    await customs({ certificateDate: day(-3) });
    expect((await get()).currentStage).toBe('REGISTERED');
    await customs({ certificateNo: 'EX-48-1' });
    expect((await get()).currentStage).toBe('SUBMITTED');

    // the shipping date before the rest of the tab: refused
    const early = await customs({ shippedDate: day(0) }, 400);
    expect(String(early.body.message)).toContain('ناقصة');

    const declarant = await ctx.prisma.declarant.upsert({
      where: { name: 'مقدم بيان 48' },
      update: {},
      create: { name: 'مقدم بيان 48' },
    });
    await customs({
      declarantId: declarant.id,
      storageYardId: fx.ids.alexYard,
    });
    // the containers delivered by hand (operations), then the release by its date
    await ctx
      .api(fx.tokens.scan)
      .patch(`/api/shipments/${other}/basic`, {
        version: (await get()).version,
        containers: [
          { containerNo: 'MSCU1234566', type: 'HQ40', weight: 7000 },
        ],
      })
      .expect(200);
    await ctx
      .api(fx.tokens.opsA)
      .post(`/api/shipments/${other}/stage`, {
        version: (await get()).version,
        to: 'DELIVERED_TO_PORT',
      })
      .expect(201);
    await customs({ releaseReceivedDate: day(-1) });
    expect((await get()).currentStage).toBe('RELEASE_RECEIVED');
    await customs({ shippedDate: day(0) });
    expect((await get()).currentStage).toBe('SHIPPED');
  });
});
