import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('Cancelling money documents: who, the money back on the cancel day, and the books (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: { token: string; userId: number };
  let auditor: string;
  let manager: string;
  let frm: { token: string; userId: number };
  let bank: number;
  let card: number;
  let shipmentId: number;
  let floors: number;

  const balance = async (id: number) =>
    (
      await ctx.prisma.moneyAccount.findUniqueOrThrow({ where: { id } })
    ).balance.toString();
  const version = async (table: 'generalExpense' | 'cardPayment', id: number) =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (
      (await (ctx.prisma[table] as any).findUniqueOrThrow({
        where: { id },
      })) as { version: number }
    ).version;
  const expense = (no: string, amount = 1000) =>
    ctx
      .api(accountant.token)
      .post('/api/finance/expenses', {
        expenseType: 'قرطاسية الإلغاء',
        payee: 'مكتبة',
        amount,
        receiptNo: no,
        accountId: bank,
        paymentMethod: 'TRANSFER',
        reference: `FT${no}`,
        bankCharges: 15,
      })
      .expect(201);
  const cancel = (token: string, type: string, id: number, v: number) =>
    ctx.api(token).post(`/api/finance/cancellations/${type}/${id}`, {
      reason: 'سُجلت مرتين بالخطأ',
      version: v,
    });
  const glProblems = async () =>
    (await ctx.api(ctx.ceoToken).get('/api/finance/gl/check').expect(200)).body
      .problems as string[];

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '43', '43');
    accountant = await ctx.userWithRole('4310', 'ACCOUNTANT', 'ACCOUNTS');
    auditor = (await ctx.userWithRole('4311', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    manager = (await ctx.userWithRole('4312', 'ACCOUNTS_MANAGER', 'ACCOUNTS'))
      .token;
    frm = await ctx.userWithRole('4313', 'FINANCIAL_RELATIONS', 'ACCOUNTS');
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك الإلغاء',
          bankName: 'CIB',
          accountNumber: 'EG9800',
          currency: 'EGP',
          openingBalance: 100000,
        })
        .expect(201)
    ).body.id;
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/expenses/types', {
        name: 'قرطاسية الإلغاء',
        category: 'GENERAL_EXPENSES',
      })
      .expect(201);
    card = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'فيزا الإلغاء',
          bankName: 'QNB',
          accountNumber: '9801',
          currency: 'EGP',
          openingBalance: 5000,
          card: true,
        })
        .expect(201)
    ).body.id;
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '4300000000000000001',
            mblNumber: 'CN43MBL1',
          }),
        )
        .expect(201)
    ).body.id;
    floors = (
      await ctx.prisma.expenseType.findFirstOrThrow({
        where: { name: 'أرضيات', scope: 'SHIPMENT' },
      })
    ).id;
  });

  afterAll(() => closeTestContext(ctx));

  it('its recorder cancels before any step: the money and the charges back on the cancel day, the books even', async () => {
    const res = await expense('9801');
    expect(await balance(bank)).toBe('98985');
    const done = await cancel(
      accountant.token,
      'EXPENSE',
      res.body.id,
      await version('generalExpense', res.body.id),
    ).expect(201);
    expect(done.body.status).toBe('CANCELLED');
    expect(await balance(bank)).toBe('100000');
    const doc = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/expenses/${res.body.id}`)
      .expect(200);
    expect(doc.body.approvalStatus).toBe('CANCELLED');
    expect(await glProblems()).toEqual([]);
    // no longer edited, out of the report, its return on the journal
    await ctx
      .api(accountant.token)
      .patch(`/api/finance/expenses/${res.body.id}`, {
        version: await version('generalExpense', res.body.id),
        amount: 500,
      })
      .expect(400);
    const report = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/expenses/report')
      .expect(200);
    const live = await ctx.prisma.generalExpense.aggregate({
      where: { approvalStatus: { not: 'CANCELLED' } },
      _sum: { amount: true },
    });
    expect(report.body.total).toBe((live._sum.amount ?? 0).toString());
    const journal = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/journal?types=EXPENSE')
      .expect(200);
    const rows = journal.body.items.filter(
      (r: { id: number }) => r.id === res.body.id,
    );
    expect(
      rows
        .map((r: { cancelRow: boolean; flow: string }) => [r.cancelRow, r.flow])
        .sort(),
    ).toEqual([
      [false, 'OUT'],
      [true, 'IN'],
    ]);
    // the financial relations manager and the CEO hear of it
    const alerts = await ctx.prisma.inboxItem.count({
      where: { kind: 'CANCELLATION', userId: frm.userId },
    });
    expect(alerts).toBe(1);
  });

  it('after a step: not its recorder; the accounts manager asks, the financial relations manager decides', async () => {
    const res = await expense('9802');
    await ctx
      .api(auditor)
      .post(`/api/finance/approvals/EXPENSE/${res.body.id}/review`, {
        version: await version('generalExpense', res.body.id),
      })
      .expect(201);
    await cancel(
      accountant.token,
      'EXPENSE',
      res.body.id,
      await version('generalExpense', res.body.id),
    ).expect(403);
    const asked = await cancel(
      manager,
      'EXPENSE',
      res.body.id,
      await version('generalExpense', res.body.id),
    ).expect(201);
    expect(asked.body.status).toBe('REQUESTED');
    expect(await balance(bank)).toBe('98985');
    const [request] = (
      await ctx
        .api(frm.token)
        .get('/api/finance/cancellations?status=REQUESTED')
        .expect(200)
    ).body;
    expect(request).toMatchObject({
      docType: 'EXPENSE',
      docId: res.body.id,
      amount: '1015.00',
    });
    // the requester cannot decide it
    await ctx
      .api(manager)
      .post(`/api/finance/cancellations/requests/${request.id}/approve`)
      .expect(403);
    await ctx
      .api(frm.token)
      .post(`/api/finance/cancellations/requests/${request.id}/approve`)
      .expect(201);
    expect(await balance(bank)).toBe('100000');
    expect(await glProblems()).toEqual([]);
  });

  it('a request declined leaves the document as it was', async () => {
    const res = await expense('9803', 200);
    await ctx
      .api(auditor)
      .post(`/api/finance/approvals/EXPENSE/${res.body.id}/review`, {
        version: await version('generalExpense', res.body.id),
      })
      .expect(201);
    await cancel(
      manager,
      'EXPENSE',
      res.body.id,
      await version('generalExpense', res.body.id),
    ).expect(201);
    const request = await ctx.prisma.documentCancellation.findFirstOrThrow({
      where: { docType: 'EXPENSE', docId: res.body.id },
    });
    await ctx
      .api(frm.token)
      .post(`/api/finance/cancellations/requests/${request.id}/decline`, {
        reason: 'المصروف صحيح',
      })
      .expect(201);
    const doc = await ctx.prisma.generalExpense.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(doc.approvalStatus).toBe('REVIEWED');
    expect(await balance(bank)).toBe('99785');
  });

  it('a visa receipt: the card refilled, out of the shipment, its receipt number free again', async () => {
    const body = {
      accountId: card,
      shipmentId,
      expenseTypeId: floors,
      amount: 1200,
      commission: 25,
      reference: 'V-98-1',
    };
    const res = await ctx
      .api(accountant.token)
      .post('/api/finance/card-payments', body)
      .expect(201);
    expect(await balance(card)).toBe('3775');
    await cancel(
      frm.token,
      'CARD',
      res.body.id,
      await version('cardPayment', res.body.id),
    ).expect(201);
    expect(await balance(card)).toBe('5000');
    const draft = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/shipment-accounts/${shipmentId}`)
      .expect(200);
    expect(JSON.stringify(draft.body)).not.toContain('V-98-1');
    // the same receipt recorded again, rightly this time
    await ctx
      .api(accountant.token)
      .post('/api/finance/card-payments', body)
      .expect(201);
    expect(await glProblems()).toEqual([]);
  });

  it('a salary frees its month; an advance a salary deducted from asks for the salary first', async () => {
    const employee = await ctx.prisma.employee.create({
      data: {
        code: '4320',
        fullName: 'موظف الإلغاء',
        nationalId: '29001010043200',
        phone: '01000043200',
        department: 'OPERATION',
        jobTitle: 'Operation',
        hireDate: new Date('2024-01-01'),
        basicSalary: 6000,
      },
    });
    const d = new Date();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - 1);
    const month = d.toISOString().slice(0, 7);
    const advance = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/advances', {
        employeeId: employee.id,
        amount: 1000,
        accountId: bank,
        paymentMethod: 'TRANSFER',
      })
      .expect(201);
    const salary = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/salaries', {
        employeeId: employee.id,
        salaryMonth: month,
        advanceDeduction: 600,
        accountId: bank,
        paymentMethod: 'TRANSFER',
      })
      .expect(201);
    const refused = await cancel(
      ctx.ceoToken,
      'ADVANCE',
      advance.body.id,
      advance.body.version,
    ).expect(400);
    expect(refused.body.salaries).toEqual([
      expect.objectContaining({
        id: salary.body.id,
        month,
        deduction: '600.00',
      }),
    ]);
    await cancel(
      ctx.ceoToken,
      'SALARY',
      salary.body.id,
      salary.body.version,
    ).expect(201);
    // the month is free; the advance is whole again and may go
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/salaries', {
        employeeId: employee.id,
        salaryMonth: month,
        accountId: bank,
        paymentMethod: 'TRANSFER',
      })
      .expect(201);
    const fresh = await ctx.prisma.employeeAdvance.findUniqueOrThrow({
      where: { id: advance.body.id },
    });
    await cancel(ctx.ceoToken, 'ADVANCE', fresh.id, fresh.version).expect(201);
    expect(await glProblems()).toEqual([]);
  });

  it('money that came in cannot go back once spent', async () => {
    const box = await ctx.prisma.moneyAccount.findFirstOrThrow({
      where: { type: 'CASH', currency: 'EGP' },
    });
    const start = Number(await balance(box.id));
    const transfer = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/transfers', {
        fromAccountId: bank,
        toAccountId: box.id,
        amount: 3000,
        paymentMethod: 'TRANSFER',
        chequeNo: 'FT9890',
      })
      .expect(201);
    // the box spends it all
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/other-movements', {
        accountId: box.id,
        kind: 'ADJUSTMENT',
        direction: 'OUT',
        amount: start + 3000,
        reason: 'تسوية تجريبية',
      })
      .expect(201);
    const refused = await cancel(
      ctx.ceoToken,
      'TRANSFER',
      transfer.body.id,
      transfer.body.version,
    ).expect(400);
    expect(refused.body.message).toContain('غير كافٍ');
    const t = await ctx.prisma.transfer.findUniqueOrThrow({
      where: { id: transfer.body.id },
    });
    expect(t.approvalStatus).toBe('PENDING');
  });

  it('a payment into a sister company box: our bank, its box and its debt all back', async () => {
    const party = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/parties', {
          name: 'شقيقة الإلغاء',
          kind: 'SISTER_COMPANY',
        })
        .expect(201)
    ).body.id as number;
    const box = (
      await ctx
        .api(ctx.ceoToken)
        .post(`/api/finance/parties/${party}/boxes`, { currency: 'EGP' })
        .expect(201)
    ).body.id as number;
    const ours = await balance(bank);
    const paid = await ctx
      .api(accountant.token)
      .post('/api/finance/party-movements', {
        partyId: party,
        kind: 'PAYMENT',
        accountId: bank,
        amount: 4000,
        paymentMethod: 'TRANSFER',
        boxId: box,
      })
      .expect(201);
    const boxBalance = async () =>
      (
        await ctx.prisma.partyBox.findUniqueOrThrow({ where: { id: box } })
      ).balance.toString();
    expect(await boxBalance()).toBe('4000');
    await cancel(
      accountant.token,
      'PARTY',
      paid.body.id,
      paid.body.version,
    ).expect(201);
    expect(await balance(bank)).toBe(ours);
    expect(await boxBalance()).toBe('0');
    const parties = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/parties')
      .expect(200);
    const row = (parties.body.items ?? parties.body).find(
      (p: { id: number }) => p.id === party,
    );
    expect(JSON.stringify(row)).not.toContain('4000');
    expect(await glProblems()).toEqual([]);
  });
});
