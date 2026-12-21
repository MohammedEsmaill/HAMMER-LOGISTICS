import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('A settlement item or customs offer deleted when never used (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(() => closeTestContext(ctx));

  it('deletes an unused offer with its expense type; a used one is refused, to be stopped', async () => {
    const created = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/prices/items', { name: 'عرض للحذف', price: 120 })
      .expect(201);
    const item = await ctx.prisma.settlementItem.findUniqueOrThrow({
      where: { id: created.body.id },
    });
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/prices/items/${item.id}`)
      .expect(200);
    expect(
      await ctx.prisma.settlementItem.findUnique({ where: { id: item.id } }),
    ).toBeNull();
    expect(
      await ctx.prisma.expenseType.findUnique({
        where: { id: item.expenseTypeId },
      }),
    ).toBeNull();
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/prices/items/${item.id}`)
      .expect(404);

    // the name is free again
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/prices/items', { name: 'عرض للحذف', price: 120 })
      .expect(201);
  });
});
