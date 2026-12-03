import request from 'supertest';
import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

const PDF = Buffer.from('%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n');

describe('The TESTER role, and the CLEARANCE typed by hand (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let a: string;
  let b: string;
  let shipmentId: number;

  const shipment = () =>
    ctx.prisma.shipment.findUniqueOrThrow({ where: { id: shipmentId } });

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '82', '82');
    a = (await ctx.userWithRole('8205', 'TESTER', 'OPERATION')).token;
    b = (await ctx.userWithRole('8206', 'TESTER', 'OPERATION')).token;
    shipmentId = (
      await ctx
        .api(a)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '8200000000000000001',
            mblNumber: 'TS82MBL1',
          }),
        )
        .expect(201)
    ).body.id;
  });

  afterAll(async () => {
    await ctx
      .api(ctx.ceoToken)
      .patch('/api/settings/company', { quoteClearance: true });
    await closeTestContext(ctx);
  });

  it('sees and records, but not the master data or the system', async () => {
    const role = await ctx.prisma.role.findUniqueOrThrow({
      where: { name: 'TESTER' },
    });
    expect(role.permissions).toEqual(
      expect.arrayContaining([
        'records.own_only',
        'finance.approve',
        'shipments.create',
      ]),
    );
    expect(role.permissions).not.toEqual(
      expect.arrayContaining(['clients.manage']),
    );
    await ctx.api(a).post('/api/clients', { name: 'X' }).expect(403);
    await ctx.api(a).get('/api/roles').expect(403);
  });

  it('edits only the shipments it registered', async () => {
    const s = await shipment();
    await ctx
      .api(b)
      .patch(`/api/shipments/${shipmentId}/operation`, {
        version: s.version,
        vesselName: 'OTHER',
      })
      .expect(403);
    await ctx
      .api(a)
      .patch(`/api/shipments/${shipmentId}/operation`, {
        version: s.version,
        vesselName: 'MINE',
      })
      .expect(200);
  });

  it('deletes only the files it uploaded', async () => {
    const types = await ctx
      .api(a)
      .get('/api/shipment-document-types')
      .expect(200);
    const res = await request(ctx.app.getHttpServer())
      .post(`/api/shipments/${shipmentId}/documents`)
      .set('Authorization', `Bearer ${a}`)
      .field('typeId', String(types.body[0].id))
      .attach('file', PDF, {
        filename: 'a.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);
    await ctx
      .api(b)
      .delete(`/api/shipments/${shipmentId}/documents/${res.body.id}`)
      .expect(403);
    await ctx
      .api(a)
      .delete(`/api/shipments/${shipmentId}/documents/${res.body.id}`)
      .expect(204);
  });

  it('issues the CLEARANCE with the amount typed, while the quote is off', async () => {
    await ctx
      .api(ctx.ceoToken)
      .patch('/api/settings/company', { quoteClearance: false })
      .expect(200);
    const view = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/shipment-accounts/${shipmentId}`)
      .expect(200);
    expect(view.body.quoteClearance).toBe(false);
    // the quote stays as a suggestion
    expect(Number(view.body.clearanceQuote.amount)).toBeGreaterThan(0);
    const finish = (body: object) =>
      ctx
        .api(ctx.ceoToken)
        .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
          noSettlement: true,
          version: view.body.account.version,
          confirmNoCertificate: true,
          confirmEarlyStage: true,
          ...body,
        });
    await finish({}).expect(400);
    await finish({
      clearanceAmount: 4321,
      clearanceDescription: 'CLEARANCE FEES',
    }).expect(201);
    const invoice = await ctx.prisma.invoice.findFirstOrThrow({
      where: { shipmentId, type: 'CLEARANCE' },
      include: { lines: true },
    });
    expect(invoice.subtotal.toString()).toBe('4321');
    expect(invoice.lines[0]).toMatchObject({ description: 'CLEARANCE FEES' });
  });

  it('a factory needs no quote', async () => {
    const client = await ctx.prisma.client.findFirstOrThrow({
      where: { id: fx.ids.clientA },
    });
    const res = await ctx
      .api(ctx.ceoToken)
      .post(`/api/clients/${client.id}/factories`, {
        name: 'NO QUOTE FACTORY',
        taxNumber: '882000009',
        commercialRegister: '1',
        address: 'ALEX',
      })
      .expect(201);
    expect(res.body.quoteFinalBase).toBe('0');
  });
});
