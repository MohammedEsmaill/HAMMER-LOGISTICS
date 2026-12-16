import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('Receipt numbers per shipment, and moving a visa receipt (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: string;
  let cardA: number;
  let cardB: number;
  let first: number;
  let second: number;
  let floors: number;

  const balance = async (id: number) =>
    (
      await ctx.prisma.moneyAccount.findUniqueOrThrow({ where: { id } })
    ).balance.toString();
  const version = async (id: number) =>
    (await ctx.prisma.cardPayment.findUniqueOrThrow({ where: { id } })).version;
  const newCard = async (name: string, no: string, opening: number) =>
    (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name,
          bankName: 'QNB',
          accountNumber: no,
          currency: 'EGP',
          openingBalance: opening,
          card: true,
        })
        .expect(201)
    ).body.id as number;
  const register = async (n: number) =>
    (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `44${String(n).padStart(17, '0')}`,
            mblNumber: `CN44MBL${n}`,
          }),
        )
        .expect(201)
    ).body.id as number;
  const pay = (body: Record<string, unknown>) =>
    ctx.api(accountant).post('/api/finance/card-payments', {
      accountId: cardA,
      shipmentId: first,
      expenseTypeId: floors,
      amount: 1000,
      commission: 20,
      ...body,
    });

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '44', '44');
    accountant = (await ctx.userWithRole('4410', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    cardA = await newCard('فيزا النقل أ', '4401', 10000);
    cardB = await newCard('فيزا النقل ب', '4402', 3000);
    first = await register(1);
    second = await register(2);
    floors = (
      await ctx.prisma.expenseType.findFirstOrThrow({
        where: { name: 'أرضيات', scope: 'SHIPMENT' },
      })
    ).id;
  });

  afterAll(() => closeTestContext(ctx));

  it('a number is refused on the same shipment, and asks before it is used on another one', async () => {
    await pay({ reference: 'R-4401' }).expect(201);
    // the same shipment: refused, whatever was confirmed
    const same = await pay({
      reference: 'r-4401',
      confirmReceiptElsewhere: true,
    }).expect(400);
    expect(same.body.message).toContain('نفس الشحنة');
    // another shipment: asked first, saved once confirmed
    const asked = await pay({ shipmentId: second, reference: 'R-4401' }).expect(
      409,
    );
    expect(asked.body.code).toBe('RECEIPT_ELSEWHERE');
    await pay({
      shipmentId: second,
      reference: 'R-4401',
      confirmReceiptElsewhere: true,
    }).expect(201);
  });

  it('moves a receipt to another shipment and card: the money follows, its approval starts again', async () => {
    const res = await pay({ reference: 'R-4402' }).expect(201);
    const id = res.body.id as number;
    expect(await balance(cardA)).toBe('6940');
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/approvals/CARD/${id}/review`, {
        version: await version(id),
      })
      .expect(201);
    // reviewed: its recorder no longer edits it, the managers move it
    await ctx
      .api(accountant)
      .patch(`/api/finance/card-payments/${id}`, {
        version: await version(id),
        shipmentId: second,
      })
      .expect(403);
    const moved = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/card-payments/${id}`, {
        version: await version(id),
        shipmentId: second,
        accountId: cardB,
      })
      .expect(200);
    expect(moved.body.shipment.id).toBe(second);
    expect(moved.body.account.id).toBe(cardB);
    expect(moved.body.approvalStatus).toBe('PENDING');
    expect(await balance(cardA)).toBe('7960');
    expect(await balance(cardB)).toBe('1980');
    const gl = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/gl/check')
      .expect(200);
    expect(gl.body.problems).toEqual([]);
  });

  it('refuses a move to a card short of the amount, and a number already on the new shipment', async () => {
    const big = (await pay({ amount: 2500, reference: 'R-4403' }).expect(201))
      .body.id as number;
    await ctx
      .api(accountant)
      .patch(`/api/finance/card-payments/${big}`, {
        version: await version(big),
        accountId: cardB,
      })
      .expect(400);
    expect(await balance(cardB)).toBe('1980');
    // R-4402 is on the second shipment now
    const dup = (
      await pay({ reference: 'R-4402', confirmReceiptElsewhere: true }).expect(
        201,
      )
    ).body.id as number;
    const refused = await ctx
      .api(accountant)
      .patch(`/api/finance/card-payments/${dup}`, {
        version: await version(dup),
        shipmentId: second,
      })
      .expect(400);
    expect(refused.body.message).toContain('نفس الشحنة');
  });
});
