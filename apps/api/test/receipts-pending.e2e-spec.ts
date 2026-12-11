import { NotificationsService } from '../src/notifications/notifications.service';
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

interface Pending {
  kind: string;
  id: number;
  what: string;
  receiptNo: string;
  shipment: { id: number } | null;
  recordedBy: { id: number; name: string };
  canReceive: boolean;
}

describe('Original receipts not received yet (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: { token: string; id: number };
  let other: string;
  let manager: string;
  let bank: number;
  let shipmentId: number;
  let transferId: number;

  const pending = async (token: string) =>
    (await ctx.api(token).get('/api/finance/receipts/pending').expect(200))
      .body as Pending[];

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '89', '89');
    const a = await ctx.userWithRole('8910', 'ACCOUNTANT', 'ACCOUNTS');
    const user = await ctx.prisma.user.findFirstOrThrow({
      where: { employee: { code: '8910' } },
    });
    accountant = { token: a.token, id: user.id };
    other = (await ctx.userWithRole('8911', 'ACCOUNTANT', 'ACCOUNTS')).token;
    manager = (await ctx.userWithRole('8912', 'ACCOUNTS_MANAGER', 'ACCOUNTS'))
      .token;
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك الإيصالات',
          bankName: 'QNB',
          accountNumber: 'EG8900',
          currency: 'EGP',
          openingBalance: 100000,
        })
        .expect(201)
    ).body.id;
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '8900000000000000001',
            containers: [
              {
                containerNo: containerNo('MSKU890001'),
                type: 'HQ40',
                weight: 1000,
              },
            ],
          }),
        )
        .expect((r) => {
          if (r.status !== 201) throw new Error(JSON.stringify(r.body));
        })
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('a shipping line paid before its receipt came waits for it; held by default', async () => {
    const agency = await ctx
      .api(accountant.token)
      .post('/api/finance/beneficiaries', {
        name: 'Receipts Line',
        kind: 'SHIPPING_AGENCY',
      })
      .expect(201);
    const body = {
      shipmentId,
      holderType: 'BANK_TRANSFER',
      bankAccountId: bank,
      beneficiaryId: agency.body.id,
      paymentMethod: 'TRANSFER',
      purpose: 'DO_AMENDMENT',
      amount: 4000,
    };
    // the receipt's number is required either way
    await ctx
      .api(accountant.token)
      .post('/api/finance/custodies', { ...body, receiptHeld: false })
      .expect(400);
    // held (the default): nothing awaited
    await ctx
      .api(accountant.token)
      .post('/api/finance/custodies', { ...body, receiptNo: '8901-26' })
      .expect(201);
    expect(await pending(accountant.token)).toHaveLength(0);
    const res = await ctx
      .api(accountant.token)
      .post('/api/finance/custodies', {
        ...body,
        receiptNo: '8902-26',
        receiptHeld: false,
      })
      .expect(201);
    transferId = res.body.id;
    const [row] = await pending(accountant.token);
    expect(row).toMatchObject({
      kind: 'CUSTODY_ITEM',
      what: 'تحويل لخط ملاحي',
      receiptNo: '8902-26',
      shipment: { id: shipmentId },
      recordedBy: { id: accountant.id },
      canReceive: true,
    });
    // an edit that leaves the box out keeps it awaited
    const version = (
      await ctx
        .api(accountant.token)
        .get(`/api/finance/custodies/${transferId}`)
        .expect(200)
    ).body.version;
    await ctx
      .api(accountant.token)
      .patch(`/api/finance/custodies/${transferId}`, { version, amount: 4100 })
      .expect(200);
    expect((await pending(accountant.token))[0].receiptNo).toBe('8902-26');
  });

  it('another accountant neither sees nor takes it; the manager sees everyone’s', async () => {
    expect(await pending(other)).toHaveLength(0);
    const [row] = await pending(accountant.token);
    await ctx
      .api(other)
      .post(`/api/finance/receipts/${row.kind}/${row.id}/received`)
      .expect(403);
    const all = await pending(manager);
    expect(all.some((r) => r.receiptNo === '8902-26' && r.canReceive)).toBe(
      true,
    );
  });

  it('issuing the shipment’s invoices warns of it', async () => {
    const account = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/shipment-accounts/${shipmentId}`)
      .expect(200);
    expect(account.body.pendingReceipts).toEqual([
      { what: 'تحويل لخط ملاحي', receiptNo: '8902-26' },
    ]);
  });

  it('two days on, the morning reminds who recorded it', async () => {
    await ctx.prisma.custody.update({
      where: { id: transferId },
      data: { createdAt: new Date(Date.now() - 3 * 86400000) },
    });
    const notifications = ctx.app.get(NotificationsService);
    expect(await notifications.receiptsPending()).toBeGreaterThanOrEqual(1);
    const alert = await ctx.prisma.inboxItem.findFirst({
      where: { userId: accountant.id, kind: 'RECEIPT_PENDING' },
    });
    expect(alert).toMatchObject({ link: '/journal?tab=receipts' });
    expect(alert!.body).toContain('8902-26');
    // once a day
    await notifications.receiptsPending();
    expect(
      await ctx.prisma.inboxItem.count({
        where: { userId: accountant.id, kind: 'RECEIPT_PENDING' },
      }),
    ).toBe(1);
  });

  it('who recorded it takes it: held from then, by them, and once', async () => {
    const [row] = await pending(accountant.token);
    await ctx
      .api(accountant.token)
      .post(`/api/finance/receipts/${row.kind}/${row.id}/received`)
      .expect(201);
    expect(await pending(accountant.token)).toHaveLength(0);
    const item = await ctx.prisma.custodyItem.findUniqueOrThrow({
      where: { id: row.id },
    });
    expect(item).toMatchObject({
      receiptHeld: true,
      receiptHeldById: accountant.id,
    });
    expect(item.receiptHeldAt).not.toBeNull();
    await ctx
      .api(accountant.token)
      .post(`/api/finance/receipts/${row.kind}/${row.id}/received`)
      .expect(400);
  });

  it('a general expense waits too; ticked on an edit, it is held', async () => {
    // the item comes from the fixed list
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/expenses/types', {
        name: 'كهرباء الإيصالات',
        category: 'BILLS_UTILITIES',
      })
      .expect(201);
    const res = await ctx
      .api(accountant.token)
      .post('/api/finance/expenses', {
        expenseType: 'كهرباء الإيصالات',
        payee: 'شركة الكهرباء',
        accountId: bank,
        paymentMethod: 'TRANSFER',
        reference: 'TR-8901',
        amount: 250,
        receiptNo: 'A-8901',
        receiptHeld: false,
      })
      .expect(201);
    const [row] = await pending(accountant.token);
    expect(row).toMatchObject({
      kind: 'EXPENSE',
      receiptNo: 'A-8901',
      shipment: null,
    });
    await ctx
      .api(accountant.token)
      .patch(`/api/finance/expenses/${res.body.id}`, {
        version: res.body.version,
        receiptHeld: true,
      })
      .expect(200);
    expect(await pending(accountant.token)).toHaveLength(0);
    const expense = await ctx.prisma.generalExpense.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(expense.receiptHeldById).toBe(accountant.id);
  });
});
