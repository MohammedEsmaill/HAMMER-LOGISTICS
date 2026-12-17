import { CLEARER_PRICES } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('A clearer’s visa and an employee’s: where each is spent, and the word when out of place (e2e)', () => {
  let ctx: TestContext;
  let accountant: string;
  let employeeCard: number;
  let clearerCard: number;

  const card = async (name: string, accountNumber: string, holder: object) =>
    (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name,
          bankName: 'QNB',
          accountNumber,
          currency: 'EGP',
          openingBalance: 2000,
          card: true,
          ...holder,
        })
        .expect(201)
    ).body.id as number;
  const expense = (accountId: number, receiptNo: string) =>
    ctx.api(accountant).post('/api/finance/expenses', {
      expenseType: 'أدوات مكتبية',
      category: 'GENERAL_EXPENSES',
      payee: 'مكتبة',
      amount: 150,
      receiptNo,
      accountId,
      // the same expense on several cards the same day
      confirmDuplicate: true,
    });
  const warningOf = async (id: number) => {
    const res = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/approvals?pageSize=200')
      .expect(200);
    return (
      res.body.items as { type: string; id: number; warning: string | null }[]
    ).find((o) => o.type === 'EXPENSE' && o.id === id)?.warning;
  };

  beforeAll(async () => {
    ctx = await createTestContext();
    accountant = (await ctx.userWithRole('9710', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/expenses/types', {
        name: 'أدوات مكتبية',
        category: 'GENERAL_EXPENSES',
      })
      .expect(201);
    const employee = await ctx.prisma.employee.findFirstOrThrow({
      where: { code: '9710' },
    });
    const clearer = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/clearers', {
          fullName: 'مستخلص الفيزا',
          phone: '01000009711',
          nationalId: '29001010097110',
          ...CLEARER_PRICES,
        })
        .expect(201)
    ).body.id as number;
    employeeCard = await card('فيزا الموظف 97', '9701', {
      holderEmployeeId: employee.id,
    });
    clearerCard = await card('فيزا المستخلص 97', '9702', {
      holderClearerId: clearer,
    });
  });

  afterAll(() => closeTestContext(ctx));

  it('an employee’s visa pays a general expense, nothing said', async () => {
    const res = await expense(employeeCard, 'R9701').expect(201);
    expect(res.body).toMatchObject({
      paymentMethod: null,
      account: { id: employeeCard, type: 'CARD' },
    });
    expect(await warningOf(res.body.id)).toBeNull();
    const card = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id: employeeCard },
    });
    expect(card.balance.toString()).toBe('1850');
  });

  it('a clearer’s visa pays it too, and the reviewers are told', async () => {
    const res = await expense(clearerCard, 'R9702').expect(201);
    expect(await warningOf(res.body.id)).toBe('فيزا مستخلص في غير مكانها');
  });
});
