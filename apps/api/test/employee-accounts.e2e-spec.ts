import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('Employees’ own bank accounts and debit visas, and salaries/advances paid into them (e2e)', () => {
  let ctx: TestContext;
  let treasury: string;
  let scan: string;
  let bank: number;
  let cash: number;
  let karim: number;
  let mona: number;
  let karimBank: number;
  let karimCard: number;
  let monaBank: number;

  const lastMonth = () => {
    const d = new Date();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - 1);
    return d.toISOString().slice(0, 7);
  };
  const employee = (code: string, fullName: string) =>
    ctx.prisma.employee.create({
      data: {
        code,
        fullName,
        nationalId: `290010100${code}0`,
        phone: `010000${code}0`,
        department: 'OPERATION',
        jobTitle: 'Operation',
        hireDate: new Date('2024-01-01'),
        basicSalary: 6000,
      },
    });
  const account = (
    employeeId: number,
    accountNumber: string,
    debitCard = false,
  ) =>
    ctx.api(ctx.ceoToken).post('/api/finance/beneficiaries', {
      name: 'حساب موظف',
      kind: 'EMPLOYEE',
      employeeId,
      bankName: 'CIB',
      accountNumber,
      debitCard,
    });

  beforeAll(async () => {
    ctx = await createTestContext();
    treasury = (await ctx.userWithRole('9610', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    scan = (await ctx.userWithRole('9611', 'SCAN')).token;
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك المرتبات',
          bankName: 'CIB',
          accountNumber: 'EG9600',
          currency: 'EGP',
          openingBalance: 100000,
        })
        .expect(201)
    ).body.id;
    cash = (
      await ctx.prisma.moneyAccount.findFirstOrThrow({
        where: { type: 'CASH', currency: 'EGP' },
      })
    ).id;
    await ctx
      .api(treasury)
      .post('/api/finance/other-movements', {
        accountId: cash,
        kind: 'FUNDING',
        amount: 5000,
        reason: 'تمويل للسلف',
      })
      .expect(201);
    karim = (await employee('9620', 'كريم الحسابات')).id;
    mona = (await employee('9621', 'منى الحسابات')).id;
  });

  afterAll(() => closeTestContext(ctx));

  it('keeps an employee’s bank account and debit visa; the kind needs its employee', async () => {
    karimBank = (await account(karim, 'EG96001').expect(201)).body.id;
    const card = await account(karim, '9601', true).expect(201);
    karimCard = card.body.id;
    expect(card.body).toMatchObject({
      kind: 'EMPLOYEE',
      debitCard: true,
      employee: { id: karim },
    });
    monaBank = (await account(mona, 'EG96002').expect(201)).body.id;

    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/beneficiaries', {
        name: 'بلا موظف',
        kind: 'EMPLOYEE',
        bankName: 'CIB',
        accountNumber: 'EG96003',
      })
      .expect(400);
    // someone with no employees or payroll right cannot keep them
    await ctx
      .api(scan)
      .post('/api/finance/beneficiaries', {
        name: 'حساب',
        kind: 'EMPLOYEE',
        employeeId: karim,
        bankName: 'CIB',
        accountNumber: 'EG96004',
      })
      .expect(403);

    const list = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/beneficiaries?employeeId=${karim}`)
      .expect(200);
    expect(list.body.map((b: { id: number }) => b.id).sort()).toEqual(
      [karimBank, karimCard].sort(),
    );
  });

  it('an advance from a bank names the employee’s own account; another’s or a stopped one is refused', async () => {
    const ok = await ctx
      .api(treasury)
      .post('/api/finance/advances', {
        employeeId: karim,
        amount: 1000,
        accountId: bank,
        paymentMethod: 'TRANSFER',
        beneficiaryId: karimCard,
      })
      .expect(201);
    expect(ok.body.beneficiary).toMatchObject({
      id: karimCard,
      debitCard: true,
    });

    const other = await ctx
      .api(treasury)
      .post('/api/finance/advances', {
        employeeId: karim,
        amount: 500,
        accountId: bank,
        paymentMethod: 'TRANSFER',
        beneficiaryId: monaBank,
      })
      .expect(400);
    expect(other.body.message).toContain('ليس من حسابات الموظف');

    // from the cash box there is no account to name
    const fromCash = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/advances', {
        employeeId: karim,
        amount: 100,
        accountId: cash,
        beneficiaryId: karimBank,
      })
      .expect(201);
    expect(fromCash.body.beneficiary).toBeNull();

    // edited to the bank account, then cleared
    const edited = await ctx
      .api(treasury)
      .patch(`/api/finance/advances/${ok.body.id}`, {
        version: ok.body.version,
        beneficiaryId: karimBank,
      })
      .expect(200);
    expect(edited.body.beneficiary.id).toBe(karimBank);
    const cleared = await ctx
      .api(treasury)
      .patch(`/api/finance/advances/${ok.body.id}`, {
        version: edited.body.version,
        beneficiaryId: null,
      })
      .expect(200);
    expect(cleared.body.beneficiary).toBeNull();

    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/beneficiaries/${monaBank}`, { isActive: false })
      .expect(200);
    const stopped = await ctx
      .api(treasury)
      .post('/api/finance/advances', {
        employeeId: mona,
        amount: 500,
        accountId: bank,
        paymentMethod: 'TRANSFER',
        beneficiaryId: monaBank,
      })
      .expect(400);
    expect(stopped.body.message).toContain('موقوف');
  });

  it('a salary from a bank keeps the account it was transferred to', async () => {
    const res = await ctx
      .api(treasury)
      .post('/api/finance/salaries', {
        employeeId: karim,
        salaryMonth: lastMonth(),
        accountId: bank,
        paymentMethod: 'TRANSFER',
        beneficiaryId: karimBank,
      })
      .expect(201);
    expect(res.body.beneficiary).toMatchObject({
      id: karimBank,
      debitCard: false,
      accountNumber: 'EG96001',
    });
  });
});
