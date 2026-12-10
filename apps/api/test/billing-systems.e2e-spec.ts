import { ShipmentFixtures, shipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

interface Line {
  description: string;
  quantity: string;
  unitPrice: string;
  total: string;
  revenue: string | null;
}
interface Invoice {
  type: string;
  currency: string;
  invoiceNo: string;
  subtotal: string;
  vatRate: string;
  vatAmount: string;
  total: string;
  voidedAt: string | null;
  lines: Line[];
}

/**
 * Dec 2026: each factory is billed by its system. Every client statement line goes on an
 * invoice: the system's default (receipts on the STATEMENT, the offers and the lines
 * without a receipt and the بياتات on the بيان سعر, or with the special system on the
 * CLEARANCE and the TRUCKING), or the one the client accountant chose. Our own prices
 * (CLEARANCE, TRUCKING) are count × price lines on the statement.
 */
describe('Billing systems: the statement lines on their invoices (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let clientAccountant: string;
  let first: number;
  let second: number;

  const view = async (id: number) =>
    (
      await ctx
        .api(clientAccountant)
        .get(`/api/finance/shipment-accounts/${id}`)
        .expect(200)
    ).body;
  const system = (billingSystem: string) =>
    ctx
      .api(ctx.ceoToken)
      .patch(`/api/factories/${fx.ids.factoryA}`, { billingSystem })
      .expect(200);
  const extra = (id: number, body: object, status = 201) =>
    ctx
      .api(clientAccountant)
      .post(`/api/finance/shipment-accounts/${id}/extra-lines`, body)
      .expect(status);
  const finish = async (id: number) =>
    (
      await ctx
        .api(clientAccountant)
        .post(`/api/finance/shipment-accounts/${id}/finish`, {
          noSettlement: true,
          version: (await view(id)).account.version,
          confirmNoCertificate: true,
          confirmEarlyStage: true,
        })
        .expect(201)
    ).body.invoices.filter((i: Invoice) => !i.voidedAt) as Invoice[];
  const gl = (id: number) =>
    ctx.prisma.$queryRaw<{ account_key: string; d: string; c: string }[]>`
      SELECT "account_key", sum("debit")::text AS d, sum("credit")::text AS c
        FROM "gl_lines_v" WHERE "source_type" = 'INVOICE' AND "shipment_id" = ${id}
       GROUP BY 1 ORDER BY 1`;
  const shipment = async (n: string) =>
    (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `650000000000000000${n}`,
            mblNumber: `BS65MBL${n}`,
            containers: [
              {
                containerNo: n === '1' ? 'MKLU6500118' : 'MKLU6500210',
                type: 'HQ40',
                weight: 1000,
              },
              {
                containerNo: n === '1' ? 'MKLU6500123' : 'MKLU6500226',
                type: 'HQ40',
                weight: 1000,
              },
            ],
          }),
        )
        .expect(201)
    ).body as { id: number; fileNo: string };

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '65', '65');
    const acc = await ctx.userWithRole('6507', 'CLIENT_ACCOUNTANT', 'ACCOUNTS');
    clientAccountant = acc.token;
    await ctx.prisma.client.updateMany({
      where: { id: { in: [fx.ids.clientA, fx.ids.clientB] } },
      data: { accountantEmployeeId: acc.employeeId },
    });
    first = (await shipment('1')).id;
    second = (await shipment('2')).id;
  });
  afterAll(async () => {
    await ctx.prisma.factory.update({
      where: { id: fx.ids.factoryA },
      data: { billingSystem: 'TAX' },
    });
    await closeTestContext(ctx);
  });

  it('places each line on an invoice of the factory’s system: the default, or as chosen', async () => {
    const before = await view(first);
    expect(before.billingSystem).toBe('TAX');
    // the factory's quote: 7000 the first container, 1000 each other one
    expect(
      before.draft.EGP.pricing.map(
        (p: {
          key: string;
          quantity: number;
          unitPrice: string;
          target: string;
        }) => [p.key, p.quantity, p.unitPrice, p.target],
      ),
    ).toEqual([
      ['CLEARANCE_BASE', 1, '7000', 'CLEARANCE'],
      ['CLEARANCE_EXTRA', 1, '1000', 'CLEARANCE'],
      ['TRUCKING', 2, '0', 'TRUCKING'],
    ]);

    await extra(first, {
      currency: 'EGP',
      description: 'مصروفات معمل',
      quantity: 1,
      unitPrice: 3000,
      target: 'PRICE_STATEMENT',
    });
    await extra(first, {
      currency: 'EGP',
      description: 'THC',
      quantity: 2,
      unitPrice: 450,
    });
    await extra(first, {
      currency: 'EGP',
      description: 'SPECIAL HANDLING',
      unitPrice: 1000,
      target: 'CLEARANCE',
    });
    const usd = await extra(
      first,
      {
        currency: 'USD',
        description: 'D/O',
        unitPrice: 50,
        target: 'CLEARANCE',
      },
      400,
    );
    expect(usd.body.message).toContain('STATEMENT');
    // the CLEARANCE of the other containers as agreed with the client
    await ctx
      .api(clientAccountant)
      .patch(`/api/finance/shipment-accounts/${first}/pricing`, {
        clearanceExtraPrice: 2500,
      })
      .expect(200);

    const v = await view(first);
    expect(
      v.draft.EGP.invoices.map(
        (i: { type: string; subtotal: string; vat: string }) => [
          i.type,
          i.subtotal,
          i.vat,
        ],
      ),
    ).toEqual([
      ['STATEMENT', '900', '0'],
      ['CLEARANCE', '10500', '1050'],
      ['PRICE_STATEMENT', '3000', '0'],
    ]);

    // the special system has no بيان سعر: a line on it falls back to its default
    await system('TAX_SPECIAL');
    const special = await view(first);
    const lab = special.draft.EGP.lines.find(
      (l: { description: string }) => l.description === 'مصروفات معمل',
    );
    expect(lab.target).toBe('STATEMENT');
    expect(lab.targets).toEqual(['STATEMENT', 'CLEARANCE', 'TRUCKING']);
    await system('TAX');
    // moved to another invoice and back
    await ctx
      .api(clientAccountant)
      .patch(`/api/finance/shipment-accounts/${first}/line`, {
        source: 'EXTRA',
        id: lab.id,
        target: 'TRUCKING',
      })
      .expect(200);
    const moved = await ctx
      .api(clientAccountant)
      .patch(`/api/finance/shipment-accounts/${first}/line`, {
        source: 'EXTRA',
        id: lab.id,
        target: 'PRICE_STATEMENT',
      })
      .expect(200);
    expect(
      moved.body.draft.EGP.invoices.map((i: { type: string }) => i.type),
    ).toEqual(['STATEMENT', 'CLEARANCE', 'PRICE_STATEMENT']);
  });

  it('issues them: VAT on the CLEARANCE only, the بيان سعر with the file number, our prices as revenue', async () => {
    const { fileNo } = (await view(first)).shipment;
    const invoices = await finish(first);
    // its trips had no dates: the operation employee is told (they close with the invoices)
    const alert = await ctx.prisma.inboxItem.findFirst({
      where: {
        kind: 'TRIP_DATES_MISSING',
        dedupeKey: { startsWith: `TRIP_DATES_MISSING:${first}:` },
        user: { employeeId: fx.employees.opsA },
      },
    });
    expect(alert?.body).toContain('MKLU6500118');
    const of = (type: string) =>
      invoices.find((i) => i.type === type && i.currency === 'EGP')!;
    expect(invoices.map((i) => i.type).sort()).toEqual([
      'CLEARANCE',
      'PRICE_STATEMENT',
      'STATEMENT',
    ]);
    expect(of('CLEARANCE')).toMatchObject({
      subtotal: '10500',
      vatRate: '10',
      vatAmount: '1050',
      total: '11550',
    });
    expect(
      of('CLEARANCE').lines.map((l) => [
        l.description,
        l.quantity,
        l.unitPrice,
        l.revenue,
      ]),
    ).toEqual([
      ['CLEARANCE', '1', '7000', 'CLEARANCE'],
      ['CLEARANCE', '1', '2500', 'CLEARANCE'],
      ['SPECIAL HANDLING', '1', '1000', null],
    ]);
    expect(of('PRICE_STATEMENT')).toMatchObject({
      invoiceNo: fileNo,
      vatRate: '0',
      total: '3000',
    });
    expect(
      of('STATEMENT').lines.map((l) => [
        l.description,
        l.quantity,
        l.unitPrice,
        l.total,
      ]),
    ).toEqual([['THC', '2', '450', '900']]);

    // in the books once approved: our prices as revenue, the expenses billed back as markup
    await ctx.prisma.invoice.updateMany({
      where: { shipmentId: first, voidedAt: null },
      data: { approvalStatus: 'APPROVED' },
    });
    const rows = await gl(first);
    const at = (k: string) => rows.find((r) => r.account_key === k);
    expect(at('RECEIVABLE')?.d).toBe('15450.00');
    expect(at('CLEARANCE_REVENUE')?.c).toBe('9500.00');
    expect(at('VAT_PAYABLE')?.c).toBe('1050.00');
    expect(at('MARKUP')?.c).toBe('4900.00');
    const debit = rows.reduce((t, r) => t + Number(r.d), 0);
    const credit = rows.reduce((t, r) => t + Number(r.c), 0);
    expect(debit).toBeCloseTo(credit, 2);

    const profit = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/shipment-accounts/${first}/profit`)
      .expect(200);
    const egp = profit.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    expect(egp.revenue).toMatchObject({
      clearance: '9500.00',
      statement: '4900.00',
      trucking: '0.00',
    });
  });

  it('a factory not billed with VAT: one بيان سعر with our prices, the receipts on the STATEMENT', async () => {
    await system('NON_TAX');
    await ctx
      .api(clientAccountant)
      .patch(`/api/finance/shipment-accounts/${second}/pricing`, {
        truckingCount: 2,
        truckingPrice: 21000,
      })
      .expect(200);
    const refused = await extra(
      second,
      {
        currency: 'EGP',
        description: 'EXTRA',
        unitPrice: 10,
        target: 'CLEARANCE',
      },
      400,
    );
    expect(refused.body.message).toContain('غير ضريبي');
    await extra(second, {
      currency: 'EGP',
      description: 'D/O',
      unitPrice: 100,
    });
    const v = await view(second);
    expect(
      v.draft.EGP.pricing.map((p: { target: string }) => p.target),
    ).toEqual(['PRICE_STATEMENT', 'PRICE_STATEMENT', 'PRICE_STATEMENT']);

    const invoices = await finish(second);
    expect(invoices.map((i) => i.type).sort()).toEqual([
      'PRICE_STATEMENT',
      'STATEMENT',
    ]);
    const price = invoices.find((i) => i.type === 'PRICE_STATEMENT')!;
    expect(price).toMatchObject({
      subtotal: '50000',
      vatRate: '0',
      vatAmount: '0',
      total: '50000',
    });
    expect(
      price.lines.map((l) => [
        l.description,
        l.quantity,
        l.unitPrice,
        l.revenue,
      ]),
    ).toEqual([
      ['TRUCKING', '2', '21000', 'TRUCKING'],
      ['CLEARANCE', '1', '7000', 'CLEARANCE'],
      ['CLEARANCE', '1', '1000', 'CLEARANCE'],
    ]);
    await ctx.prisma.invoice.updateMany({
      where: { shipmentId: second, voidedAt: null },
      data: { approvalStatus: 'APPROVED' },
    });
    const rows = await gl(second);
    expect(rows.find((r) => r.account_key === 'TRUCKING_REVENUE')?.c).toBe(
      '42000.00',
    );
    expect(rows.find((r) => r.account_key === 'CLEARANCE_REVENUE')?.c).toBe(
      '8000.00',
    );
    expect(rows.find((r) => r.account_key === 'VAT_PAYABLE')).toBeUndefined();
  });
});
