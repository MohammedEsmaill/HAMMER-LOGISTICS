import { shipmentFixtures } from './fixtures';
import {
  closeTestContext,
  createTestContext,
  PURPOSE,
  TestContext,
} from './helpers';

/**
 * The fixed lists: a row in use is stopped, never deleted (the refusal says where, with
 * IN_USE so the screen offers «إيقاف»); a stopped row stays on the old records; the
 * shipment items are added, renamed, stopped and deleted from the fixed lists.
 */
describe('Fixed lists: stop instead of delete (e2e)', () => {
  let ctx: TestContext;
  let shipmentId: number;

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(() => closeTestContext(ctx));

  it('a line in use: delete refused with where it is used; stopped, it stays on the shipment', async () => {
    const fx = await shipmentFixtures(ctx, '29');
    const line = await ctx
      .api(ctx.ceoToken)
      .post('/api/lookups/carriers', { name: 'TEST LINE 29', kind: 'SEA' })
      .expect(201);
    const created = await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          carrierId: line.body.id,
          referenceNumber: `29${'0'.repeat(16)}1`,
        }),
      )
      .expect(201);
    const listed = (
      await ctx
        .api(ctx.ceoToken)
        .get('/api/lookups/carriers?kind=SEA')
        .expect(200)
    ).body.find((c: { id: number }) => c.id === line.body.id);
    shipmentId = created.body.id;
    expect(listed).toMatchObject({ uses: 1, isActive: true });

    const refused = await ctx
      .api(ctx.ceoToken)
      .delete(`/api/lookups/carriers/${line.body.id}`)
      .expect(409);
    expect(refused.body.code).toBe('IN_USE');
    expect(refused.body.message).toContain('«TEST LINE 29» مستخدم في 1 شحنة');
    expect(refused.body.message).toContain(created.body.fileNo);
    expect(refused.body.message).toContain('أوقفه بدلاً من الحذف');

    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/lookups/carriers/${line.body.id}`, { isActive: false })
      .expect(200);
    const stopped = (
      await ctx
        .api(ctx.ceoToken)
        .get('/api/lookups/carriers?kind=SEA')
        .expect(200)
    ).body.find((c: { id: number }) => c.id === line.body.id);
    expect(stopped.isActive).toBe(false);
    const shipment = await ctx.prisma.shipment.findUniqueOrThrow({
      where: { id: created.body.id },
    });
    expect(shipment.carrierId).toBe(line.body.id);
    // and back
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/lookups/carriers/${line.body.id}`, { isActive: true })
      .expect(200);
  });

  it('a row nothing uses is deleted; a used port is refused the same way', async () => {
    const zone = await ctx
      .api(ctx.ceoToken)
      .post('/api/lookups/free-zones', { name: 'منطقة 29' })
      .expect(201);
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/lookups/free-zones/${zone.body.id}`)
      .expect(204);
    const port = await ctx.prisma.shipment.findUniqueOrThrow({
      where: { id: shipmentId },
      select: { loadingPort: { select: { id: true, name: true } } },
    });
    const refused = await ctx
      .api(ctx.ceoToken)
      .delete(`/api/lookups/ports/${port.loadingPort!.id}`)
      .expect(409);
    expect(refused.body).toMatchObject({ code: 'IN_USE' });
    expect(refused.body.message).toContain(
      `«${port.loadingPort!.name}» مستخدم في`,
    );
  });

  it('shipment items: added, renamed, stopped, deleted; one in use only stopped', async () => {
    const api = ctx.api(ctx.ceoToken);
    const item = await api
      .post('/api/finance/custodies/expense-types', { name: 'بند 29' })
      .expect(201);
    await api
      .post('/api/finance/custodies/expense-types', { name: 'بند 29' })
      .expect(400);
    await api
      .patch(`/api/finance/custodies/expense-types/${item.body.id}`, {
        name: 'بند 29 معدّل',
      })
      .expect(200);
    await api
      .patch(`/api/finance/custodies/expense-types/${item.body.id}`, {
        isActive: false,
      })
      .expect(200);
    const listed = (
      await api.get('/api/finance/custodies/expense-types').expect(200)
    ).body.find((t: { id: number }) => t.id === item.body.id);
    expect(listed).toMatchObject({
      name: 'بند 29 معدّل',
      isActive: false,
      uses: 0,
    });
    await api
      .delete(`/api/finance/custodies/expense-types/${item.body.id}`)
      .expect(200);

    // one with lines on it (a transfer's, named by its purpose): stopped, not deleted
    const bank = await api
      .post('/api/finance/accounts', {
        name: 'بنك 29',
        bankName: 'QNB',
        accountNumber: 'EG2900',
        currency: 'EGP',
        openingBalance: 50000,
      })
      .expect(201);
    const agency = await api
      .post('/api/finance/beneficiaries', {
        name: 'Line Agency 29',
        kind: 'SHIPPING_AGENCY',
      })
      .expect(201);
    const transfer = await api
      .post('/api/finance/custodies', {
        shipmentId,
        holderType: 'BANK_TRANSFER',
        bankAccountId: bank.body.id,
        beneficiaryId: agency.body.id,
        paymentMethod: 'TRANSFER',
        purposeId: PURPOSE.DO_AMENDMENT,
        receiptNo: '2901-26',
        amount: 1000,
      })
      .expect(201);
    const used = await ctx.prisma.expenseType.findFirstOrThrow({
      where: { custodyItems: { some: { custodyId: transfer.body.id } } },
    });
    const refused = await api
      .delete(`/api/finance/custodies/expense-types/${used.id}`)
      .expect(409);
    expect(refused.body.code).toBe('IN_USE');
    expect(refused.body.message).toContain('أوقفه بدلاً من الحذف');

    // named by the transfer purposes: renamed there
    const named = used;
    const row = (
      await api.get('/api/finance/custodies/expense-types').expect(200)
    ).body.find((t: { id: number }) => t.id === named.id);
    expect(row.namedBy).toBe('أغراض التحويل');
    const locked = await api
      .patch(`/api/finance/custodies/expense-types/${named.id}`, {
        name: `${named.name} 2`,
      })
      .expect(400);
    expect(locked.body.message).toContain('غيّره من هناك');
    // the switch still works on its own
    await api
      .patch(`/api/finance/custodies/expense-types/${named.id}`, {
        notBillable: false,
      })
      .expect(200);
  });
});
