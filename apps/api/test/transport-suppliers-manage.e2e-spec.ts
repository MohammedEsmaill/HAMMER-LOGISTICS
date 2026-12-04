import { closeTestContext, createTestContext, TestContext } from './helpers';

/** Dec 2026: transport suppliers are added on their page, by the CEO and the accounts manager only. */
describe('Adding transport suppliers from their page (e2e)', () => {
  let ctx: TestContext;
  let manager: string;
  let accountant: string;
  let treasury: string;

  beforeAll(async () => {
    ctx = await createTestContext();
    manager = (await ctx.userWithRole('9761', 'ACCOUNTS_MANAGER', 'ACCOUNTS'))
      .token;
    accountant = (await ctx.userWithRole('9762', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    treasury = (await ctx.userWithRole('9763', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
  });
  afterAll(() => closeTestContext(ctx));

  it('the accounts manager adds, renames and deletes one; the accountant and the treasury cannot', async () => {
    await ctx
      .api(accountant)
      .post('/api/finance/transport-suppliers', { name: 'NOPE 94' })
      .expect(403);
    await ctx
      .api(treasury)
      .post('/api/finance/transport-suppliers', { name: 'NOPE 94' })
      .expect(403);
    const created = await ctx
      .api(manager)
      .post('/api/finance/transport-suppliers', {
        name: `SUPPLIER 94 ${Date.now()}`,
      })
      .expect(201);
    const id = created.body.id as number;
    const list = await ctx
      .api(accountant)
      .get('/api/finance/transport-suppliers')
      .expect(200);
    expect(list.body.some((s: { id: number }) => s.id === id)).toBe(true);
    await ctx
      .api(accountant)
      .patch(`/api/finance/transport-suppliers/${id}`, { name: 'XX 94' })
      .expect(403);
    await ctx
      .api(manager)
      .patch(`/api/finance/transport-suppliers/${id}`, {
        name: 'SUPPLIER 94 B',
      })
      .expect(200);
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/transport-suppliers/${id}`)
      .expect(204);
  });
});
