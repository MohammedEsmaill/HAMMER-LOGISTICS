import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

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

describe('رسوم مدفوعة النافذة الموحدة: paid once on a shipment, no settlement (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: string;
  let treasury: string;
  let bank: number;
  let serial = 0;

  const register = async () => {
    serial++;
    return (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `39000000000000000${String(serial).padStart(2, '0')}`,
            containers: [
              {
                containerNo: containerNo(`MSKU39000${serial}`),
                type: 'HQ40',
                weight: 1000,
              },
            ],
          }),
        )
        .expect(201)
    ).body.id as number;
  };
  const lines = async (shipmentId: number) =>
    (
      await ctx
        .api(accountant)
        .get(`/api/finance/shipment-accounts/${shipmentId}`)
        .expect(200)
    ).body.draft.EGP?.lines as { amount: string }[] | undefined;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '39', '39');
    accountant = (await ctx.userWithRole('3910', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    treasury = (await ctx.userWithRole('3911', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك الرسوم',
          bankName: 'QNB',
          accountNumber: 'EG3900',
          currency: 'EGP',
          openingBalance: 200000,
        })
        .expect(201)
    ).body.id;
    const cash = await ctx.prisma.moneyAccount.findFirstOrThrow({
      where: { type: 'CASH', currency: 'EGP' },
    });
    await ctx
      .api(treasury)
      .post('/api/finance/other-movements', {
        accountId: cash.id,
        kind: 'FUNDING',
        amount: 50000,
        reason: 'تمويل الرسوم',
      })
      .expect(201);
  });

  afterAll(() => closeTestContext(ctx));

  it('paid by bank: closed at once, on the statement with the bank charges; a second one is refused', async () => {
    const shipmentId = await register();
    const res = await ctx
      .api(accountant)
      .post('/api/finance/custodies', {
        shipmentId,
        holderType: 'CUSTOMS_DUTY',
        bankAccountId: bank,
        paymentMethod: 'TRANSFER',
        transferRef: 'FT77001',
        bankCharges: 15,
        receiptNo: '118845',
        amount: 45320,
      })
      .expect(201);
    expect(res.body.custodyNo).toMatch(/^CD\d{2}-\d{4}$/);
    expect(res.body).toMatchObject({ status: 'SETTLED', directTransfer: true });
    const item = await ctx.prisma.custodyItem.findFirstOrThrow({
      where: { custodyId: res.body.id },
      include: { expenseType: true },
    });
    expect(item.expenseType.name).toBe('رسوم مدفوعة النافذة الموحدة');
    expect(Number(item.amount)).toBe(45335);
    expect((await lines(shipmentId))!.map((l) => Number(l.amount))).toContain(
      45335,
    );
    const balance = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id: bank },
    });
    expect(Number(balance.balance)).toBe(200000 - 45335);

    const twice = await ctx
      .api(accountant)
      .post('/api/finance/custodies', {
        shipmentId,
        holderType: 'CUSTOMS_DUTY',
        bankAccountId: bank,
        paymentMethod: 'TRANSFER',
        receiptNo: '118846',
        amount: 100,
      })
      .expect(400);
    expect(twice.body.message).toContain('مسجّلة على هذه الشحنة من قبل');
  });

  it('paid from the cash box and kept off the statement: the company bears it', async () => {
    const shipmentId = await register();
    const res = await ctx
      .api(treasury)
      .post('/api/finance/custodies', {
        shipmentId,
        holderType: 'CUSTOMS_DUTY',
        receiptNo: '119010',
        amount: 2750,
        onStatement: false,
      })
      .expect(201);
    expect(res.body.sourceAccount.name).toContain('خزنة');
    const item = await ctx.prisma.custodyItem.findFirstOrThrow({
      where: { custodyId: res.body.id },
    });
    expect(item.notBillable).toBe(true);
    expect(
      ((await lines(shipmentId)) ?? []).map((l) => Number(l.amount)),
    ).not.toContain(2750);

    // edited: back on the statement
    await ctx
      .api(treasury)
      .patch(`/api/finance/custodies/${res.body.id}`, {
        version: res.body.version,
        onStatement: true,
      })
      .expect(200);
    expect(
      (
        await ctx.prisma.custodyItem.findFirstOrThrow({
          where: { custodyId: res.body.id },
        })
      ).notBillable,
    ).toBe(false);
  });

  it('a receipt number is needed (or marked awaited)', async () => {
    const shipmentId = await register();
    const res = await ctx
      .api(treasury)
      .post('/api/finance/custodies', {
        shipmentId,
        holderType: 'CUSTOMS_DUTY',
        amount: 500,
      })
      .expect(400);
    expect(res.body.message).toContain('رقم سداد النافذة');
  });
});
