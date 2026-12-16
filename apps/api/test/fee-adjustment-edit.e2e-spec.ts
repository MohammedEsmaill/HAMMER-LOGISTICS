import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('A rejected fee adjustment is corrected and goes back to review (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let auditor: string;
  let feeId: number;

  const version = async (id: number) =>
    (await ctx.prisma.clearerFeeAdjustment.findUniqueOrThrow({ where: { id } }))
      .version;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '45', '45');
    auditor = (await ctx.userWithRole('4510', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    const shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '4500000000000000001',
            mblNumber: 'CN45MBL1',
          }),
        )
        .expect(201)
    ).body.id as number;
    const ceo = await ctx.prisma.user.findFirstOrThrow({
      where: { email: 'ceo@hammerline.com' },
    });
    const cash = await ctx.prisma.moneyAccount.findFirstOrThrow({
      where: { type: 'CASH', currency: 'EGP' },
    });
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/other-movements', {
        accountId: cash.id,
        kind: 'FUNDING',
        amount: 1000,
        reason: 'تمويل 45',
      })
      .expect(201);
    // a fee as a clearer's custody leaves it (its own flow is tested elsewhere)
    const custody = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/custodies', {
          shipmentId,
          holderType: 'CLEARER',
          amount: 1000,
        })
        .expect(201)
    ).body as { id: number };
    // settled, all spent: the fee is dated by the settlement (as the custody flow leaves it)
    await ctx.prisma.custody.update({
      where: { id: custody.id },
      data: {
        status: 'SETTLED',
        spentAmount: 1000,
        settlementDate: new Date(new Date().toISOString().slice(0, 10)),
        settledById: ceo.id,
      },
    });
    feeId = (
      await ctx.prisma.clearerFee.create({
        data: {
          shipmentId,
          clearerId: fx.ids.clearer,
          custodyId: custody.id,
          base: 2000,
          extraRate: 0,
          containersCount: 1,
          amount: 2000,
          computedById: ceo.id,
        },
      })
    ).id;
  });

  afterAll(() => closeTestContext(ctx));

  it('the CEO corrects his rejected adjustment; the fee follows; a containers one is not edited', async () => {
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/clearer-fees/adjustments', {
        feeId,
        amount: 500,
        notes: 'زيادة متفق عليها',
      })
      .expect(201);
    const adj = await ctx.prisma.clearerFeeAdjustment.findFirstOrThrow({
      where: { feeId },
    });
    await ctx
      .api(auditor)
      .post(`/api/finance/approvals/FEE_ADJUSTMENT/${adj.id}/reject`, {
        version: await version(adj.id),
        reason: 'المبلغ المتفق عليه 300',
      })
      .expect(201);
    const fixed = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/clearer-fees/adjustments/${adj.id}`, {
        version: await version(adj.id),
        amount: 300,
        notes: 'زيادة متفق عليها (مصححة)',
      })
      .expect(200);
    expect(fixed.body.amount).toBe('300');
    expect(fixed.body.approvalStatus).toBe('PENDING');
    const fee = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/clearer-fees/${feeId}`)
      .expect(200);
    expect(fee.body.total).toBe('2300');
    // a stale version is refused
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/clearer-fees/adjustments/${adj.id}`, {
        version: 0,
        amount: 400,
      })
      .expect(409);
    // the auditor does not edit it
    await ctx
      .api(auditor)
      .patch(`/api/finance/clearer-fees/adjustments/${adj.id}`, {
        version: await version(adj.id),
        amount: 400,
      })
      .expect(403);
    const containers = await ctx.prisma.clearerFeeAdjustment.create({
      data: {
        feeId,
        amount: 700,
        reason: 'CONTAINERS_CHANGED',
        containersFrom: 1,
        containersTo: 2,
        adjustmentDate: new Date(),
        createdById: fixed.body.createdBy?.id ?? 1,
      },
    });
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/clearer-fees/adjustments/${containers.id}`, {
        version: 0,
        amount: 100,
      })
      .expect(400);
  });
});
