import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * Dec 2026, correcting mistakes: a rejected settlement goes back as it was before it,
 * «فك التصفية», a cheque bouncing after its deposit (and undoing it), a collection
 * moved to another of the client's shipments, a shipment moved to another client with
 * its collections, and the duplicate warnings.
 */
describe('Corrections (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let treasury: string;
  let accountant: string;
  let manager: string;
  let relations: string;
  let mover: string;
  let bank: number;
  let ceoId: number;
  let n = 0;

  const register = async (clientId?: number, factoryId?: number) => {
    n++;
    return (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `52${String(n).padStart(17, '0')}`,
            mblNumber: `QA52MBL${n}`,
            ...(clientId ? { clientId, factoryId } : {}),
          }),
        )
        .expect(201)
    ).body.id as number;
  };
  const balance = async () =>
    Number(
      (
        await ctx
          .api(ctx.ceoToken)
          .get(`/api/finance/ledgers/clearers/${fx.ids.clearer}`)
          .expect(200)
      ).body.position.balance,
    );
  const settlementOf = (shipmentId: number) =>
    ctx.prisma.clearerSettlement.findUniqueOrThrow({ where: { shipmentId } });
  const custodiesOf = (shipmentId: number) =>
    ctx.prisma.custody.findMany({ where: { shipmentId } });
  const save = async (shipmentId: number, fee: number, status = 201) => {
    const existing = await ctx.prisma.clearerSettlement.findUnique({
      where: { shipmentId },
    });
    return ctx
      .api(accountant)
      .post('/api/finance/settlements', {
        shipmentId,
        fee,
        items: [],
        ...(existing ? { version: existing.version } : {}),
      })
      .expect(status);
  };
  const collection = (id: number) =>
    ctx.prisma.collection.findUniqueOrThrow({ where: { id } });
  const bankBalance = async () =>
    Number(
      (await ctx.prisma.moneyAccount.findUniqueOrThrow({ where: { id: bank } }))
        .balance,
    );

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '52', '52');
    treasury = (await ctx.userWithRole('5281', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    accountant = (await ctx.userWithRole('5282', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    manager = (await ctx.userWithRole('5283', 'ACCOUNTS_MANAGER', 'ACCOUNTS'))
      .token;
    relations = (
      await ctx.userWithRole('5284', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    await ctx.prisma.role.create({
      data: {
        name: 'MOVER_52',
        permissions: [
          'shipments.view.all',
          'shipments.basic.update',
          'shipments.client.move',
        ],
      },
    });
    mover = (await ctx.userWithRole('5285', 'MOVER_52', 'SCAN')).token;
    ceoId = (
      await ctx.prisma.user.findFirstOrThrow({
        where: { email: 'ceo@hammerline.com' },
      })
    ).id;
    const cash = (
      await ctx.prisma.moneyAccount.findFirstOrThrow({
        where: { type: 'CASH', currency: 'EGP' },
      })
    ).id;
    await ctx
      .api(treasury)
      .post('/api/finance/other-movements', {
        accountId: cash,
        kind: 'FUNDING',
        amount: 50000,
        reason: 'تمويل 52',
      })
      .expect(201);
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'BANK 52',
          bankName: 'NBE',
          accountNumber: '5200052',
          currency: 'EGP',
          openingBalance: 20000,
        })
        .expect(201)
    ).body.id;
  });
  afterAll(() => closeTestContext(ctx));

  it('a rejected settlement goes back to its accountant: the custodies open, the balance as before', async () => {
    const id = await register();
    await ctx
      .api(treasury)
      .post('/api/finance/custodies', {
        shipmentId: id,
        holderType: 'CLEARER',
        amount: 1000,
      })
      .expect(201);
    const before = await balance();
    await save(id, 1500);
    expect(await balance()).toBe(before + 500);
    expect((await custodiesOf(id))[0].status).toBe('SETTLED');

    const t = await settlementOf(id);
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/approvals/SETTLEMENT/${t.id}/reject`, {
        version: t.version,
        reason: 'الفئة خطأ',
      })
      .expect(201);
    const rejected = await settlementOf(id);
    expect(rejected).toMatchObject({
      status: 'DRAFT',
      approvalStatus: 'REJECTED',
    });
    expect(await balance()).toBe(before);
    expect((await custodiesOf(id))[0]).toMatchObject({
      status: 'OPEN',
      settlementId: null,
    });
    // the shipment cannot be invoiced meanwhile
    const form = await ctx
      .api(accountant)
      .get(`/api/finance/settlements/shipment/${id}`)
      .expect(200);
    expect(form.body.settlement.status).toBe('DRAFT');

    // the accountant corrects it: saved again, back to review
    await save(id, 1200);
    expect(await settlementOf(id)).toMatchObject({
      status: 'SAVED',
      approvalStatus: 'PENDING',
    });
    expect(await balance()).toBe(before + 200);
    expect((await custodiesOf(id))[0].status).toBe('SETTLED');
  });

  it('«فك التصفية»: the accounts manager and financial relations only', async () => {
    const id = await register();
    await ctx
      .api(treasury)
      .post('/api/finance/custodies', {
        shipmentId: id,
        holderType: 'CLEARER',
        amount: 800,
      })
      .expect(201);
    const before = await balance();
    await save(id, 900);
    const t = await settlementOf(id);
    await ctx
      .api(accountant)
      .post(`/api/finance/settlements/${t.id}/unsettle`, {
        version: t.version,
      })
      .expect(403);
    await ctx
      .api(manager)
      .post(`/api/finance/settlements/${t.id}/unsettle`, {
        version: t.version,
      })
      .expect(201);
    expect(await settlementOf(id)).toMatchObject({
      status: 'DRAFT',
      approvalStatus: 'PENDING',
    });
    expect(await balance()).toBe(before);
    expect((await custodiesOf(id))[0].status).toBe('OPEN');
    const again = await settlementOf(id);
    const twice = await ctx
      .api(relations)
      .post(`/api/finance/settlements/${t.id}/unsettle`, {
        version: again.version,
      })
      .expect(400);
    expect(twice.body.message).toContain('مفكوكة');
    expect(
      await ctx.prisma.auditLog.count({
        where: {
          entity: 'clearer_settlement',
          entityId: String(t.id),
          action: 'UNSETTLE',
        },
      }),
    ).toBe(1);
    await save(id, 900);
    expect(await balance()).toBe(before + 100);
  });

  it('a cheque bouncing after its deposit: off the bank today, and undone', async () => {
    const res = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/collections', {
        clientId: fx.ids.clientA,
        currency: 'EGP',
        amount: 2500,
        method: 'CHEQUE',
        bankAccountId: bank,
        chequeNo: '5200001',
        deposited: true,
      })
      .expect(201);
    const id = res.body.id as number;
    expect((await collection(id)).depositStatus).toBe('DEPOSITED');
    const before = await bankBalance();
    const bounce = async (token: string, status: number) =>
      ctx
        .api(token)
        .post(`/api/finance/collections/${id}/bounce`, {
          version: (await collection(id)).version,
          reason: 'رصيد غير كافٍ',
        })
        .expect(status);
    await bounce(accountant, 403);
    await bounce(manager, 201);
    expect(await collection(id)).toMatchObject({
      depositStatus: 'BOUNCED',
      depositDate: null,
    });
    expect(await bankBalance()).toBe(before - 2500);

    // a bounce recorded by mistake
    await ctx
      .api(accountant)
      .post(`/api/finance/collections/${id}/unbounce`, {
        version: (await collection(id)).version,
      })
      .expect(403);
    await ctx
      .api(relations)
      .post(`/api/finance/collections/${id}/unbounce`, {
        version: (await collection(id)).version,
      })
      .expect(201);
    expect(await collection(id)).toMatchObject({
      depositStatus: 'AWAITING',
      bounceReason: null,
    });
    expect(await bankBalance()).toBe(before - 2500);
  });

  const bill = async (id: number, amount: number) => {
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/shipment-accounts/${id}/extra-lines`, {
        currency: 'EGP',
        description: 'THC',
        unitPrice: amount,
      })
      .expect(201);
    const view = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/shipment-accounts/${id}`)
      .expect(200);
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/shipment-accounts/${id}/finish`, {
        noSettlement: true,
        version: view.body.account.version,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
      })
      .expect(201);
    await ctx.prisma.invoice.updateMany({
      where: { shipmentId: id },
      data: { approvalStatus: 'APPROVED' },
    });
    return ctx.prisma.invoice.findMany({ where: { shipmentId: id } });
  };
  const collectOn = async (invoiceId: number, amount: number) =>
    (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/collections', {
          clientId: fx.ids.clientA,
          currency: 'EGP',
          amount,
          method: 'CASH',
          targets: [{ invoiceId, amount }],
        })
        .expect(201)
    ).body.id as number;

  it("a collection moved to another of the client's shipments (not refunded), never another client's", async () => {
    const from = await bill(await register(), 300);
    const to = await bill(await register(), 400);
    const others = await bill(
      await register(fx.ids.clientB, fx.ids.factoryB),
      500,
    );
    const id = await collectOn(from[0].id, 300);
    const retarget = async (invoiceId: number, status: number) =>
      ctx
        .api(ctx.ceoToken)
        .patch(`/api/finance/collections/${id}`, {
          version: (await collection(id)).version,
          targets: [{ invoiceId, amount: 300 }],
        })
        .expect(status);
    const refused = await retarget(others[0].id, 400);
    expect(refused.body.message).toContain('ليست من فواتير هذا العميل');
    await retarget(to[0].id, 200);
    const targets = await ctx.prisma.collectionTarget.findMany({
      where: { collectionId: id },
    });
    expect(targets).toEqual([
      expect.objectContaining({
        invoiceId: to[0].id,
        shipmentId: to[0].shipmentId,
      }),
    ]);
    const got = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/collections/${id}`)
      .expect(200);
    expect(got.body.targets[0]).toMatchObject({ invoiceId: to[0].id });
    expect(Number((await collection(id)).amount)).toBe(300);
  });

  it('a shipment with collections moves to another client with them, for the given right only', async () => {
    const id = await register();
    const [invoice] = await bill(id, 250);
    const collected = await collectOn(invoice.id, 250);
    // the account reopened: its invoices voided
    await ctx.prisma.invoice.updateMany({
      where: { shipmentId: id },
      data: { voidedAt: new Date(), voidedById: ceoId },
    });
    await ctx.prisma.shipmentAccount.update({
      where: { shipmentId: id },
      data: { status: 'OPEN' },
    });
    const change = async (token: string, status: number) =>
      ctx
        .api(token)
        .patch(`/api/shipments/${id}/basic`, {
          version: (
            await ctx.prisma.shipment.findUniqueOrThrow({ where: { id } })
          ).version,
          clientId: fx.ids.clientB,
          factoryId: fx.ids.factoryB,
        })
        .expect(status);
    const refused = await change(fx.tokens.scan, 400);
    expect(refused.body.message).toContain('تحصيل');
    // financial relations: the client and the factory only, nothing else of the shipment
    await ctx
      .api(relations)
      .patch(`/api/shipments/${id}/basic`, {
        version: (
          await ctx.prisma.shipment.findUniqueOrThrow({ where: { id } })
        ).version,
        commodity: 'OTHER',
      })
      .expect(403);
    await change(relations, 200);
    expect((await collection(collected)).clientId).toBe(fx.ids.clientB);
    expect(
      (await ctx.prisma.shipment.findUniqueOrThrow({ where: { id } })).clientId,
    ).toBe(fx.ids.clientB);
  });

  it('the same expense twice on a day is asked about, then recorded', async () => {
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/expenses/types', {
        name: 'ضيافة 52',
        category: 'GENERAL_EXPENSES',
      })
      .expect(201);
    const body = {
      expenseType: 'ضيافة 52',
      payee: 'بوفيه المكتب',
      amount: 135,
      accountId: bank,
      paymentMethod: 'TRANSFER',
      reference: 'FT52',
      receiptNo: 'R5201',
    };
    await ctx.api(ctx.ceoToken).post('/api/finance/expenses', body).expect(201);
    const asked = await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/expenses', {
        ...body,
        receiptNo: 'R5202',
        payee: 'بوفيه  المكتب',
      })
      .expect(409);
    expect(asked.body.code).toBe('POSSIBLE_DUPLICATE');
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/expenses', {
        ...body,
        receiptNo: 'R5203',
        confirmDuplicate: true,
      })
      .expect(201);
  });

  it("the treasury's payees: each account with how many payments went to it", async () => {
    const account = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/beneficiaries', {
          name: 'مستخلص 52',
          kind: 'CLEARER',
          clearerId: fx.ids.clearer,
          bankName: 'CIB',
          accountNumber: '5252525252',
          debitCard: true,
        })
        .expect(201)
    ).body as { id: number };
    const id = await register();
    await ctx
      .api(treasury)
      .post('/api/finance/custodies', {
        shipmentId: id,
        holderType: 'CLEARER',
        amount: 300,
        bankAccountId: bank,
        paymentMethod: 'TRANSFER',
        beneficiaryId: account.id,
        transferRef: 'FT5252',
      })
      .expect(201);
    const list = await ctx
      .api(ctx.ceoToken)
      .get(
        '/api/finance/beneficiaries?kind=CLEARER&withUse=true&activeOnly=false',
      )
      .expect(200);
    const row = list.body.find((b: { id: number }) => b.id === account.id);
    expect(row).toMatchObject({ debitCard: true, _count: { feePayments: 0 } });
    expect(row._count.custodies).toBe(1);
  });
});
