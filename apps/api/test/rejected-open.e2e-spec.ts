import { NotificationsService } from '../src/notifications/notifications.service';
import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('A rejected operation waits for its correction: no invoices, no month close, a morning reminder (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: { token: string; userId: number };
  let auditor: string;
  let card: number;
  let shipmentId: number;
  let paymentId: number;

  const month = () => new Date().toISOString().slice(0, 7);

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '42', '42');
    accountant = await ctx.userWithRole('4210', 'ACCOUNTANT', 'ACCOUNTS');
    auditor = (await ctx.userWithRole('4211', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    card = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'فيزا المرفوض',
          bankName: 'QNB',
          accountNumber: '4201',
          currency: 'EGP',
          openingBalance: 5000,
          card: true,
        })
        .expect(201)
    ).body.id;
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '4200000000000000001',
            mblNumber: 'CN42MBL1',
          }),
        )
        .expect(201)
    ).body.id;
    const floors = await ctx.prisma.expenseType.findFirstOrThrow({
      where: { name: 'أرضيات', scope: 'SHIPMENT' },
    });
    const paid = await ctx
      .api(accountant.token)
      .post('/api/finance/card-payments', {
        accountId: card,
        shipmentId,
        expenseTypeId: floors.id,
        amount: 800,
        reference: 'V-42-1',
      })
      .expect(201);
    paymentId = paid.body.id;
    await ctx
      .api(auditor)
      .post(`/api/finance/approvals/CARD/${paymentId}/reject`, {
        version: paid.body.version,
        reason: 'المبلغ غلط',
      })
      .expect(201);
  });

  afterAll(() => closeTestContext(ctx));

  it('its money stays out while it waits', async () => {
    const c = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id: card },
    });
    expect(c.balance.toString()).toBe('4200');
  });

  it('the shipment issues no invoices while it is rejected', async () => {
    const res = await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
        noSettlement: true,
        version: 0,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
      })
      .expect(400);
    expect(res.body.message).toContain('V-42-1');
  });

  it('the month does not close while it is rejected', async () => {
    const res = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/months/${month()}/check`)
      .expect(200);
    expect(JSON.stringify(res.body)).toContain(`VC-${paymentId}`);
  });

  it('its recorder hears of it each morning', async () => {
    await ctx.app.get(NotificationsService).rejectedOpen();
    const alert = await ctx.prisma.inboxItem.findFirstOrThrow({
      where: { kind: 'REJECTED_OPEN', userId: accountant.userId },
    });
    expect(alert.body).toContain(`إيصال فيزا #${paymentId}`);
  });

  it('cancelled, it no longer holds the shipment back', async () => {
    const p = await ctx.prisma.cardPayment.findUniqueOrThrow({
      where: { id: paymentId },
    });
    await ctx
      .api(accountant.token)
      .post(`/api/finance/cancellations/CARD/${paymentId}`, {
        reason: 'سُجل بالخطأ',
        version: p.version,
      })
      .expect(201);
    const res = await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
        noSettlement: true,
        version: 0,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
      });
    expect(JSON.stringify(res.body)).not.toContain('V-42-1');
  });
});
