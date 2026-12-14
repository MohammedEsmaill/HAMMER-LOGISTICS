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

interface Row {
  action: string;
  entity: string;
  entityId: string;
  ref: string | null;
  user: { id: number } | null;
}

describe('A record’s history from inside its page (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let manager: string;
  let relations: string;
  let accountant: string;
  let auditor: string;
  let shipmentId: number;
  let transferId: number;
  let otherId: number;

  const history = (token: string, kind: string, id: number | string) =>
    ctx.api(token).get(`/api/audit/history/${kind}/${id}`);

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '47', '47');
    manager = (await ctx.userWithRole('4710', 'ACCOUNTS_MANAGER', 'ACCOUNTS'))
      .token;
    relations = (
      await ctx.userWithRole('4711', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    accountant = (await ctx.userWithRole('4712', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    auditor = (await ctx.userWithRole('4713', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '4700000000000000001',
            containers: [
              {
                containerNo: containerNo('MSKU470001'),
                type: 'HQ40',
                weight: 1000,
              },
            ],
          }),
        )
        .expect(201)
    ).body.id;
    const bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك السجل',
          bankName: 'QNB',
          accountNumber: 'EG4700',
          currency: 'EGP',
          openingBalance: 100000,
        })
        .expect(201)
    ).body.id;
    const agency = await ctx
      .api(accountant)
      .post('/api/finance/beneficiaries', {
        name: 'History Line',
        kind: 'SHIPPING_AGENCY',
      })
      .expect(201);
    transferId = (
      await ctx
        .api(accountant)
        .post('/api/finance/custodies', {
          shipmentId,
          holderType: 'BANK_TRANSFER',
          bankAccountId: bank,
          beneficiaryId: agency.body.id,
          paymentMethod: 'TRANSFER',
          purposeId: PURPOSE.DO_AMENDMENT,
          receiptNo: '4701-26',
          amount: 2000,
        })
        .expect(201)
    ).body.id;
    const cash = await ctx.prisma.moneyAccount.findFirstOrThrow({
      where: { type: 'CASH', currency: 'EGP' },
    });
    otherId = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/other-movements', {
          accountId: cash.id,
          kind: 'FUNDING',
          amount: 760,
          reason: 'تمويل السجل',
        })
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('the CEO, the accounts manager and financial relations see it; nobody else', async () => {
    await history(ctx.ceoToken, 'SHIPMENT', shipmentId).expect(200);
    await history(manager, 'SHIPMENT', shipmentId).expect(200);
    await history(relations, 'SHIPMENT', shipmentId).expect(200);
    await history(accountant, 'SHIPMENT', shipmentId).expect(403);
    await history(manager, 'NOTHING', shipmentId).expect(400);
  });

  it('a shipment: its creation, by whom', async () => {
    const rows = (await history(manager, 'SHIPMENT', shipmentId).expect(200))
      .body as Row[];
    expect(
      rows.some((r) => r.entity === 'shipment' && r.action === 'CREATE'),
    ).toBe(true);
  });

  it('a shipment’s account: the operations on it', async () => {
    const rows = (
      await history(manager, 'SHIPMENT_ACCOUNT', shipmentId).expect(200)
    ).body as Row[];
    expect(
      rows.some(
        (r) => r.entity === 'custody' && r.entityId === String(transferId),
      ),
    ).toBe(true);
  });

  it('an operation: its approvals under its own name and number', async () => {
    const version = (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/other-movements/${otherId}`)
        .expect(200)
    ).body.version;
    await ctx
      .api(auditor)
      .post(`/api/finance/approvals/OTHER/${otherId}/review`, { version })
      .expect(201);
    const rows = (await history(manager, 'OTHER', otherId).expect(200))
      .body as Row[];
    const review = rows.find((r) => r.action === 'APPROVAL_REVIEW')!;
    expect(review.entity).toBe('other_movement');
    expect(rows[0]).toBe(review);
    expect(rows.some((r) => r.action === 'CREATE')).toBe(true);
  });

  it('a journal day: what was recorded on it', async () => {
    const day = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
    }).format(new Date());
    const rows = (await history(manager, 'JOURNAL_DAY', day).expect(200))
      .body as Row[];
    expect(
      rows.some(
        (r) => r.entity === 'other_movement' && r.entityId === String(otherId),
      ),
    ).toBe(true);
  });
});
