import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * Dec 2026: the accountant records every operation from the bank only; the one who
 * recorded an operation fixes it, any day, while nobody reviewed it (the old lines
 * are reversed and the new ones posted); the accounts manager approves his own last.
 */
describe('Journal: every operation, the edit before review, the final approval (e2e)', () => {
  let ctx: TestContext;
  let accountant: string;
  let auditor: string;
  let manager: string;
  let cash: number;
  let bank: number;

  const balance = async (id: number) =>
    Number(
      (await ctx.prisma.moneyAccount.findUniqueOrThrow({ where: { id } }))
        .balance,
    );
  const other = (token: string, accountId: number, amount: number) =>
    ctx.api(token).post('/api/finance/other-movements', {
      accountId,
      kind: 'FUNDING',
      amount,
      reason: 'تمويل للتجربة',
    });

  beforeAll(async () => {
    ctx = await createTestContext();
    accountant = (await ctx.userWithRole('8601', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    auditor = (await ctx.userWithRole('8602', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    manager = (await ctx.userWithRole('8603', 'ACCOUNTS_MANAGER', 'ACCOUNTS'))
      .token;
    cash = (
      await ctx.prisma.moneyAccount.findFirstOrThrow({
        where: { type: 'CASH', currency: 'EGP' },
      })
    ).id;
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك تجربة 86',
          bankName: 'بنك 86',
          accountNumber: '8600000001',
          currency: 'EGP',
          openingBalance: 50000,
        })
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('the accountant records an other operation from the bank, never from the cash box', async () => {
    await other(accountant, bank, 100).expect(201);
    const res = await other(accountant, cash, 100).expect(403);
    expect(res.body.message).toContain('مدير الخزنة');
  });

  it('a fix while nobody reviewed it: the old amount goes back, the new one is posted', async () => {
    const start = await balance(bank);
    const doc = (await other(accountant, bank, 1000).expect(201)).body;
    expect(await balance(bank)).toBe(start + 1000);
    const fixed = (
      await ctx
        .api(accountant)
        .patch(`/api/finance/other-movements/${doc.id}`, {
          version: doc.version,
          amount: 700,
        })
        .expect(200)
    ).body;
    expect(await balance(bank)).toBe(start + 700);
    // the original line, its reversal and the corrected one
    const lines = await ctx.prisma.moneyMovement.findMany({
      where: { otherMovementId: doc.id },
      orderBy: { id: 'asc' },
    });
    expect(lines.map((l) => [l.direction, Number(l.amount)])).toEqual([
      ['IN', 1000],
      ['OUT', 1000],
      ['IN', 700],
    ]);

    // reviewed: no more edits by its author
    await ctx
      .api(auditor)
      .post(`/api/finance/approvals/OTHER/${doc.id}/review`, {
        version: fixed.version,
      })
      .expect(201);
    const after = await ctx.prisma.otherMovement.findUniqueOrThrow({
      where: { id: doc.id },
    });
    const refused = await ctx
      .api(accountant)
      .patch(`/api/finance/other-movements/${doc.id}`, {
        version: after.version,
        amount: 600,
      })
      .expect(403);
    expect(refused.body.message).toContain('فك الاعتماد');

    // the auditor undoes his review: back to its author, who fixes it and sends it again
    const listed = (
      await ctx
        .api(auditor)
        .get('/api/finance/approvals')
        .query({ pageSize: 200 })
        .expect(200)
    ).body.items.find(
      (i: { type: string; id: number }) =>
        i.type === 'OTHER' && i.id === doc.id,
    );
    expect(listed.canUnapprove).toBe(true);
    // the accountant holds no step: he cannot undo it
    await ctx
      .api(accountant)
      .post(`/api/finance/approvals/OTHER/${doc.id}/unapprove`, {
        version: after.version,
      })
      .expect(403);
    const back = (
      await ctx
        .api(auditor)
        .post(`/api/finance/approvals/OTHER/${doc.id}/unapprove`, {
          version: after.version,
        })
        .expect(201)
    ).body;
    expect(back.approvalStatus).toBe('PENDING');
    const undone = await ctx.prisma.otherMovement.findUniqueOrThrow({
      where: { id: doc.id },
    });
    expect(undone.reviewedById).toBeNull();
    await ctx
      .api(accountant)
      .patch(`/api/finance/other-movements/${doc.id}`, {
        version: undone.version,
        amount: 650,
      })
      .expect(200);
    expect(await balance(bank)).toBe(start + 650);
    expect(
      await ctx.prisma.auditLog.count({
        where: { action: 'APPROVAL_UNAPPROVE', entityId: String(doc.id) },
      }),
    ).toBe(1);
  });

  it('rejected back to its author: he fixes it, whatever the day', async () => {
    const doc = (await other(accountant, bank, 300).expect(201)).body;
    await ctx.prisma.otherMovement.update({
      where: { id: doc.id },
      data: { createdAt: new Date(Date.now() - 3 * 86400000) },
    });
    await ctx
      .api(auditor)
      .post(`/api/finance/approvals/OTHER/${doc.id}/reject`, {
        version: doc.version,
        reason: 'المبلغ غلط',
      })
      .expect(201);
    const rejected = await ctx.prisma.otherMovement.findUniqueOrThrow({
      where: { id: doc.id },
    });
    await ctx
      .api(accountant)
      .patch(`/api/finance/other-movements/${doc.id}`, {
        version: rejected.version,
        amount: 350,
      })
      .expect(200);
  });

  it('not from today, still pending: its author edits it, any day', async () => {
    const doc = (await other(accountant, bank, 200).expect(201)).body;
    await ctx.prisma.otherMovement.update({
      where: { id: doc.id },
      data: { createdAt: new Date(Date.now() - 2 * 86400000) },
    });
    await ctx
      .api(accountant)
      .patch(`/api/finance/other-movements/${doc.id}`, {
        version: doc.version,
        amount: 250,
      })
      .expect(200);
  });

  it('the accounts manager records from the cash box and gives his own the final approval', async () => {
    const doc = (await other(manager, cash, 400).expect(201)).body;
    await ctx
      .api(auditor)
      .post(`/api/finance/approvals/OTHER/${doc.id}/review`, {
        version: doc.version,
      })
      .expect(201);
    const reviewed = await ctx.prisma.otherMovement.findUniqueOrThrow({
      where: { id: doc.id },
    });
    // it waits in his own queue
    const queue = await ctx
      .api(manager)
      .get('/api/finance/approvals')
      .query({ waiting: true })
      .expect(200);
    expect(
      queue.body.items.some(
        (i: { type: string; id: number; canAct: boolean }) =>
          i.type === 'OTHER' && i.id === doc.id && i.canAct,
      ),
    ).toBe(true);
    await ctx
      .api(manager)
      .post(`/api/finance/approvals/OTHER/${doc.id}/approve`, {
        version: reviewed.version,
      })
      .expect(201);
    expect(
      (
        await ctx.prisma.otherMovement.findUniqueOrThrow({
          where: { id: doc.id },
        })
      ).approvalStatus,
    ).toBe('APPROVED');
  });

  it('the journal report carries each cash box, bank and card: opening, in, out, closing', async () => {
    // the office's day (Cairo), not UTC: right after midnight they differ
    const cairo = (d: Date) =>
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(d);
    const today = cairo(new Date());
    const yesterday = cairo(new Date(Date.now() - 86400000));
    const period = (
      await ctx
        .api(ctx.ceoToken)
        .get('/api/finance/journal/reports/journal')
        .query({ from: yesterday, to: today })
        .expect(200)
    ).body.balances;
    expect(period.by).toBe('period');
    expect(period.periods).toHaveLength(1);
    const row = period.periods[0].accounts.find(
      (a: { accountId: number }) => a.accountId === bank,
    );
    expect(Number(row.closing)).toBe(await balance(bank));
    expect(Number(row.opening) + Number(row.in) - Number(row.out)).toBe(
      Number(row.closing),
    );

    const days = (
      await ctx
        .api(ctx.ceoToken)
        .get('/api/finance/journal/reports/journal')
        .query({ from: yesterday, to: today, balances: 'day' })
        .expect(200)
    ).body.balances;
    expect(days.periods.map((p: { from: string }) => p.from)).toEqual([
      yesterday,
      today,
    ]);
    const [d1, d2] = days.periods.map(
      (p: {
        accounts: { accountId: number; opening: string; closing: string }[];
      }) => p.accounts.find((a) => a.accountId === bank)!,
    );
    // a day closes where the next one opens
    expect(d2.opening).toBe(d1.closing);
    expect(Number(d2.closing)).toBe(await balance(bank));
  });

  it('expense items: the CEO deletes an unused one, never one with expenses', async () => {
    const add = (name: string, category: string) =>
      ctx
        .api(ctx.ceoToken)
        .post('/api/finance/expenses/types', { name, category })
        .expect(201)
        .then((r) => r.body.id as number);
    const unused = await add('بند تجربة 86 أ', 'COMMISSIONS');
    await ctx
      .api(accountant)
      .delete(`/api/finance/expenses/types/${unused}`)
      .expect(403);
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/expenses/types/${unused}`)
      .expect(200);

    const used = await add('بند تجربة 86 ب', 'COMMISSIONS');
    await ctx
      .api(accountant)
      .post('/api/finance/expenses', {
        expenseType: 'بند تجربة 86 ب',
        payee: 'جهة تجربة',
        amount: 10,
        receiptNo: 'r-86',
        accountId: bank,
        paymentMethod: 'TRANSFER',
        reference: 'T86',
      })
      .expect(201);
    const refused = await ctx
      .api(ctx.ceoToken)
      .delete(`/api/finance/expenses/types/${used}`)
      .expect(400);
    expect(refused.body.message).toContain('مسجّل عليه');

    // a new item needs only its name, and goes to the general expenses account
    const plain = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/expenses/types', { name: 'بند تجربة 86 ج' })
        .expect(201)
    ).body;
    expect(plain.category).toBe('GENERAL_EXPENSES');
  });

  it('the journal search finds the bank by name and the Arabic spellings loosely', async () => {
    const find = async (search: string) =>
      (
        await ctx
          .api(ctx.ceoToken)
          .get('/api/finance/journal')
          .query({ search })
          .expect(200)
      ).body.items.map((r: { ref: string }) => r.ref);
    const doc = (await other(accountant, bank, 123.45).expect(201)).body;
    const ref = (
      await ctx
        .api(ctx.ceoToken)
        .get('/api/finance/journal')
        .query({ search: '123.45' })
        .expect(200)
    ).body.items[0].ref;
    expect(await find('بنك تجربة 86')).toContain(ref);
    // تمويل للتجربه (ه for ة) still finds تمويل للتجربة
    expect(await find('تمويل للتجربه')).toContain(ref);
    // the operation type as the journal shows it
    expect(await find('معامله اخرى')).toContain(ref);
    expect(doc.id).toBeTruthy();
  });

  it('nobody reviews his own', async () => {
    const doc = (await other(ctx.ceoToken, cash, 50).expect(201)).body;
    const res = await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/approvals/OTHER/${doc.id}/review`, {
        version: doc.version,
      })
      .expect(403);
    expect(res.body.message).toContain('سجّلتها بنفسك');
  });
});
