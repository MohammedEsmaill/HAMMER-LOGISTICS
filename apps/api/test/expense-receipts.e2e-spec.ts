import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('General expenses: a receipt by the item (e2e)', () => {
  let ctx: TestContext;
  let accountant: string;
  let bank: number;
  let n = 0;

  const expense = (expenseType: string, extra: object = {}) =>
    ctx.api(accountant).post('/api/finance/expenses', {
      expenseType,
      payee: 'جهة',
      amount: 100 + ++n,
      accountId: bank,
      paymentMethod: 'TRANSFER',
      reference: `FT77${n}`,
      ...extra,
    });

  beforeAll(async () => {
    ctx = await createTestContext();
    accountant = (await ctx.userWithRole('7710', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك إيصالات البنود',
          bankName: 'CIB',
          accountNumber: 'EG7702',
          currency: 'EGP',
          openingBalance: 100000,
        })
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('a new item needs a receipt unless said so', async () => {
    const buy = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/expenses/types', { name: 'مشتريات المكتب' })
      .expect(201);
    expect(buy.body.requiresReceipt).toBe(true);
    const ride = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/expenses/types', {
        name: 'انتقالات المكتب',
        requiresReceipt: false,
      })
      .expect(201);
    expect(ride.body.requiresReceipt).toBe(false);
    const types = (
      await ctx.api(ctx.ceoToken).get('/api/finance/expenses/types').expect(200)
    ).body as { name: string; requiresReceipt: boolean }[];
    expect(
      types.find((t) => t.name === 'انتقالات المكتب')?.requiresReceipt,
    ).toBe(false);
  });

  it('an item that needs one asks for its number; one that does not takes none and waits for nothing', async () => {
    await expense('مشتريات المكتب').expect(400);
    await expense('مشتريات المكتب', { receiptNo: 'R-1' }).expect(201);
    const pending = await expense('مشتريات المكتب', {
      receiptHeld: false,
    }).expect(201);
    expect(pending.body.receiptHeld).toBe(false);

    const tip = await expense('انتقالات المكتب').expect(201);
    expect(tip.body.receiptHeld).toBe(true);
    expect(tip.body.receiptNo).toBeNull();
    // asked to wait, still not waiting: the item needs no receipt
    const asked = await expense('انتقالات المكتب', {
      receiptHeld: false,
    }).expect(201);
    expect(asked.body.receiptHeld).toBe(true);
  });

  it('the mark can be changed', async () => {
    const created = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/expenses/types', { name: 'مواصلات المندوب' })
      .expect(201);
    await expense('مواصلات المندوب').expect(400);
    const changed = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/expenses/types/${created.body.id}`, {
        requiresReceipt: false,
      })
      .expect(200);
    expect(changed.body.requiresReceipt).toBe(false);
    await expense('مواصلات المندوب').expect(201);
  });
});
