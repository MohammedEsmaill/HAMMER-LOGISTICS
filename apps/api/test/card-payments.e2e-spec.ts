import request from 'supertest';
import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('The visa card (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let treasury: string;
  let accountant: string;
  let card: number;
  let bank: number;
  let shipmentId: number;
  let floors: number;

  const balance = async (id: number) =>
    (
      await ctx.prisma.moneyAccount.findUniqueOrThrow({ where: { id } })
    ).balance.toString();

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '81', '81');
    treasury = (await ctx.userWithRole('8105', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    accountant = (await ctx.userWithRole('8106', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك الفيزا',
          bankName: 'QNB',
          accountNumber: 'EG8101',
          currency: 'EGP',
          openingBalance: 50000,
        })
        .expect(201)
    ).body.id;
    const res = await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          referenceNumber: '8100000000000000001',
          mblNumber: 'VC81MBL1',
        }),
      )
      .expect(201);
    shipmentId = res.body.id;
    floors = (
      await ctx.prisma.expenseType.findFirstOrThrow({
        where: { name: 'أرضيات', scope: 'SHIPMENT' },
      })
    ).id;
  });

  afterAll(() => closeTestContext(ctx));

  it('opens a card (EGP, company) with its opening balance; a transfer funds it', async () => {
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/accounts', {
        name: 'فيزا دولار',
        bankName: 'QNB',
        accountNumber: '4455',
        currency: 'USD',
        openingBalance: 0,
        card: true,
      })
      .expect(400);
    const res = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/accounts', {
        name: 'فيزا المستخلصين',
        bankName: 'QNB',
        accountNumber: '4455',
        currency: 'EGP',
        openingBalance: 1000,
        card: true,
      })
      .expect(201);
    card = res.body.id;
    expect(res.body.type).toBe('CARD');
    await ctx
      .api(accountant)
      .post('/api/finance/transfers', {
        fromAccountId: bank,
        toAccountId: card,
        amount: 9000,
        paymentMethod: 'TRANSFER',
        chequeNo: 'FT8101',
      })
      .expect(201);
    expect(await balance(card)).toBe('10000');
  });

  it('pays shipment receipts and general expenses only: an advance may not use it', async () => {
    const employee = await ctx.prisma.employee.create({
      data: {
        code: '8119',
        fullName: 'موظف الكارت',
        nationalId: '29001010081190',
        phone: '01000081190',
        department: 'ACCOUNTS',
        jobTitle: 'Accountant',
        hireDate: new Date('2024-01-01'),
        basicSalary: 5000,
      },
    });
    const refused = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/advances', {
        employeeId: employee.id,
        amount: 10,
        accountId: card,
        paymentMethod: 'TRANSFER',
      })
      .expect(400);
    expect(refused.body.message).toContain('فيزا');
  });

  it('records a receipt on the shipment: the card goes down by the amount and the commission', async () => {
    const body = {
      accountId: card,
      shipmentId,
      expenseTypeId: floors,
      amount: 3200,
      commission: 25,
      reference: 'V-861-26',
      notes: 'أرضيات الساحة',
    };
    // only an item of the card's list
    const other = await ctx.prisma.expenseType.findFirstOrThrow({
      where: { scope: 'SHIPMENT', cardItem: false },
    });
    await ctx
      .api(treasury)
      .post('/api/finance/card-payments', { ...body, expenseTypeId: other.id })
      .expect(400);
    // never from a bank
    await ctx
      .api(treasury)
      .post('/api/finance/card-payments', { ...body, accountId: bank })
      .expect(400);
    const res = await ctx
      .api(accountant)
      .post('/api/finance/card-payments', body)
      .expect(201);
    expect(res.body).toMatchObject({
      amount: '3200',
      commission: '25',
      reference: 'V-861-26',
      approvalStatus: 'PENDING',
    });
    // the shipment's clearer, when not given
    expect(res.body.clearer.id).toBe(fx.ids.clearer);
    expect(await balance(card)).toBe('6775');
  });

  it('is on the shipment account at once: the receipt and its commission, no settling', async () => {
    const acc = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/shipment-accounts/${shipmentId}`)
      .expect(200);
    const egp = acc.body.draft.EGP;
    expect(
      egp.lines.filter((l: { source: string }) => l.source.startsWith('CARD')),
    ).toEqual([
      expect.objectContaining({
        source: 'CARD',
        description: 'PAYMENT RECEIPT NO-V-861-26',
        amount: '3200',
      }),
      expect.objectContaining({
        source: 'CARD_FEE',
        description: 'VISA COMMISSION',
        amount: '25',
      }),
    ]);
    expect(egp.actualTotal).toBe('3225');
  });

  it('is not in the journal (each card has its own record), and waits for the reviewer, then the accounts manager', async () => {
    const journal = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/journal')
      .query({ types: 'CARD' })
      .expect(200);
    expect(journal.body.items).toHaveLength(0);
    const approvals = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/approvals')
      .query({ type: 'CARD' })
      .expect(200);
    expect(approvals.body.items[0]).toMatchObject({
      type: 'CARD',
      approvalStatus: 'PENDING',
      flow: 'TWO_LEVELS',
    });
  });

  it('a corrected amount moves the card again', async () => {
    const p = await ctx.prisma.cardPayment.findFirstOrThrow({
      where: { shipmentId },
    });
    await ctx
      .api(accountant)
      .patch(`/api/finance/card-payments/${p.id}`, {
        version: p.version,
        amount: 3000,
      })
      .expect(200);
    expect(await balance(card)).toBe('6975');
  });

  it('keeps the list of items: a new one joins it', async () => {
    const added = await ctx
      .api(treasury)
      .post('/api/finance/card-payments/items', { name: 'رسوم بوابة' })
      .expect(201);
    const items = await ctx
      .api(treasury)
      .get('/api/finance/card-payments/items')
      .expect(200);
    expect(items.body.map((i: { name: string }) => i.name)).toEqual(
      expect.arrayContaining(['أرضيات', added.body.name]),
    );
  });

  it('books it on the client (reimbursable) out of the card', async () => {
    const lines = await ctx.prisma.$queryRaw<
      { account_key: string; debit: string; credit: string }[]
    >`
      SELECT "account_key", "debit"::text, "credit"::text FROM "gl_lines_v" WHERE "source_type" = 'CARD'
         AND "source_id" IN (SELECT "id" FROM "card_payments" WHERE "shipment_id" = ${shipmentId}) ORDER BY "account_key"`;
    expect(lines).toEqual([
      { account_key: `MA:${card}`, debit: '0', credit: '3025.00' },
      { account_key: 'REIMBURSABLE', debit: '3025.00', credit: '0' },
    ]);
  });

  it('keeps the receipt attached to the payment (optional, any number, a photo as a PDF)', async () => {
    const p = await ctx.prisma.cardPayment.findFirstOrThrow({
      where: { shipmentId },
    });
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    const res = await request(ctx.app.getHttpServer())
      .post(`/api/finance/attachments/CARD/${p.id}`)
      .set('Authorization', `Bearer ${accountant}`)
      .field('name', 'إيصال الأرضيات')
      .attach('file', png, {
        filename: 'receipt.jpg.png',
        contentType: 'image/png',
      })
      .expect(201);
    expect(res.body).toMatchObject({ name: 'إيصال الأرضيات' });
    await ctx
      .api(accountant)
      .get('/api/finance/attachments/NOPE/1')
      .expect(400);
    const list = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/attachments/CARD/${p.id}`)
      .expect(200);
    expect(list.body).toHaveLength(1);
    // the client accountant sees them (from the shipment account), and attaches none
    const clientAccountant = (
      await ctx.userWithRole('8107', 'CLIENT_ACCOUNTANT', 'ACCOUNTS')
    ).token;
    await ctx
      .api(clientAccountant)
      .get(`/api/finance/attachments/CARD/${p.id}`)
      .expect(200);
    await request(ctx.app.getHttpServer())
      .post(`/api/finance/attachments/CARD/${p.id}`)
      .set('Authorization', `Bearer ${clientAccountant}`)
      .field('name', 'X')
      .attach('file', png, { filename: 'x.png', contentType: 'image/png' })
      .expect(403);
    // operation sees nothing
    await ctx
      .api(fx.tokens.opsA)
      .get(`/api/finance/attachments/CARD/${p.id}`)
      .expect(403);
    // the treasury manager did not attach it
    await ctx
      .api(treasury)
      .delete(`/api/finance/attachments/CARD/${p.id}/${res.body.id}`)
      .expect(403);
    await ctx
      .api(accountant)
      .delete(`/api/finance/attachments/CARD/${p.id}/${res.body.id}`)
      .expect(204);
    expect(
      (
        await ctx
          .api(ctx.ceoToken)
          .get(`/api/finance/attachments/CARD/${p.id}`)
          .expect(200)
      ).body,
    ).toHaveLength(0);
  });
});
