import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * A permit-copy clearer (the office's «عمرو السيد» sheet): custodies on no shipment make a
 * balance, each permit copy he settles comes off it; past it, the copies are his dues.
 */
describe('The permit-copy clearer: a custody balance his copies come off (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let treasury: string;
  let accountant: string;
  let cash: number;
  let shipment: number;
  let n = 0;

  const register = async (extra: object = {}) => {
    n++;
    return ctx.api(fx.tokens.scan).post(
      '/api/shipments',
      fx.seaImport({
        referenceNumber: `610000000000000000${n}`,
        mblNumber: `PC61MBL${n}`,
        customsRegime: 'TEMPORARY',
        ...extra,
      }),
    );
  };
  const statement = async () =>
    (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/ledgers/clearers/${fx.ids.clearer}`)
        .expect(200)
    ).body;
  const approve = async (type: string, id: number) => {
    for (const step of ['review', 'approve']) {
      const doc = (
        await ctx
          .api(ctx.ceoToken)
          .get(`/api/finance/approvals?pageSize=200`)
          .expect(200)
      ).body.items.find(
        (i: { type: string; id: number }) => i.type === type && i.id === id,
      );
      await ctx
        .api(ctx.ceoToken)
        .post(`/api/finance/approvals/${type}/${id}/${step}`, {
          version: doc.version,
        })
        .expect(201);
    }
  };

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '61', '61');
    treasury = (await ctx.userWithRole('6191', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    accountant = (await ctx.userWithRole('6192', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    cash = (
      await ctx.prisma.moneyAccount.findFirstOrThrow({
        where: { type: 'CASH', currency: 'EGP' },
      })
    ).id;
    await ctx
      .api(treasury)
      .post('/api/finance/other-movements', {
        accountId: cash,
        kind: 'FUNDING',
        amount: 50000,
        reason: 'تمويل 61',
      })
      .expect(201);
    const res = await register();
    expect(res.status).toBe(201);
    shipment = res.body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('a custody to an ordinary clearer is refused', async () => {
    await ctx
      .api(treasury)
      .post('/api/finance/clearer-fees/payments', {
        kind: 'CUSTODY',
        clearerId: fx.ids.clearer,
        amount: 1000,
        accountId: cash,
      })
      .expect(400);
  });

  it('marked a permit-copy clearer: no longer a shipment clearer', async () => {
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/clearers/${fx.ids.clearer}`, { permitCopiesOnly: true })
      .expect(200);
    expect((await register()).status).toBe(400);
    const options = (
      await ctx.api(ctx.ceoToken).get('/api/clearers/options').expect(200)
    ).body;
    expect(
      options.find((c: { id: number }) => c.id === fx.ids.clearer)
        .permitCopiesOnly,
    ).toBe(true);
  });

  it('his custodies make a balance, each copy comes off it, past it the copies are his dues', async () => {
    const custody = (
      await ctx
        .api(treasury)
        .post('/api/finance/clearer-fees/payments', {
          kind: 'CUSTODY',
          clearerId: fx.ids.clearer,
          amount: 1000,
          accountId: cash,
        })
        .expect(201)
    ).body;
    expect(custody.kind).toBe('CUSTODY');
    await approve('FEE_PAYMENT', custody.id);
    // shown as a custody in the approvals and on his statement
    const listed = (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/approvals?pageSize=200&search=${custody.id}`)
        .expect(200)
    ).body.items.find(
      (i: { type: string; id: number }) =>
        i.type === 'FEE_PAYMENT' && i.id === custody.id,
    );
    expect(listed.typeLabel).toBe('عهدة نسخ سماح');
    let st = await statement();
    expect(st.holder.permitCopiesOnly).toBe(true);
    expect(st.totals.custodies).toBe('1000');
    // he holds 1000 of ours
    expect(st.position.balance).toBe('-1000');
    expect(
      st.lines.map((l: { description: string }) => l.description),
    ).toContain('عهدة نسخ سماح');

    for (const [i, reference] of ['A-6101', 'A-6102'].entries()) {
      await ctx
        .api(accountant)
        .post('/api/finance/permit-copies', {
          shipmentId: shipment,
          clearerId: fx.ids.clearer,
          amount: 260,
          tip: 110,
          reference,
        })
        .expect(201);
      st = await statement();
      expect(Number(st.position.balance)).toBe(-1000 + 370 * (i + 1));
    }
    expect(st.totals.copiesCount).toBe(2);
    expect(st.totals.copies).toBe('740');
    // the third copy goes past the custody: 110 his dues
    await ctx
      .api(accountant)
      .post('/api/finance/permit-copies', {
        shipmentId: shipment,
        clearerId: fx.ids.clearer,
        amount: 260,
        tip: 110,
        reference: 'A-6103',
      })
      .expect(201);
    st = await statement();
    expect(st.position.balance).toBe('110');
    // a second custody adds to the balance
    const more = (
      await ctx
        .api(treasury)
        .post('/api/finance/clearer-fees/payments', {
          kind: 'CUSTODY',
          clearerId: fx.ids.clearer,
          amount: 500,
          accountId: cash,
        })
        .expect(201)
    ).body;
    await approve('FEE_PAYMENT', more.id);
    st = await statement();
    expect(st.position.balance).toBe('-390');
    expect(st.totals.custodies).toBe('1500');
    expect(st.totals.paid).toBe('0');
  });
});
