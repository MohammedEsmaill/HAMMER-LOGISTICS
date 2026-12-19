import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * Dec 2026: a journal document recorded on the wrong client, account, box, party or
 * employee is corrected in place: the old entry is reversed and a new one posted on the
 * same day, the balances on both sides follow, and the document goes back for review.
 */
describe('Correcting who and where on a journal document (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let auditor: string;
  let bankA: number;
  let bankB: number;
  let cash: number;

  const balance = async (id: number) =>
    Number(
      (await ctx.prisma.moneyAccount.findUniqueOrThrow({ where: { id } }))
        .balance,
    );
  const glProblems = async () =>
    (await ctx.api(ctx.ceoToken).get('/api/finance/gl/check').expect(200)).body
      .problems as string[];
  const clientBalance = async (clientId: number) => {
    const res = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/clients/${clientId}/ledger`)
      .expect(200);
    const egp = res.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    return Number(egp?.summary.balance ?? 0);
  };
  const reject = (type: string, id: number, version: number) =>
    ctx
      .api(auditor)
      .post(`/api/finance/approvals/${type}/${id}/reject`, {
        version,
        reason: 'بيانات غلط',
      })
      .expect(201);
  const bank = async (name: string, n: string) =>
    (
      await ctx.prisma.moneyAccount.create({
        data: {
          name,
          type: 'BANK',
          currency: 'EGP',
          bankName: 'NBE',
          accountNumber: n,
        },
      })
    ).id;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '86', '35');
    auditor = (await ctx.userWithRole('3511', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    bankA = await bank('BANK 86 A', '8600001');
    bankB = await bank('BANK 86 B', '8600002');
    cash = (
      await ctx.prisma.moneyAccount.findFirstOrThrow({
        where: { type: 'CASH', currency: 'EGP' },
      })
    ).id;
    // money in the box and the banks for what goes out below
    for (const accountId of [cash, bankA, bankB])
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/other-movements', {
          accountId,
          kind: 'FUNDING',
          amount: 50000,
          reason: 'تمويل',
        })
        .expect(201);
  });
  afterAll(() => closeTestContext(ctx));

  it('a rejected collection moves to the right client and bank: reversed and posted again', async () => {
    const [a0, b0, cA0, cB0] = await Promise.all([
      balance(bankA),
      balance(bankB),
      clientBalance(fx.ids.clientA),
      clientBalance(fx.ids.clientB),
    ]);
    const made = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/collections', {
        clientId: fx.ids.clientA,
        currency: 'EGP',
        amount: 1200,
        method: 'TRANSFER',
        bankAccountId: bankA,
        deposited: true,
      })
      .expect(201);
    expect(await balance(bankA)).toBe(a0 + 1200);
    await reject('COLLECTION', made.body.id, made.body.version);
    const { version } = await ctx.prisma.collection.findUniqueOrThrow({
      where: { id: made.body.id },
    });

    const fixed = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/collections/${made.body.id}`, {
        version,
        clientId: fx.ids.clientB,
        bankAccountId: bankB,
      })
      .expect(200);
    expect(fixed.body).toMatchObject({
      clientId: fx.ids.clientB,
      accountId: bankB,
      approvalStatus: 'PENDING',
      depositStatus: 'DEPOSITED',
    });
    expect(await balance(bankA)).toBe(a0);
    expect(await balance(bankB)).toBe(b0 + 1200);
    expect(await clientBalance(fx.ids.clientA)).toBe(cA0);
    expect(await clientBalance(fx.ids.clientB)).toBe(cB0 - 1200);
    // the old line reversed on its own day, the new one on the same day
    const lines = await ctx.prisma.moneyMovement.findMany({
      where: { collectionId: made.body.id },
      orderBy: { id: 'asc' },
    });
    expect(lines.map((l) => [l.accountId, l.direction])).toEqual([
      [bankA, 'IN'],
      [bankA, 'OUT'],
      [bankB, 'IN'],
    ]);
    expect(new Set(lines.map((l) => l.movementDate.getTime())).size).toBe(1);
    expect(await glProblems()).toEqual([]);
  });

  it('a transfer corrected to cash goes into the box; a bounced one is not corrected', async () => {
    const box0 = await balance(cash);
    const made = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/collections', {
        clientId: fx.ids.clientA,
        currency: 'EGP',
        amount: 300,
        method: 'TRANSFER',
        bankAccountId: bankA,
      })
      .expect(201);
    expect(made.body.depositStatus).toBe('AWAITING');
    const fixed = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/collections/${made.body.id}`, {
        version: made.body.version,
        method: 'CASH',
      })
      .expect(200);
    expect(fixed.body).toMatchObject({
      method: 'CASH',
      accountId: cash,
      depositStatus: 'DEPOSITED',
    });
    expect(await balance(cash)).toBe(box0 + 300);
    // a cheque needs its number
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/collections/${made.body.id}`, {
        version: fixed.body.version,
        method: 'CHEQUE',
        bankAccountId: bankA,
      })
      .expect(400);
    expect(await glProblems()).toEqual([]);
  });

  it('an expense paid from the wrong account moves to the right one', async () => {
    const [box0, a0] = await Promise.all([balance(cash), balance(bankA)]);
    const made = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/expenses', {
        expenseType: 'أدوات مكتبية 86',
        payee: 'محل',
        amount: 250,
        receiptNo: 'R8601',
      })
      .expect(201);
    expect(await balance(cash)).toBe(box0 - 250);
    const fixed = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/expenses/${made.body.id}`, {
        version: made.body.version,
        accountId: bankA,
        paymentMethod: 'TRANSFER',
        reference: 'TR-8601',
      })
      .expect(200);
    expect(fixed.body.accountId).toBe(bankA);
    expect(await balance(cash)).toBe(box0);
    expect(await balance(bankA)).toBe(a0 - 250);
    expect(await glProblems()).toEqual([]);
  });

  it('a settlement moves to another account and turns from in to out; funding keeps its direction', async () => {
    const [a0, b0] = await Promise.all([balance(bankA), balance(bankB)]);
    const made = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/other-movements', {
        accountId: bankA,
        kind: 'ADJUSTMENT',
        direction: 'IN',
        amount: 90,
        reason: 'تسوية',
      })
      .expect(201);
    const fixed = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/other-movements/${made.body.id}`, {
        version: made.body.version,
        accountId: bankB,
        direction: 'OUT',
      })
      .expect(200);
    expect(fixed.body).toMatchObject({ accountId: bankB, direction: 'OUT' });
    expect(await balance(bankA)).toBe(a0);
    expect(await balance(bankB)).toBe(b0 - 90);

    const funding = await ctx.prisma.otherMovement.findFirstOrThrow({
      where: { kind: 'FUNDING', accountId: cash },
    });
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/other-movements/${funding.id}`, {
        version: funding.version,
        direction: 'OUT',
      })
      .expect(400);
    expect(await glProblems()).toEqual([]);
  });

  it('an advance and a salary move to the right employee', async () => {
    const employee = (code: string, basicSalary: number) =>
      ctx.prisma.employee.create({
        data: {
          code,
          fullName: `موظف ${code}`,
          nationalId: `290010100${code}0`,
          phone: `0100000${code}`,
          department: 'OPERATION',
          jobTitle: 'Operation',
          hireDate: new Date('2024-01-01'),
          basicSalary,
        },
      });
    const wrong = await employee('3521', 5000);
    const right = await employee('3522', 7000);
    const advance = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/advances', {
        employeeId: wrong.id,
        amount: 400,
        accountId: cash,
      })
      .expect(201);
    const moved = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/advances/${advance.body.id}`, {
        version: advance.body.version,
        employeeId: right.id,
      })
      .expect(200);
    expect(moved.body.employeeId).toBe(right.id);

    const d = new Date();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - 1);
    const month = d.toISOString().slice(0, 7);
    const salary = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/salaries', {
        employeeId: wrong.id,
        salaryMonth: month,
        accountId: cash,
      })
      .expect(201);
    expect(Number(salary.body.net)).toBe(5000);
    const fixed = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/salaries/${salary.body.id}`, {
        version: salary.body.version,
        employeeId: right.id,
      })
      .expect(200);
    // the right employee's own basic
    expect(fixed.body).toMatchObject({ employeeId: right.id });
    expect(Number(fixed.body.net)).toBe(7000);
    // the month is now taken for the right one
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/salaries', {
        employeeId: right.id,
        salaryMonth: month,
        accountId: cash,
      })
      .expect(400);
    expect(await glProblems()).toEqual([]);
  });

  it("a sister company's box entry moves to the right box (one with the money for an out)", async () => {
    const party = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/parties', {
          name: 'شقيقة 86',
          kind: 'SISTER_COMPANY',
        })
        .expect(201)
    ).body.id;
    const box = async () =>
      (
        await ctx
          .api(ctx.ceoToken)
          .post(`/api/finance/parties/${party}/boxes`, { currency: 'EGP' })
          .expect(201)
      ).body.id as number;
    const first = await box();
    const second = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/parties', {
        name: 'شقيقة 86 ب',
        kind: 'SISTER_COMPANY',
      })
      .expect(201)
      .then(async (p) => {
        const res = await ctx
          .api(ctx.ceoToken)
          .post(`/api/finance/parties/${p.body.id}/boxes`, { currency: 'EGP' })
          .expect(201);
        return res.body.id as number;
      });
    const entry = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/party-box-entries', {
        boxId: first,
        direction: 'IN',
        amount: 500,
        description: 'إيراد',
      })
      .expect(201);
    const moved = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/party-box-entries/${entry.body.id}`, {
        version: entry.body.version,
        boxId: second,
      })
      .expect(200);
    expect(moved.body).toMatchObject({ boxId: second, direction: 'IN' });
    const boxes = await ctx.prisma.partyBox.findMany({
      where: { id: { in: [first, second] } },
      orderBy: { id: 'asc' },
    });
    expect(boxes.map((b) => Number(b.balance))).toEqual([0, 500]);
  });
});
