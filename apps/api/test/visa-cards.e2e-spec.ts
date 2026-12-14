import { CLEARER_PRICES, shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('Visa cards in a person’s name, funded, and their alert line (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: string;
  let bank: number;
  let card: number;
  let otherClearer: number;
  let shipmentId: number;
  let floors: number;

  const alerts = () =>
    ctx.prisma.inboxItem.count({
      where: { kind: 'CARD_LOW_BALANCE', link: `/treasury/${card}` },
    });

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '92', '92');
    accountant = (await ctx.userWithRole('9210', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    await ctx.userWithRole('9211', 'TREASURY_MANAGER', 'ACCOUNTS');
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك الكروت',
          bankName: 'QNB',
          accountNumber: 'EG9200',
          currency: 'EGP',
          openingBalance: 500000,
        })
        .expect(201)
    ).body.id;
    otherClearer = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/clearers', {
          fullName: 'مستخلص الكارت',
          phone: '01000009299',
          nationalId: '29001010092990',
          ...CLEARER_PRICES,
        })
        .expect(201)
    ).body.id;
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '9200000000000000001',
            mblNumber: 'VC92MBL1',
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

  it('a card is in a clearer’s or an employee’s name, never both; its alert line is 100,000 unless set', async () => {
    const employee = await ctx.prisma.employee.findFirstOrThrow({
      where: { code: '9210' },
    });
    const base = {
      bankName: 'QNB',
      accountNumber: '9201',
      currency: 'EGP',
      openingBalance: 0,
      card: true,
    };
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/accounts', {
        ...base,
        name: 'فيزا مزدوجة',
        holderClearerId: otherClearer,
        holderEmployeeId: employee.id,
      })
      .expect(400);
    // on a bank account: no holder
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/accounts', {
        name: 'بنك',
        bankName: 'QNB',
        accountNumber: '9202',
        currency: 'EGP',
        openingBalance: 0,
        holderEmployeeId: employee.id,
      })
      .expect(400);
    const staff = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/accounts', {
        ...base,
        name: 'فيزا الموظف',
        holderEmployeeId: employee.id,
      })
      .expect(201);
    expect(staff.body).toMatchObject({
      type: 'CARD',
      holderEmployee: { id: employee.id },
      holderClearer: null,
      lowBalanceAlert: '100000',
    });
    const res = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/accounts', {
        ...base,
        name: 'فيزا مستخلص الكارت',
        accountNumber: '9203',
        holderClearerId: otherClearer,
        lowBalanceAlert: 20000,
      })
      .expect(201);
    expect(res.body).toMatchObject({
      holderClearer: { id: otherClearer },
      lowBalanceAlert: '20000',
    });
    card = res.body.id;
  });

  it('funded from the bank above its line: no alert; paid down to it: the accounts staff are told, once', async () => {
    await ctx
      .api(accountant)
      .post('/api/finance/transfers', {
        fromAccountId: bank,
        toAccountId: card,
        amount: 30000,
        paymentMethod: 'TRANSFER',
        chequeNo: 'FT9201',
      })
      .expect(201);
    expect(await alerts()).toBe(0);
    // another clearer's card pays a receipt on this shipment (its clearer is the fixtures')
    const pay = (amount: number, reference: string) =>
      ctx.api(accountant).post('/api/finance/card-payments', {
        accountId: card,
        shipmentId,
        expenseTypeId: floors,
        amount,
        reference,
      });
    const paid = await pay(10000, 'V-9201').expect(201);
    expect(paid.body.clearerId).toBe(fx.ids.clearer);
    const users = await ctx.prisma.inboxItem.findMany({
      where: { kind: 'CARD_LOW_BALANCE', link: `/treasury/${card}` },
      include: { user: { include: { role: true } } },
    });
    expect(users.length).toBeGreaterThanOrEqual(2);
    expect(
      users.every((u) =>
        [
          'ACCOUNTANT',
          'TREASURY_MANAGER',
          'ACCOUNTS_MANAGER',
          'GENERAL_AUDITOR',
        ].includes(u.user.role.name),
      ),
    ).toBe(true);
    expect(users[0]).toMatchObject({ link: `/treasury/${card}` });
    expect(users[0].title).toBe(
      'رصيد فيزا مستخلص الكارت أوشك على الوصول للحد الأدنى',
    );
    expect(users[0].body).toContain('الحد الأدنى 20,000.00 ج');
    const told = users.length;
    // still under: not told again
    await pay(1000, 'V-9202').expect(201);
    expect(await alerts()).toBe(told);
    // more than its balance: refused, the balances are real
    await pay(50000, 'V-9203').expect(400);
    // funded above the line, then under it again: told again
    await ctx
      .api(accountant)
      .post('/api/finance/transfers', {
        fromAccountId: bank,
        toAccountId: card,
        amount: 20000,
        paymentMethod: 'TRANSFER',
        chequeNo: 'FT9202',
      })
      .expect(201);
    expect(await alerts()).toBe(told);
    await pay(20000, 'V-9204').expect(201);
    expect(await alerts()).toBe(told * 2);
  });

  it('a clearer’s debit visa is kept apart from his bank accounts', async () => {
    const res = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/beneficiaries', {
        name: 'فيزا ديبت',
        kind: 'CLEARER',
        clearerId: otherClearer,
        bankName: 'NBE',
        accountNumber: '5522',
        debitCard: true,
      })
      .expect(201);
    expect(res.body.debitCard).toBe(true);
    const bankAccount = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/beneficiaries', {
        name: 'حساب',
        kind: 'CLEARER',
        clearerId: otherClearer,
        bankName: 'NBE',
        accountNumber: '5523',
      })
      .expect(201);
    expect(bankAccount.body.debitCard).toBe(false);
    // the agencies' representative: a name, then his visa
    const rep = await ctx
      .api(accountant)
      .post('/api/finance/beneficiaries', {
        name: 'مندوب التوكيلات',
        kind: 'AGENCY_REP',
      })
      .expect(201);
    expect(rep.body).toMatchObject({ debitCard: false, bankName: null });
    const visa = await ctx
      .api(accountant)
      .patch(`/api/finance/beneficiaries/${rep.body.id}`, {
        bankName: 'CIB',
        accountNumber: '4412',
        debitCard: true,
      })
      .expect(200);
    expect(visa.body).toMatchObject({
      debitCard: true,
      bankName: 'CIB',
      accountNumber: '4412',
    });
    const withVisa = await ctx
      .api(accountant)
      .post('/api/finance/beneficiaries', {
        name: 'مندوب ثان',
        kind: 'AGENCY_REP',
        bankName: 'QNB',
        accountNumber: '5512',
        debitCard: true,
      })
      .expect(201);
    expect(withVisa.body.debitCard).toBe(true);
  });

  it('«كشف المستخلص»: his cards and accounts, a card’s movements naming another clearer’s shipment, his shipments', async () => {
    const accounts = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/ledgers/clearers/${otherClearer}/accounts`)
      .expect(200);
    expect(accounts.body.cards.map((c: { id: number }) => c.id)).toEqual([
      card,
    ]);
    expect(
      accounts.body.accounts
        .map((a: { debitCard: boolean }) => a.debitCard)
        .sort(),
    ).toEqual([false, true]);
    const moves = await ctx
      .api(ctx.ceoToken)
      .get(
        `/api/finance/ledgers/clearers/${otherClearer}/accounts/card/${card}`,
      )
      .expect(200);
    const paid = moves.body.lines.find(
      (l: { reference: string }) => l.reference === 'V-9201',
    );
    expect(paid).toMatchObject({
      shipment: { id: shipmentId },
      otherClearer: expect.any(String),
      out: '10000',
    });
    expect(moves.body.lines[0].description).toContain('تغذية من');
    // another clearer's card is not his
    await ctx
      .api(ctx.ceoToken)
      .get(
        `/api/finance/ledgers/clearers/${fx.ids.clearer}/accounts/card/${card}`,
      )
      .expect(404);
    const report = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/ledgers/clearers/${fx.ids.clearer}/shipments`)
      .expect(200);
    const row = report.body.find((r: { id: number }) => r.id === shipmentId);
    expect(row).toMatchObject({ state: 'OPEN', settlement: null, items: [] });
    expect(Number(row.cards)).toBe(31000);
  });
});
