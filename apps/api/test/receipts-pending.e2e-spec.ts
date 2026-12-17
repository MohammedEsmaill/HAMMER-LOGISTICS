import { NotificationsService } from '../src/notifications/notifications.service';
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

interface Pending {
  kind: string;
  id: number;
  what: string;
  receiptNo: string | null;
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
      purposeId: PURPOSE.DO_AMENDMENT,
      amount: 4000,
    };
    // held, the receipt's number is required
    await ctx
      .api(accountant.token)
      .post('/api/finance/custodies', body)
      .expect(400);
    // held (the default): nothing awaited
    await ctx
      .api(accountant.token)
      .post('/api/finance/custodies', { ...body, receiptNo: '8901-26' })
      .expect(201);
    expect(await pending(accountant.token)).toHaveLength(0);
    const res = await ctx
      .api(accountant.token)
      .post('/api/finance/custodies', { ...body, receiptHeld: false })
      .expect(201);
    transferId = res.body.id;
    const [row] = await pending(accountant.token);
    expect(row).toMatchObject({
      kind: 'CUSTODY_ITEM',
      what: 'تحويل لخط ملاحي',
      // awaited, its number is written when it comes
      receiptNo: null,
      shipment: { id: shipmentId },
      recordedBy: { id: accountant.id },
      canReceive: true,
    });
    // the shipment's bills of lading and certificate come with it, to search by
    const shipment = await ctx.prisma.shipment.findUniqueOrThrow({
      where: { id: shipmentId },
    });
    expect(row.shipment).toMatchObject({
      hblNumber: shipment.hblNumber,
      mblNumber: shipment.mblNumber,
      certificateNo: shipment.certificateNo,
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
    const [still] = await pending(accountant.token);
    expect(still).toMatchObject({ kind: 'CUSTODY_ITEM', receiptNo: null });
  });

  it('another accountant neither sees nor takes it; the manager sees everyone’s', async () => {
    expect(await pending(other)).toHaveLength(0);
    const [row] = await pending(accountant.token);
    await ctx
      .api(other)
      .post(`/api/finance/receipts/${row.kind}/${row.id}/received`, {
        receiptNo: '8902-26',
      })
      .expect(403);
    const all = await pending(manager);
    expect(all.some((r) => r.shipment?.id === shipmentId && r.canReceive)).toBe(
      true,
    );
  });

  it('the shipment’s invoices wait for it; the CEO alone goes on, confirming', async () => {
    const account = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/shipment-accounts/${shipmentId}`)
      .expect(200);
    expect(account.body.pendingReceipts).toEqual([
      { what: 'تحويل لخط ملاحي', receiptNo: null },
    ]);
    const finish = (token: string, extra: object = {}) =>
      ctx
        .api(token)
        .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
          version: account.body.account.version,
          invoiceDate: new Date().toISOString().slice(0, 10),
          ...extra,
        });
    // everyone else is refused, even confirming
    // the client's accountant issues them
    const acc = await ctx.userWithRole('8913', 'CLIENT_ACCOUNTANT', 'ACCOUNTS');
    const shipment = await ctx.prisma.shipment.findUniqueOrThrow({
      where: { id: shipmentId },
    });
    await ctx.prisma.client.update({
      where: { id: shipment.clientId },
      data: { accountantEmployeeId: acc.employeeId },
    });
    const refused = await finish(acc.token, {
      confirmPendingReceipts: true,
    }).expect(400);
    expect(refused.body.message).toContain('إيصالات أصلية لم تُستلم');
    expect(refused.body.message).toContain('تحويل لخط ملاحي');
    const ask = await finish(ctx.ceoToken).expect(409);
    expect(ask.body.message).toContain('أكّد لإصدار الفواتير');
    // confirmed, the CEO passes it (and stops at the next condition: no settlement yet)
    const next = await finish(ctx.ceoToken, {
      confirmPendingReceipts: true,
    }).expect(400);
    expect(next.body.message).not.toContain('إيصالات أصلية');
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
    expect(alert).toMatchObject({ link: '/pending?tab=receipts' });
    expect(alert!.body).toContain('تحويل لخط ملاحي');
    // once a day
    await notifications.receiptsPending();
    expect(
      await ctx.prisma.inboxItem.count({
        where: { userId: accountant.id, kind: 'RECEIPT_PENDING' },
      }),
    ).toBe(1);
  });

  it('who recorded it takes it, with its number: held from then, by them, and once', async () => {
    const [row] = await pending(accountant.token);
    const receive = (receiptNo?: string) =>
      ctx
        .api(accountant.token)
        .post(`/api/finance/receipts/${row.kind}/${row.id}/received`, {
          receiptNo,
        });
    // the number is required
    await receive().expect(400);
    // used once in the whole system
    const used = await receive('8901-26').expect(400);
    expect(used.body.message).toContain('8901-26');
    await receive('8902-26').expect(201);
    expect(await pending(accountant.token)).toHaveLength(0);
    const item = await ctx.prisma.custodyItem.findUniqueOrThrow({
      where: { id: row.id },
    });
    expect(item).toMatchObject({
      receiptHeld: true,
      receiptHeldById: accountant.id,
      receiptNo: '8902-26',
      receiptKind: 'PAYMENT_RECEIPT',
    });
    expect(item.receiptHeldAt).not.toBeNull();
    await receive('8902-26').expect(400);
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
    const expense = {
      expenseType: 'كهرباء الإيصالات',
      payee: 'شركة الكهرباء',
      accountId: bank,
      paymentMethod: 'TRANSFER',
      reference: 'TR-8901',
      amount: 250,
      // recorded several times on purpose
      confirmDuplicate: true,
    };
    // held, its number is required; awaited, it may wait
    await ctx
      .api(accountant.token)
      .post('/api/finance/expenses', expense)
      .expect(400);
    const waiting = await ctx
      .api(accountant.token)
      .post('/api/finance/expenses', { ...expense, receiptHeld: false })
      .expect(201);
    // ticked on an edit with no number: refused
    await ctx
      .api(accountant.token)
      .patch(`/api/finance/expenses/${waiting.body.id}`, {
        version: waiting.body.version,
        receiptHeld: true,
      })
      .expect(400);
    const [none] = await pending(accountant.token);
    expect(none).toMatchObject({ kind: 'EXPENSE', receiptNo: null });
    await ctx
      .api(accountant.token)
      .post(`/api/finance/receipts/EXPENSE/${none.id}/received`, {
        receiptNo: 'b-8902',
      })
      .expect(201);
    expect(
      (
        await ctx.prisma.generalExpense.findUniqueOrThrow({
          where: { id: none.id },
        })
      ).receiptNo,
    ).toBe('B-8902');
    const res = await ctx
      .api(accountant.token)
      .post('/api/finance/expenses', {
        ...expense,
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
    const saved = await ctx.prisma.generalExpense.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(saved.receiptHeldById).toBe(accountant.id);
  });
});
