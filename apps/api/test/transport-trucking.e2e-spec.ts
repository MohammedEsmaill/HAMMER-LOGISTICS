import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/** The first day of this month (Cairo): dates in a month no other test closes. */
const monthStart = `${new Date(Date.now() + 2 * 3_600_000).toISOString().slice(0, 7)}-01`;

/** A Cairo wall-clock time, `days` days ago (November: UTC+2). */
const cairo = (daysAgo: number, hhmm: string) => {
  const d = new Date(Date.now() - daysAgo * 86_400_000 + 2 * 3_600_000);
  return `${d.toISOString().slice(0, 10)}T${hhmm}:00+02:00`;
};

describe('Trucking: trips, demurrage, the suppliers and the HT invoice (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let treasury: string;
  let accountant: string;
  let clientAccountant: string;
  let bank: number;
  let shipmentId: number;
  let supplierId: number;
  let claimId: number;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '84', '84');
    treasury = (await ctx.userWithRole('8405', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    accountant = (await ctx.userWithRole('8406', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    const clientAcc = await ctx.userWithRole(
      '8407',
      'CLIENT_ACCOUNTANT',
      'ACCOUNTS',
    );
    clientAccountant = clientAcc.token;
    // the client accountant works on the clients named on them
    await ctx.prisma.client.updateMany({
      where: { id: { in: [fx.ids.clientA, fx.ids.clientB] } },
      data: { accountantEmployeeId: clientAcc.employeeId },
    });
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك النقل',
          bankName: 'CIB',
          accountNumber: 'EG8401',
          currency: 'EGP',
          openingBalance: 50000,
        })
        .expect(201)
    ).body.id;
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/factories/${fx.ids.factoryA}`, {
        unloadingFrom: '08:00',
        unloadingTo: '18:00',
      })
      .expect(200);
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/clients/${fx.ids.clientA}`, { demurrageRate: 300 })
      .expect(200);
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '8400000000000000001',
            mblNumber: 'TR84MBL1',
            containers: [
              { containerNo: 'MKLU8400015', type: 'HQ40', weight: 1000 },
              { containerNo: 'MKLU8400020', type: 'HQ40', weight: 1000 },
            ],
          }),
        )
        .expect(201)
    ).body.id;
    supplierId = (
      await ctx.prisma.transportSupplier.findUniqueOrThrow({
        where: { name: 'HAMMER LINE TRANSPORT' },
      })
    ).id;
  });

  afterAll(() => closeTestContext(ctx));

  it("keeps each container trip: left the port, arrived, left (the بياتات come on the supplier's invoice)", async () => {
    // not at the factory before it left the port
    await ctx
      .api(fx.tokens.opsA)
      .put(`/api/shipments/${shipmentId}/trips/1`, {
        arrivedAt: cairo(3, '15:00'),
      })
      .expect(400);
    await ctx
      .api(fx.tokens.opsA)
      .put(`/api/shipments/${shipmentId}/trips/1`, {
        portLeftAt: cairo(3, '16:00'),
        arrivedAt: cairo(3, '15:00'),
      })
      .expect(400);
    await ctx
      .api(fx.tokens.opsA)
      .put(`/api/shipments/${shipmentId}/trips/1`, {
        portLeftAt: cairo(3, '09:00'),
        arrivedAt: cairo(3, '15:00'),
        leftAt: cairo(2, '11:00'),
      })
      .expect(200);
    const res = await ctx
      .api(fx.tokens.opsA)
      .put(`/api/shipments/${shipmentId}/trips/2`, {
        portLeftAt: cairo(3, '18:00'),
        arrivedAt: cairo(3, '22:00'),
      })
      .expect(200);
    expect(res.body.trips).toMatchObject([
      { seq: 1, containerNo: 'MKLU8400015', atFactory: false },
      { seq: 2, atFactory: true },
    ]);
    expect(res.body.trips[0].nights).toBeUndefined();
    // the operation team sees no money
    expect(res.body.finance).toBeNull();
    expect(res.body.supplier).toMatchObject({
      name: 'HAMMER LINE TRANSPORT',
      byRule: true,
    });

    await ctx
      .api(fx.tokens.opsA)
      .put(`/api/shipments/${shipmentId}/trips/2`, {
        leftAt: cairo(4, '10:00'),
      })
      .expect(400);
    await ctx
      .api(fx.tokens.opsA)
      .put(`/api/shipments/${shipmentId}/trips/9`, {
        arrivedAt: cairo(3, '22:00'),
      })
      .expect(404);
    const done = await ctx
      .api(fx.tokens.opsA)
      .put(`/api/shipments/${shipmentId}/trips/2`, {
        leftAt: cairo(2, '14:00'),
      })
      .expect(200);
    expect(done.body.trips[1]).toMatchObject({ atFactory: false });
  });

  it("lets the accountant change the shipment's supplier, and back to the zone's rule", async () => {
    const other = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/transport-suppliers', { name: 'OTHER TRUCKING' })
        .expect(201)
    ).body.id as number;
    await ctx
      .api(fx.tokens.opsA)
      .put(`/api/shipments/${shipmentId}/transport-supplier`, {
        supplierId: other,
      })
      .expect(403);
    const picked = await ctx
      .api(accountant)
      .put(`/api/shipments/${shipmentId}/transport-supplier`, {
        supplierId: other,
      })
      .expect(200);
    expect(picked.body.supplier).toMatchObject({
      id: other,
      byRule: false,
    });
    const back = await ctx
      .api(accountant)
      .put(`/api/shipments/${shipmentId}/transport-supplier`, {
        supplierId: null,
      })
      .expect(200);
    expect(back.body.supplier).toMatchObject({
      name: 'HAMMER LINE TRANSPORT',
      byRule: true,
    });
  });

  it("records the supplier's invoice: owed to it, waiting for approval; its number once", async () => {
    const res = await ctx
      .api(accountant)
      .post('/api/finance/transport-claims', {
        shipmentId,
        invoiceNo: 'ht-55',
        amount: 4000,
        demurrage: 200,
      })
      .expect(201);
    claimId = res.body.id;
    expect(res.body).toMatchObject({
      invoiceNo: 'HT-55',
      supplier: { name: 'HAMMER LINE TRANSPORT' },
      approvalStatus: 'PENDING',
    });
    await ctx
      .api(accountant)
      .post('/api/finance/transport-claims', {
        shipmentId,
        invoiceNo: 'HT-55',
        amount: 10,
      })
      .expect(409);
    await ctx
      .api(fx.tokens.opsA)
      .post('/api/finance/transport-claims', {
        shipmentId,
        invoiceNo: 'X1',
        amount: 10,
      })
      .expect(403);
    const approvals = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/approvals')
      .query({ type: 'TRANSPORT_CLAIM' })
      .expect(200);
    expect(approvals.body.items[0]).toMatchObject({
      id: claimId,
      amount: '4200',
      approvalStatus: 'PENDING',
    });

    const view = await ctx
      .api(clientAccountant)
      .get(`/api/shipments/${shipmentId}/transport`)
      .expect(200);
    expect(view.body.finance).toMatchObject({
      cost: '4000',
      supplierDemurrage: '200',
      suggested: '4600',
    });
  });

  it('pays the supplier from the bank, with its charges; its statement and balance', async () => {
    await ctx
      .api(accountant)
      .post('/api/finance/transport-payments', {
        supplierId,
        accountId: bank,
        amount: 3000,
      })
      .expect(400);
    await ctx
      .api(accountant)
      .post('/api/finance/transport-payments', {
        supplierId,
        accountId: bank,
        amount: 3000,
        bankCharges: 10,
        paymentMethod: 'TRANSFER',
        reference: 'ft8401',
      })
      .expect(201);
    const account = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id: bank },
    });
    expect(account.balance.toString()).toBe('46990');

    const journal = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/journal')
      .query({ types: 'TRANSPORT' })
      .expect(200);
    expect(journal.body.items[0]).toMatchObject({
      type: 'TRANSPORT',
      amount: '3010.00',
      flow: 'OUT',
    });

    // the supplier's invoice is on its account once approved
    const pending = await ctx
      .api(treasury)
      .get(`/api/finance/transport-suppliers/${supplierId}/statement`)
      .expect(200);
    expect(pending.body.totals).toMatchObject({ owed: '0', paid: '3000' });
    for (const step of ['review', 'approve']) {
      const { version } = await ctx.prisma.transportClaim.findUniqueOrThrow({
        where: { id: claimId },
      });
      await ctx
        .api(ctx.ceoToken)
        .post(`/api/finance/approvals/TRANSPORT_CLAIM/${claimId}/${step}`, {
          version,
        })
        .expect(201);
    }
    const statement = await ctx
      .api(treasury)
      .get(`/api/finance/transport-suppliers/${supplierId}/statement`)
      .expect(200);
    expect(statement.body.totals).toEqual({
      owed: '4200',
      paid: '3000',
      closing: '1200',
    });
    const suppliers = await ctx
      .api(treasury)
      .get('/api/finance/transport-suppliers')
      .expect(200);
    expect(
      suppliers.body.find((s: { id: number }) => s.id === supplierId),
    ).toMatchObject({ balance: '1200' });
  });

  it('books the cost against the supplier, and the payment out of the bank', async () => {
    const lines = await ctx.prisma.$queryRaw<
      { account_key: string; debit: string; credit: string }[]
    >`
      SELECT "account_key", sum("debit")::text AS debit, sum("credit")::text AS credit FROM "gl_lines_v"
       WHERE "source_type" IN ('TRANSPORT_CLAIM', 'TRANSPORT') GROUP BY "account_key" ORDER BY "account_key"`;
    expect(lines).toEqual([
      { account_key: 'BANK_CHARGES', debit: '10.00', credit: '0' },
      { account_key: `MA:${bank}`, debit: '0', credit: '3010.00' },
      // the بياتات are the client's to pay back (the STATEMENT)
      { account_key: 'REIMBURSABLE', debit: '200.00', credit: '0' },
      { account_key: 'TRANSPORT_COST', debit: '4000.00', credit: '0' },
      { account_key: 'TRANSPORT_PAYABLE', debit: '3000.00', credit: '4200.00' },
    ]);
  });

  it('issues the HT invoice with the others: the price + 15%, VAT 14% less W.H.T (the بياتات on the بيان سعر)', async () => {
    const before = await ctx
      .api(clientAccountant)
      .get(`/api/finance/shipment-accounts/${shipmentId}`)
      .expect(200);
    expect(before.body.trucking).toMatchObject({ suggested: '4600' });
    expect(before.body.trucking.nights).toBeUndefined();
    const res = await ctx
      .api(clientAccountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
        noSettlement: true,
        version: before.body.account.version,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
        truckingWht: 49,
      })
      .expect(201);
    const ht = res.body.invoices.find(
      (i: { type: string }) => i.type === 'TRUCKING',
    );
    expect(ht).toMatchObject({
      invoiceNo: 'HT0001',
      subtotal: '4600',
      vatRate: '14',
      vatAmount: '644',
      wht: '49',
      total: '5195',
    });
    expect(
      ht.lines.map((l: { description: string; total: string }) => [
        l.description,
        l.total,
      ]),
    ).toEqual([['TRUCKING', '4600']]);
    // a factory billed with VAT: the بياتات on the بيان سعر (no VAT, the file number)
    const price = res.body.invoices.find(
      (i: { type: string }) => i.type === 'PRICE_STATEMENT',
    );
    expect(price).toMatchObject({ vatRate: '0', vatAmount: '0' });
    expect(price.invoiceNo).toMatch(/^HL/);
    expect(
      price.lines.map((l: { description: string }) => l.description),
    ).toContain('بياتات');
    // in the VAT and the books once the accounts manager approves it
    expect(ht.approvalStatus).toBe('PENDING');
    await ctx.prisma.invoice.updateMany({
      where: { shipmentId, voidedAt: null },
      data: { approvalStatus: 'APPROVED' },
    });
    const vat = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/gl/vat')
      .query({ currency: 'EGP' })
      .expect(200);
    expect(vat.body.rates.map((r: { rate: string }) => r.rate)).toContain(
      '14.00',
    );

    const gl = await ctx.prisma.$queryRaw<
      { account_key: string; credit: string }[]
    >`
      SELECT "account_key", "credit"::text FROM "gl_lines_v" WHERE "source_type" = 'INVOICE' AND "ref" = 'HT0001' AND "credit" > 0 ORDER BY "account_key"`;
    expect(gl).toEqual([
      { account_key: 'TRUCKING_REVENUE', credit: '4600.00' },
      { account_key: 'VAT_PAYABLE', credit: '644.00' },
    ]);

    const profit = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/shipment-accounts/${shipmentId}/profit`)
      .expect(200);
    const egp = profit.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    expect(egp).toMatchObject({
      revenue: { trucking: '4600.00' },
      cost: { transport: '4000.00' },
      truckingProfit: '600.00',
    });
  });

  it('keeps the balance from before the system: in the statement, the balance and the books; changed by the CEO only', async () => {
    const set = await ctx
      .api(accountant)
      .put(`/api/finance/transport-suppliers/${supplierId}/opening`, {
        openingBalance: 800,
        openingDate: monthStart,
      })
      .expect(200);
    expect(set.body.lines[0]).toMatchObject({
      kind: 'OPENING',
      owed: '800',
      balance: '800',
    });
    expect(set.body).toMatchObject({
      opening: '800',
      totals: { owed: '4200', paid: '3000', closing: '2000' },
    });
    const suppliers = await ctx
      .api(treasury)
      .get('/api/finance/transport-suppliers')
      .expect(200);
    expect(
      suppliers.body.find((s: { id: number }) => s.id === supplierId),
    ).toMatchObject({ openingBalance: '800', balance: '2000' });
    // a period after everything: it all opens it
    const later = await ctx
      .api(treasury)
      .get(`/api/finance/transport-suppliers/${supplierId}/statement`)
      .query({ from: '2099-01-01' })
      .expect(200);
    expect(later.body).toMatchObject({ opening: '2000', lines: [] });

    await ctx
      .api(accountant)
      .put(`/api/finance/transport-suppliers/${supplierId}/opening`, {
        openingBalance: 900,
      })
      .expect(403);
    await ctx
      .api(ctx.ceoToken)
      .put(`/api/finance/transport-suppliers/${supplierId}/opening`, {
        openingBalance: -100,
        openingDate: monthStart,
      })
      .expect(200);
    const gl = await ctx.prisma.$queryRaw<
      { account_key: string; debit: string; credit: string }[]
    >`
      SELECT "account_key", "debit"::text, "credit"::text FROM "gl_lines_v" WHERE "source_type" = 'SUPPLIER_OPENING' ORDER BY "account_key"`;
    expect(gl).toEqual([
      { account_key: 'OPENING', debit: '0', credit: '100.00' },
      { account_key: 'TRANSPORT_PAYABLE', debit: '100.00', credit: '0' },
    ]);
    await ctx
      .api(fx.tokens.opsA)
      .put(`/api/finance/transport-suppliers/${supplierId}/opening`, {
        openingBalance: 1,
      })
      .expect(403);
  });

  it("the supplier's invoice as the office reads it: freight with its 14%, بياتات, receipts (إكراميات off the client), adding up to its total", async () => {
    const second = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '8400000000000000002',
            mblNumber: 'TR84MBL2',
            containers: [
              { containerNo: 'MKLU8400036', type: 'HQ40', weight: 1000 },
            ],
          }),
        )
        .expect(201)
    ).body.id as number;
    const items = (
      await ctx
        .api(accountant)
        .get('/api/finance/transport-receipt-items')
        .expect(200)
    ).body as { id: number; name: string; notBillable: boolean }[];
    const named = (n: string) => items.find((i) => i.name === n)!;
    expect(named('إكراميات').notBillable).toBe(true);
    const body = {
      shipmentId: second,
      supplierId,
      invoiceNo: 'ST-7583',
      amount: 15811,
      freightVatIncluded: true,
      taxInvoiceNo: '7583',
      demurrage: 1000,
      demurrageCount: 2,
      items: [
        {
          itemId: named('ساحة انتظار').id,
          quantity: 2,
          unitPrice: 155,
          receiptNo: 'w-9',
        },
        { itemId: named('توكيل').id, quantity: 1, unitPrice: 500 },
        { itemId: named('إكراميات').id, quantity: 1, unitPrice: 200 },
      ],
    };
    // the parts must add up to the invoice's total
    const short = await ctx
      .api(accountant)
      .post('/api/finance/transport-claims', { ...body, total: 18000 })
      .expect(400);
    expect(JSON.stringify(short.body)).toContain('المتبقي');
    const claim = (
      await ctx
        .api(accountant)
        .post('/api/finance/transport-claims', { ...body, total: 17821 })
        .expect(201)
    ).body;
    expect(claim).toMatchObject({
      freightVat: '1941.7',
      itemsTotal: '1010',
      tipsTotal: '200',
    });
    expect(claim.items).toHaveLength(3);

    const view = (
      await ctx
        .api(clientAccountant)
        .get(`/api/finance/shipment-accounts/${second}`)
        .expect(200)
    ).body;
    // the freight without its VAT, + 15%
    expect(view.trucking.cost).toBe('13869.3');
    const lines = view.draft.EGP.lines.map(
      (l: { source: string; description: string; amount: string }) => [
        l.source,
        l.description,
        l.amount,
      ],
    );
    expect(lines).toEqual([
      ['T_DEMURRAGE', 'بياتات', '1000'],
      ['T_ITEM', 'PAYMENT RECEIPT NO-W-9', '310'],
      ['T_ITEM', 'توكيل', '500'],
    ]);
    // the client's accountant changes the بياتات price, not the receipts'
    await ctx
      .api(clientAccountant)
      .patch(`/api/finance/transport-claims/${claim.id}/demurrage-billed`, {
        amount: 1200,
      })
      .expect(200);
    expect(
      (
        await ctx
          .api(clientAccountant)
          .get(`/api/finance/shipment-accounts/${second}`)
          .expect(200)
      ).body.draft.EGP.total,
    ).toBe('2010');
    // the client accountant takes a transport receipt off the client's account, and puts it back
    const receipt = view.draft.EGP.lines.find(
      (l: { source: string; description: string }) =>
        l.source === 'T_ITEM' && l.description === 'توكيل',
    );
    const off = (
      await ctx
        .api(clientAccountant)
        .patch(`/api/finance/shipment-accounts/${second}/lines`, {
          source: 'T_ITEM',
          id: receipt.id,
          excluded: true,
        })
        .expect(200)
    ).body;
    expect(off.draft.EGP.total).toBe('1510');
    expect(
      off.draft.EGP.lines.find(
        (l: { source: string; id: number }) =>
          l.source === 'T_ITEM' && l.id === receipt.id,
      ).excluded,
    ).toBe(true);
    // a line of another shipment, or another kind, is refused
    await ctx
      .api(clientAccountant)
      .patch(`/api/finance/shipment-accounts/${second}/lines`, {
        source: 'CARD',
        id: receipt.id,
        excluded: true,
      })
      .expect(404);
    await ctx
      .api(clientAccountant)
      .patch(`/api/finance/shipment-accounts/${second}/lines`, {
        source: 'T_ITEM',
        id: receipt.id,
        excluded: false,
      })
      .expect(200);
    // in the books once approved
    const books = () => ctx.prisma.$queryRaw<{ k: string; d: string }[]>`
      SELECT "account_key" AS k, (sum("debit") - sum("credit"))::text AS d FROM "gl_lines_v"
       WHERE "source_type" = 'TRANSPORT_CLAIM' AND "source_id" = ${claim.id as number}
       GROUP BY "account_key" ORDER BY "account_key"`;
    expect(await books()).toEqual([]);
    for (const step of ['review', 'approve']) {
      const { version } = await ctx.prisma.transportClaim.findUniqueOrThrow({
        where: { id: claim.id as number },
      });
      await ctx
        .api(ctx.ceoToken)
        .post(`/api/finance/approvals/TRANSPORT_CLAIM/${claim.id}/${step}`, {
          version,
        })
        .expect(201);
    }
    const gl = await ctx.prisma.$queryRaw<{ k: string; d: string }[]>`
      SELECT "account_key" AS k, (sum("debit") - sum("credit"))::text AS d FROM "gl_lines_v"
       WHERE "source_type" = 'TRANSPORT_CLAIM' AND "source_id" = ${claim.id as number}
       GROUP BY "account_key" ORDER BY "account_key"`;
    expect(gl).toEqual([
      { k: 'CLEARANCE_TIPS', d: '200.00' },
      { k: 'REIMBURSABLE', d: '1810.00' },
      { k: 'TRANSPORT_COST', d: '13869.30' },
      { k: 'TRANSPORT_PAYABLE', d: '-17821.00' },
      { k: 'VAT_INPUT', d: '1941.70' },
    ]);

    // a receipt number is used once in the whole system
    const again = await ctx
      .api(accountant)
      .post('/api/finance/transport-claims', {
        ...body,
        invoiceNo: 'ST-7584',
        taxInvoiceNo: '7584',
        items: [{ ...body.items[0], receiptNo: ' W-9 ' }],
        total: 17121,
      })
      .expect(400);
    expect(JSON.stringify(again.body)).toContain('W-9');

    // the treasury manager sees the costs, not the client's side
    const costs = (
      await ctx
        .api(treasury)
        .get(`/api/finance/shipment-accounts/${second}`)
        .expect(200)
    ).body;
    expect(costs).toMatchObject({
      billing: false,
      invoices: [],
      collections: [],
    });
    expect(costs.draft.EGP.lines).toEqual([]);
    expect(costs.trucking.cost).toBe('13869.3');

    // a factory not billed with VAT: no HT invoice, the TRUCKING on its بيان سعر
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/factories/${fx.ids.factoryA}`, {
        billingSystem: 'NON_TAX',
      })
      .expect(200);
    const fresh = (
      await ctx
        .api(clientAccountant)
        .get(`/api/finance/shipment-accounts/${second}`)
        .expect(200)
    ).body;
    // the drawer shows no VAT for this factory
    expect(fresh.withVat).toBe(false);
    const done = await ctx
      .api(clientAccountant)
      .post(`/api/finance/shipment-accounts/${second}/finish`, {
        noSettlement: true,
        version: fresh.account.version,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
      })
      .expect(201);
    const live = done.body.invoices.filter(
      (i: { voidedAt: string | null }) => !i.voidedAt,
    );
    expect(live.map((i: { type: string }) => i.type)).not.toContain('TRUCKING');
    const price = live.find(
      (i: { type: string }) => i.type === 'PRICE_STATEMENT',
    );
    expect(price).toMatchObject({ vatRate: '0', vatAmount: '0' });
    expect(
      price.lines.find(
        (l: { description: string }) => l.description === 'TRUCKING',
      ),
    ).toMatchObject({ revenue: 'TRUCKING' });
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/factories/${fx.ids.factoryA}`, {
        billingSystem: 'TAX',
      })
      .expect(200);
  });
});
