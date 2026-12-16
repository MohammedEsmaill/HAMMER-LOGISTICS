import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

type Hit = {
  group: string;
  title: string;
  subtitle: string;
  link: string;
  approx?: boolean;
  exact?: boolean;
};

/** The smart search: near spellings marked, a receipt's number, an amount, the packages. */
describe('Smart search (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let id: number;
  let fileNo: string;

  const quick = async (q: string) =>
    (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/search?q=${encodeURIComponent(q)}`)
        .expect(200)
    ).body as { hits: Hit[]; suggestions: string[] };
  const list = async (q: string) =>
    (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/shipments?search=${encodeURIComponent(q)}&pageSize=100`)
        .expect(200)
    ).body as { items: { id: number }[]; approximate?: boolean };

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '46', '46');
    const res = await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          referenceNumber: '4600000000000000001',
          mblNumber: 'SMRT4612345678',
          packagesCount: 4613,
        }),
      )
      .expect(201);
    id = res.body.id;
    fileNo = res.body.fileNo;
    await ctx.prisma.clearer.update({
      where: { id: fx.ids.clearer },
      data: { fullName: 'محمود السيّد الفيومي' },
    });
    const card = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'فيزا البحث',
          bankName: 'QNB',
          accountNumber: '4601',
          currency: 'EGP',
          openingBalance: 10000,
          card: true,
        })
        .expect(201)
    ).body.id;
    const floors = (
      await ctx.prisma.expenseType.findFirstOrThrow({
        where: { name: 'أرضيات', scope: 'SHIPMENT' },
      })
    ).id;
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/card-payments', {
        accountId: card,
        shipmentId: id,
        expenseTypeId: floors,
        amount: 4637.25,
        reference: 'SR-46077',
      })
      .expect(201);
  });

  afterAll(() => closeTestContext(ctx));

  it('a bill typed with a digit off: the shipment, marked near; the list says so', async () => {
    const exact = await quick('SMRT 4612345678');
    const hit = exact.hits.find((h) => h.link === `/shipments/${id}`);
    expect(hit?.exact).toBe(true);
    expect(hit?.approx).toBeUndefined();
    const near = await quick('SMRT4612345679');
    const nearHit = near.hits.find((h) => h.link === `/shipments/${id}`);
    expect(nearHit?.approx).toBe(true);
    expect(nearHit?.subtitle).toContain('SMRT4612345678');
    const page = await list('SMRT4612345679');
    expect(page.approximate).toBe(true);
    expect(page.items.map((s) => s.id)).toContain(id);
    // the file number found as typed: no near ones beside it
    const byFile = await list(fileNo);
    expect(byFile.approximate).toBeUndefined();
  });

  it('a name with the letter forms or a letter off; the nearest suggested', async () => {
    const loose = await quick('محمود السيد');
    expect(loose.hits.some((h) => h.group === 'clearers')).toBe(true);
    const typo = await quick('محمود الفيومى');
    expect(typo.hits.some((h) => h.group === 'clearers')).toBe(true);
    const near = await quick('مخمود الفيومي');
    expect(near.suggestions).toContain('محمود السيّد الفيومي');
  });

  it("a receipt's number, an amount, and the packages count", async () => {
    const receipt = await quick('sr 46077');
    const r = receipt.hits.find((h) => h.group === 'receipts');
    expect(r?.exact).toBe(true);
    expect(r?.link).toBe(`/shipment-accounts/${id}`);
    const amount = await quick('4,637.25');
    expect(amount.hits.some((h) => h.group === 'amounts')).toBe(true);
    const packages = await list('4613');
    expect(packages.items.map((s) => s.id)).toContain(id);
  });
});
