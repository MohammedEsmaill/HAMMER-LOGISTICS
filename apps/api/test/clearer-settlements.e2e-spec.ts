import { NotificationsService } from '../src/notifications/notifications.service';
import { ClearerWhatsappService } from '../src/finance/clearer-whatsapp.service';
import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * Dec 2026, the office's sheet: up to three custodies on a shipment (or none), one
 * settlement closing them all, the difference on the clearer's balance; his cards pay
 * receipts out of the card at once (not in the difference); payments lower his balance.
 */
describe('The clearer: custodies, the settlement, his balance, his cards (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let treasury: string;
  let accountant: string;
  let clearerToken: string;
  let cash: number;
  let bank: number;
  let card: number;
  let n = 0;

  const balance = async (id: number) =>
    Number(
      (await ctx.prisma.moneyAccount.findUniqueOrThrow({ where: { id } }))
        .balance,
    );
  const register = async () => {
    n++;
    return (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `88${String(n).padStart(17, '0')}`,
            mblNumber: `QA88MBL${n}`,
          }),
        )
        .expect(201)
    ).body.id as number;
  };
  const custody = (shipmentId: number, amount: number, extra: object = {}) =>
    ctx.api(treasury).post('/api/finance/custodies', {
      shipmentId,
      holderType: 'CLEARER',
      amount,
      ...extra,
    });
  const position = async () =>
    (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/ledgers/clearers/${fx.ids.clearer}`)
        .expect(200)
    ).body;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '88', '88');
    treasury = (await ctx.userWithRole('8891', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    accountant = (await ctx.userWithRole('8892', 'ACCOUNTANT', 'ACCOUNTS'))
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
        amount: 100000,
        reason: 'تمويل 88',
      })
      .expect(201);
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك 88',
          bankName: 'بنك مصر',
          accountNumber: '8800000088',
          currency: 'EGP',
          openingBalance: 50000,
        })
        .expect(201)
    ).body.id;
    // فيزا أشخاص: a card in the clearer's name, fed from the bank
    card = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'فيزا المستخلص 88',
          bankName: 'بنك مصر',
          accountNumber: '4821000088',
          currency: 'EGP',
          openingBalance: 0,
          card: true,
          holderClearerId: fx.ids.clearer,
        })
        .expect(201)
    ).body.id;
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/transfers', {
        fromAccountId: bank,
        toAccountId: card,
        amount: 3000,
        paymentMethod: 'TRANSFER',
        chequeNo: 'T88',
      })
      .expect(201);
    const clearerRole = await ctx.prisma.role.findUniqueOrThrow({
      where: { name: 'CLEARER' },
    });
    await ctx
      .api(ctx.ceoToken)
      .post('/api/users', {
        accountType: 'CLEARER',
        ownerId: fx.ids.clearer,
        email: 'clearer88@hammerline.com',
        password: 'Passw0rd1',
        roleId: clearerRole.id,
      })
      .expect(201);
    clearerToken = await ctx.login('clearer88@hammerline.com', 'Passw0rd1');
  });

  afterAll(() => closeTestContext(ctx));

  it("the CEO writes the clearer's opening balance", async () => {
    await ctx
      .api(treasury)
      .patch(`/api/clearers/${fx.ids.clearer}/opening`, {
        openingBalance: 10000,
      })
      .expect(403);
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/clearers/${fx.ids.clearer}/opening`, {
        openingBalance: 10000,
      })
      .expect(200);
    expect(Number((await position()).position.balance)).toBe(10000);
  });

  it('up to three custodies on a shipment, each after the first confirmed', async () => {
    const id = await register();
    await custody(id, 2600).expect(201);
    const asked = await custody(id, 6500).expect(400);
    expect(asked.body.message).toContain('أكّد');
    await custody(id, 6500, { confirmed: true }).expect(201);
    await custody(id, 500, { confirmed: true }).expect(201);
    const fourth = await custody(id, 100, { confirmed: true }).expect(400);
    expect(fourth.body.message).toContain('أقصى عدد');
    const check = await ctx
      .api(treasury)
      .get(`/api/finance/custodies/clearer-check/${id}`)
      .expect(200);
    expect(check.body.onShipment).toHaveLength(3);
    expect(Number(check.body.position.openTotal)).toBe(9600);
    // the clearer is told on his own WhatsApp
    expect(
      await ctx.prisma.notification.count({
        where: { kind: 'CLEARER_CUSTODY', shipmentId: id },
      }),
    ).toBe(3);
  });

  it('a custody from before the system moves no money', async () => {
    const id = await register();
    const before = await balance(cash);
    await custody(id, 4000, { prior: true }).expect(201);
    expect(await balance(cash)).toBe(before);
  });

  it('the settlement closes the custodies; the difference goes to his balance; the card pays its receipts', async () => {
    const id = (
      await ctx.prisma.custody.findFirstOrThrow({ where: { amount: 2600 } })
    ).shipmentId;
    const before = Number((await position()).position.balance);
    const form = await ctx
      .api(accountant)
      .get(`/api/finance/settlements/shipment/${id}`)
      .expect(200);
    expect(form.body.custodies).toHaveLength(3);
    // every card, the shipment clearer's first
    expect(form.body.cards[0]).toMatchObject({ id: card, own: true });

    // no receipt number: asked to confirm
    const body = {
      shipmentId: id,
      fee: 2600,
      items: [
        { expenseType: 'أرضيات', amount: 1831, receiptNo: 'R-5522' },
        { expenseType: 'توكيل', amount: 350 },
      ],
      cards: [
        {
          accountId: card,
          expenseType: 'أرضيات',
          amount: 2046.16,
          commission: 30.69,
          receiptNo: 'R-5521',
        },
      ],
    };
    const asked = await ctx
      .api(accountant)
      .post('/api/finance/settlements', body)
      .expect(400);
    expect(asked.body.message).toContain('بدون رقم');
    // more on the card than its balance: refused
    const tooMuch = await ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        ...body,
        confirmNoReceipt: true,
        cards: [{ ...body.cards[0], amount: 5000 }],
      })
      .expect(400);
    expect(tooMuch.body.message).toContain('اشحنه أولاً');

    const saved = (
      await ctx
        .api(accountant)
        .post('/api/finance/settlements', { ...body, confirmNoReceipt: true })
        .expect(201)
    ).body;
    // fee 2600 + cash 2181 − custodies 9600 = −4819: off his balance
    expect(saved.difference).toBe('-4819');
    expect(saved.custodyTotal).toBe('9600');
    expect(await balance(card)).toBe(923.15);
    const after = await position();
    expect(Number(after.position.balance)).toBe(before - 4819);
    expect(
      (await ctx.prisma.custody.findMany({ where: { shipmentId: id } })).every(
        (c) => c.status === 'SETTLED',
      ),
    ).toBe(true);

    // the client's statement: the receipts and the card's commission, not the fee
    const account = await ctx
      .api(accountant)
      .get(`/api/finance/shipment-accounts/${id}`)
      .expect(200);
    const lines = account.body.draft.EGP.lines as { amount: string }[];
    // the card's receipt with its commission in it (2046.16 + 30.69)
    expect(lines.map((l) => Number(l.amount)).sort((a, b) => a - b)).toEqual([
      350, 1831, 2076.85,
    ]);

    // a receipt number on another shipment: asked first (the same shipment refuses it)
    const other = await register();
    const dup = await ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        shipmentId: other,
        fee: 0,
        items: [{ expenseType: 'وزن', amount: 100, receiptNo: 'r-5521' }],
      })
      .expect(409);
    expect(dup.body.code).toBe('RECEIPT_ELSEWHERE');
    expect(dup.body.message).toContain('شحنة أخرى');

    // the books add up
    const [gl] = await ctx.prisma.$queryRaw<
      { d: string }[]
    >`SELECT (sum(debit) - sum(credit))::text AS d FROM gl_lines_v`;
    expect(Number(gl.d)).toBe(0);
  });

  it('editing the settlement: a card line taken off is reversed', async () => {
    const id = (
      await ctx.prisma.custody.findFirstOrThrow({ where: { amount: 2600 } })
    ).shipmentId;
    const s = await ctx.prisma.clearerSettlement.findUniqueOrThrow({
      where: { shipmentId: id },
    });
    await ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        shipmentId: id,
        version: s.version,
        fee: 2600,
        confirmNoReceipt: true,
        items: [
          { expenseType: 'أرضيات', amount: 1831, receiptNo: 'R-5522' },
          { expenseType: 'توكيل', amount: 350 },
        ],
        cards: [],
      })
      .expect(201);
    expect(await balance(card)).toBe(3000);
    expect(
      await ctx.prisma.cardPayment.count({
        where: { shipmentId: id, voidedAt: null },
      }),
    ).toBe(0);
  });

  it('visa receipts from the shipment page: kept when the settlement is saved without card lines, allowed after it closes', async () => {
    const id = await register();
    const item = (
      await ctx
        .api(accountant)
        .get('/api/finance/card-payments/items')
        .expect(200)
    ).body[0].id;
    const before = (
      await ctx
        .api(accountant)
        .post('/api/finance/card-payments', {
          accountId: card,
          shipmentId: id,
          expenseTypeId: item,
          amount: 100,
          reference: 'R-9501',
        })
        .expect(201)
    ).body.id;
    await ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        shipmentId: id,
        fee: 1000,
        items: [{ expenseType: 'توكيل', amount: 200, receiptNo: 'R-9502' }],
      })
      .expect(201);
    expect(
      (
        await ctx.prisma.cardPayment.findUniqueOrThrow({
          where: { id: before },
        })
      ).voidedAt,
    ).toBeNull();
    // after the close: still recorded from outside, the settlement's card total follows
    await ctx
      .api(accountant)
      .post('/api/finance/card-payments', {
        accountId: card,
        shipmentId: id,
        expenseTypeId: item,
        amount: 50,
        commission: 5,
        reference: 'R-9503',
      })
      .expect(201);
    const s = await ctx.prisma.clearerSettlement.findUniqueOrThrow({
      where: { shipmentId: id },
    });
    expect(Number(s.cardTotal)).toBe(155);
    // the receipt number is used once, across cash and visa
    await ctx
      .api(accountant)
      .post('/api/finance/card-payments', {
        accountId: card,
        shipmentId: id,
        expenseTypeId: item,
        amount: 10,
        reference: 'r-9502',
      })
      .expect(400);
  });

  it('إكراميات: out of the custody, off the client statement, a cost of the shipment, «إكراميات تخليص» in the books', async () => {
    const id = await register();
    await custody(id, 5000).expect(201);
    const types = (
      await ctx
        .api(accountant)
        .get('/api/finance/custodies/expense-types')
        .expect(200)
    ).body as { id: number; name: string; notBillable: boolean }[];
    const tip = types.find((t) => t.name === 'إكراميات')!;
    expect(tip.notBillable).toBe(true);
    // only the fixed lists' managers mark an item
    await ctx
      .api(accountant)
      .patch(`/api/finance/custodies/expense-types/${tip.id}`, {
        notBillable: false,
      })
      .expect(403);
    const before = Number((await position()).position.balance);
    // a tip has no receipt: no confirmation asked for it
    const saved = (
      await ctx
        .api(accountant)
        .post('/api/finance/settlements', {
          shipmentId: id,
          fee: 2600,
          items: [
            { expenseType: 'أرضيات', amount: 1800, receiptNo: 'R-7710' },
            { expenseType: 'إكراميات', amount: 300 },
          ],
        })
        .expect(201)
    ).body;
    expect(saved.difference).toBe('-300');
    expect(Number((await position()).position.balance)).toBe(before - 300);
    const view = (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/shipment-accounts/${id}`)
        .expect(200)
    ).body;
    const lines = view.draft.EGP.lines as { description: string }[];
    expect(lines.map((l) => l.description)).toEqual([
      'PAYMENT RECEIPT NO-R-7710',
    ]);
    expect(view.draft.EGP.total).toBe('1800');
    expect(view.draft.EGP.tips).toBe('300');
    expect(
      view.totals.find((t: { currency: string }) => t.currency === 'EGP')
        .actual,
    ).toBe('2100');
    const profit = (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/shipment-accounts/${id}/profit`)
        .expect(200)
    ).body;
    const egp = profit.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    expect(egp.cost.tips).toBe('300.00');
    expect(egp.expenseProfit).toBe('-300.00');
    const gl = await ctx.prisma.$queryRaw<{ k: string; d: string }[]>`
      SELECT "account_key" AS k, (sum("debit") - sum("credit"))::text AS d FROM "gl_lines_v"
       WHERE "source_type" = 'SETTLEMENT' AND "source_id" = ${saved.id as number}
       GROUP BY "account_key" ORDER BY "account_key"`;
    expect(gl).toEqual(
      expect.arrayContaining([
        { k: 'REIMBURSABLE', d: '1800.00' },
        { k: 'CLEARANCE_TIPS', d: '300.00' },
        { k: 'CLEARER_FEES', d: '2600.00' },
      ]),
    );
    // the line keeps what it was: unmarking the item later does not change it
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/custodies/expense-types/${tip.id}`, {
        notBillable: false,
      })
      .expect(200);
    expect(
      (
        await ctx
          .api(ctx.ceoToken)
          .get(`/api/finance/shipment-accounts/${id}`)
          .expect(200)
      ).body.draft.EGP.total,
    ).toBe('1800');
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/finance/custodies/expense-types/${tip.id}`, {
        notBillable: true,
      })
      .expect(200);
  });

  it("نسخة السماح: on a temporary shipment, the copy on the client, the tip ours, both on the clearer's dues", async () => {
    n++;
    const id = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `88${String(n).padStart(17, '0')}`,
            mblNumber: `QA88MBL${n}`,
            customsRegime: 'TEMPORARY',
          }),
        )
        .expect(201)
    ).body.id as number;
    const final = await register();
    const before = Number((await position()).position.balance);
    // a final shipment has no copy
    await ctx
      .api(accountant)
      .post('/api/finance/permit-copies', {
        shipmentId: final,
        clearerId: fx.ids.clearer,
        amount: 260,
        tip: 110,
        reference: 'N-5520',
      })
      .expect(400);
    const copy = (
      await ctx
        .api(accountant)
        .post('/api/finance/permit-copies', {
          shipmentId: id,
          clearerId: fx.ids.clearer,
          amount: 260,
          tip: 110,
          reference: 'n-5521',
        })
        .expect(201)
    ).body;
    expect(copy).toMatchObject({
      reference: 'N-5521',
      amount: '260',
      tip: '110',
    });
    // the receipt number is used once, across every receipt
    await ctx
      .api(accountant)
      .post('/api/finance/permit-copies', {
        shipmentId: id,
        clearerId: fx.ids.clearer,
        amount: 260,
        reference: 'N-5521',
      })
      .expect(400);
    await ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        shipmentId: final,
        fee: 0,
        items: [{ expenseType: 'توكيل', amount: 10, receiptNo: 'N-5521' }],
      })
      .expect(409);

    const st = await position();
    expect(Number(st.position.balance)).toBe(before + 370);
    expect(
      st.lines.find((l: { kind: string }) => l.kind === 'PERMIT_COPY'),
    ).toMatchObject({ credit: '370', reference: 'N-5521' });
    const view = (
      await ctx
        .api(ctx.ceoToken)
        .get(`/api/finance/shipment-accounts/${id}`)
        .expect(200)
    ).body;
    expect(view.shipment.customsRegime).toBe('TEMPORARY');
    expect(view.draft.EGP.lines).toEqual([
      expect.objectContaining({
        source: 'PERMIT',
        description: 'PAYMENT RECEIPT NO-N-5521',
        amount: '260',
      }),
    ]);
    expect(view.draft.EGP.tips).toBe('110');
    const gl = await ctx.prisma.$queryRaw<{ k: string; d: string }[]>`
      SELECT "account_key" AS k, (sum("debit") - sum("credit"))::text AS d FROM "gl_lines_v"
       WHERE "source_type" = 'PERMIT_COPY' AND "source_id" = ${copy.id as number}
       GROUP BY "account_key" ORDER BY "account_key"`;
    expect(gl).toEqual([
      { k: 'CLEARANCE_TIPS', d: '110.00' },
      { k: 'CLEARER_PAYABLE', d: '-370.00' },
      { k: 'REIMBURSABLE', d: '260.00' },
    ]);
    // in the approvals like the rest, and taken off before it is approved
    const ops = (
      await ctx
        .api(ctx.ceoToken)
        .get('/api/finance/approvals')
        .query({ type: 'PERMIT_COPY' })
        .expect(200)
    ).body;
    expect(ops.items.some((o: { id: number }) => o.id === copy.id)).toBe(true);
    await ctx
      .api(accountant)
      .delete(`/api/finance/permit-copies/${copy.id}`)
      .query({ version: copy.version })
      .expect(200);
    expect(Number((await position()).position.balance)).toBe(before);
  });

  it("a clearer's custody is late after 20 days (the bell), the dues report, the statement on WhatsApp", async () => {
    const id = await register();
    const cu = (await custody(id, 1000).expect(201)).body;
    const notifications = ctx.app.get(NotificationsService);
    const at = async (days: number) => {
      await ctx.prisma.custody.update({
        where: { id: cu.id },
        data: { issueDate: new Date(Date.now() - days * 86_400_000) },
      });
      await notifications.openCustodies();
      return ctx.prisma.inboxItem.count({
        where: { dedupeKey: { startsWith: `CUSTODY_OPEN:${cu.id}:` } },
      });
    };
    expect(await at(10)).toBe(0);
    expect(await at(21)).toBeGreaterThan(0);
    // back to today: an old custody waiting for approval would hold last month open
    await ctx.prisma.custody.update({
      where: { id: cu.id },
      data: { issueDate: new Date(new Date().toISOString().slice(0, 10)) },
    });

    const dues = (
      await ctx
        .api(ctx.ceoToken)
        .get('/api/finance/ledgers/clearer-reports/dues')
        .query({ clearerId: fx.ids.clearer })
        .expect(200)
    ).body;
    const st = await position();
    expect(dues).toHaveLength(1);
    expect(dues[0]).toMatchObject({
      balance: st.position.balance,
      openTotal: st.position.openTotal,
      side: Number(st.position.balance) < 0 ? 'مدين' : 'دائن',
    });

    // the system's WhatsApp is not linked in the tests: refused with the reason
    const res = await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/ledgers/clearers/${fx.ids.clearer}/whatsapp`)
      .attach('file', Buffer.from('xlsx'), 'statement.xlsx')
      .expect(400);
    expect(JSON.stringify(res.body)).toMatch(/واتساب|رقم موبايل/);
    const text = await ctx.app
      .get(ClearerWhatsappService)
      .summary(fx.ids.clearer);
    expect(text).toContain('المستحقات');
    expect(text).toContain('العهد المفتوحة');
  });

  it('the clearer sees a settlement on his own screens only once it is approved', async () => {
    const id = await register();
    const before = (
      await ctx.api(clearerToken).get('/api/finance/ledgers/me').expect(200)
    ).body;
    const saved = (
      await ctx
        .api(accountant)
        .post('/api/finance/settlements', {
          shipmentId: id,
          fee: 1500,
          items: [{ expenseType: 'توكيل', amount: 100, receiptNo: 'R-9601' }],
        })
        .expect(201)
    ).body;
    const pending = (
      await ctx.api(clearerToken).get('/api/finance/ledgers/me').expect(200)
    ).body;
    expect(pending.position.balance).toBe(before.position.balance);
    expect(pending.waiting).toBe(before.waiting + 1);
    const shipment = (
      await ctx
        .api(clearerToken)
        .get(`/api/finance/ledgers/me/shipments/${id}`)
        .expect(200)
    ).body;
    expect(shipment.settlement).toEqual({ state: 'REVIEW' });
    const states = (
      await ctx
        .api(clearerToken)
        .get('/api/finance/ledgers/me/shipments')
        .expect(200)
    ).body;
    expect(
      states.find((r: { shipmentId: number }) => r.shipmentId === id),
    ).toMatchObject({ state: 'REVIEW', difference: null });

    await ctx.prisma.clearerSettlement.update({
      where: { id: saved.id },
      data: { approvalStatus: 'APPROVED' },
    });
    const after = (
      await ctx.api(clearerToken).get('/api/finance/ledgers/me').expect(200)
    ).body;
    expect(Number(after.position.balance)).toBe(
      Number(before.position.balance) + 1600,
    );
    expect(
      (
        await ctx
          .api(clearerToken)
          .get(`/api/finance/ledgers/me/shipments/${id}`)
          .expect(200)
      ).body.settlement,
    ).toMatchObject({ state: 'CLOSED', fee: '1500', difference: '1600' });
    // not his shipment: not found
    const other = await ctx.prisma.shipment
      .findFirstOrThrow({
        where: { clearerId: { not: fx.ids.clearer } },
        select: { id: true },
      })
      .catch(() => null);
    if (other)
      await ctx
        .api(clearerToken)
        .get(`/api/finance/ledgers/me/shipments/${other.id}`)
        .expect(404);
  });

  it('his WhatsApp hears of a settlement once it is approved, not when it is saved', async () => {
    const id = await register();
    const saved = (
      await ctx
        .api(accountant)
        .post('/api/finance/settlements', {
          shipmentId: id,
          fee: 900,
          items: [{ expenseType: 'توكيل', amount: 50, receiptNo: 'R-9701' }],
        })
        .expect(201)
    ).body;
    const sent = () =>
      ctx.prisma.notification.count({
        where: { dedupeKey: { startsWith: `SETTLEMENT:${saved.id}:` } },
      });
    expect(await sent()).toBe(0);
    const review = (
      await ctx
        .api(ctx.ceoToken)
        .post(`/api/finance/approvals/SETTLEMENT/${saved.id}/review`, {
          version: saved.version,
        })
        .expect(201)
    ).body;
    expect(await sent()).toBe(0);
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/approvals/SETTLEMENT/${saved.id}/approve`, {
        version: review.version,
      })
      .expect(201);
    expect(await sent()).toBe(1);
    const n = await ctx.prisma.notification.findFirstOrThrow({
      where: { dedupeKey: { startsWith: `SETTLEMENT:${saved.id}:` } },
    });
    expect(n.text).toContain('معتمدة');
    expect(n.text).toContain('مستحقاتك');
  });

  it("each clearer's monthly summary on day 1 (approved only, once)", async () => {
    const notifications = ctx.app.get(NotificationsService);
    const today = new Date();
    const firstNext = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1, 8),
    );
    const ym = today.toISOString().slice(0, 7);
    await notifications.clearerMonthly(firstNext);
    await notifications.clearerMonthly(firstNext); // once a month
    const sent = await ctx.prisma.notification.findMany({
      where: { dedupeKey: `CLEARER_MONTH:${fx.ids.clearer}:${ym}` },
    });
    expect(sent).toHaveLength(1);
    expect(sent[0].kind).toBe('CLEARER_MONTHLY');
    expect(sent[0].text).toContain('مستحقاتك آخر الشهر');
    // not on any other day
    await ctx.prisma.notification.deleteMany({
      where: { dedupeKey: `CLEARER_MONTH:${fx.ids.clearer}:${ym}` },
    });
    await notifications.clearerMonthly(
      new Date(firstNext.getTime() + 86_400_000),
    );
    expect(
      await ctx.prisma.notification.count({
        where: { dedupeKey: `CLEARER_MONTH:${fx.ids.clearer}:${ym}` },
      }),
    ).toBe(0);
  });

  it('a shipment with no custody: the whole settlement goes to his balance', async () => {
    const id = await register();
    const before = Number((await position()).position.balance);
    const saved = (
      await ctx
        .api(accountant)
        .post('/api/finance/settlements', {
          shipmentId: id,
          fee: 3000,
          items: [
            { expenseType: 'عرض واردات', amount: 2000, receiptNo: 'R-6100' },
          ],
        })
        .expect(201)
    ).body;
    expect(saved.difference).toBe('5000');
    expect(Number((await position()).position.balance)).toBe(before + 5000);
  });

  it('a payment to the clearer lowers his balance; his statement lists it all', async () => {
    const before = Number((await position()).position.balance);
    await ctx
      .api(treasury)
      .post('/api/finance/clearer-fees/payments', {
        clearerId: fx.ids.clearer,
        amount: 1000,
        accountId: cash,
      })
      .expect(201);
    const st = await position();
    expect(Number(st.position.balance)).toBe(before - 1000);
    expect(st.lines.map((l: { kind: string }) => l.kind)).toEqual(
      expect.arrayContaining(['OPENING', 'SETTLEMENT', 'PAYMENT']),
    );
    // the sheet's carried balance: open custodies − his balance
    expect(Number(st.position.net)).toBe(
      Number(st.position.openTotal) - Number(st.position.balance),
    );
  });

  it('the shipment accounts list: phase, search by bill, the custody settlement state', async () => {
    const id = await register();
    const s = await ctx.prisma.shipment.findUniqueOrThrow({ where: { id } });
    const list = await ctx
      .api(accountant)
      .get('/api/finance/shipment-accounts')
      .query({ phase: 'OPERATING', search: s.mblNumber!.toLowerCase() })
      .expect(200);
    expect(list.body.items.map((r: { id: number }) => r.id)).toEqual([id]);
    // just registered: the settlement opens once the permit is drawn
    expect(list.body.items[0].settlement).toBe('NOT_YET');
    const view = await ctx
      .api(accountant)
      .get(`/api/finance/shipment-accounts/${id}`)
      .expect(200);
    expect(view.body.opening.open).toBe(false);
    // a custody opens it
    await custody(id, 500).expect(201);
    const after = await ctx
      .api(accountant)
      .get(`/api/finance/shipment-accounts/${id}`)
      .expect(200);
    expect(after.body.opening.open).toBe(true);
    const closed = await ctx
      .api(accountant)
      .get('/api/finance/shipment-accounts')
      .query({ settlement: 'CLOSED', pageSize: 100 })
      .expect(200);
    expect(
      closed.body.items.every(
        (r: { settlement: string }) => r.settlement === 'CLOSED',
      ),
    ).toBe(true);
    await ctx
      .api(accountant)
      .get('/api/finance/shipment-accounts')
      .query({ phase: 'NOPE' })
      .expect(400);
  });

  it("the clearers' reports: open custodies, settlements, card payments, lines by item", async () => {
    const open = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/ledgers/clearer-reports/open')
      .query({ clearerId: fx.ids.clearer })
      .expect(200);
    expect(
      open.body.some((r: { custodyNo: string; prior: boolean }) => r.prior),
    ).toBe(true);
    const settled = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/ledgers/clearer-reports/settlements')
      .expect(200);
    expect(settled.body.length).toBeGreaterThanOrEqual(2);
    const items = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/ledgers/clearer-reports/items')
      .expect(200);
    expect(
      items.body.find((r: { item: string }) => r.item === 'توكيل').count,
    ).toBeGreaterThanOrEqual(1);
    await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/ledgers/clearer-reports/cards')
      .expect(200);
    await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/ledgers/clearer-reports/nope')
      .expect(400);
    await ctx
      .api(clearerToken)
      .get('/api/finance/ledgers/clearer-reports/open')
      .expect(403);
  });

  it("the approvals search: a document's number, the file number, the operation as shown", async () => {
    const custody = await ctx.prisma.custody.findFirstOrThrow({
      where: { holderType: 'CLEARER', cancelledAt: null },
      include: { shipment: { select: { fileNo: true } } },
    });
    const settlement = await ctx.prisma.clearerSettlement.findFirstOrThrow({
      where: { status: 'SAVED' },
    });
    const card = await ctx.prisma.cardPayment.findFirstOrThrow({
      where: { reference: { not: null }, voidedAt: null },
    });
    const search = async (text: string) =>
      (
        await ctx
          .api(ctx.ceoToken)
          .get(
            `/api/finance/approvals?pageSize=100&search=${encodeURIComponent(text)}`,
          )
          .expect(200)
      ).body.items.map(
        (i: { type: string; id: number }) => `${i.type}-${i.id}`,
      );
    expect(await search(custody.custodyNo)).toContain(`CUSTODY-${custody.id}`);
    expect(await search(`عهده #${custody.id}`)).toEqual([
      `CUSTODY-${custody.id}`,
    ]);
    expect(await search(custody.shipment.fileNo.replace('-', ' '))).toContain(
      `CUSTODY-${custody.id}`,
    );
    expect(await search(settlement.settlementNo)).toContain(
      `SETTLEMENT-${settlement.id}`,
    );
    expect(await search(card.reference!)).toContain(`CARD-${card.id}`);
    expect(await search('لا يوجد شيء بهذا الاسم')).toEqual([]);
  });

  it("the clearers' statistics: shipments, settlements, days to settle, late custodies", async () => {
    const stats = (
      await ctx
        .api(ctx.ceoToken)
        .get('/api/finance/ledgers/clearer-stats')
        .expect(200)
    ).body;
    expect(stats.lateDays).toBe(20);
    expect(stats.totals.settlements).toBeGreaterThan(0);
    expect(stats.rows.length).toBeGreaterThan(0);
    const row = stats.rows.find((r: { settlements: number }) => r.settlements);
    expect(row.shipments).toBeGreaterThan(0);
    expect(typeof row.avgDays === 'number' || row.avgDays === null).toBe(true);
    expect(
      stats.rows.reduce(
        (t: number, r: { settlements: number }) => t + r.settlements,
        0,
      ),
    ).toBe(stats.totals.settlements);
    // a period with nothing in it
    const none = (
      await ctx
        .api(ctx.ceoToken)
        .get('/api/finance/ledgers/clearer-stats?from=2000-01-01&to=2000-01-31')
        .expect(200)
    ).body;
    expect(none.totals.settlements).toBe(0);
    expect(none.totals.shipments).toBe(0);
    await ctx
      .api(clearerToken)
      .get('/api/finance/ledgers/clearer-stats')
      .expect(403);
  });

  it('a shipment account finishes once settled, or marked «no settlement»', async () => {
    const id = await register();
    const acc = await ctx
      .api(accountant)
      .get(`/api/finance/shipment-accounts/${id}`)
      .expect(200);
    const refused = await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/shipment-accounts/${id}/finish`, {
        version: acc.body.account.version,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
      })
      .expect(400);
    expect(refused.body.message).toContain('لم تُصفَّ الشحنة');
  });
});
