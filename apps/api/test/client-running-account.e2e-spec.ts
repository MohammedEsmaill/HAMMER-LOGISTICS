import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

// dates in this month: an earlier one would hold the months closing test back
const monthStart = `${new Date().toISOString().slice(0, 7)}-01`;

describe("The client's running account (e2e)", () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let relations: string;
  let clientId: number;
  let first: number;
  let second: number;
  let ceoId: number;
  let serial = 0;

  const status = async (shipmentId: number) =>
    (
      await ctx.prisma.shipmentAccount.findUniqueOrThrow({
        where: { shipmentId },
      })
    ).paymentStatus;

  /** A shipment of the client, finished with one EGP invoice. */
  const finished = async (total: number, date: string) => {
    serial++;
    const res = await ctx
      .api(fx.tokens.scan)
      .post('/api/shipments', {
        ...fx.seaImport({ clientId, factoryId: factory }),
        referenceNumber: `79${String(serial).padStart(17, '0')}`,
        mblNumber: `RA79MBL${serial}`,
      })
      .expect(201);
    await ctx.prisma.shipmentAccount.upsert({
      where: { shipmentId: res.body.id },
      update: { status: 'FINISHED' },
      create: { shipmentId: res.body.id, status: 'FINISHED' },
    });
    await ctx.prisma.invoice.create({
      data: {
        shipmentId: res.body.id,
        type: 'STATEMENT',
        currency: 'EGP',
        invoiceNo: `RA79/${serial}`,
        invoiceDate: new Date(date),
        subtotal: total,
        total,
        approvalStatus: 'APPROVED',
        createdById: ceoId,
      },
    });
    return res.body.id as number;
  };
  let factory: number;

  const collect = (body: object) =>
    ctx.api(relations).post('/api/finance/collections', {
      currency: 'EGP',
      method: 'CASH',
      ...body,
    });

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '79', '79');
    relations = (
      await ctx.userWithRole('7905', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    ceoId = (
      await ctx.prisma.user.findFirstOrThrow({
        where: { role: { isSystem: true } },
      })
    ).id;
  });

  afterAll(() => closeTestContext(ctx));

  it('registers a client with what it owed before the system, per currency', async () => {
    const res = await ctx
      .api(relations)
      .post('/api/clients', {
        name: 'Running account client',
        mobile: '01012347905',
        email: 'ra@c.com',
        scanRegisters: true,
        importOperationEmployeeId: fx.employees.opsA,
        openingEgp: 1000,
        openingUsd: -200,
        openingDate: monthStart,
        factories: [
          {
            name: 'RA FACTORY',
            taxNumber: '879000009',
            commercialRegister: '1',
            address: 'ALEX',
            quoteFinalBase: 7000,
            quoteTemporaryBase: 6500,
            quoteImportExtraContainer: 1000,
            quoteExportBase: 5000,
            quoteExportExtraContainer: 800,
          },
        ],
      })
      .expect(201);
    clientId = res.body.id;
    factory = res.body.factories[0].id;
    expect(res.body).toMatchObject({ openingEgp: '1000', openingUsd: '-200' });
    expect(res.body.openingDate).toContain(monthStart);

    // only the CEO (or the head manager) changes it afterwards
    await ctx
      .api(relations)
      .patch(`/api/clients/${clientId}`, { openingEgp: 1500 })
      .expect(403);
    await ctx
      .api(relations)
      .patch(`/api/clients/${clientId}`, {
        name: 'Running account client',
        openingEgp: 1000,
      })
      .expect(200);
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/clients/${clientId}`, { openingEgp: 1200 })
      .expect(200);
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/clients/${clientId}`, { openingEgp: 1000 })
      .expect(200);
    const logged = await ctx.prisma.auditLog.count({
      where: { entity: 'client', entityId: String(clientId), action: 'UPDATE' },
    });
    expect(logged).toBeGreaterThanOrEqual(2);
  });

  it('pays the oldest first: the opening balance, then the oldest shipment', async () => {
    first = await finished(3000, monthStart);
    second = await finished(2000, monthStart);
    // on the account: 1000 pays the opening balance, 500 goes to the first shipment
    await collect({ clientId, amount: 1500 }).expect(201);
    expect(await status(first)).toBe('PARTIAL');
    expect(await status(second)).toBe('UNPAID');
    await collect({ clientId, amount: 3000 }).expect(201);
    expect(await status(first)).toBe('PAID');
    expect(await status(second)).toBe('PARTIAL');
    // never more than the account still owes (1500 left)
    const over = await collect({ clientId, amount: 2000 }).expect(400);
    expect(over.body.message).toContain('1,500');
    // nothing owed in dollars: the opening paid ahead
    await collect({ clientId, amount: 10, currency: 'USD' }).expect(400);
    // a shipment picked by hand
    await collect({ shipmentId: second, amount: 1500 }).expect(201);
    expect(await status(second)).toBe('PAID');
  });

  it('shows the account: the balance from before first, then the shipments, with what paid them', async () => {
    await ctx.prisma.collection.updateMany({
      where: { clientId },
      data: { approvalStatus: 'APPROVED' },
    });
    const res = await ctx
      .api(relations)
      .get(`/api/finance/clients/${clientId}/ledger`)
      .expect(200);
    const egp = res.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    expect(egp.statement.lines[0]).toMatchObject({
      kind: 'OPENING',
      debit: '1000',
      shipmentId: null,
    });
    expect(egp.summary).toMatchObject({
      billed: '6000',
      collected: '6000',
      balance: '0',
      opening: '1000',
    });
    expect(egp.shipments[0]).toMatchObject({ opening: true, remaining: '0' });
    expect(
      egp.shipments.find((s: { shipmentId: number }) => s.shipmentId === first),
    ).toMatchObject({ collected: '3000', remaining: '0' });
    const usd = res.body.currencies.find(
      (c: { currency: string }) => c.currency === 'USD',
    );
    expect(usd.summary).toMatchObject({ balance: '-200', advance: '200' });
  });

  it('books the opening balance against the opening equity', async () => {
    const lines = await ctx.prisma.$queryRaw<
      { account_key: string; currency: string; debit: string; credit: string }[]
    >`
      SELECT "account_key", "currency", "debit"::text, "credit"::text FROM "gl_lines_v"
       WHERE "source_type" = 'CLIENT_OPENING' AND "source_id" = ${clientId} ORDER BY "currency", "account_key"`;
    expect(lines).toEqual([
      {
        account_key: 'OPENING',
        currency: 'EGP',
        debit: '0',
        credit: '1000.00',
      },
      {
        account_key: 'RECEIVABLE',
        currency: 'EGP',
        debit: '1000.00',
        credit: '0',
      },
      { account_key: 'OPENING', currency: 'USD', debit: '200.00', credit: '0' },
      {
        account_key: 'RECEIVABLE',
        currency: 'USD',
        debit: '0',
        credit: '200.00',
      },
    ]);
    // the collection on the account appears in the journal without a shipment
    const journal = await ctx.prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM "journal_v" WHERE "type" = 'COLLECTION' AND "file_no" IS NULL`;
    expect(journal[0].n).toBeGreaterThanOrEqual(2);
  });
});
