import { closeTestContext, createTestContext, TestContext } from './helpers';

/** Dec 2026: the CEO and the moderator delete a bank account or a visa card. */
describe('Deleting a bank account or a visa card (e2e)', () => {
  let ctx: TestContext;
  let moderator: string;
  let treasury: string;

  const create = async (
    name: string,
    number: string,
    card = false,
    opening = 0,
  ) =>
    (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name,
          bankName: 'بنك مصر',
          accountNumber: number,
          currency: 'EGP',
          openingBalance: opening,
          ...(card ? { card: true } : {}),
        })
        .expect(201)
    ).body.id as number;
  const listed = async (id: number) =>
    (
      (await ctx.api(ctx.ceoToken).get('/api/finance/accounts').expect(200))
        .body as { id: number }[]
    ).some((a) => a.id === id);

  beforeAll(async () => {
    ctx = await createTestContext();
    moderator = (await ctx.userWithRole('9301', 'MODERATOR', 'MANAGEMENT'))
      .token;
    treasury = (await ctx.userWithRole('9302', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
  });
  afterAll(() => closeTestContext(ctx));

  it('a card with no movement goes for good (the moderator)', async () => {
    const id = await create('فيزا للمسح 93', '9300000001', true);
    await ctx.api(treasury).delete(`/api/finance/accounts/${id}`).expect(403);
    const res = await ctx
      .api(moderator)
      .delete(`/api/finance/accounts/${id}`)
      .expect(200);
    expect(res.body.hidden).toBe(false);
    expect(
      await ctx.prisma.moneyAccount.findUnique({ where: { id } }),
    ).toBeNull();
  });

  it('a balance is refused; after moving it out, the account is hidden with its history', async () => {
    const id = await create('بنك للمسح 93', '9300000002', false, 500);
    const refused = await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/accounts/${id}`)
      .expect(400);
    expect(refused.body.message).toContain('حوّله');
    const cash = (
      await ctx.prisma.moneyAccount.findFirstOrThrow({
        where: { type: 'CASH', currency: 'EGP' },
      })
    ).id;
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/transfers', {
        fromAccountId: id,
        toAccountId: cash,
        amount: 500,
        paymentMethod: 'TRANSFER',
        chequeNo: 'T93',
      })
      .expect(201);
    const res = await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/accounts/${id}`)
      .expect(200);
    expect(res.body.hidden).toBe(true);
    expect(await listed(id)).toBe(false);
    const row = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id },
    });
    expect(row.isActive).toBe(false);
    expect(
      await ctx.prisma.moneyMovement.count({ where: { accountId: id } }),
    ).toBeGreaterThan(0);
    // nothing moves on it any more
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/transfers', {
        fromAccountId: cash,
        toAccountId: id,
        amount: 10,
      })
      .expect(400);
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/accounts/${id}`)
      .expect(404);
  });

  it('a cash box is never deleted', async () => {
    const cash = (
      await ctx.prisma.moneyAccount.findFirstOrThrow({
        where: { type: 'CASH', currency: 'USD' },
      })
    ).id;
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/accounts/${cash}`)
      .expect(400);
  });
});
