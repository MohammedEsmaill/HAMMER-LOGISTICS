import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * عائد دائن: a bank's interest is the owners'. It comes in on the bank and is sent to an
 * owner's bank account, never more than came in; it is no revenue, and the owner's
 * statement shows it without touching his balance.
 */
describe('Credit interest (e2e)', () => {
  let ctx: TestContext;
  let accountant: string;
  let auditor: string;
  let bank: number;
  let owner: number;
  let ownerAccount: number;
  let sister: number;

  const balance = async (id: number) =>
    Number(
      (await ctx.prisma.moneyAccount.findUniqueOrThrow({ where: { id } }))
        .balance,
    );
  const interest = (
    direction: 'IN' | 'OUT',
    amount: number,
    beneficiaryId?: number,
  ) =>
    ctx.api(accountant).post('/api/finance/other-movements', {
      accountId: bank,
      kind: 'INTEREST',
      direction,
      amount,
      beneficiaryId,
    });

  beforeAll(async () => {
    ctx = await createTestContext();
    accountant = (await ctx.userWithRole('6511', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    auditor = (await ctx.userWithRole('6512', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك العائد 65',
          bankName: 'بنك 65',
          accountNumber: '6500000001',
          currency: 'EGP',
          openingBalance: 10000,
        })
        .expect(201)
    ).body.id;
    owner = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/parties', { name: 'مالك 65', kind: 'OWNER' })
        .expect(201)
    ).body.id;
    sister = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/parties', {
          name: 'شركة شقيقة 65',
          kind: 'SISTER_COMPANY',
        })
        .expect(201)
    ).body.id;
    ownerAccount = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/beneficiaries', {
          name: 'حساب المالك 65',
          kind: 'PARTY',
          partyId: owner,
          currency: 'EGP',
          bankName: 'QNB',
          accountNumber: 'EG650000002',
        })
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('comes in on the bank, with no reason asked, and is no revenue', async () => {
    const start = await balance(bank);
    const res = await interest('IN', 300).expect(201);
    expect(res.body.reason).toBe('عائد دائن');
    expect(await balance(bank)).toBe(start + 300);
    const gl = await ctx.prisma.$queryRaw<
      { k: string; d: string; c: string }[]
    >`
      SELECT account_key AS k, sum(debit)::text AS d, sum(credit)::text AS c
        FROM gl_lines_v WHERE source_type = 'OTHER' AND source_id = ${res.body.id}
       GROUP BY 1 ORDER BY 1`;
    expect(gl.map((r) => [r.k, Number(r.d), Number(r.c)])).toEqual([
      [`MA:${bank}`, 300, 0],
      ['OWNER_INTEREST', 0, 300],
    ]);
    const journal = await ctx.prisma.$queryRaw<{ ref: string }[]>`
      SELECT ref FROM journal_v WHERE type = 'OTHER' AND id = ${res.body.id}`;
    expect(journal[0].ref).toBe(`IR-${res.body.id}`);
  });

  it("goes to an owner's account only, never past what came in", async () => {
    // no account, a sister company's account: refused
    await interest('OUT', 100).expect(400);
    const sisterAccount = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/beneficiaries', {
          name: 'حساب الشقيقة 65',
          kind: 'PARTY',
          partyId: sister,
          currency: 'EGP',
          bankName: 'CIB',
          accountNumber: 'EG650000003',
        })
        .expect(201)
    ).body.id;
    const notOwner = await interest('OUT', 100, sisterAccount).expect(400);
    expect(notOwner.body.message).toContain('الملاك');
    const tooMuch = await interest('OUT', 301, ownerAccount).expect(400);
    expect(tooMuch.body.message).toContain('300.00');
    const start = await balance(bank);
    const out = await interest('OUT', 250, ownerAccount).expect(201);
    expect(await balance(bank)).toBe(start - 250);
    // only 50 left now
    await interest('OUT', 60, ownerAccount).expect(400);
    // an edit counts without itself
    await ctx
      .api(accountant)
      .patch(`/api/finance/other-movements/${out.body.id}`, {
        version: out.body.version,
        amount: 300,
      })
      .expect(200);
    const listed = (
      await ctx
        .api(auditor)
        .get('/api/finance/approvals')
        .query({ pageSize: 200 })
        .expect(200)
    ).body.items.find(
      (i: { type: string; id: number }) =>
        i.type === 'OTHER' && i.id === out.body.id,
    );
    expect(listed.typeLabel).toBe('عائد دائن');
  });

  it("shows on the owner's statement without touching his balance", async () => {
    const st = (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/parties/${owner}/statement`)
        .expect(200)
    ).body;
    const line = st.lines.find((l: { kind: string }) => l.kind === 'INTEREST');
    expect(line).toMatchObject({
      source: 'OTHER',
      amount: '300',
      balance: '0.00',
    });
    expect(
      st.closing.every((b: { balance: string }) => Number(b.balance) === 0),
    ).toBe(true);
  });
});
