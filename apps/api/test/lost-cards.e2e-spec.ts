import { NotificationsService } from '../src/notifications/notifications.service';
import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * A visa card capped, lost and replaced: funding above the cap refused (the CEO confirms);
 * the report stops it; its statement lines with no receipt go on the bank (a claim, paid
 * back later), the company (a loss) or its clearer (off his dues); its balance moves to
 * the new card; the morning checks tell the accounts staff.
 */
describe('Lost visa cards (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: string;
  let manager: { id: number; token: string };
  let bank: number;
  let card: number;
  let fresh: number;
  let claim: number;

  const balance = async (id: number) =>
    Number(
      (await ctx.prisma.moneyAccount.findUniqueOrThrow({ where: { id } }))
        .balance,
    );
  const gl = (type: string, id: number) =>
    ctx.prisma.$queryRaw<{ account_key: string; debit: string }[]>`
      SELECT "account_key", "debit"::text FROM "gl_lines_v"
       WHERE "source_type" = ${type} AND "source_id" = ${id} AND "debit" > 0 ORDER BY 1`;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '31', '31');
    accountant = (await ctx.userWithRole('3106', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    const m = await ctx.userWithRole('3107', 'ACCOUNTS_MANAGER', 'ACCOUNTS');
    manager = { id: m.userId, token: m.token };
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك 31',
          bankName: 'QNB',
          accountNumber: 'EG3101',
          currency: 'EGP',
          openingBalance: 50000,
        })
        .expect(201)
    ).body.id;
    card = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'فيزا 31',
          bankName: 'QNB',
          accountNumber: '3131',
          currency: 'EGP',
          openingBalance: 0,
          card: true,
          holderClearerId: fx.ids.clearer,
          maxBalance: 5000,
        })
        .expect(201)
    ).body.id;
  });
  afterAll(() => closeTestContext(ctx));

  const fund = (token: string, amount: number, extra: object = {}) =>
    ctx.api(token).post('/api/finance/transfers', {
      fromAccountId: bank,
      toAccountId: card,
      amount,
      paymentMethod: 'TRANSFER',
      chequeNo: `FT31${amount}`,
      ...extra,
    });

  it('a card funded above its cap: refused, the CEO confirms', async () => {
    await fund(accountant, 4000).expect(201);
    const refused = await fund(accountant, 2000).expect(400);
    expect(refused.body.message).toContain('أقصى تغذية مسموحة: 1000.00');
    const asked = await fund(ctx.ceoToken, 2000).expect(409);
    expect(asked.body.code).toBe('CARD_OVER_MAX');
    await fund(ctx.ceoToken, 2000, { confirmOverMax: true }).expect(201);
    expect(await balance(card)).toBe(6000);
  });

  it('reported lost: stopped at once, nothing more goes on it, the staff told', async () => {
    const lostAt = new Date(Date.now() - 3600_000).toISOString();
    const res = await ctx
      .api(accountant)
      .post(`/api/finance/cards/${card}/lost`, {
        lostAt,
        reportNo: 'CR-3101',
        lastUse: 'إيصال R-31',
      })
      .expect(201);
    expect(res.body).toMatchObject({
      isActive: false,
      lostReportNo: 'CR-3101',
    });
    await ctx
      .api(accountant)
      .post(`/api/finance/cards/${card}/lost`, { lostAt, reportNo: 'CR-3102' })
      .expect(400);
    const stopped = await fund(ctx.ceoToken, 100, {
      confirmOverMax: true,
    }).expect(400);
    expect(stopped.body.message).toContain('موقوف');
    const told = await ctx.prisma.inboxItem.count({
      where: { userId: manager.id, kind: 'CARD_CHECK' },
    });
    expect(told).toBe(1);
  });

  it('its lines with no receipt: a claim on the bank, a loss, on the clearer', async () => {
    const line = (kind: string, amount: number) =>
      ctx
        .api(ctx.ceoToken)
        .post(`/api/finance/cards/${card}/unmatched`, {
          kind,
          amount,
          reason: `ATM ${kind}`,
        })
        .expect(201);
    const c = (await line('CARD_CLAIM', 900)).body;
    expect(c.sourceType).toBe('OTHER');
    claim = c.id;
    expect(await gl('OTHER', c.id)).toEqual([
      { account_key: 'BANK_CLAIMS', debit: '900.00' },
    ]);
    const loss = (await line('CARD_LOSS', 250)).body;
    expect(await gl('OTHER', loss.id)).toEqual([
      { account_key: 'CARD_LOSSES', debit: '250.00' },
    ]);
    const holder = (await line('CARD_HOLDER', 100)).body;
    expect(holder.sourceType).toBe('FEE_PAYMENT');
    const payment = await ctx.prisma.clearerFeePayment.findUniqueOrThrow({
      where: { id: holder.id },
    });
    expect(payment).toMatchObject({
      clearerId: fx.ids.clearer,
      accountId: card,
    });
    expect(Number(payment.amount)).toBe(100);
    expect(await balance(card)).toBe(6000 - 900 - 250 - 100);
  });

  it('its balance moves to the new card; the claim is paid back there', async () => {
    fresh = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'فيزا 31 الجديدة',
          bankName: 'QNB',
          accountNumber: '3132',
          currency: 'EGP',
          openingBalance: 0,
          card: true,
          holderClearerId: fx.ids.clearer,
        })
        .expect(201)
    ).body.id;
    const moved = await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/cards/${card}/replace`, { toAccountId: fresh })
      .expect(201);
    expect(Number(moved.body.amount)).toBe(4750);
    expect(await balance(card)).toBe(0);
    expect(await balance(fresh)).toBe(4750);
    const old = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id: card },
    });
    expect(old.replacedById).toBe(fresh);

    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/cards/claims/${claim}/recover`, {
        accountId: fresh,
        amount: 600,
      })
      .expect(201);
    const over = await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/cards/claims/${claim}/recover`, {
        accountId: fresh,
        amount: 400,
      })
      .expect(400);
    expect(over.body.message).toContain('300.00');
    const claims = (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/cards/${card}/claims`)
        .expect(200)
    ).body;
    expect(claims[0]).toMatchObject({
      amount: '900.00',
      paidBack: '600.00',
      left: '300.00',
    });
    expect(await balance(fresh)).toBe(5350);
  });

  it('the morning checks: a claim open a week, receipts behind a funding', async () => {
    await ctx.prisma.otherMovement.update({
      where: { id: claim },
      data: { movementDate: new Date(Date.now() - 9 * 86_400_000) },
    });
    // the new card funded a week ago, no receipts on it since
    const t = await ctx.prisma.transfer.findFirstOrThrow({
      where: { toAccountId: fresh },
    });
    await ctx.prisma.transfer.update({
      where: { id: t.id },
      data: { transferDate: new Date(Date.now() - 7 * 86_400_000) },
    });
    await ctx.app.get(NotificationsService).cardChecks();
    const titles = (
      await ctx.prisma.inboxItem.findMany({
        where: { userId: manager.id, kind: 'CARD_CHECK' },
        select: { title: true },
      })
    ).map((i) => i.title);
    expect(titles.some((t) => t.startsWith('مطالبة على البنك مفتوحة'))).toBe(
      true,
    );
    expect(titles.some((t) => t.startsWith('إيصالات أقل من التغذية'))).toBe(
      true,
    );
  });

  it("an employee's card: a line with no receipt on him is an advance (off his salary)", async () => {
    const employee = await ctx.userWithRole(
      '3108',
      'TREASURY_MANAGER',
      'ACCOUNTS',
    );
    const empCard = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'فيزا موظف 31',
          bankName: 'QNB',
          accountNumber: '3133',
          currency: 'EGP',
          openingBalance: 1000,
          card: true,
          holderEmployeeId: employee.employeeId,
        })
        .expect(201)
    ).body.id;
    const res = await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/cards/${empCard}/unmatched`, {
        kind: 'CARD_HOLDER',
        amount: 120,
        reason: 'POS بدون إيصال',
      })
      .expect(201);
    expect(res.body.sourceType).toBe('ADVANCE');
    const advance = await ctx.prisma.employeeAdvance.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(advance).toMatchObject({
      employeeId: employee.employeeId,
      accountId: empCard,
    });
    expect(await balance(empCard)).toBe(880);
    // a regular advance from a card stays refused
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/advances', {
        employeeId: employee.employeeId,
        amount: 10,
        accountId: empCard,
        paymentMethod: 'TRANSFER',
      })
      .expect(400);
  });
});
