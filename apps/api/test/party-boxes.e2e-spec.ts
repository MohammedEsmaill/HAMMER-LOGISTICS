import { closeTestContext, createTestContext, TestContext } from './helpers';

/** A sister company's own cash boxes: apart from ours, matched with ours when money moves between us. */
describe("A sister company's boxes (e2e)", () => {
  let ctx: TestContext;
  let accountant: string;
  let auditor: string;
  let manager: string;
  let bank: number;
  let party: number;
  let owner: number;
  let egpBox: number;

  const balanceOf = async (id: number) =>
    Number(
      (await ctx.prisma.moneyAccount.findUniqueOrThrow({ where: { id } }))
        .balance,
    );
  const boxBalance = async (id: number) =>
    Number(
      (await ctx.prisma.partyBox.findUniqueOrThrow({ where: { id } })).balance,
    );
  const debt = async () => {
    const list = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/parties')
      .expect(200);
    const p = list.body.find((x: { id: number }) => x.id === party);
    return Number(
      p.balances.find((b: { currency: string }) => b.currency === 'EGP')
        ?.balance ?? 0,
    );
  };

  beforeAll(async () => {
    ctx = await createTestContext();
    accountant = (await ctx.userWithRole('9410', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    auditor = (await ctx.userWithRole('9411', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    manager = (await ctx.userWithRole('9412', 'ACCOUNTS_MANAGER', 'ACCOUNTS'))
      .token;
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك الخزن الشقيقة',
          bankName: 'QNB',
          accountNumber: 'EG9400',
          currency: 'EGP',
          openingBalance: 50000,
        })
        .expect(201)
    ).body.id;
    party = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/parties', {
          name: 'شركة شقيقة بخزن',
          kind: 'SISTER_COMPANY',
        })
        .expect(201)
    ).body.id;
    owner = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/parties', { name: 'مالك بلا خزن', kind: 'OWNER' })
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('opens a box per currency, for a sister company only', async () => {
    const box = await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/parties/${party}/boxes`, {
        currency: 'EGP',
        openingBalance: 10000,
      })
      .expect(201);
    egpBox = box.body.id;
    expect(Number(box.body.balance)).toBe(10000);
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/parties/${party}/boxes`, { currency: 'EGP' })
      .expect(409);
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/parties/${party}/boxes`, {
        currency: 'USD',
        openingBalance: 300,
      })
      .expect(201);
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/parties/${owner}/boxes`, { currency: 'EGP' })
      .expect(400);
    // only whoever sets the parties up opens them
    await ctx
      .api(accountant)
      .post(`/api/finance/parties/${party}/boxes`, { currency: 'EGP' })
      .expect(403);
    const list = await ctx
      .api(accountant)
      .get(`/api/finance/parties/${party}/boxes`)
      .expect(200);
    expect(list.body.map((b: { currency: string }) => b.currency)).toEqual([
      'EGP',
      'USD',
    ]);
  });

  it('money in or out of the box alone: not ours, not its balance with us, approved like ours', async () => {
    const ours = await balanceOf(bank);
    const before = await debt();
    const out = await ctx
      .api(accountant)
      .post('/api/finance/party-box-entries', {
        boxId: egpBox,
        direction: 'OUT',
        amount: 2000,
        description: 'إيجار مخزن',
      })
      .expect(201);
    expect(await boxBalance(egpBox)).toBe(8000);
    expect(await balanceOf(bank)).toBe(ours);
    expect(await debt()).toBe(before);
    // never below what the box holds
    const short = await ctx
      .api(accountant)
      .post('/api/finance/party-box-entries', {
        boxId: egpBox,
        direction: 'OUT',
        amount: 9000,
        description: 'أكثر من الرصيد',
      })
      .expect(400);
    expect(short.body.message).toContain('غير كافٍ');
    // in the approvals, through the two levels
    const waiting = await ctx
      .api(auditor)
      .get('/api/finance/approvals?status=PENDING&type=PARTY_BOX')
      .expect(200);
    expect(waiting.body.items.map((i: { id: number }) => i.id)).toContain(
      out.body.id,
    );
    await ctx
      .api(auditor)
      .post(`/api/finance/approvals/PARTY_BOX/${out.body.id}/review`, {
        version: out.body.version,
      })
      .expect(201);
    const reviewed = await ctx
      .api(auditor)
      .get(`/api/finance/party-box-entries/${out.body.id}`)
      .expect(200);
    await ctx
      .api(manager)
      .post(`/api/finance/approvals/PARTY_BOX/${out.body.id}/approve`, {
        version: reviewed.body.version,
      })
      .expect(201);
    const approved = await ctx
      .api(auditor)
      .get(`/api/finance/party-box-entries/${out.body.id}`)
      .expect(200);
    expect(approved.body.approvalStatus).toBe('APPROVED');
  });

  it('money between us and the company: our account and its box move together, and its balance with us', async () => {
    const ours = await balanceOf(bank);
    const before = await debt();
    // we pay it into its box
    const paid = await ctx
      .api(accountant)
      .post('/api/finance/party-movements', {
        partyId: party,
        kind: 'PAYMENT',
        accountId: bank,
        amount: 5000,
        paymentMethod: 'TRANSFER',
        boxId: egpBox,
      })
      .expect(201);
    expect(paid.body.box).toMatchObject({ id: egpBox, currency: 'EGP' });
    expect(await balanceOf(bank)).toBe(ours - 5000);
    expect(await boxBalance(egpBox)).toBe(13000);
    expect(await debt()).toBe(before + 5000);
    // it funds us from its box
    await ctx
      .api(accountant)
      .post('/api/finance/party-movements', {
        partyId: party,
        kind: 'FUNDING',
        accountId: bank,
        amount: 500,
        boxId: egpBox,
      })
      .expect(201);
    expect(await boxBalance(egpBox)).toBe(12500);
    expect(await debt()).toBe(before + 4500);
    // an edit moves both sides again
    await ctx
      .api(accountant)
      .patch(`/api/finance/party-movements/${paid.body.id}`, {
        version: paid.body.version,
        amount: 6000,
      })
      .expect(200);
    expect(await balanceOf(bank)).toBe(ours - 6000 + 500);
    expect(await boxBalance(egpBox)).toBe(13500);
    // another party's box, a box in another currency, or a shared debt: refused
    const usd = (
      await ctx.prisma.partyBox.findFirstOrThrow({
        where: { partyId: party, currency: 'USD' },
      })
    ).id;
    await ctx
      .api(accountant)
      .post('/api/finance/party-movements', {
        partyId: party,
        kind: 'PAYMENT',
        accountId: bank,
        amount: 10,
        paymentMethod: 'TRANSFER',
        boxId: usd,
      })
      .expect(400);
    await ctx
      .api(accountant)
      .post('/api/finance/party-movements', {
        partyId: owner,
        kind: 'PAYMENT',
        accountId: bank,
        amount: 10,
        paymentMethod: 'TRANSFER',
        boxId: egpBox,
      })
      .expect(400);
    await ctx
      .api(accountant)
      .post('/api/finance/party-movements', {
        partyId: party,
        kind: 'SHARED_DEBT',
        accountId: bank,
        amount: 10,
        paymentMethod: 'TRANSFER',
        payee: 'مورد',
        boxId: egpBox,
      })
      .expect(400);
  });

  it("the box's statement: its opening, each line with the running balance, and its totals", async () => {
    const st = await ctx
      .api(accountant)
      .get(`/api/finance/party-boxes/${egpBox}/lines`)
      .expect(200);
    expect(st.body.opening).toBe('10000.00');
    expect(st.body.closing).toBe('13500.00');
    expect(st.body.box).toMatchObject({ currency: 'EGP', balance: '13500.00' });
    const last = st.body.lines[st.body.lines.length - 1];
    expect(last.balance).toBe('13500.00');
    // the opening stays as it was once the box has moved
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/party-boxes/${egpBox}`, { openingBalance: 1 })
      .expect(400);
  });
});
