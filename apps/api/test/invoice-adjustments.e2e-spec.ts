import { ShipmentFixtures, shipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

interface Invoice {
  id: number;
  type: string;
  invoiceNo: string;
  subtotal: string;
  vatAmount: string;
  total: string;
  taxSerial: string | null;
  lines: { id: number; description: string; unitPrice: string }[];
}
interface Adjustment {
  id: number;
  status: string;
  deltaSubtotal: string;
  deltaVat: string;
  rejectionReason: string | null;
}

/**
 * Dec 2026: a line's price changed on an approved invoice (a discount, or more). Financial
 * relations applies it; the client accountant asks and financial relations decides. A
 * shipment paid in full is changed by the CEO only; an invoice with an e-invoice serial
 * takes a new one. The books, the client's statement and the VAT report take the
 * difference on the day it was applied.
 */
describe('Invoice adjustments: a line re-priced after approval (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let clientAccountant: string;
  let relations: string;
  let shipmentId: number;

  const view = async (token = clientAccountant) =>
    (
      await ctx
        .api(token)
        .get(`/api/finance/shipment-accounts/${shipmentId}`)
        .expect(200)
    ).body as {
      invoices: Invoice[];
      adjustments: Adjustment[];
      account: { version: number };
    };
  const invoice = async (type: string) =>
    (await view()).invoices.find((i) => i.type === type)!;
  const adjust = (
    token: string,
    inv: Invoice,
    unitPrice: number,
    extra: object = {},
  ) =>
    ctx.api(token).post(`/api/finance/invoices/${inv.id}/adjustments`, {
      lineId: inv.lines[0].id,
      unitPrice,
      reason: 'خصم متفق عليه',
      ...extra,
    });
  const gl = async () =>
    Object.fromEntries(
      (
        await ctx.prisma.$queryRaw<{ k: string; net: string }[]>`
          SELECT "account_key" AS k, (sum("credit") - sum("debit"))::text AS net
            FROM "gl_lines_v" WHERE "shipment_id" = ${shipmentId} AND "source_type" = 'INVOICE'
           GROUP BY 1`
      ).map((r) => [r.k, Number(r.net)]),
    );

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '69', '69');
    const acc = await ctx.userWithRole('6907', 'CLIENT_ACCOUNTANT', 'ACCOUNTS');
    clientAccountant = acc.token;
    relations = (
      await ctx.userWithRole('6908', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    await ctx.prisma.client.updateMany({
      where: { id: { in: [fx.ids.clientA, fx.ids.clientB] } },
      data: { accountantEmployeeId: acc.employeeId },
    });
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '6900000000000000001',
            mblNumber: 'AD69MBL1',
          }),
        )
        .expect(201)
    ).body.id;
    await ctx
      .api(clientAccountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/extra-lines`, {
        currency: 'EGP',
        description: 'THC',
        unitPrice: 300,
      })
      .expect(201);
    await ctx
      .api(clientAccountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
        noSettlement: true,
        version: (await view()).account.version,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
      })
      .expect(201);
  });
  afterAll(() => closeTestContext(ctx));

  it('changes approved invoices only', async () => {
    const pending = await adjust(
      relations,
      await invoice('CLEARANCE'),
      6000,
    ).expect(400);
    expect(pending.body.message).toContain('بعد اعتمادها');
    await ctx.prisma.invoice.updateMany({
      where: { shipmentId },
      data: { approvalStatus: 'APPROVED' },
    });
    await ctx.prisma.shipmentAccount.update({
      where: { shipmentId },
      data: { status: 'FINISHED' },
    });
  });

  it('financial relations applies it at once: the VAT again, the books on its day', async () => {
    // CLEARANCE 7000 + 10%
    const before = await gl();
    expect(before.CLEARANCE_REVENUE).toBe(7000);
    await adjust(relations, await invoice('CLEARANCE'), 6000).expect(201);
    const clearance = await invoice('CLEARANCE');
    expect(clearance).toMatchObject({
      subtotal: '6000',
      vatAmount: '600',
      total: '6600',
    });
    const [made] = (await view()).adjustments;
    expect(made).toMatchObject({
      status: 'APPLIED',
      deltaSubtotal: '-1000',
      deltaVat: '-100',
    });
    // issued at 7000 + 700, taken down by 1000 + 100 on the day it changed
    const after = await gl();
    expect(after.CLEARANCE_REVENUE).toBe(6000);
    expect(after.VAT_PAYABLE).toBe(600);
    expect(after.RECEIVABLE).toBe(-(6600 + 300));
    const vat = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/gl/vat?currency=EGP')
      .expect(200);
    const mine = (
      vat.body.invoices as {
        invoiceNo: string;
        vat: string;
        adjustment: boolean;
      }[]
    ).filter((i) => i.invoiceNo === clearance.invoiceNo);
    expect(mine.map((i) => [i.vat, i.adjustment])).toEqual([
      ['700.00', false],
      ['-100.00', true],
    ]);
  });

  it('the client accountant asks; financial relations rejects or approves', async () => {
    const statement = await invoice('STATEMENT');
    await adjust(clientAccountant, statement, 250).expect(201);
    expect((await invoice('STATEMENT')).total).toBe('300');
    const asked = (await view()).adjustments[0];
    expect(asked.status).toBe('PENDING');
    expect(
      await ctx.prisma.inboxItem.count({
        where: { kind: 'INVOICE_ADJUSTMENT', shipmentId },
      }),
    ).toBeGreaterThan(0);
    // one request at a time on a line
    await adjust(clientAccountant, statement, 200).expect(409);
    // the client accountant does not decide
    await ctx
      .api(clientAccountant)
      .post(`/api/finance/invoice-adjustments/${asked.id}/approve`)
      .expect(403);
    const rejected = await ctx
      .api(relations)
      .post(`/api/finance/invoice-adjustments/${asked.id}/reject`, {
        reason: 'لم يُتفق على ذلك',
      })
      .expect(201);
    expect(rejected.body.adjustments[0]).toMatchObject({
      status: 'REJECTED',
      rejectionReason: 'لم يُتفق على ذلك',
    });
    await adjust(clientAccountant, statement, 250).expect(201);
    const again = (await view()).adjustments[0];
    await ctx
      .api(relations)
      .post(`/api/finance/invoice-adjustments/${again.id}/approve`)
      .expect(201);
    expect((await invoice('STATEMENT')).total).toBe('250');
    // the client's statement: the invoice as issued, the change on its own line
    const ledger = await ctx
      .api(relations)
      .get(`/api/finance/clients/${fx.ids.clientA}/ledger`)
      .expect(200);
    const egp = ledger.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    const lines = egp.statement.lines as {
      kind: string;
      debit: string;
      credit: string;
    }[];
    expect(
      lines.filter((l) => l.kind === 'ADJUSTMENT').map((l) => l.credit),
    ).toEqual(expect.arrayContaining(['1100', '50']));
    // a discount lowers what was billed, it is not collected
    expect(egp.summary.collected).toBe('0');
    expect(egp.summary.billed).toBe(String(6600 + 250));
  });

  it('an invoice with an e-invoice serial takes a new one', async () => {
    const clearance = await invoice('CLEARANCE');
    await ctx.prisma.invoice.update({
      where: { id: clearance.id },
      data: { taxSerial: 'EG-6901' },
    });
    const none = await adjust(relations, clearance, 6500).expect(400);
    expect(none.body.message).toContain('السيريال الجديد');
    await adjust(relations, clearance, 6500, { taxSerial: 'EG-6901' }).expect(
      400,
    );
    await adjust(relations, clearance, 6500, { taxSerial: 'EG-6902' }).expect(
      201,
    );
    expect(await invoice('CLEARANCE')).toMatchObject({
      taxSerial: 'EG-6902',
      total: '7150',
    });
  });

  it('a shipment paid in full: the CEO only', async () => {
    await ctx.prisma.shipmentAccount.update({
      where: { shipmentId },
      data: { paymentStatus: 'PAID' },
    });
    const statement = await invoice('STATEMENT');
    const refused = await adjust(relations, statement, 200).expect(403);
    expect(refused.body.message).toContain('تعديل فواتير الشحنة بعد اعتمادها');
    await adjust(ctx.ceoToken, statement, 200).expect(201);
    expect((await invoice('STATEMENT')).total).toBe('200');
    // the books still balance
    const [books] = await ctx.prisma.$queryRaw<{ d: string; c: string }[]>`
      SELECT sum("debit")::text AS d, sum("credit")::text AS c FROM "gl_lines_v"`;
    expect(Number(books.d)).toBeCloseTo(Number(books.c), 2);
  });
});
