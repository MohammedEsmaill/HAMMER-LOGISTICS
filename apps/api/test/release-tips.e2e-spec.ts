import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('إكراميات الصرف: the permit clearer’s tips by item, ours, on any shipment (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: string;
  let n = 0;
  let gate: number;
  let scale: number;

  const register = async (customsRegime: 'TEMPORARY' | 'FINAL') => {
    n++;
    return (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `38${String(n).padStart(17, '0')}`,
            mblNumber: `QA38MBL${n}`,
            customsRegime,
          }),
        )
        .expect(201)
    ).body.id as number;
  };
  const position = async () =>
    (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/ledgers/clearers/${fx.ids.clearer}`)
        .expect(200)
    ).body;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '38', '38');
    accountant = (await ctx.userWithRole('3810', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    const item = async (name: string) =>
      (
        await ctx
          .api(ctx.ceoToken)
          .post('/api/finance/permit-copies/tip-items', { name })
          .expect(201)
      ).body.id as number;
    gate = await item('بوابة تجربة');
    scale = await item('ميزان تجربة');
  });

  afterAll(() => closeTestContext(ctx));

  it('on a final shipment: owed to the clearer, «إكراميات تخليص» in the books, off the statement', async () => {
    const id = await register('FINAL');
    const before = Number((await position()).position.balance);
    const tips = (
      await ctx
        .api(accountant)
        .post('/api/finance/permit-copies/tips', {
          shipmentId: id,
          clearerId: fx.ids.clearer,
          lines: [
            { itemId: gate, amount: 100 },
            { itemId: scale, amount: 50 },
          ],
        })
        .expect(201)
    ).body;
    expect(tips).toMatchObject({ kind: 'TIPS', amount: '0', tip: '150' });
    expect(
      tips.tipLines.map((l: { item: { name: string } }) => l.item.name),
    ).toEqual(['بوابة تجربة', 'ميزان تجربة']);

    const st = await position();
    expect(Number(st.position.balance)).toBe(before + 150);
    const view = (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/shipment-accounts/${id}`)
        .expect(200)
    ).body;
    expect(view.draft.EGP?.lines ?? []).toEqual([]);
    expect(view.draft.EGP.tips).toBe('150');
    const gl = await ctx.prisma.$queryRaw<{ k: string; d: string }[]>`
      SELECT "account_key" AS k, (sum("debit") - sum("credit"))::text AS d FROM "gl_lines_v"
       WHERE "source_type" = 'PERMIT_COPY' AND "source_id" = ${tips.id as number}
         AND ("debit" <> 0 OR "credit" <> 0)
       GROUP BY "account_key" ORDER BY "account_key"`;
    expect(gl).toEqual([
      { k: 'CLEARANCE_TIPS', d: '150.00' },
      { k: 'CLEARER_PAYABLE', d: '-150.00' },
    ]);
    const ops = (
      await ctx
        .api(ctx.ceoToken)
        .get('/api/finance/approvals')
        .query({ type: 'PERMIT_COPY' })
        .expect(200)
    ).body;
    expect(
      ops.items.find((o: { id: number }) => o.id === tips.id).typeLabel,
    ).toBe('إكراميات صرف');

    // edited by its own form: the lines replaced
    const edited = (
      await ctx
        .api(accountant)
        .patch(`/api/finance/permit-copies/${tips.id}/tips`, {
          version: tips.version,
          lines: [{ itemId: gate, amount: 120 }],
        })
        .expect(200)
    ).body;
    expect(edited.tip).toBe('120');
    await ctx
      .api(accountant)
      .patch(`/api/finance/permit-copies/${tips.id}`, {
        version: edited.version,
        amount: 10,
      })
      .expect(400);
    await ctx
      .api(accountant)
      .delete(`/api/finance/permit-copies/${tips.id}`)
      .query({ version: edited.version })
      .expect(200);
    expect(Number((await position()).position.balance)).toBe(before);
  });

  it('the list: a used item is stopped, not deleted; a stopped one is not taken; an unused one goes', async () => {
    const id = await register('TEMPORARY');
    await ctx
      .api(accountant)
      .post('/api/finance/permit-copies/tips', {
        shipmentId: id,
        clearerId: fx.ids.clearer,
        lines: [{ itemId: scale, amount: 40 }],
      })
      .expect(201);
    await ctx
      .api(accountant)
      .post('/api/finance/permit-copies/tip-items', { name: 'بند المحاسب' })
      .expect(403);
    const used = await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/permit-copies/tip-items/${scale}`)
      .expect(409);
    expect(used.body.message).toContain('أوقفه');
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/permit-copies/tip-items/${scale}`, {
        isActive: false,
      })
      .expect(200);
    const stopped = await ctx
      .api(accountant)
      .post('/api/finance/permit-copies/tips', {
        shipmentId: id,
        clearerId: fx.ids.clearer,
        lines: [{ itemId: scale, amount: 40 }],
      })
      .expect(400);
    expect(stopped.body.message).toContain('موقوف');
    const spare = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/permit-copies/tip-items', { name: 'بند للحذف' })
        .expect(201)
    ).body.id;
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/permit-copies/tip-items/${spare}`)
      .expect(200);
    const list = (
      await ctx
        .api(accountant)
        .get('/api/finance/permit-copies/tip-items')
        .expect(200)
    ).body as { name: string; used: number }[];
    expect(list.find((i) => i.name === 'ميزان تجربة')?.used).toBe(1);
    expect(list.some((i) => i.name === 'بند للحذف')).toBe(false);
  });
});
