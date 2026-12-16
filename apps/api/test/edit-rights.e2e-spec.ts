import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * The grantable edit rights: an approved document (it goes back to review), a closed
 * day, a closed month, and a shipment whose invoices were issued.
 */
describe('Edit rights given by the CEO (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let recorder: string;
  let editor: string;
  let dayEditor: string;
  let shipmentEditor: string;
  let bank: number;
  let shipmentId: number;

  const role = (name: string, permissions: string[]) =>
    ctx.prisma.role.create({ data: { name, permissions } });
  const expense = async (token: string, amount = 500) =>
    (
      await ctx
        .api(token)
        .post('/api/finance/expenses', {
          expenseType: 'أدوات كتابية للصلاحيات',
          payee: 'مكتبة',
          amount,
          receiptNo: `E51-${amount}`,
          accountId: bank,
          paymentMethod: 'TRANSFER',
          reference: `FT51${amount}`,
        })
        .expect(201)
    ).body.id as number;
  const doc = (id: number) =>
    ctx.prisma.generalExpense.findUniqueOrThrow({ where: { id } });
  const edit = async (
    token: string,
    id: number,
    amount: number,
    status: number,
  ) =>
    ctx
      .api(token)
      .patch(`/api/finance/expenses/${id}`, {
        version: (await doc(id)).version,
        amount,
      })
      .expect(status);

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '51', '51');
    recorder = (await ctx.userWithRole('5110', 'ACCOUNTANT', 'ACCOUNTS')).token;
    await role('EDIT_APPROVED_51', [
      'finance.expenses.manage',
      'finance.edit.approved',
    ]);
    await role('EDIT_DAYS_51', [
      'finance.expenses.manage',
      'finance.edit.approved',
      'finance.edit.closed-day',
    ]);
    await role('EDIT_SHIPMENTS_51', [
      'shipments.view.all',
      'shipments.basic.update',
      'shipments.edit.invoiced',
    ]);
    editor = (await ctx.userWithRole('5111', 'EDIT_APPROVED_51', 'ACCOUNTS'))
      .token;
    dayEditor = (await ctx.userWithRole('5112', 'EDIT_DAYS_51', 'ACCOUNTS'))
      .token;
    shipmentEditor = (
      await ctx.userWithRole('5113', 'EDIT_SHIPMENTS_51', 'SCAN')
    ).token;
    bank = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك الصلاحيات',
          bankName: 'CIB',
          accountNumber: 'EG5100',
          currency: 'EGP',
          openingBalance: 50000,
        })
        .expect(201)
    ).body.id;
    await ctx
      .api(ctx.ceoToken)
      .post('/api/finance/expenses/types', {
        name: 'أدوات كتابية للصلاحيات',
        category: 'GENERAL_EXPENSES',
      })
      .expect(201);
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: '5100000000000000001',
            mblNumber: 'CN51MBL1',
          }),
        )
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('an approved document: refused to its recorder, edited by the right and sent back to review', async () => {
    const id = await expense(recorder, 500);
    await ctx.prisma.generalExpense.update({
      where: { id },
      data: { approvalStatus: 'APPROVED' },
    });
    await edit(recorder, id, 600, 403);
    await edit(editor, id, 600, 200);
    const after = await doc(id);
    expect(after.amount.toString()).toBe('600');
    expect(after.approvalStatus).toBe('PENDING');
    // the CEO's own edit keeps it approved
    await ctx.prisma.generalExpense.update({
      where: { id },
      data: { approvalStatus: 'APPROVED' },
    });
    await edit(ctx.ceoToken, id, 650, 200);
    expect((await doc(id)).approvalStatus).toBe('APPROVED');
  });

  it('a closed day: refused without the right, edited with it', async () => {
    const id = await expense(recorder, 700);
    // recorded on a past day (closed since midnight)
    const past = new Date(Date.now() - 3 * 86400000);
    const day = new Date(past.toISOString().slice(0, 10));
    await ctx.prisma.generalExpense.update({
      where: { id },
      data: { expenseDate: day, approvalStatus: 'APPROVED' },
    });
    const refused = await edit(editor, id, 710, 400);
    expect(refused.body.message).toContain('اليوميات المغلقة');
    await edit(dayEditor, id, 710, 200);
    expect((await doc(id)).amount.toString()).toBe('710');
  });

  it("a shipment whose invoices were issued: its data locked but to the right's holder", async () => {
    await ctx.prisma.shipmentAccount.upsert({
      where: { shipmentId },
      update: { status: 'FINISHED' },
      create: { shipmentId, status: 'FINISHED' },
    });
    const version = async () =>
      (
        await ctx.prisma.shipment.findUniqueOrThrow({
          where: { id: shipmentId },
        })
      ).version;
    const refused = await ctx
      .api(fx.tokens.scan)
      .patch(`/api/shipments/${shipmentId}/basic`, {
        version: await version(),
        packagesCount: 12,
      })
      .expect(403);
    expect(refused.body.message).toContain('صدرت فواتير');
    await ctx
      .api(shipmentEditor)
      .patch(`/api/shipments/${shipmentId}/basic`, {
        version: await version(),
        packagesCount: 12,
      })
      .expect(200);
  });
});
