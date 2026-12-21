import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/** A Cairo date n days from today, as YYYY-MM-DD. */
function cairoDay(offset: number): string {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
  }).format(new Date());
  return new Date(
    new Date(`${today}T00:00:00.000Z`).getTime() + offset * 86_400_000,
  )
    .toISOString()
    .slice(0, 10);
}

interface Listing {
  groups: {
    group: string;
    rate: number;
    count: number;
    total: string;
    rows: { id: number; shipment: { id: number } }[];
  }[];
  payments: { expenseId: number; group: string; amount: string }[];
}

describe('Agency commissions: one per permit, paid by group (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let bank: number;
  let n = 0;

  const register = async () => {
    n++;
    return (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `410000000000000000${n}`,
            mblNumber: `QA41MBL${n}`,
          }),
        )
        .expect(201)
    ).body as { id: number };
  };
  const customs = async (id: number, body: object, expect = 200) =>
    ctx
      .api(fx.tokens.nafeza)
      .patch(`/api/shipments/${id}/customs`, {
        version: (
          await ctx.prisma.shipment.findUniqueOrThrow({ where: { id } })
        ).version,
        ...body,
      })
      .expect(expect);
  const listing = async () =>
    (
      await ctx
        .api(ctx.ceoToken)
        .get('/api/finance/agency-commissions')
        .expect(200)
    ).body as Listing;
  const group = async (g: string) =>
    (await listing()).groups.find((x) => x.group === g)!;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '41', '41');
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك العمولات',
          bankName: 'CIB',
          accountNumber: 'EG8800',
          currency: 'EGP',
          openingBalance: 100000,
        })
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('a permit collected owes each group its commission; taken away unpaid, they go', async () => {
    const [h0, w0] = [await group('HAMMER'), await group('WAY_OUT')];
    const a = await register();
    await customs(a.id, { deliveryOrderDate: cairoDay(-1) });
    const [h1, w1] = [await group('HAMMER'), await group('WAY_OUT')];
    expect(h1.rate).toBe(25);
    expect(w1.rate).toBe(25);
    expect(h1.count).toBe(h0.count + 1);
    expect(w1.count).toBe(w0.count + 1);
    expect(Number(h1.total) - Number(h0.total)).toBe(25);
    expect(Number(w1.total) - Number(w0.total)).toBe(25);
    await customs(a.id, { deliveryOrderDate: null });
    expect((await group('HAMMER')).count).toBe(h0.count);
    expect((await group('WAY_OUT')).count).toBe(w0.count);
    await customs(a.id, { deliveryOrderDate: cairoDay(-1) });
  });

  it('a special-case client’s permit, from its Nafeza tab, owes both groups too', async () => {
    const [h0, w0] = [await group('HAMMER'), await group('WAY_OUT')];
    const b = await register();
    const s = await ctx.prisma.shipment.findUniqueOrThrow({
      where: { id: b.id },
    });
    await ctx.prisma.client.update({
      where: { id: s.clientId },
      data: { specialCase: true },
    });
    await customs(b.id, { deliveryOrderDate: cairoDay(-1) });
    // nothing else than the certificate and the permit
    await customs(b.id, { arrivalDate: cairoDay(-2) }, 400);
    expect((await group('HAMMER')).count).toBe(h0.count + 1);
    expect((await group('WAY_OUT')).count).toBe(w0.count + 1);
    await ctx.prisma.client.update({
      where: { id: s.clientId },
      data: { specialCase: false },
    });
  });

  it('pays the chosen permits of one group; a cancelled payment owes them again', async () => {
    const c = await register();
    await customs(c.id, { deliveryOrderDate: cairoDay(0) });
    const hammer = await group('HAMMER');
    const owed = hammer.count;
    const payments = (await listing()).payments.length;
    const wayOut = await group('WAY_OUT');
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/agency-commissions/pay', {
        ids: [hammer.rows[0].id, wayOut.rows[0].id],
        accountId: bank,
        paymentMethod: 'TRANSFER',
      })
      .expect(400);
    const paid = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/agency-commissions/pay', {
        ids: [hammer.rows[0].id],
        accountId: bank,
        paymentMethod: 'TRANSFER',
      })
      .expect(201);
    expect(paid.body.expenseType.name).toBe('عمولات');
    expect(paid.body.payee).toBe('جروب هامر');
    expect(paid.body.amount).toBe('25');
    const after = await listing();
    expect(after.groups.find((g) => g.group === 'HAMMER')!.count).toBe(
      owed - 1,
    );
    expect(after.payments).toHaveLength(payments + 1);
    // a paid one cannot be paid again
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/agency-commissions/pay', {
        ids: [hammer.rows[0].id],
        accountId: bank,
        paymentMethod: 'TRANSFER',
      })
      .expect(400);

    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/cancellations/EXPENSE/${paid.body.id}`, {
        reason: 'صُرفت بالخطأ',
        version: paid.body.version,
      })
      .expect(201);
    const back = await group('HAMMER');
    expect(back.count).toBe(owed);
  });

  it('a shipment is never listed twice: its date changed, cleared and written again, paid or not', async () => {
    const e = await register();
    const rows = () =>
      ctx.prisma.agencyCommission.findMany({ where: { shipmentId: e.id } });
    await customs(e.id, { deliveryOrderDate: cairoDay(-3) });
    await customs(e.id, { deliveryOrderDate: cairoDay(-2) });
    await customs(e.id, { deliveryOrderDate: null });
    await customs(e.id, { deliveryOrderDate: cairoDay(-1) });
    let mine = await rows();
    expect(mine).toHaveLength(2); // one per group
    expect(new Set(mine.map((r) => r.group)).size).toBe(2);
    expect(
      mine.every((r) => r.permitDate.toISOString().startsWith(cairoDay(-1))),
    ).toBe(true);

    // paid to one group: changing the date again lists it no more there, nor twice in the other
    const hammer = mine.find((r) => r.group === 'HAMMER')!;
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/agency-commissions/pay', {
        ids: [hammer.id],
        accountId: bank,
        paymentMethod: 'TRANSFER',
      })
      .expect(201);
    await customs(e.id, { deliveryOrderDate: cairoDay(0) });
    await customs(e.id, { deliveryOrderDate: null });
    await customs(e.id, { deliveryOrderDate: cairoDay(-4) });
    mine = await rows();
    expect(mine).toHaveLength(2);
    const paid = mine.find((r) => r.group === 'HAMMER')!;
    expect(paid.id).toBe(hammer.id);
    expect(paid.expenseId).not.toBeNull();
    const listed = (await listing()).groups.flatMap((g) =>
      g.rows.filter((r) => r.shipment.id === e.id).map(() => g.group),
    );
    expect(listed).toEqual(['WAY_OUT']);
  });

  it('the rates change from now on', async () => {
    await ctx
      .api(ctx.ceoToken)
      .put('/api/finance/agency-commissions/rates', { HAMMER: 60, WAY_OUT: 30 })
      .expect(200);
    const before = await group('HAMMER');
    const d = await register();
    await customs(d.id, { deliveryOrderDate: cairoDay(0) });
    const hammer = await group('HAMMER');
    expect(hammer.rate).toBe(60);
    expect(Number(hammer.total) - Number(before.total)).toBe(60);
  });
});
