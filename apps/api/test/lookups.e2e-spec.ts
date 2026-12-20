import { shipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('Lookups (e2e)', () => {
  let ctx: TestContext;
  let scan: string;
  let nafeza: string;

  beforeAll(async () => {
    ctx = await createTestContext();
    scan = (await ctx.userWithRole('401', 'SCAN')).token;
    nafeza = (await ctx.userWithRole('402', 'NAFEZA', 'NAFEZA')).token;
  });

  afterAll(() => closeTestContext(ctx));

  it('any logged-in user reads the lists; filters by kind and Egypt', async () => {
    const res = await ctx
      .api(scan)
      .get('/api/lookups/ports?kind=SEA&egyptian=true')
      .expect(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(
      res.body.every(
        (p: { kind: string; isEgyptian: boolean }) =>
          p.kind === 'SEA' && p.isEgyptian,
      ),
    ).toBe(true);

    const world = await ctx
      .api(scan)
      .get('/api/lookups/ports?kind=AIR&egyptian=false&search=PVG')
      .expect(200);
    expect(world.body[0].country.code).toBe('CN');
  });

  it('searches countries in Arabic', async () => {
    const res = await ctx
      .api(scan)
      .get(`/api/lookups/countries?search=${encodeURIComponent('مصر')}`)
      .expect(200);
    expect(res.body[0].code).toBe('EG');
  });

  it('serves the 9 free zones and the inspection authorities', async () => {
    const zones = await ctx
      .api(scan)
      .get('/api/lookups/free-zones')
      .expect(200);
    expect(zones.body).toHaveLength(9);
    await ctx.api(scan).get('/api/lookups/inspection-authorities').expect(200);
  });

  it('refuses an unknown list name', () =>
    ctx.api(scan).get('/api/lookups/vessels').expect(400));

  it('only lookups.manage can change the lists', () =>
    ctx
      .api(scan)
      .post('/api/lookups/carriers', { name: 'New Line', kind: 'SEA' })
      .expect(403));

  it('carriers and yards need a kind; duplicates are refused', async () => {
    await ctx
      .api(ctx.ceoToken)
      .post('/api/lookups/storage-yards', { name: 'محطة حاويات الدخيلة' })
      .expect(400);
    await ctx
      .api(ctx.ceoToken)
      .post('/api/lookups/storage-yards', {
        name: 'محطة حاويات الدخيلة',
        kind: 'SEA',
      })
      .expect(201);
    await ctx
      .api(ctx.ceoToken)
      .post('/api/lookups/carriers', { name: 'MSC', kind: 'SEA' })
      .expect(409);
  });

  it('the lists version changes on a write only, so other devices refetch', async () => {
    const version = async () =>
      (await ctx.api(scan).get('/api/lookups/version').expect(200)).body
        .version as string;
    const before = await version();
    await ctx.api(scan).get('/api/lookups/carriers?kind=SEA').expect(200);
    expect(await version()).toBe(before);
    // a refused write leaves it
    await ctx
      .api(scan)
      .post('/api/lookups/free-zones', { name: 'منطقة' })
      .expect(403);
    expect(await version()).toBe(before);
    const zone = await ctx
      .api(ctx.ceoToken)
      .post('/api/lookups/free-zones', { name: 'منطقة الإصدار' })
      .expect(201);
    const after = await version();
    expect(after).not.toBe(before);
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/lookups/free-zones/${zone.body.id}`)
      .expect(204);
    expect(await version()).not.toBe(after);
  });

  it('adds, edits and deletes an unused port', async () => {
    const egypt = await ctx.prisma.country.findUniqueOrThrow({
      where: { code: 'EG' },
    });
    const created = await ctx
      .api(ctx.ceoToken)
      .post('/api/lookups/ports', {
        name: 'El Arish',
        kind: 'SEA',
        countryId: egypt.id,
      })
      .expect(201);
    expect(created.body.isEgyptian).toBe(true);
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/lookups/ports/${created.body.id}`, { code: 'bad code' })
      .expect(400);
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/lookups/ports/${created.body.id}`)
      .expect(204);
  });

  it('NAFEZA adds ports and lines but cannot edit or delete them', async () => {
    const line = await ctx
      .api(nafeza)
      .post('/api/lookups/carriers', { name: 'NEW LOCAL LINE', kind: 'SEA' })
      .expect(201);
    await ctx
      .api(nafeza)
      .patch(`/api/lookups/carriers/${line.body.id}`, { name: 'Renamed' })
      .expect(403);
    await ctx
      .api(nafeza)
      .delete(`/api/lookups/carriers/${line.body.id}`)
      .expect(403);
    const china = await ctx.prisma.country.findUniqueOrThrow({
      where: { code: 'CN' },
    });
    await ctx
      .api(nafeza)
      .post('/api/lookups/ports', {
        name: 'Hammer Test Harbor',
        kind: 'SEA',
        countryId: china.id,
      })
      .expect(201);
  });

  it('lists ports and lines by their shipments in the last 12 months', async () => {
    const fx = await shipmentFixtures(ctx, '56');
    const nutic = await ctx.prisma.carrier.findFirstOrThrow({
      where: { name: 'NUTIC' },
    });
    const taicang = await ctx.prisma.port.findFirstOrThrow({
      where: { code: 'CNTAG' },
    });
    for (let i = 0; i < 2; i++)
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            carrierId: nutic.id,
            loadingPortId: taicang.id,
            referenceNumber: `56${String(i + 1).padStart(17, '0')}`,
          }),
        )
        .expect(201);

    type Counted = { name: string; shipments: number; isEgyptian?: boolean };
    const sortedDesc = (rows: Counted[]) =>
      rows.every((r, i) => i === 0 || rows[i - 1].shipments >= r.shipments);

    const lines = (
      await ctx.api(scan).get('/api/lookups/carriers?kind=SEA').expect(200)
    ).body as Counted[];
    expect(sortedDesc(lines)).toBe(true);
    expect(
      lines.find((c) => c.name === 'NUTIC')!.shipments,
    ).toBeGreaterThanOrEqual(2);
    // the lines with no shipments keep their order: the biggest first
    const idle = lines.filter((c) => c.shipments === 0).map((c) => c.name);
    expect(idle.indexOf('SITC')).toBeLessThan(idle.indexOf('HYUNDAI GLOVIS'));

    const ports = (
      await ctx.api(scan).get('/api/lookups/ports?kind=SEA').expect(200)
    ).body as Counted[];
    const firstForeign = ports.findIndex((p) => !p.isEgyptian);
    expect(ports.slice(0, firstForeign).every((p) => p.isEgyptian)).toBe(true);
    const foreign = ports.slice(firstForeign);
    expect(foreign.every((p) => !p.isEgyptian)).toBe(true);
    expect(sortedDesc(foreign)).toBe(true);
    expect(foreign[0].shipments).toBeGreaterThanOrEqual(2);
    expect(foreign.find((p) => p.name === 'TAICANG')!.shipments).toBe(2);
  });

  it('adds the world ports, airports and lines once', async () => {
    const count = (kind: 'SEA' | 'AIR', code: string) =>
      ctx.prisma.port.count({ where: { kind, code } });
    expect(await count('SEA', 'ILASH')).toBe(1);
    expect(await count('SEA', 'AEKHL')).toBe(1);
    expect(await count('AIR', 'TAS')).toBe(1);
    expect(
      await ctx.prisma.carrier.count({ where: { name: 'SITC', kind: 'SEA' } }),
    ).toBe(1);
  });

  it('serves the yards of one port, and a yard must sit in an Egyptian port', async () => {
    const alexandria = await ctx.prisma.port.findFirstOrThrow({
      where: { code: 'EGALY' },
    });
    const yards = await ctx
      .api(scan)
      .get(`/api/lookups/storage-yards?portId=${alexandria.id}`)
      .expect(200);
    expect(yards.body.map((y: { name: string }) => y.name)).toContain(
      'تحيا مصر',
    );
    expect(
      yards.body.every(
        (y: { port: { id: number } }) => y.port.id === alexandria.id,
      ),
    ).toBe(true);

    const shanghai = await ctx.prisma.port.findFirstOrThrow({
      where: { code: 'CNSHA' },
    });
    await ctx
      .api(ctx.ceoToken)
      .post('/api/lookups/storage-yards', {
        name: 'Foreign yard',
        kind: 'SEA',
        portId: shanghai.id,
      })
      .expect(400);
  });

  it('the Alexandria yards carry their سماح الحراسة, and a yard can set or clear its own', async () => {
    const alexandria = await ctx.prisma.port.findFirstOrThrow({
      where: { code: 'EGALY' },
    });
    const yards = await ctx
      .api(scan)
      .get(`/api/lookups/storage-yards?portId=${alexandria.id}`)
      .expect(200);
    const days = (name: string) =>
      yards.body.find((y: { name: string }) => y.name === name)
        ?.storageFreeDays;
    expect(days('حاويات الإسكندرية')).toBe(5);
    expect(days('تحيا مصر')).toBe(6);
    expect(days('صينية الإسكندرية')).toBe(7);
    expect(days('أركاس')).toBeNull();

    const yard = await ctx
      .api(ctx.ceoToken)
      .post('/api/lookups/storage-yards', {
        name: 'ساحة اختبار السماح',
        kind: 'SEA',
        portId: alexandria.id,
        storageFreeDays: 4,
      })
      .expect(201);
    expect(yard.body.storageFreeDays).toBe(4);
    const cleared = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/lookups/storage-yards/${yard.body.id}`, {
        storageFreeDays: null,
      })
      .expect(200);
    expect(cleared.body.storageFreeDays).toBeNull();
    await ctx
      .api(ctx.ceoToken)
      .post('/api/lookups/free-zones', { name: 'Zone Y', storageFreeDays: 3 })
      .expect(400);
  });

  it('sortOrder is only for carriers', () =>
    ctx
      .api(ctx.ceoToken)
      .post('/api/lookups/free-zones', { name: 'Zone X', sortOrder: 2 })
      .expect(400));
});
