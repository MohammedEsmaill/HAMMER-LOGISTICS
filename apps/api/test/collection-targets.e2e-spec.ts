import { ShipmentFixtures, shipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

interface Row {
  id: number;
  type: string;
  total: string;
  collected: string;
  remaining: string | null;
}
interface Paid {
  id: number;
  applied: string;
  via: string;
  invoices: string[];
  by: string;
}

/**
 * Dec 2026: financial relations collects on chosen invoices (of one shipment or several),
 * which are paid first; the rest of the collection, or one on the account, pays the oldest.
 * The shipment's collections: its invoices with what was collected and what is left, and
 * every collection that reached it with its date and who recorded it.
 */
describe('Collections on chosen invoices and a shipment’s collections (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let clientAccountant: string;
  let relations: string;
  let first: number;
  let second: number;

  const shipment = async (n: string) =>
    (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `580000000000000000${n}`,
            mblNumber: `CT58MBL${n}`,
          }),
        )
        .expect(201)
    ).body.id as number;
  const bill = async (id: number, statement: number) => {
    await ctx
      .api(clientAccountant)
      .post(`/api/finance/shipment-accounts/${id}/extra-lines`, {
        currency: 'EGP',
        description: 'THC',
        unitPrice: statement,
      })
      .expect(201);
    const view = await ctx
      .api(clientAccountant)
      .get(`/api/finance/shipment-accounts/${id}`)
      .expect(200);
    await ctx
      .api(clientAccountant)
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
    await ctx.prisma.shipmentAccount.update({
      where: { shipmentId: id },
      data: { status: 'FINISHED' },
    });
  };
  const ofShipment = async (id: number) =>
    (
      await ctx
        .api(relations)
        .get(`/api/finance/collections/shipment/${id}`)
        .expect(200)
    ).body as { invoices: Row[]; collections: Paid[] };
  const collect = (body: object, status = 201) =>
    ctx
      .api(relations)
      .post('/api/finance/collections', {
        clientId: fx.ids.clientA,
        currency: 'EGP',
        method: 'CASH',
        ...body,
      })
      .expect(status);

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '58', '58');
    const acc = await ctx.userWithRole('5807', 'CLIENT_ACCOUNTANT', 'ACCOUNTS');
    clientAccountant = acc.token;
    relations = (
      await ctx.userWithRole('5808', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    await ctx.prisma.client.updateMany({
      where: { id: { in: [fx.ids.clientA, fx.ids.clientB] } },
      data: { accountantEmployeeId: acc.employeeId },
    });
    first = await shipment('1');
    second = await shipment('2');
    // each: STATEMENT + CLEARANCE 7000 + 10%
    await bill(first, 300);
    await bill(second, 500);
  });
  afterAll(() => closeTestContext(ctx));

  it('lists the client’s invoices still owed, with what is left on each', async () => {
    const open = await ctx
      .api(relations)
      .get(`/api/finance/clients/${fx.ids.clientA}/open-invoices`)
      .expect(200);
    expect(
      (open.body as { remaining: string; shipment: { id: number } }[]).map(
        (i) => [i.shipment.id, i.remaining],
      ),
    ).toEqual(
      expect.arrayContaining([
        [first, '300'],
        [first, '7700'],
        [second, '500'],
        [second, '7700'],
      ]),
    );
  });

  it('pays the chosen invoices first, not the oldest', async () => {
    const mine = (await ofShipment(second)).invoices;
    const clearance = mine.find((i) => i.type === 'CLEARANCE')!;
    const statement = mine.find((i) => i.type === 'STATEMENT')!;
    // more than the collection, or someone else's invoice: refused
    await collect(
      { amount: 100, targets: [{ invoiceId: clearance.id, amount: 200 }] },
      400,
    );
    const theirs = await ctx.prisma.invoice.findFirst({
      where: { shipment: { clientId: { not: fx.ids.clientA } } },
    });
    if (theirs)
      await collect(
        { amount: 100, targets: [{ invoiceId: theirs.id, amount: 100 }] },
        400,
      );
    await collect({
      amount: 8000,
      targets: [
        { invoiceId: clearance.id, amount: 7700 },
        { invoiceId: statement.id, amount: 300 },
      ],
    });
    const after = await ofShipment(second);
    expect(
      after.invoices.map((i) => [i.type, i.collected, i.remaining]),
    ).toEqual([
      ['STATEMENT', '300', '200'],
      ['CLEARANCE', '7700', '0'],
    ]);
    expect(after.collections).toEqual([
      expect.objectContaining({ applied: '8000', via: 'INVOICE' }),
    ]);
    expect(after.collections[0].invoices).toHaveLength(2);
    expect(after.collections[0].by).toBeTruthy();
    // the oldest shipment is untouched
    const firstOne = await ofShipment(first);
    expect(firstOne.invoices.every((i) => i.collected === '0')).toBe(true);
  });

  it('one on the account pays the oldest, and shows on the shipment it reached', async () => {
    await collect({ amount: 1000 });
    const firstOne = await ofShipment(first);
    expect(firstOne.invoices.reduce((t, i) => t + Number(i.collected), 0)).toBe(
      1000,
    );
    expect(firstOne.collections).toEqual([
      expect.objectContaining({ applied: '1000', via: 'ACCOUNT' }),
    ]);
    // the client's statement names the chosen invoices
    const ledger = await ctx
      .api(relations)
      .get(`/api/finance/clients/${fx.ids.clientA}/ledger`)
      .expect(200);
    const egp = ledger.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    expect(
      (egp.statement.lines as { label: string }[]).some((l) =>
        l.label.includes('على HL'),
      ),
    ).toBe(true);
  });
});
