import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import {
  closeTestContext,
  createTestContext,
  TestContext,
  PURPOSE,
} from './helpers';

/** A valid ISO 6346 number for an owner code + 6 digits. */
function containerNo(prefix: string): string {
  const values: Record<string, number> = {};
  let n = 10;
  for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    if (n % 11 === 0) n++;
    values[l] = n++;
  }
  let sum = 0;
  for (let i = 0; i < 10; i++)
    sum += (values[prefix[i]] ?? Number(prefix[i])) * 2 ** i;
  return `${prefix}${(sum % 11) % 10}`;
}

describe('A listed receipt repeated on a settlement, one per container (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let treasury: string;
  let accountant: string;
  let shipmentId: number;
  let floorId: number;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '34', '34');
    treasury = (await ctx.userWithRole('3410', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    accountant = (await ctx.userWithRole('3411', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    const cash = await ctx.prisma.moneyAccount.findFirstOrThrow({
      where: { type: 'CASH', currency: 'EGP' },
    });
    await ctx
      .api(treasury)
      .post('/api/finance/other-movements', {
        accountId: cash.id,
        kind: 'FUNDING',
        amount: 50000,
        reason: 'تمويل تكرار البنود',
      })
      .expect(201);
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            customsRegime: 'TEMPORARY',
            referenceNumber: '3400000000000000001',
            containers: [
              {
                containerNo: containerNo('TGHU283551'),
                type: 'HQ40',
                weight: 900,
              },
              {
                containerNo: containerNo('TGHU283552'),
                type: 'HQ20',
                weight: 900,
              },
            ],
          }),
        )
        .expect(201)
    ).body.id;
    floorId = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/prices/items', {
          name: 'أرضيات تكرار',
          price: 500,
          perContainer: true,
          kind: 'RECEIPT',
        })
        .expect(201)
    ).body.id;
    await ctx
      .api(treasury)
      .post('/api/finance/custodies', {
        shipmentId,
        holderType: 'CLEARER',
        purposeId: PURPOSE.CLEARANCE,
        amount: 5000,
      })
      .expect(201);
  });

  afterAll(() => closeTestContext(ctx));

  const version = async () =>
    (await ctx.prisma.clearerSettlement.findUnique({ where: { shipmentId } }))
      ?.version;

  it('takes the same item twice with two numbers, each line one container', async () => {
    const sameNo = await ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        shipmentId,
        fee: 0,
        items: [
          { settlementItemId: floorId, receiptNo: '92184' },
          { settlementItemId: floorId, receiptNo: '92184' },
        ],
      })
      .expect(400);
    expect(sameNo.body.message).toContain('متكرر');

    const res = await ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        shipmentId,
        fee: 0,
        items: [
          { settlementItemId: floorId, receiptNo: '92184' },
          { settlementItemId: floorId, receiptNo: '92185', amount: 640 },
        ],
      })
      .expect(201);
    // 500 for one container on the first (not × 2), 640 typed on the second
    expect(res.body.cashTotal).toBe('1140');
    const lines = await ctx.prisma.custodyItem.findMany({
      where: { settlementId: res.body.id },
      orderBy: { lineNo: 'asc' },
    });
    expect(
      lines.map((l) => [l.receiptNo, Number(l.amount), l.quantity]),
    ).toEqual([
      ['92184', 500, 1],
      ['92185', 640, 1],
    ]);
  });

  it('asks before more receipts of one item than the containers', async () => {
    const items = [
      { settlementItemId: floorId, receiptNo: '92184' },
      { settlementItemId: floorId, receiptNo: '92185' },
      { settlementItemId: floorId, receiptNo: '92186' },
    ];
    const asked = await ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        shipmentId,
        version: await version(),
        fee: 0,
        items,
      })
      .expect(400);
    expect(asked.body.message).toContain('حاوية فقط');
    await ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        shipmentId,
        version: await version(),
        fee: 0,
        items,
        confirmOverContainers: true,
      })
      .expect(201);
  });
});
