import { NotificationsService } from '../src/notifications/notifications.service';
import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * Dec 2026: a client's transfer or cheque counts once it reached the account. Recorded
 * without «أُودِع في الحساب», it is in the journal but not in the client's balance nor
 * the bank's, until the accounts manager or financial relations confirm it.
 */
describe('Confirming the deposit of a transfer or a cheque (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let manager: string;
  let managerId: number;
  let relations: string;
  let accountant: string;
  let bankId: number;
  let clientId: number;

  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
  }).format(new Date());
  const bank = async () =>
    Number(
      (
        await ctx.prisma.moneyAccount.findUniqueOrThrow({
          where: { id: bankId },
        })
      ).balance,
    );
  const ledger = async () => {
    const res = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/clients/${clientId}/ledger`)
      .expect(200);
    return res.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    ).summary;
  };
  const collection = (id: number) =>
    ctx.prisma.collection.findUniqueOrThrow({ where: { id } });

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '66', '66');
    clientId = fx.ids.clientA;
    const m = await ctx.userWithRole('6611', 'ACCOUNTS_MANAGER', 'ACCOUNTS');
    manager = m.token;
    managerId = m.userId;
    relations = (
      await ctx.userWithRole('6612', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    accountant = (await ctx.userWithRole('6613', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    bankId = (
      await ctx.prisma.moneyAccount.create({
        data: {
          name: 'BANK 66',
          type: 'BANK',
          currency: 'EGP',
          bankName: 'NBE',
          accountNumber: '6600066',
        },
      })
    ).id;
  });
  afterAll(() => closeTestContext(ctx));

  let chequeId: number;

  it('a cheque recorded as not deposited: in the journal, out of the balances, and announced', async () => {
    const before = await ledger();
    const res = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/collections', {
        clientId,
        currency: 'EGP',
        amount: 1500,
        method: 'CHEQUE',
        bankAccountId: bankId,
        chequeNo: '10045872',
        chequeDueDate: today,
      })
      .expect(201);
    chequeId = res.body.id;
    expect(res.body).toMatchObject({
      depositStatus: 'AWAITING',
      chequeNo: '10045872',
    });
    expect(await bank()).toBe(0);
    const after = await ledger();
    expect(after.balance).toBe(before.balance);
    expect(Number(after.pending.collected)).toBe(
      Number(before.pending.collected) + 1500,
    );

    const journal = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/journal?search=CL-${chequeId}`)
      .expect(200);
    expect(journal.body.items[0]).toMatchObject({
      ref: `CL-${chequeId}`,
      deposit: { status: 'AWAITING' },
    });
    expect(journal.body.items[0].description).toContain('شيك 10045872');

    // the confirmers are told, in the bell and in what waits for them
    const inbox = await ctx.api(manager).get('/api/inbox').expect(200);
    expect(inbox.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'DEPOSIT_AWAITING',
          title: 'شيك بانتظار تأكيد الإيداع',
        }),
      ]),
    );
    expect(inbox.body.waiting).toEqual(
      expect.arrayContaining([expect.objectContaining({ type: 'DEPOSIT' })]),
    );
    const list = await ctx
      .api(manager)
      .get('/api/finance/collections/awaiting')
      .expect(200);
    expect(list.body.map((c: { id: number }) => c.id)).toContain(chequeId);
  });

  it('a cheque needs its number', async () => {
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/collections', {
        clientId,
        currency: 'EGP',
        amount: 10,
        method: 'CHEQUE',
        bankAccountId: bankId,
      })
      .expect(400);
  });

  it('only the accounts manager and financial relations confirm it: then it is in the bank and off the client', async () => {
    const before = await ledger();
    const { version } = await collection(chequeId);
    await ctx
      .api(accountant)
      .post(`/api/finance/collections/${chequeId}/deposit`, {
        version,
        depositDate: today,
      })
      .expect(403);
    const res = await ctx
      .api(manager)
      .post(`/api/finance/collections/${chequeId}/deposit`, {
        version,
        depositDate: today,
      })
      .expect(201);
    expect(res.body).toMatchObject({
      depositStatus: 'DEPOSITED',
      depositedById: managerId,
    });
    expect(await bank()).toBe(1500);
    const after = await ledger();
    expect(Number(after.balance)).toBe(Number(before.balance) - 1500);
    expect(Number(after.pending.collected)).toBe(
      Number(before.pending.collected) - 1500,
    );
    // twice is refused
    await ctx
      .api(manager)
      .post(`/api/finance/collections/${chequeId}/deposit`, {
        version: version + 1,
        depositDate: today,
      })
      .expect(400);
  });

  it('a confirmation is undone by who made it only', async () => {
    const { version } = await collection(chequeId);
    await ctx
      .api(relations)
      .post(`/api/finance/collections/${chequeId}/undeposit`, { version })
      .expect(400);
    await ctx
      .api(manager)
      .post(`/api/finance/collections/${chequeId}/undeposit`, { version })
      .expect(201);
    expect(await bank()).toBe(0);
    expect((await collection(chequeId)).depositStatus).toBe('AWAITING');
  });

  it('a bounced cheque leaves the client owing it, for good', async () => {
    const before = await ledger();
    const { version } = await collection(chequeId);
    await ctx
      .api(relations)
      .post(`/api/finance/collections/${chequeId}/bounce`, {
        version,
        reason: 'رصيد غير كافٍ',
      })
      .expect(201);
    const after = await ledger();
    expect(after.balance).toBe(before.balance);
    expect(Number(after.pending.collected)).toBe(
      Number(before.pending.collected) - 1500,
    );
    expect(await bank()).toBe(0);
    const { version: v2 } = await collection(chequeId);
    await ctx
      .api(manager)
      .post(`/api/finance/collections/${chequeId}/deposit`, {
        version: v2,
        depositDate: today,
      })
      .expect(400);
  });

  it('a transfer ticked «أُودِع في الحساب» counts at once, as before; cash always does', async () => {
    const transfer = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/collections', {
        clientId,
        currency: 'EGP',
        amount: 700,
        method: 'TRANSFER',
        bankAccountId: bankId,
        deposited: true,
      })
      .expect(201);
    expect(transfer.body.depositStatus).toBe('DEPOSITED');
    expect(await bank()).toBe(700);
    const cash = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/collections', {
        clientId,
        currency: 'EGP',
        amount: 5,
        method: 'CASH',
      })
      .expect(201);
    expect(cash.body.depositStatus).toBe('DEPOSITED');
  });

  it('the morning reminder: a deposit not confirmed after two days', async () => {
    const res = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/collections', {
        clientId,
        currency: 'EGP',
        amount: 300,
        method: 'TRANSFER',
        bankAccountId: bankId,
      })
      .expect(201);
    expect(res.body.depositStatus).toBe('AWAITING');
    // recorded three days ago
    const old = new Date(`${today}T00:00:00Z`);
    old.setUTCDate(old.getUTCDate() - 3);
    await ctx.prisma.collection.update({
      where: { id: res.body.id },
      data: { collectionDate: old },
    });
    const sent = await ctx.app
      .get(NotificationsService)
      .awaitingDeposits(new Date());
    expect(sent).toBeGreaterThanOrEqual(1);
    const inbox = await ctx.api(relations).get('/api/inbox').expect(200);
    expect(
      inbox.body.items.some(
        (i: { title: string }) =>
          i.title === 'تحويل لم يُؤكَّد إيداعه منذ 3 أيام',
      ),
    ).toBe(true);
  });

  it("whoever recorded a transfer sees their own waiting, and confirms it; not another's", async () => {
    await ctx.prisma.role.create({
      data: {
        name: 'COLLECTOR_66',
        description: 'collector (test)',
        permissions: ['finance.collections.manage'],
      },
    });
    const collector = (
      await ctx.userWithRole('6614', 'COLLECTOR_66', 'ACCOUNTS')
    ).token;
    const record = (token: string, amount: number) =>
      ctx
        .api(token)
        .post('/api/finance/collections', {
          clientId,
          currency: 'EGP',
          amount,
          method: 'TRANSFER',
          bankAccountId: bankId,
        })
        .expect(201)
        .then((r) => r.body as { id: number; version: number });
    const mine = await record(collector, 300);
    const theirs = await record(ctx.ceoToken, 400);

    const list = (
      await ctx
        .api(collector)
        .get('/api/finance/collections/awaiting')
        .expect(200)
    ).body as { id: number; canConfirm: boolean; recordedBy: { id: number } }[];
    expect(list.map((c) => c.id)).toEqual([mine.id]);
    expect(list[0].canConfirm).toBe(true);
    const counts = await ctx
      .api(collector)
      .get('/api/finance/pending/counts')
      .expect(200);
    expect(counts.body).toEqual({ deposits: 1, receipts: 0, requests: 0 });
    // the managers see both
    const all = (
      await ctx
        .api(manager)
        .get('/api/finance/collections/awaiting')
        .expect(200)
    ).body as { id: number }[];
    expect(all.map((c) => c.id)).toEqual(
      expect.arrayContaining([mine.id, theirs.id]),
    );

    await ctx
      .api(collector)
      .post(`/api/finance/collections/${theirs.id}/deposit`, {
        version: (await collection(theirs.id)).version,
        depositDate: today,
      })
      .expect(403);
    const done = await ctx
      .api(collector)
      .post(`/api/finance/collections/${mine.id}/deposit`, {
        version: (await collection(mine.id)).version,
        depositDate: today,
      })
      .expect(201);
    expect(done.body.depositStatus).toBe('DEPOSITED');
    // in the record's history, by name
    const history = await ctx
      .api(ctx.ceoToken)
      .get(`/api/audit/history/COLLECTION/${mine.id}`)
      .expect(200);
    expect((history.body as { action: string }[]).map((h) => h.action)).toEqual(
      expect.arrayContaining(['CREATE', 'DEPOSIT']),
    );
    // the other one, confirmed by the accounts manager, keeps the rest of the file as it was
    await ctx
      .api(manager)
      .post(`/api/finance/collections/${theirs.id}/deposit`, {
        version: (await collection(theirs.id)).version,
        depositDate: today,
      })
      .expect(201);
  });
});
