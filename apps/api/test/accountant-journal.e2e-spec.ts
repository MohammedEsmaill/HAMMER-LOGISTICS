import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext, PURPOSE } from './helpers';

/** A valid ISO 6346 number for an owner code + 6 digits. */
function containerNo(prefix: string): string {
  const values: Record<string, number> = {};
  let n = 10;
  for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    if (n % 11 === 0) n++;
    values[l] = n++;
  }
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += (values[prefix[i]] ?? Number(prefix[i])) * 2 ** i;
  return `${prefix}${(sum % 11) % 10}`;
}

describe("The accountant's journal (e2e)", () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: string;
  let bank: number;
  let shipmentId: number;
  let partyA: number;
  let partyB: number;
  let transferId: number;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '9', '73');
    accountant = (await ctx.userWithRole('7310', 'ACCOUNTANT', 'ACCOUNTS')).token;
    bank = (
      await ctx.api(ctx.ceoToken).post('/api/finance/accounts', { name: 'بنك المحاسب', bankName: 'QNB', accountNumber: 'EG7300', currency: 'EGP', openingBalance: 100000 }).expect(201)
    ).body.id;
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post('/api/shipments', fx.seaImport({ containers: [{ containerNo: containerNo('MSKU730001'), type: 'HQ40', weight: 1000 }] }))
        .expect(201)
    ).body.id;
    partyA = (await ctx.api(ctx.ceoToken).post('/api/finance/parties', { name: 'شركة شقيقة للمحاسب', kind: 'SISTER_COMPANY' }).expect(201)).body.id;
    partyB = (await ctx.api(ctx.ceoToken).post('/api/finance/parties', { name: 'مالك للمحاسب', kind: 'OWNER' }).expect(201)).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('transfers to a shipping line: a custody with its purpose, the agency added on the spot by its name only', async () => {
    const agency = await ctx.api(accountant).post('/api/finance/beneficiaries', { name: 'MSC Egypt', kind: 'SHIPPING_AGENCY' }).expect(201);
    expect(agency.body).toMatchObject({ name: 'MSC EGYPT', bankName: null, accountNumber: null });
    // any other account still needs its bank and number
    await ctx.api(accountant).post('/api/finance/beneficiaries', { name: 'بلا بنك', kind: 'OTHER' }).expect(400);
    const body = {
      shipmentId,
      holderType: 'BANK_TRANSFER',
      bankAccountId: bank,
      beneficiaryId: agency.body.id,
      paymentMethod: 'TRANSFER',
      receiptNo: '5521-26',
      amount: 18500,
    };
    // the old purposes are no longer offered
    await ctx.api(accountant).post('/api/finance/custodies', { ...body, purposeId: PURPOSE.CLEARANCE }).expect(400);
    await ctx.api(accountant).post('/api/finance/custodies', { ...body, purposeId: PURPOSE.STORAGE }).expect(400);
    // a bank transfer only, never a cheque
    const cheque = await ctx
      .api(accountant)
      .post('/api/finance/custodies', { ...body, purposeId: PURPOSE.FINE, paymentMethod: 'CHEQUE', transferRef: '7788' })
      .expect(400);
    expect(cheque.body.message).toContain('بشيك');
    const res = await ctx.api(accountant).post('/api/finance/custodies', { ...body, purposeId: PURPOSE.DO_AMENDMENT }).expect(201);
    // closed on its receipt: nothing to settle
    expect(res.body).toMatchObject({ holderType: 'BANK_TRANSFER', purposeId: PURPOSE.DO_AMENDMENT, status: 'SETTLED', transferRef: null });
    transferId = res.body.id;
  });

  it("a shipping line's bank charges: on the client with the receipt, or the company's general bank charges", async () => {
    const agency = await ctx.api(accountant).post('/api/finance/beneficiaries', { name: 'Hapag Lloyd', kind: 'SHIPPING_AGENCY' }).expect(201);
    const body = {
      shipmentId,
      holderType: 'BANK_TRANSFER',
      bankAccountId: bank,
      beneficiaryId: agency.body.id,
      paymentMethod: 'TRANSFER',
      purposeId: PURPOSE.DO_AMENDMENT,
      amount: 2000,
      bankCharges: 30,
    };
    const item = async (id: number) =>
      ctx.prisma.custodyItem.findFirstOrThrow({ where: { custodyId: id } });
    const gl = async (id: number) =>
      ctx.prisma.$queryRaw<{ account_key: string; debit: string }[]>`
        SELECT "account_key", "debit"::text FROM "gl_lines_v"
         WHERE "source_type" = 'CUSTODY' AND "source_id" = ${id} AND "debit" > 0 ORDER BY 1`;
    // the default: on the client, on the receipt's line
    const onClient = await ctx.api(accountant).post('/api/finance/custodies', { ...body, receiptNo: '7701-26' }).expect(201);
    expect(onClient.body.chargesOnClient).toBe(true);
    expect(Number((await item(onClient.body.id)).amount)).toBe(2030);
    expect(await gl(onClient.body.id)).toEqual([{ account_key: 'REIMBURSABLE', debit: '2030.00' }]);
    // the company's: the receipt without them, a bank charge in the ledger
    const company = await ctx
      .api(accountant)
      .post('/api/finance/custodies', { ...body, receiptNo: '7702-26', chargesOnClient: false })
      .expect(201);
    expect(company.body.chargesOnClient).toBe(false);
    expect(Number((await item(company.body.id)).amount)).toBe(2000);
    expect(await gl(company.body.id)).toEqual([
      { account_key: 'BANK_CHARGES', debit: '30.00' },
      { account_key: 'REIMBURSABLE', debit: '2000.00' },
    ]);
    // and in the general expenses report, under «المصاريف البنكية»
    const today = new Date().toISOString().slice(0, 10);
    const report = await ctx.api(ctx.ceoToken).get(`/api/finance/journal/reports/expenses?from=${today}&to=${today}`).expect(200);
    const refs = report.body.bankCharges.lines.map((l: { ref: string }) => l.ref);
    expect(refs).toContain(company.body.custodyNo);
    expect(refs).not.toContain(onClient.body.custodyNo);
    // the shipment's statement line: the receipt with the charges, the charges named apart
    const account = await ctx.api(ctx.ceoToken).get(`/api/finance/shipment-accounts/${shipmentId}`).expect(200);
    const lineOf = (no: string) =>
      account.body.draft.EGP.lines.find((l: { description: string }) => l.description.includes(no));
    expect(lineOf('7701-26')).toMatchObject({ amount: '2030', charges: '30' });
    expect(lineOf('7702-26').charges).toBeUndefined();
    // the journal: what left the bank, and whose the charges are
    const journal = await ctx.api(ctx.ceoToken).get('/api/finance/journal?types=CUSTODY&pageSize=100').expect(200);
    const rowOf = (id: number) => journal.body.items.find((r: { id: number }) => r.id === id);
    expect(rowOf(onClient.body.id)).toMatchObject({ amount: '2030.00', bankCharges: '30.00', chargesOnClient: true });
    expect(rowOf(company.body.id)).toMatchObject({ amount: '2030.00', bankCharges: '30.00', chargesOnClient: false });
    // the bank's movements: the charges on a line of their own, with whose they are
    const moves = await ctx.api(ctx.ceoToken).get(`/api/finance/accounts/${bank}/movements?pageSize=100`).expect(200);
    const charge = moves.body.items.find(
      (m: { custody: { id: number } | null; chargeOfId: string | null }) => m.custody?.id === company.body.id && m.chargeOfId,
    );
    expect(charge).toMatchObject({ amount: '30', custody: { chargesOnClient: false } });
    // turned back to the client by an edit: on the receipt again, out of the bank charges
    await ctx
      .api(accountant)
      .patch(`/api/finance/custodies/${company.body.id}`, { version: company.body.version, chargesOnClient: true })
      .expect(200);
    expect(Number((await item(company.body.id)).amount)).toBe(2030);
    expect(await gl(company.body.id)).toEqual([{ account_key: 'REIMBURSABLE', debit: '2030.00' }]);
  });

  it('the recorder edits the transfer until it is reviewed; the treasury manager does not settle an agent\'s custody', async () => {
    const treasury = (await ctx.userWithRole('7312', 'TREASURY_MANAGER', 'ACCOUNTS')).token;
    const version = async (id: number) => (await ctx.api(treasury).get(`/api/finance/custodies/${id}`).expect(200)).body.version;
    const auditor = (await ctx.userWithRole('7314', 'GENERAL_AUDITOR', 'ACCOUNTS')).token;
    // a day later, still unreviewed: its recorder edits it
    await ctx.prisma.custody.update({ where: { id: transferId! }, data: { createdAt: new Date(Date.now() - 2 * 86400000) } });
    await ctx.api(accountant).patch(`/api/finance/custodies/${transferId}`, { version: await version(transferId), receiptNo: '5522-26' }).expect(200);
    await ctx.api(auditor).post(`/api/finance/approvals/CUSTODY/${transferId}/review`, { version: await version(transferId) }).expect(201);
    const locked = await ctx.api(accountant).patch(`/api/finance/custodies/${transferId}`, { version: await version(transferId), amount: 18000 }).expect(403);
    expect(locked.body.message).toContain('فك الاعتماد');
    // an agent's custody stays the accountant's to settle
    const agent = await ctx.userWithRole('7313', 'AGENT', 'AGENTS');
    const cash = await ctx.prisma.moneyAccount.findFirstOrThrow({ where: { type: 'CASH', currency: 'EGP' } });
    await ctx.api(treasury).post('/api/finance/other-movements', { accountId: cash.id, kind: 'FUNDING', amount: 1000, reason: 'تمويل' }).expect(201);
    const custody = await ctx
      .api(treasury)
      .post('/api/finance/custodies', { shipmentId, holderType: 'AGENT', agentEmployeeId: agent.employeeId, purposeId: PURPOSE.GUARD, amount: 500 })
      .expect(201);
    await ctx
      .api(treasury)
      .post(`/api/finance/custodies/${custody.body.id}/settlement`, {
        version: await version(custody.body.id),
        items: [{ expenseType: 'رسوم صرف', amount: 500, receiptNo: '9202' }],
      })
      .expect(403);
  });

  it("adds a clearer's account from the clearers screen only, and a party's from the internal accounts", async () => {
    const clearer = await ctx
      .api(accountant)
      .post('/api/finance/beneficiaries', { name: 'حساب المستخلص', kind: 'CLEARER', clearerId: fx.ids.clearer, bankName: 'NBE', accountNumber: 'EG110022' })
      .expect(403);
    expect(clearer.body.message).toContain('المستخلصون');
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/beneficiaries', { name: 'حساب المستخلص', kind: 'CLEARER', clearerId: fx.ids.clearer, bankName: 'NBE', accountNumber: 'EG110022' })
      .expect(201);
    await ctx
      .api(accountant)
      .post('/api/finance/beneficiaries', { name: 'حساب الشركة', kind: 'PARTY', partyId: partyA, currency: 'EGP', bankName: 'CIB', accountNumber: 'EG220033' })
      .expect(403);
    const own = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/beneficiaries', { name: 'حساب الشركة', kind: 'PARTY', partyId: partyA, currency: 'EGP', bankName: 'CIB', accountNumber: 'EG220033' })
      .expect(201);
    const list = await ctx.api(accountant).get(`/api/finance/beneficiaries?partyId=${partyA}`).expect(200);
    expect(list.body.map((b: { id: number }) => b.id)).toEqual([own.body.id]);
  });

  it("pays a party into its own account, never another party's", async () => {
    const [account] = (await ctx.api(accountant).get(`/api/finance/beneficiaries?partyId=${partyA}`).expect(200)).body;
    const body = { kind: 'PAYMENT', accountId: bank, amount: 5000, paymentMethod: 'TRANSFER', reference: 'FT2633200018', beneficiaryId: account.id };
    await ctx.api(accountant).post('/api/finance/party-movements', { ...body, partyId: partyB }).expect(400);
    const res = await ctx.api(accountant).post('/api/finance/party-movements', { ...body, partyId: partyA }).expect(201);
    const doc = await ctx.api(accountant).get(`/api/finance/party-movements/${res.body.id}`).expect(200);
    expect(doc.body.beneficiary).toMatchObject({ id: account.id, bankName: 'CIB' });
    // funding has no party account
    await ctx.api(accountant).post('/api/finance/party-movements', { ...body, kind: 'FUNDING', partyId: partyA }).expect(400);
  });
});
