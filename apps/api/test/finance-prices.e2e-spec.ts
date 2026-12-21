import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext, PURPOSE } from './helpers';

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

interface Item {
  id: number;
  name: string;
  price: string;
  perContainer: boolean;
}

describe('Finance: price lists and fixed settlement items (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let treasury: string;
  let accountant: string;
  let items: Item[];
  let shipmentId: number;

  const item = (name: string) => items.find((i) => i.name.includes(name))!;
  const version = async (id: number) =>
    (await ctx.prisma.custody.findUniqueOrThrow({ where: { id } })).version;
  const issue = async (holderType: 'CLEARER' | 'AGENT', extra = {}) =>
    (
      await ctx
        .api(treasury)
        .post('/api/finance/custodies', {
          shipmentId,
          holderType,
          purposeId: holderType === 'CLEARER' ? PURPOSE.CLEARANCE : PURPOSE.UNLOADING,
          amount: 10000,
          ...extra,
        })
        .expect(201)
    ).body.id as number;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '3', '96');
    treasury = (await ctx.userWithRole('951', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    accountant = (await ctx.userWithRole('953', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    const cash = await ctx.prisma.moneyAccount.findFirstOrThrow({
      where: { type: 'CASH', currency: 'EGP' },
    });
    await ctx
      .api(treasury)
      .post('/api/finance/other-movements', {
        accountId: cash.id,
        kind: 'FUNDING',
        amount: 200000,
        reason: 'تمويل الأسعار',
      })
      .expect(201);
    // a temporary-admission sea import through Alexandria with 2 containers
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            customsRegime: 'TEMPORARY',
            containers: [
              {
                containerNo: containerNo('TGHU183551'),
                type: 'HQ40',
                weight: 900,
              },
              {
                containerNo: containerNo('TGHU183552'),
                type: 'HQ20',
                weight: 900,
              },
            ],
          }),
        )
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('lists the agreed prices', async () => {
    const res = await ctx.api(treasury).get('/api/finance/prices').expect(200);
    expect(res.body.feeRates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          regime: 'TEMPORARY',
          firstContainer: '2600',
          extraContainer: '700',
        }),
        expect.objectContaining({
          regime: 'FINAL',
          firstContainer: '3000',
          extraContainer: '700',
        }),
      ]),
    );
    items = res.body.items;
    // the seven seeded customs offers (other files may add their own)
    expect(items.length).toBeGreaterThanOrEqual(7);
    expect(item('الزراعة')).toMatchObject({ price: '200', kind: 'OFFER' });
    // the container weight is the transport settlement's, per container
    const transport = await ctx.prisma.transportReceiptItem.findUniqueOrThrow({
      where: { name: 'مصاريف وزن الحاوية' },
    });
    expect(transport).toMatchObject({ perContainer: true });
    expect(transport.price?.toString()).toBe('2500');
  });

  it('only the CEO changes them', async () => {
    await ctx
      .api(treasury)
      .patch('/api/finance/prices/fee-rates/TEMPORARY', {
        firstContainer: 1,
        extraContainer: 1,
      })
      .expect(403);
    await ctx
      .api(treasury)
      .patch(`/api/finance/prices/items/${item('الزراعة').id}`, { price: 1 })
      .expect(403);
    await ctx
      .api(ctx.ceoToken)
      .patch('/api/finance/prices/fee-rates/TEMPORARY', {
        firstContainer: 2650,
        extraContainer: 700,
      })
      .expect(200);
  });

  it('a renamed item renames its expense type too', async () => {
    const created = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/prices/items', { name: 'عرض تجربة', price: 150 })
      .expect(201);
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/prices/items/${created.body.id}`, {
        name: 'عرض تجربة 2',
        isActive: false,
      })
      .expect(200);
    const type = await ctx.prisma.expenseType.findUniqueOrThrow({
      where: { id: created.body.expenseTypeId },
    });
    expect(type.name).toBe('عرض تجربة 2');
  });

  it('settles a clearer custody with listed items: the amount paid as typed, the list price (per container where so) when none is', async () => {
    // a receipt from the list, priced per container: its number is required
    const gate = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/prices/items', {
        name: 'ميزان البوابة للحاوية',
        price: 2500,
        perContainer: true,
        kind: 'RECEIPT',
      })
      .expect(201);
    items.push(gate.body);
    await issue('CLEARER');
    // temporary admission through Alexandria: 2650 + 700 × 1, proposed by the form
    const form = await ctx.api(accountant).get(`/api/finance/settlements/shipment/${shipmentId}`).expect(200);
    expect(form.body.defaultFee.amount).toBe('3350');
    const unnumbered = await ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        shipmentId,
        fee: 3350,
        confirmNoReceipt: true,
        items: [{ settlementItemId: item('ميزان البوابة').id }],
      })
      .expect(400);
    expect(unnumbered.body.message).toContain('أدخل رقم الإيصال');
    const res = await ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        shipmentId,
        fee: 3350,
        confirmNoReceipt: true,
        items: [
          // the price changes from one shipment to the next: the amount paid is typed
          { settlementItemId: item('الزراعة').id, amount: 180, receiptNo: '501' },
          {
            settlementItemId: item('ميزان البوابة').id,
            description: 'ميزان البوابة',
            receiptNo: '503',
          },
          { expenseType: 'إذن إفراج', amount: 350, receiptNo: '502' },
        ],
      })
      .expect(201);
    expect(res.body.cashTotal).toBe('5530'); // 180 typed + 2500 × 2 listed + 350
    const lines = await ctx.prisma.custodyItem.findMany({
      where: { settlementId: res.body.id },
      orderBy: { lineNo: 'asc' },
    });
    expect(lines.map((l) => [Number(l.amount), l.quantity])).toEqual([
      [180, 1],
      [5000, 2],
      [350, 1],
    ]);
    expect(res.body.fee).toBe('3350');
  });

  it('a customs offer is used once per shipment, and items on clearer custodies only', async () => {
    // the shipment is settled: no more custodies on it
    const again = await ctx
      .api(treasury)
      .post('/api/finance/custodies', { shipmentId, holderType: 'CLEARER', amount: 1000, confirmed: true })
      .expect(400);
    expect(again.body.message).toContain('تمت تصفية');
    const settled = await ctx.prisma.clearerSettlement.findUniqueOrThrow({ where: { shipmentId } });
    const twice = await ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        shipmentId,
        version: settled.version,
        fee: 3350,
        items: [
          { settlementItemId: item('واردات').id, receiptNo: '504' },
          { settlementItemId: item('واردات').id, receiptNo: '505' },
        ],
      })
      .expect(400);
    // a customs offer has no number to tell two apart: once on the shipment
    expect(twice.body.message).toContain('مرة واحدة');

    const employee = await ctx.prisma.employee.create({
      data: {
        code: '952',
        fullName: 'مندوب الأسعار',
        nationalId: '29001010009520',
        phone: '01000000952',
        department: 'AGENTS',
        jobTitle: 'Agent',
        hireDate: new Date('2024-01-01'),
      },
    });
    const agent = await issue('AGENT', { agentEmployeeId: employee.id });
    const refused = await ctx
      .api(accountant)
      .post(`/api/finance/custodies/${agent}/settlement`, {
        version: await version(agent),
        items: [{ settlementItemId: item('أمن عام').id, receiptNo: '506' }],
      })
      .expect(400);
    expect(refused.body.message).toContain('لعهدة المستخلص فقط');
  });

  it('the custody tells the screen how many containers (and what other custodies used)', async () => {
    const first = (await ctx.prisma.custody.findFirstOrThrow({ where: { shipmentId, holderType: 'CLEARER' } })).id;
    const res = await ctx
      .api(treasury)
      .get(`/api/finance/custodies/${first}`)
      .expect(200);
    expect(res.body.shipmentContainers).toBe(2);
    // its own items are not «used by another custody»
    expect(res.body.usedSettlementItemIds).toEqual([]);
  });

  describe("a factory's own prices", () => {
    it('each factory has every item, at the default price to start with', async () => {
      await ctx
        .api(treasury)
        .get(`/api/finance/prices/factories/${fx.ids.factoryA}`)
        .expect(403);
      const res = await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/prices/factories/${fx.ids.factoryA}`)
        .expect(200);
      const chem = res.body.items.find(
        (i: { id: number }) => i.id === item('الكيماويات').id,
      );
      expect(chem.price).toBe(chem.defaultPrice);
    });

    it('a factory without its own price follows the base, and a new item reaches it', async () => {
      const created = await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/prices/items', {
          name: 'عرض جديد للمصانع',
          price: 75,
        })
        .expect(201);
      // nothing stored for the factory: it takes the base price
      expect(
        await ctx.prisma.factoryItemPrice.count({ where: { settlementItemId: created.body.id } }),
      ).toBe(0);
      const priceIn = async (factoryId: number) =>
        (await ctx.api(ctx.ceoToken).get(`/api/finance/prices/factories/${factoryId}`).expect(200)).body.items.find(
          (i: { id: number }) => i.id === created.body.id,
        ).price;
      expect(await priceIn(fx.ids.factoryB)).toBe('75');
      // factory A gets its own price; then the base changes
      await ctx
        .api(ctx.ceoToken)
        .patch(`/api/finance/prices/factories/${fx.ids.factoryA}`, { prices: [{ settlementItemId: created.body.id, price: 90 }] })
        .expect(200);
      await ctx.api(ctx.ceoToken).patch(`/api/finance/prices/items/${created.body.id}`, { price: 80 }).expect(200);
      expect(await priceIn(fx.ids.factoryB)).toBe('80');
      expect(await priceIn(fx.ids.factoryA)).toBe('90');
      // set back to the base: it follows the base again
      await ctx
        .api(ctx.ceoToken)
        .patch(`/api/finance/prices/factories/${fx.ids.factoryA}`, { prices: [{ settlementItemId: created.body.id, price: 80 }] })
        .expect(200);
      expect(await ctx.prisma.factoryItemPrice.count({ where: { settlementItemId: created.body.id } })).toBe(0);
    });

    it('the CEO sets a factory price, and the settlement takes it', async () => {
      await ctx
        .api(ctx.ceoToken)
        .patch(`/api/finance/prices/factories/${fx.ids.factoryA}`, {
          prices: [{ settlementItemId: item('الكيماويات').id, price: 333 }],
        })
        .expect(200);
      // another shipment of the same factory: one clearer custody per shipment
      const other = (
        await ctx
          .api(fx.tokens.scan)
          .post(
            '/api/shipments',
            fx.seaImport({
              customsRegime: 'TEMPORARY',
              containers: [{ containerNo: containerNo('TGHU183553'), type: 'HQ40', weight: 900 }],
            }),
          )
          .expect(201)
      ).body.id as number;
      await issue('CLEARER', { shipmentId: other });
      const form = await ctx.api(accountant).get(`/api/finance/settlements/shipment/${other}`).expect(200);
      expect(
        form.body.settlementItems.find((p: { id: number }) => p.id === item('الكيماويات').id).price,
      ).toBe('333');
      const res = await ctx
        .api(accountant)
        .post('/api/finance/settlements', {
          shipmentId: other,
          fee: 0,
          items: [{ settlementItemId: item('الكيماويات').id, receiptNo: '777' }],
        })
        .expect(201);
      expect(res.body.cashTotal).toBe('333');
    });
  });
});
