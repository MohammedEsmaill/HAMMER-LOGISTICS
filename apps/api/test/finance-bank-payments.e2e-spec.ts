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

describe('Finance: bank payments, bank charges, cash vs bank (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let treasury: string;
  let accountant: string;
  let cashEgp: number;
  let bankEgp: number;
  let shipmentId: number;
  let clearerAccount: number;

  const balance = async (id: number) =>
    Number(
      (await ctx.prisma.moneyAccount.findUniqueOrThrow({ where: { id } }))
        .balance,
    );

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '2', '94');
    treasury = (await ctx.userWithRole('871', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    accountant = (await ctx.userWithRole('872', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    cashEgp = (
      await ctx.prisma.moneyAccount.findFirstOrThrow({
        where: { type: 'CASH', currency: 'EGP' },
      })
    ).id;
    bankEgp = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك التحويلات',
          bankName: 'QNB',
          accountNumber: 'EG9900112233',
          currency: 'EGP',
          openingBalance: 100000,
        })
        .expect(201)
    ).body.id;
    await ctx
      .api(treasury)
      .post('/api/finance/other-movements', {
        accountId: cashEgp,
        kind: 'FUNDING',
        amount: 20000,
        reason: 'تمويل',
      })
      .expect(201);
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            containers: [
              {
                containerNo: containerNo('MSKU200001'),
                type: 'HQ40',
                weight: 1000,
              },
            ],
          }),
        )
        .expect(201)
    ).body.id;
    clearerAccount = (
      await ctx
        .api(treasury)
        .post('/api/finance/beneficiaries', {
          name: 'حساب مستخلص البنك',
          kind: 'CLEARER',
          clearerId: fx.ids.clearer,
          bankName: 'NBE',
          accountNumber: 'EG5500112233',
        })
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  /** Another shipment of the same client and clearer (one clearer custody per shipment). */
  const anotherShipment = async (prefix: string) =>
    (
      await ctx
        .api(fx.tokens.scan)
        .post('/api/shipments', fx.seaImport({ containers: [{ containerNo: containerNo(prefix), type: 'HQ40', weight: 1000 }] }))
        .expect(201)
    ).body.id as number;

  describe('cash is the treasury manager’s, the bank the accountant’s', () => {
    const expense = (extra: object) => ({
      expenseType: 'إنترنت المكتب',
      category: 'BILLS_UTILITIES',
      payee: 'WE',
      amount: 900,
      receiptNo: 'w-1',
      ...extra,
    });

    it('the accountant picks the item from the fixed list: only the CEO or the moderator adds one', async () => {
      const refused = await ctx.api(accountant).post('/api/finance/expenses', expense({ accountId: bankEgp, paymentMethod: 'TRANSFER', reference: 'ib-5500' })).expect(400);
      expect(refused.body.message).toContain('القوائم الثابتة');
      await ctx.api(accountant).post('/api/finance/expenses/types', { name: 'إنترنت المكتب', category: 'BILLS_UTILITIES' }).expect(403);
      await ctx.api(ctx.ceoToken).post('/api/finance/expenses/types', { name: 'إنترنت المكتب', category: 'BILLS_UTILITIES' }).expect(201);
      await ctx.api(ctx.ceoToken).post('/api/finance/expenses/types', { name: 'إنترنت المكتب', category: 'BILLS_UTILITIES' }).expect(400);
      // the treasury manager adds an item from the expense form
      await ctx.api(treasury).post('/api/finance/expenses/types', { name: 'صيانة التكييف', category: 'GENERAL_EXPENSES' }).expect(201);
    });

    it('the accountant may not pay from the cash box', async () => {
      const res = await ctx
        .api(accountant)
        .post('/api/finance/expenses', expense({}))
        .expect(403);
      expect(res.body.message).toContain('مدير الخزنة');
    });

    it('a bank payment names its method; no reference is asked, and none from a cash box', async () => {
      await ctx
        .api(accountant)
        .post('/api/finance/expenses', expense({ accountId: bankEgp }))
        .expect(400);
      const res = await ctx
        .api(treasury)
        .post(
          '/api/finance/expenses',
          expense({ accountId: cashEgp, reference: 'FT1' }),
        )
        .expect(400);
      expect(res.body.message).toContain('الرقم المرجعي');
    });

    it('takes the bank charges from the same account, on their own line', async () => {
      const start = await balance(bankEgp);
      const res = await ctx
        .api(accountant)
        .post(
          '/api/finance/expenses',
          expense({
            accountId: bankEgp,
            paymentMethod: 'TRANSFER',
            reference: 'ib-5501',
            bankCharges: 15,
          }),
        )
        .expect(201);
      expect(res.body).toMatchObject({
        paymentMethod: 'TRANSFER',
        reference: 'IB-5501',
        bankCharges: '15',
      });
      expect(await balance(bankEgp)).toBe(start - 915);
      const lines = await ctx.prisma.moneyMovement.findMany({
        where: { expenseId: res.body.id },
      });
      expect(lines.map((l) => Number(l.amount)).sort()).toEqual([15, 900]);
      // the charges line is tied to the payment's line
      const pay = lines.find((l) => Number(l.amount) === 900)!;
      const fee = lines.find((l) => Number(l.amount) === 15)!;
      expect(fee.chargeOfId).toBe(pay.id);
      expect(pay.chargeOfId).toBeNull();
      // the account's statement: the payment and its charges, each on its own line
      const statement = await ctx
        .api(treasury)
        .get(`/api/finance/accounts/${bankEgp}/movements?pageSize=100`)
        .expect(200);
      const shown = statement.body.items.filter(
        (m: { expense: { id: number } | null }) => m.expense?.id === res.body.id,
      );
      expect(shown).toHaveLength(2);
      const [charge, paid] = shown as {
        amount: string;
        chargeOfId: string | null;
        balanceAfter: string;
      }[];
      expect(paid).toMatchObject({ amount: '900', chargeOfId: null });
      expect(charge).toMatchObject({ amount: '15', chargeOfId: pay.id.toString() });
      expect(Number(charge.balanceAfter)).toBe(start - 915);
      // the journal counts what left the bank
      const journal = await ctx
        .api(treasury)
        .get(`/api/finance/journal?types=EXPENSE&pageSize=50`)
        .expect(200);
      const row = journal.body.items.find(
        (r: { id: number }) => r.id === res.body.id,
      );
      expect(Number(row.amount)).toBe(915);
      expect(row.description).toContain('تحويل IB-5501');
      // the charges apart from the words
      expect(row.bankCharges).toBe('15.00');
      expect(row.description).not.toContain('مصاريف بنكية');
    });

    it('editing the charges reposts the lines', async () => {
      const doc = await ctx.prisma.generalExpense.findFirstOrThrow({
        where: { reference: 'IB-5501' },
      });
      const start = await balance(bankEgp);
      await ctx
        .api(accountant)
        .patch(`/api/finance/expenses/${doc.id}`, {
          version: doc.version,
          bankCharges: 5,
        })
        .expect(200);
      expect(await balance(bankEgp)).toBe(start + 10);
    });

    it('a cash payment has no method or charges', async () => {
      await ctx
        .api(treasury)
        .post('/api/finance/expenses', expense({ bankCharges: 10 }))
        .expect(400);
    });

    it('the treasury manager may pay from the bank too: a transfer with charges, a cheque without', async () => {
      const cheque = await ctx
        .api(treasury)
        .post('/api/finance/transfers', {
          fromAccountId: bankEgp,
          toAccountId: cashEgp,
          amount: 1000,
          paymentMethod: 'CHEQUE',
          chequeNo: '7781',
          bankCharges: 3,
        })
        .expect(400);
      expect(cheque.body.message).toContain('ليس على الشيك عمولة بنك');
      await ctx
        .api(treasury)
        .post('/api/finance/transfers', {
          fromAccountId: bankEgp,
          toAccountId: cashEgp,
          amount: 1000,
          paymentMethod: 'TRANSFER',
          chequeNo: '7781',
          bankCharges: 3,
        })
        .expect(201);
      await ctx
        .api(accountant)
        .post('/api/finance/transfers', {
          fromAccountId: cashEgp,
          toAccountId: bankEgp,
          amount: 100,
        })
        .expect(403);
    });

    it('groups the expense report by main item', async () => {
      const res = await ctx
        .api(treasury)
        .get('/api/finance/expenses/report')
        .expect(200);
      expect(res.body.byCategory).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            category: 'BILLS_UTILITIES',
            label: 'فواتير ومرافق',
          }),
        ]),
      );
    });
  });

});
