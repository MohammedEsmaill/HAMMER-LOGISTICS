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

interface Purpose {
  id: number;
  name: string;
  forShippingLine: boolean;
  forUsd: boolean;
  forAgent: boolean;
  isActive: boolean;
  used: number;
}

describe('«أغراض التحويل» in the fixed lists (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: string;
  let bank: number;
  let agency: number;
  let shipmentId: number;
  let delay: number;

  const list = async (token: string) =>
    (await ctx.api(token).get('/api/finance/transfer-purposes').expect(200))
      .body as Purpose[];
  const transfer = (purposeId: number, receiptNo: string) =>
    ctx.api(accountant).post('/api/finance/custodies', {
      shipmentId,
      holderType: 'BANK_TRANSFER',
      bankAccountId: bank,
      beneficiaryId: agency,
      paymentMethod: 'TRANSFER',
      purposeId,
      receiptNo,
      amount: 1200,
    });

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '91', '91');
    accountant = (await ctx.userWithRole('9110', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك الأغراض',
          bankName: 'QNB',
          accountNumber: 'EG9100',
          currency: 'EGP',
          openingBalance: 100000,
        })
        .expect(201)
    ).body.id;
    agency = (
      await ctx
        .api(accountant)
        .post('/api/finance/beneficiaries', {
          name: 'Purposes Line',
          kind: 'SHIPPING_AGENCY',
        })
        .expect(201)
    ).body.id;
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '9100000000000000001',
            containers: [
              {
                containerNo: containerNo('MSKU910001'),
                type: 'HQ40',
                weight: 1000,
              },
            ],
          }),
        )
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('the list as it was: five offered everywhere, أرضيات and تخليص stopped; the accountant reads it', async () => {
    const all = await list(accountant);
    expect(all.map((p) => p.name)).toEqual([
      'تفريغ',
      'تعديل إذن',
      'حراسة',
      'غرامة',
      'صرف',
      'أرضيات',
      'تخليص',
    ]);
    expect(all.filter((p) => p.isActive).map((p) => p.id)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(all[0]).toMatchObject({
      forShippingLine: true,
      forUsd: true,
      forAgent: true,
    });
  });

  it('only who keeps the fixed lists adds one; somewhere to show it and a new name required', async () => {
    const body = {
      name: 'رسوم تأخير حاويات',
      forShippingLine: true,
      forUsd: true,
    };
    await ctx
      .api(accountant)
      .post('/api/finance/transfer-purposes', body)
      .expect(403);
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/transfer-purposes', { name: 'بلا مكان' })
      .expect(400);
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/transfer-purposes', { ...body, name: 'تفريغ' })
      .expect(400);
    const res = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/transfer-purposes', body)
      .expect(201);
    expect(res.body).toMatchObject({
      forShippingLine: true,
      forUsd: true,
      forAgent: false,
      isActive: true,
    });
    delay = res.body.id;
  });

  it('a transfer takes it, its name the line on the statement; not offered for an agent’s custody', async () => {
    const res = await transfer(delay, '9101-26').expect(201);
    expect(res.body.purpose).toEqual({ id: delay, name: 'رسوم تأخير حاويات' });
    const item = await ctx.prisma.custodyItem.findFirstOrThrow({
      where: { custodyId: res.body.id },
      include: { expenseType: true },
    });
    expect(item.expenseType.name).toBe('رسوم تأخير حاويات');
    const agent = await ctx.prisma.employee.create({
      data: {
        code: '9111',
        fullName: 'مندوب الأغراض',
        nationalId: '29001010091110',
        phone: '01000009111',
        department: 'AGENTS',
        jobTitle: 'Agent',
        hireDate: new Date('2024-01-01'),
      },
    });
    const refused = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/custodies', {
        shipmentId,
        holderType: 'AGENT',
        agentEmployeeId: agent.id,
        purposeId: delay,
        amount: 100,
      })
      .expect(400);
    expect(refused.body.message).toContain('غير متاح');
    expect((await list(accountant)).find((p) => p.id === delay)?.used).toBe(1);
  });

  it('used, it is stopped, not deleted; stopped, it is refused; renamed, the next transfer takes the new name', async () => {
    const del = await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/transfer-purposes/${delay}`)
      .expect(400);
    expect(del.body.message).toContain('أوقفه');
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/transfer-purposes/${delay}`, { isActive: false })
      .expect(200);
    expect(
      (await transfer(delay, '9102-26').expect(400)).body.message,
    ).toContain('موقوف');
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/transfer-purposes/${delay}`, {
        isActive: true,
        name: 'تأخير حاويات',
      })
      .expect(200);
    const res = await transfer(delay, '9103-26').expect(201);
    const item = await ctx.prisma.custodyItem.findFirstOrThrow({
      where: { custodyId: res.body.id },
      include: { expenseType: true },
    });
    expect(item.expenseType.name).toBe('تأخير حاويات');
    // one never used goes
    const spare = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/transfer-purposes', {
        name: 'غرض مؤقت',
        forAgent: true,
      })
      .expect(201);
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/transfer-purposes/${spare.body.id}`)
      .expect(200);
    expect((await list(accountant)).some((p) => p.name === 'غرض مؤقت')).toBe(
      false,
    );
  });
});
