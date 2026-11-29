import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('Transport: zones, unloading hours, suppliers by rule (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let shipmentId: number;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '83', '83');
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '8300000000000000001',
            mblNumber: 'TR83MBL1',
          }),
        )
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('keeps a factory in a zone, with its unloading hours and contact', async () => {
    const zones = await ctx
      .api(ctx.ceoToken)
      .get('/api/lookups/zones')
      .expect(200);
    const obour = zones.body.find((z: { name: string }) => z.name === 'العبور');
    const res = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/factories/${fx.ids.factoryA}`, {
        zoneId: obour.id,
        unloadingFrom: '08:00',
        unloadingTo: '18:00',
        contactMobile: '01012345678',
      })
      .expect(200);
    expect(res.body).toMatchObject({
      zone: { id: obour.id },
      unloadingFrom: '08:00',
      unloadingTo: '18:00',
    });
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/factories/${fx.ids.factoryA}`, { unloadingFrom: '8am' })
      .expect(400);
  });

  it('takes the area typed by name: a new one is added, null takes it off', async () => {
    const res = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/factories/${fx.ids.factoryA}`, {
        zone: '  مدينة   السادات ',
      })
      .expect(200);
    expect(res.body.zone.name).toBe('مدينة السادات');
    const again = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/factories/${fx.ids.factoryA}`, { zone: 'مدينة السادات' })
      .expect(200);
    expect(again.body.zone.id).toBe(res.body.zone.id);
    const cleared = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/factories/${fx.ids.factoryA}`, { zone: null })
      .expect(200);
    expect(cleared.body.zone).toBeNull();
  });

  it('keeps the demurrage rate on the client', async () => {
    const res = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/clients/${fx.ids.clientA}`, { demurrageRate: 300 })
      .expect(200);
    expect(res.body.demurrageRate).toBe('300');
  });

  it('picks the supplier by the first matching rule, or the one picked by hand', async () => {
    // sea import, FCL, Alexandria: the first rule
    const s = await ctx
      .api(ctx.ceoToken)
      .get(`/api/shipments/${shipmentId}`)
      .expect(200);
    expect(s.body.transportSupplier).toMatchObject({
      name: 'HAMMER LINE TRANSPORT',
      byRule: true,
    });
    const other = await ctx.prisma.transportSupplier.findUniqueOrThrow({
      where: { name: 'SPEED TRANSPORT' },
    });
    const picked = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/shipments/${shipmentId}/operation`, {
        version: s.body.version,
        transportSupplierId: other.id,
      })
      .expect(200);
    expect(picked.body.transportSupplier).toMatchObject({
      name: 'SPEED TRANSPORT',
      byRule: false,
    });
    const back = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/shipments/${shipmentId}/operation`, {
        version: picked.body.version,
        transportSupplierId: null,
      })
      .expect(200);
    expect(back.body.transportSupplier.byRule).toBe(true);
  });

  it('saves the rules in their order', async () => {
    const rules = await ctx
      .api(ctx.ceoToken)
      .get('/api/transport-rules')
      .expect(200);
    expect(rules.body).toHaveLength(5);
    const saved = await ctx
      .api(ctx.ceoToken)
      .put('/api/transport-rules', {
        rules: [...rules.body]
          .reverse()
          .map((r: { supplierId: number; portGroup: string | null }) => ({
            supplierId: r.supplierId,
            portGroup: r.portGroup,
          })),
      })
      .expect(200);
    expect(saved.body[0].supplier.name).toBe('SPEED TRANSPORT');
    await ctx
      .api(ctx.ceoToken)
      .put('/api/transport-rules', { rules: rules.body.map((r: object) => r) })
      .expect(400);
    // back as it was
    await ctx
      .api(ctx.ceoToken)
      .put('/api/transport-rules', {
        rules: rules.body.map(
          (r: {
            supplierId: number;
            portGroup: string | null;
            direction: string | null;
            mode: string | null;
            loadType: string | null;
          }) => ({
            supplierId: r.supplierId,
            portGroup: r.portGroup,
            direction: r.direction,
            mode: r.mode,
            loadType: r.loadType,
          }),
        ),
      })
      .expect(200);
    const groups = await ctx
      .api(ctx.ceoToken)
      .get('/api/transport-rules/groups')
      .expect(200);
    expect(groups.body).toEqual(
      expect.arrayContaining(['الإسكندرية', 'السخنة', 'دمياط', 'بورسعيد']),
    );
  });
});
