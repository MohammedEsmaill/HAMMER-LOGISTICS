import { CLEARER_PRICES, shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * A shipment's visa receipt paid from another clearer's own debit card (the company's
 * card not at hand): no money of ours moves; the client bears it; it comes off what the
 * card's owner holds of ours, or is added to what we owe him.
 */
describe('Visa receipts from a clearer’s debit card (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let treasury: string;
  let accountant: string;
  let shipmentId: number;
  let floors: number;
  let cash: number;
  let permit: number;
  let permitDebit: number;
  let plain: number;
  let plainDebit: number;
  let receipt: { id: number; version: number };

  const position = async (clearerId: number) =>
    (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/ledgers/clearers/${clearerId}`)
        .expect(200)
    ).body;
  const gl = (id: number) =>
    ctx.prisma.$queryRaw<
      { account_key: string; clearer_id: number | null; d: string; c: string }[]
    >`
      SELECT "account_key", "clearer_id", "debit"::text AS d, "credit"::text AS c FROM "gl_lines_v"
       WHERE "source_type" = 'CARD' AND "source_id" = ${id} ORDER BY 1`;
  const newClearer = async (name: string, n: string) =>
    (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/clearers', {
          fullName: name,
          phone: `0100000${n}`,
          nationalId: `2900101000${n}`,
          ...CLEARER_PRICES,
        })
        .expect(201)
    ).body.id as number;
  const debitOf = async (clearerId: number, last4: string) =>
    (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/beneficiaries', {
          name: `ديبت ${last4}`,
          kind: 'CLEARER',
          clearerId,
          bankName: 'NBE',
          accountNumber: last4,
          debitCard: true,
        })
        .expect(201)
    ).body.id as number;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '32', '32');
    treasury = (await ctx.userWithRole('3205', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    accountant = (await ctx.userWithRole('3206', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    cash = (
      await ctx.prisma.moneyAccount.findFirstOrThrow({
        where: { type: 'CASH', currency: 'EGP' },
      })
    ).id;
    await ctx
      .api(treasury)
      .post('/api/finance/other-movements', {
        accountId: cash,
        kind: 'FUNDING',
        amount: 20000,
        reason: 'تمويل 32',
      })
      .expect(201);
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '3200000000000000001',
            mblNumber: 'DC32MBL1',
          }),
        )
        .expect(201)
    ).body.id;
    floors = (
      await ctx.prisma.expenseType.findFirstOrThrow({
        where: { name: 'أرضيات', scope: 'SHIPMENT' },
      })
    ).id;
    // the permit-copy clearer, holding a custody of ours; an ordinary one, holding none
    permit = await newClearer('مستخلص السماح 32', '3201');
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/clearers/${permit}`, { permitCopiesOnly: true })
      .expect(200);
    await ctx
      .api(treasury)
      .post('/api/finance/clearer-fees/payments', {
        kind: 'CUSTODY',
        clearerId: permit,
        amount: 5000,
        accountId: cash,
      })
      .expect(201);
    permitDebit = await debitOf(permit, '5521');
    plain = await newClearer('مستخلص عادي 32', '3202');
    plainDebit = await debitOf(plain, '1108');
  });
  afterAll(() => closeTestContext(ctx));

  it('lists the clearers’ debit cards with what each holds of ours', async () => {
    const cards = (
      await ctx
        .api(accountant)
        .get('/api/finance/card-payments/debit-cards')
        .expect(200)
    ).body as { id: number; position: { net: string } }[];
    expect(cards.find((c) => c.id === permitDebit)?.position.net).toBe(
      '5000.00',
    );
    expect(cards.find((c) => c.id === plainDebit)?.position.net).toBe('0.00');
  });

  it('one card only, a debit card of a clearer only', async () => {
    const body = { shipmentId, expenseTypeId: floors, amount: 10 };
    await ctx
      .api(accountant)
      .post('/api/finance/card-payments', body)
      .expect(400);
    const bankBeneficiary = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/beneficiaries', {
        name: 'حساب بنكي 32',
        kind: 'CLEARER',
        clearerId: plain,
        bankName: 'NBE',
        accountNumber: 'EG3299',
      })
      .expect(201);
    await ctx
      .api(accountant)
      .post('/api/finance/card-payments', {
        ...body,
        debitCardId: bankBeneficiary.body.id,
      })
      .expect(400);
  });

  it('paid from the permit clearer’s debit card: off his custody, nothing of ours moves', async () => {
    const before = await ctx.prisma.moneyMovement.count();
    const res = await ctx
      .api(accountant)
      .post('/api/finance/card-payments', {
        debitCardId: permitDebit,
        shipmentId,
        expenseTypeId: floors,
        amount: 1450,
        reference: 'R-3201',
      })
      .expect(201);
    receipt = res.body;
    expect(res.body).toMatchObject({
      account: null,
      debitCard: { id: permitDebit, clearer: { id: permit } },
      // the shipment's clearer paid it
      clearer: { id: fx.ids.clearer },
    });
    expect(await ctx.prisma.moneyMovement.count()).toBe(before);
    // the client bears it; owed to the card's owner
    expect(await gl(receipt.id)).toEqual([
      {
        account_key: 'CLEARER_PAYABLE',
        clearer_id: permit,
        d: '0',
        c: '1450.00',
      },
      {
        account_key: 'REIMBURSABLE',
        clearer_id: permit,
        d: '1450.00',
        c: '0',
      },
    ]);
    const st = await position(permit);
    expect(st.position.net).toBe('3550');
    const line = st.lines.find(
      (l: { kind: string }) => l.kind === 'DEBIT_CARD',
    );
    expect(line).toMatchObject({ credit: '1450', reference: 'R-3201' });
    expect(line.detail).toContain('دفعه مستخلص الشحنة');
    // the shipment's clearer: his own position untouched
    expect((await position(fx.ids.clearer)).position.balance).toBe('0');
  });

  it('from a clearer holding nothing of ours: added to his dues', async () => {
    const res = await ctx
      .api(accountant)
      .post('/api/finance/card-payments', {
        debitCardId: plainDebit,
        shipmentId,
        expenseTypeId: floors,
        amount: 300,
        commission: 5,
        reference: 'R-3202',
      })
      .expect(201);
    const st = await position(plain);
    expect(st.position.balance).toBe('305');
    expect(st.position.net).toBe('-305');
    // moved to the other debit card: off this one, on that one
    await ctx
      .api(accountant)
      .patch(`/api/finance/card-payments/${res.body.id}`, {
        version: res.body.version,
        debitCardId: permitDebit,
      })
      .expect(200);
    expect((await position(plain)).position.balance).toBe('0');
    expect((await position(permit)).position.net).toBe('3245');
  });

  it('moved to the company’s card: the card pays, the owner gets it back', async () => {
    const card = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'فيزا 32',
          bankName: 'QNB',
          accountNumber: '3232',
          currency: 'EGP',
          openingBalance: 2000,
          card: true,
          holderClearerId: fx.ids.clearer,
        })
        .expect(201)
    ).body.id;
    const fresh = await ctx.prisma.cardPayment.findUniqueOrThrow({
      where: { id: receipt.id },
    });
    await ctx
      .api(accountant)
      .patch(`/api/finance/card-payments/${receipt.id}`, {
        version: fresh.version,
        accountId: card,
      })
      .expect(200);
    expect(
      Number(
        (
          await ctx.prisma.moneyAccount.findUniqueOrThrow({
            where: { id: card },
          })
        ).balance,
      ),
    ).toBe(550);
    expect((await position(permit)).position.net).toBe('4695');
    const keys = (await gl(receipt.id)).map((l) => l.account_key);
    expect(keys).toEqual([`MA:${card}`, 'REIMBURSABLE']);
  });

  it('cancelled: the owner’s position comes back', async () => {
    const other = await ctx.prisma.cardPayment.findFirstOrThrow({
      where: { debitCardId: permitDebit },
    });
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/cancellations/CARD/${other.id}`, {
        reason: 'سُجّل خطأ',
        version: other.version,
      })
      .expect(201);
    expect((await position(permit)).position.net).toBe('5000');
  });
});
