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

interface Request {
  id: number;
  version: number;
  status: string;
  amount: string;
  approvedAmount: string | null;
  custody: { id: number; custodyNo: string } | null;
  canReview?: boolean;
  canPay?: boolean;
  clearerPosition?: unknown;
  openCustodies?: unknown[];
}

describe('«طلب عهدة» from a shipment (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let auditor: string;
  let manager: string;
  let treasury: string;
  let bank: number;
  let clearerAccount: number;
  let box: number;
  let first: number;
  let second: number;

  const shipment = async (n: number) =>
    (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `950000000000000000${n}`,
            containers: [
              {
                containerNo: containerNo(`MSKU95000${n}`),
                type: 'HQ40',
                weight: 1000,
              },
            ],
          }),
        )
        .expect((r) => {
          if (r.status !== 201) throw new Error(JSON.stringify(r.body));
        })
    ).body.id as number;
  const ask = (shipmentId: number, amount = 15000) =>
    ctx.api(fx.tokens.opsA).post('/api/custody-requests', {
      shipmentId,
      amount,
      reason: 'رسوم الإفراج والكشف',
    });
  const waiting = async (token: string) =>
    (await ctx.api(token).get('/api/custody-requests').expect(200))
      .body as Request[];

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '95', '95');
    auditor = (await ctx.userWithRole('9510', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    manager = (await ctx.userWithRole('9511', 'ACCOUNTS_MANAGER', 'ACCOUNTS'))
      .token;
    treasury = (await ctx.userWithRole('9512', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك الطلبات',
          bankName: 'QNB',
          accountNumber: 'EG9500',
          currency: 'EGP',
          openingBalance: 100000,
        })
        .expect(201)
    ).body.id;
    clearerAccount = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/beneficiaries', {
          name: 'حساب المستخلص',
          kind: 'CLEARER',
          clearerId: fx.ids.clearer,
          bankName: 'NBE',
          accountNumber: 'EG950022',
        })
        .expect(201)
    ).body.id;
    box = (
      await ctx.prisma.moneyAccount.findFirstOrThrow({
        where: { type: 'CASH', currency: 'EGP' },
      })
    ).id;
    // the cash box is funded from the bank, as the office does
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/transfers', {
        fromAccountId: bank,
        toAccountId: box,
        amount: 10000,
        paymentMethod: 'CHEQUE',
        chequeNo: 'CH9501',
      })
      .expect(201);
    first = await shipment(1);
    second = await shipment(2);
  });

  afterAll(() => closeTestContext(ctx));

  it('operation asks from its shipment: one waiting at a time; it sees the open custodies, not the clearer’s balance', async () => {
    const res = await ask(first).expect(201);
    expect(res.body).toMatchObject({
      status: 'PENDING',
      amount: '15000.00',
      shipment: { id: first },
      clearer: { id: fx.ids.clearer },
    });
    expect((await ask(first).expect(400)).body.message).toContain(
      'لم يُنفّذ بعد',
    );
    // another operation desk does not see the shipment
    await ctx
      .api(fx.tokens.opsB)
      .post('/api/custody-requests', {
        shipmentId: first,
        amount: 100,
        reason: 'سبب',
      })
      .expect(404);
    const mine = await waiting(fx.tokens.opsA);
    expect(mine).toHaveLength(1);
    expect(mine[0].clearerPosition).toBeUndefined();
    const view = await ctx
      .api(fx.tokens.opsA)
      .get(`/api/custody-requests/shipment/${first}`)
      .expect(200);
    expect(view.body).toMatchObject({
      openCustodies: [],
      requests: [{ status: 'PENDING' }],
    });
    // the auditor is told
    const user = await ctx.prisma.user.findFirstOrThrow({
      where: { employee: { code: '9510' } },
    });
    expect(
      await ctx.prisma.inboxItem.count({
        where: { userId: user.id, kind: 'CUSTODY_REQUEST' },
      }),
    ).toBe(1);
  });

  it('a request still open asks to be confirmed before the client invoices, telling the auditor', async () => {
    const check = (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/shipment-accounts/${first}/precheck`)
        .expect(200)
    ).body;
    const open = check.problems.find(
      (p: { key: string }) => p.key === 'CUSTODY_REQUESTS',
    );
    expect(open).toMatchObject({
      level: 'WARN',
      confirm: 'confirmOpenRequests',
      ownerLabel: 'المراجع العام',
    });
    expect(open.lines[0]).toContain('بانتظار المراجع العام');
    const user = await ctx.prisma.user.findFirstOrThrow({
      where: { employee: { code: '9510' } },
    });
    expect(open.owners.map((o: { id: number }) => o.id)).toContain(user.id);
  });

  it('the auditor sees it with the clearer’s position; operation does not pay it', async () => {
    const [r] = await waiting(auditor);
    expect(r).toMatchObject({ canReview: true, openCustodies: [] });
    expect(r.clearerPosition).toBeDefined();
    await ctx
      .api(fx.tokens.opsA)
      .post(`/api/custody-requests/${r.id}/pay`, {
        version: r.version,
        amount: 1,
      })
      .expect(403);
    const counts = await ctx
      .api(auditor)
      .get('/api/finance/pending/counts')
      .expect(200);
    expect(counts.body.requests).toBe(1);
  });

  it('the auditor gives less by bank to the clearer’s account: he recorded and reviewed it, the accounts manager approves last', async () => {
    const [r] = await waiting(auditor);
    // the clearer's own account only
    const other = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/beneficiaries', {
        name: 'حساب آخر',
        kind: 'OTHER',
        bankName: 'CIB',
        accountNumber: 'EG950033',
      })
      .expect(201);
    await ctx
      .api(auditor)
      .post(`/api/custody-requests/${r.id}/pay`, {
        version: r.version,
        amount: 12000,
        sourceAccountId: bank,
        beneficiaryId: other.body.id,
      })
      .expect(400);
    const before = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id: bank },
    });
    const paid = await ctx
      .api(auditor)
      .post(`/api/custody-requests/${r.id}/pay`, {
        version: r.version,
        amount: 12000,
        sourceAccountId: bank,
        beneficiaryId: clearerAccount,
        note: 'خُفّضت الأرضيات',
      })
      .expect(201);
    expect(paid.body).toMatchObject({
      status: 'PAID',
      amount: '15000.00',
      approvedAmount: '12000.00',
    });
    const custody = await ctx.prisma.custody.findUniqueOrThrow({
      where: { id: paid.body.custody.id },
    });
    expect(custody).toMatchObject({
      holderType: 'CLEARER',
      shipmentId: first,
      sourceAccountId: bank,
      beneficiaryId: clearerAccount,
      approvalStatus: 'REVIEWED',
    });
    expect(Number(custody.amount)).toBe(12000);
    expect(custody.reviewedById).toBe(custody.createdById);
    const after = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id: bank },
    });
    expect(Number(before.balance) - Number(after.balance)).toBe(12000);
    // the accounts manager gives the final approval
    await ctx
      .api(manager)
      .post(`/api/finance/approvals/CUSTODY/${custody.id}/approve`, {
        version: custody.version,
      })
      .expect(201);
    expect(
      (
        await ctx.prisma.custody.findUniqueOrThrow({
          where: { id: custody.id },
        })
      ).approvalStatus,
    ).toBe('APPROVED');
    // operation is told, and sees the open custody on its shipment
    const ops = await ctx.prisma.user.findFirstOrThrow({
      where: { employeeId: fx.employees.opsA },
    });
    const told = await ctx.prisma.inboxItem.findFirstOrThrow({
      where: { userId: ops.id, kind: 'CUSTODY_REQUEST' },
    });
    expect(told.title).toContain(paid.body.custody.custodyNo);
    const view = await ctx
      .api(fx.tokens.opsA)
      .get(`/api/custody-requests/shipment/${first}`)
      .expect(200);
    expect(view.body.openCustodies).toEqual([
      expect.objectContaining({
        custodyNo: paid.body.custody.custodyNo,
        amount: '12000.00',
      }),
    ]);
  });

  it('sent to the treasury: the treasury pays it as the auditor set it, from the cash box', async () => {
    const res = await ask(second, 8000).expect(201);
    await ctx
      .api(auditor)
      .post(`/api/custody-requests/${res.body.id}/forward`, {
        version: res.body.version,
        amount: 7000,
        sourceAccountId: box,
      })
      .expect(201);
    const [r] = (await waiting(treasury)).filter((x) => x.id === res.body.id);
    expect(r).toMatchObject({
      status: 'APPROVED',
      approvedAmount: '7000.00',
      canPay: true,
    });
    const boxBefore = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id: box },
    });
    const paid = await ctx
      .api(treasury)
      .post(`/api/custody-requests/${r.id}/pay`, {
        version: r.version,
        amount: 9999,
      })
      .expect(201);
    const custody = await ctx.prisma.custody.findUniqueOrThrow({
      where: { id: paid.body.custody.id },
    });
    expect(Number(custody.amount)).toBe(7000);
    // paid by the treasury: it goes through the review as usual
    expect(custody.approvalStatus).toBe('PENDING');
    const boxAfter = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id: box },
    });
    expect(Number(boxBefore.balance) - Number(boxAfter.balance)).toBe(7000);
  });

  it('the CEO closes the direct way: a clearer custody then comes from a request only', async () => {
    const fourth = await shipment(4);
    const set = (on: boolean) =>
      ctx
        .api(ctx.ceoToken)
        .patch('/api/settings/company', { directClearerCustody: on })
        .expect(200);
    await set(false);
    try {
      const refused = await ctx
        .api(treasury)
        .post('/api/finance/custodies', {
          shipmentId: fourth,
          holderType: 'CLEARER',
          amount: 1000,
        })
        .expect(400);
      expect(refused.body.message).toContain('طلب عهدة');
      // asked for, the auditor still gives it
      const asked = await ask(fourth, 1200).expect(201);
      const paid = await ctx
        .api(auditor)
        .post(`/api/custody-requests/${asked.body.id}/pay`, {
          version: asked.body.version,
          amount: 1200,
          sourceAccountId: box,
        })
        .expect(201);
      expect(paid.body.status).toBe('PAID');
      const company = await ctx
        .api(fx.tokens.opsA)
        .get('/api/settings/company')
        .expect(200);
      expect(company.body.directClearerCustody).toBe(false);
    } finally {
      await set(true);
    }
  });

  it('refused with a reason, or withdrawn by who asked before anyone acted', async () => {
    const third = await shipment(3);
    const res = await ask(third, 500).expect(201);
    await ctx
      .api(auditor)
      .post(`/api/custody-requests/${res.body.id}/reject`, {
        version: res.body.version,
        reason: 'x',
      })
      .expect(400);
    const rejected = await ctx
      .api(auditor)
      .post(`/api/custody-requests/${res.body.id}/reject`, {
        version: res.body.version,
        reason: 'المبلغ غير مبرر',
      })
      .expect(201);
    expect(rejected.body).toMatchObject({
      status: 'REJECTED',
      rejectionReason: 'المبلغ غير مبرر',
    });
    const again = await ask(third, 400).expect(201);
    const cancelled = await ctx
      .api(fx.tokens.opsA)
      .post(`/api/custody-requests/${again.body.id}/cancel`, {
        version: again.body.version,
      })
      .expect(201);
    expect(cancelled.body.status).toBe('CANCELLED');
    expect(await waiting(auditor)).toHaveLength(0);
  });

  it("the asker sees all of theirs, and each department's sidebar its own numbers", async () => {
    const mine = (
      await ctx
        .api(fx.tokens.opsA)
        .get('/api/custody-requests/mine')
        .expect(200)
    ).body as { status: string; canCancel: boolean }[];
    expect(mine.map((r) => r.status)).toEqual(
      expect.arrayContaining(['REJECTED', 'CANCELLED']),
    );
    expect(mine.every((r) => r.canCancel === (r.status === 'PENDING'))).toBe(
      true,
    );
    // only who asks has the page
    await ctx.api(auditor).get('/api/custody-requests/mine').expect(403);

    const counts = async (token: string) =>
      (await ctx.api(token).get('/api/dashboard/nav-counts').expect(200))
        .body as Record<string, number>;
    const ops = await counts(fx.tokens.opsA);
    expect(Object.keys(ops).sort()).toEqual([
      'acidsDue',
      'custodyRequests',
      'missingDocs',
      'myShipments',
      'nafezaLate',
    ]);
    expect(ops.myShipments).toBeGreaterThan(0);
    const scan = await counts(fx.tokens.scan);
    expect(Object.keys(scan).sort()).toEqual(['missingDocs']);
    const nafeza = await counts(fx.tokens.nafeza);
    expect(Object.keys(nafeza).sort()).toEqual([
      'acidsDue',
      'missingDocs',
      'nafezaLate',
    ]);
  });
});
