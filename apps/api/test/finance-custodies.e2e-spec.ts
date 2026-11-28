import { NotificationsService } from '../src/notifications/notifications.service';
import { CLEARER_PRICES, shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/** A valid ISO 6346 number for an owner code + 6 digits. */
function containerNo(prefix: string): string {
  const values: Record<string, number> = {};
  let n = 10;
  for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    if (n % 11 === 0) n++;
    values[l] = n++;
  }
  let sum = 0;
  for (let i = 0; i < 10; i++)
    sum += (values[prefix[i]] ?? Number(prefix[i])) * 2 ** i;
  return `${prefix}${(sum % 11) % 10}`;
}

describe('Finance: custodies, clearer fees, statements (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let treasury: string;
  let accountant: string;
  let manager: string;
  let relations: string;
  let clearerToken: string;
  let agentId: number;
  let cashEgp: number;
  let cashUsd: number;
  let bankEgp: number;
  let shipmentId: number;
  let shipmentVersion: number;
  let agencyId: number;

  const balance = async (id: number) =>
    Number(
      (await ctx.prisma.moneyAccount.findUniqueOrThrow({ where: { id } }))
        .balance,
    );
  const version = async (id: number) =>
    (await ctx.prisma.custody.findUniqueOrThrow({ where: { id } })).version;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '8');
    treasury = (await ctx.userWithRole('921', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    accountant = (await ctx.userWithRole('922', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    manager = (await ctx.userWithRole('925', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    relations = (
      await ctx.userWithRole('923', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    agentId = (
      await ctx.prisma.employee.create({
        data: {
          code: '924',
          fullName: 'مندوب التوكيلات',
          nationalId: '29001010009240',
          phone: '01000000924',
          department: 'AGENTS',
          jobTitle: 'Agent',
          hireDate: new Date('2024-01-01'),
        },
      })
    ).id;
    const clearerRole = await ctx.prisma.role.findUniqueOrThrow({
      where: { name: 'CLEARER' },
    });
    await ctx
      .api(ctx.ceoToken)
      .post('/api/users', {
        accountType: 'CLEARER',
        ownerId: fx.ids.clearer,
        email: 'clearer8@hammerline.com',
        password: 'Passw0rd1',
        roleId: clearerRole.id,
      })
      .expect(201);
    clearerToken = await ctx.login('clearer8@hammerline.com', 'Passw0rd1');

    const boxes = await ctx.prisma.moneyAccount.findMany({
      where: { type: 'CASH' },
    });
    cashEgp = boxes.find((b) => b.currency === 'EGP')!.id;
    cashUsd = boxes.find((b) => b.currency === 'USD')!.id;
    bankEgp = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك العهد',
          bankName: 'بنك مصر',
          accountNumber: '8800112233',
          currency: 'EGP',
          openingBalance: 50000,
        })
        .expect(201)
    ).body.id;
    for (const [accountId, amount] of [
      [cashEgp, 100000],
      [cashUsd, 5000],
    ]) {
      await ctx
        .api(treasury)
        .post('/api/finance/other-movements', {
          accountId,
          kind: 'FUNDING',
          amount,
          reason: 'تمويل العهد',
        })
        .expect(201);
    }
    const shipment = await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          containers: [
            {
              containerNo: containerNo('MSKU800001'),
              type: 'HQ40',
              weight: 1000,
            },
            {
              containerNo: containerNo('MSKU800002'),
              type: 'HQ40',
              weight: 1000,
            },
            {
              containerNo: containerNo('MSKU800003'),
              type: 'HQ20',
              weight: 1000,
            },
          ],
        }),
      )
      .expect(201);
    shipmentId = shipment.body.id;
    shipmentVersion = shipment.body.version;
  });

  afterAll(() => closeTestContext(ctx));

  describe('agent custody', () => {
    let id: number;

    it('pays the agent out of the EGP cash box and numbers the custody', async () => {
      const start = await balance(cashEgp);
      const res = await ctx
        .api(treasury)
        .post('/api/finance/custodies', {
          shipmentId,
          holderType: 'AGENT',
          agentEmployeeId: agentId,
          purpose: 'UNLOADING',
          amount: 5000,
        })
        .expect(201);
      id = res.body.id;
      expect(res.body.custodyNo).toMatch(/^CU\d{2}-\d{4}$/);
      expect(res.body.currency).toBe('EGP');
      expect(await balance(cashEgp)).toBe(start - 5000);
    });

    it('reminds in the bell (no WhatsApp) of a custody open over 5 days, once a week', async () => {
      const notifications = ctx.app.get(NotificationsService);
      const custody = await ctx.prisma.custody.findUniqueOrThrow({
        where: { id },
      });
      const issued = custody.issueDate;
      await ctx.prisma.custody.update({
        where: { id },
        data: { issueDate: new Date(issued.getTime() - 6 * 86_400_000) },
      });
      try {
        await notifications.openCustodies();
        await notifications.openCustodies(); // once per week
        const items = await ctx.prisma.inboxItem.findMany({
          where: { dedupeKey: `CUSTODY_OPEN:${id}:0` },
        });
        const users = items.map((i) => i.userId);
        // who issued it, and who settles custodies
        expect(users).toContain(custody.createdById);
        expect(items.length).toBeGreaterThanOrEqual(2);
        expect(new Set(users).size).toBe(users.length);
        expect(items[0]).toMatchObject({ kind: 'CUSTODY_OPEN' });
        expect(items[0].title).toContain(custody.custodyNo);
        expect(
          await ctx.prisma.notification.count({
            where: { text: { contains: custody.custodyNo } },
          }),
        ).toBe(0);
      } finally {
        await ctx.prisma.custody.update({
          where: { id },
          data: { issueDate: issued },
        });
      }
    });

    it('refuses an employee outside the agents department, and a clearer purpose', async () => {
      await ctx
        .api(treasury)
        .post('/api/finance/custodies', {
          shipmentId,
          holderType: 'AGENT',
          agentEmployeeId: fx.employees.opsA,
          purpose: 'UNLOADING',
          amount: 10,
        })
        .expect(400);
      await ctx
        .api(treasury)
        .post('/api/finance/custodies', {
          shipmentId,
          holderType: 'AGENT',
          agentEmployeeId: agentId,
          purpose: 'CLEARANCE',
          amount: 10,
        })
        .expect(400);
    });

    it('cannot be approved before it is settled', async () => {
      await ctx
        .api(manager)
        .post(`/api/finance/approvals/CUSTODY/${id}/review`, {
          version: await version(id),
        })
        .expect(400);
    });

    it('may not overspend', async () => {
      const res = await ctx
        .api(accountant)
        .post(`/api/finance/custodies/${id}/settlement`, {
          version: await version(id),
          items: [{ expenseType: 'تفريغ', amount: 5200, receiptNo: '1001' }],
        })
        .expect(400);
      expect(res.body.message).toContain('للمستخلص بس');
    });

    it('needs a receipt number or a description on each item', async () => {
      await ctx
        .api(accountant)
        .post(`/api/finance/custodies/${id}/settlement`, {
          version: await version(id),
          items: [{ expenseType: 'تفريغ', amount: 100 }],
        })
        .expect(400);
    });

    it('settles: the rest comes back to the cash box', async () => {
      const start = await balance(cashEgp);
      const res = await ctx
        .api(accountant)
        .post(`/api/finance/custodies/${id}/settlement`, {
          version: await version(id),
          items: [
            { expenseType: 'تفريغ', amount: 3200, receiptNo: '1001' },
            {
              expenseType: 'أرضيات',
              amount: 1000,
              description: 'أرضيات 3 أيام',
            },
          ],
        })
        .expect(201);
      expect(res.body).toMatchObject({
        status: 'SETTLED',
        spentAmount: '4200',
        returnedAmount: '800',
        extraAmount: '0',
      });
      expect(res.body.items).toHaveLength(2);
      expect(await balance(cashEgp)).toBe(start + 800);
    });

    it('then joins the approval list', async () => {
      await ctx
        .api(manager)
        .post(`/api/finance/approvals/CUSTODY/${id}/review`, {
          version: await version(id),
        })
        .expect(201);
    });
  });

  describe('WAY OUT and bank transfer', () => {
    it('pays WAY OUT in dollars from the USD cash box', async () => {
      const start = await balance(cashUsd);
      const res = await ctx
        .api(treasury)
        .post('/api/finance/custodies', {
          shipmentId,
          holderType: 'WAY_OUT',
          purpose: 'RELEASE',
          amount: 700,
        })
        .expect(201);
      expect(res.body.currency).toBe('USD');
      expect(await balance(cashUsd)).toBe(start - 700);
    });

    it('keeps the external accounts paid into (beneficiaries)', async () => {
      const res = await ctx
        .api(treasury)
        .post('/api/finance/beneficiaries', {
          name: 'توكيل ميرسك',
          kind: 'SHIPPING_AGENCY',
          bankName: 'CIB',
          accountNumber: 'eg12 0001 0002 0003',
        })
        .expect(201);
      agencyId = res.body.id;
      expect(res.body.accountNumber).toBe('EG12000100020003');
      await ctx
        .api(treasury)
        .post('/api/finance/beneficiaries', {
          name: 'مكرر',
          kind: 'OTHER',
          bankName: 'CIB',
          accountNumber: 'EG12000100020003',
        })
        .expect(409);
      await ctx
        .api(treasury)
        .post('/api/finance/beneficiaries', {
          name: 'مستخلص من غير ربط',
          kind: 'CLEARER',
          bankName: 'NBE',
          accountNumber: '55667788',
        })
        .expect(400);
    });

    it('a bank transfer names the account that received it', async () => {
      await ctx
        .api(treasury)
        .post('/api/finance/custodies', {
          shipmentId,
          holderType: 'BANK_TRANSFER',
          bankAccountId: bankEgp,
          amount: 2500,
        })
        .expect(400);
    });

    it('a bank transfer is spent exactly', async () => {
      const res = await ctx
        .api(treasury)
        .post('/api/finance/custodies', {
          shipmentId,
          holderType: 'BANK_TRANSFER',
          bankAccountId: bankEgp,
          beneficiaryId: agencyId,
          paymentMethod: 'TRANSFER',
          transferRef: 'trf-9921',
          amount: 2500,
        })
        .expect(201);
      expect(res.body.beneficiary.name).toBe('توكيل ميرسك');
      expect(res.body.transferRef).toBe('TRF-9921');
      await ctx
        .api(accountant)
        .post(`/api/finance/custodies/${res.body.id}/settlement`, {
          version: res.body.version,
          items: [
            { expenseType: 'رسوم جمركية', amount: 2400, receiptNo: '7001' },
          ],
        })
        .expect(400);
      await ctx
        .api(accountant)
        .post(`/api/finance/custodies/${res.body.id}/settlement`, {
          version: res.body.version,
          items: [
            { expenseType: 'رسوم جمركية', amount: 2500, receiptNo: '7001' },
          ],
        })
        .expect(201);
      expect(await balance(bankEgp)).toBe(47500);
    });
  });

  describe('clearer custody and fee', () => {
    let id: number;
    let feeId: number;

    it('goes to the shipment clearer only', async () => {
      const res = await ctx
        .api(treasury)
        .post('/api/finance/custodies', {
          shipmentId,
          holderType: 'CLEARER',
          purpose: 'CLEARANCE',
          amount: 4000,
        })
        .expect(201);
      id = res.body.id;
      expect(res.body.clearer.id).toBe(fx.ids.clearer);
    });

    it('may overspend: the difference is paid out, and the fee is computed', async () => {
      const start = await balance(cashEgp);
      const res = await ctx
        .api(accountant)
        .post(`/api/finance/custodies/${id}/settlement`, {
          version: await version(id),
          items: [
            { expenseType: 'تخليص', amount: 3000, receiptNo: '1001' },
            { expenseType: 'صرف', amount: 1500, receiptNo: '2002' },
          ],
        })
        .expect(201);
      expect(res.body).toMatchObject({
        spentAmount: '4500',
        extraAmount: '500',
        returnedAmount: '0',
      });
      expect(await balance(cashEgp)).toBe(start - 500);
      // receipt 1001 is also on the agent custody: a warning, not an error
      expect(res.body.duplicateReceipts).toEqual([
        expect.objectContaining({ receiptNo: '1001' }),
      ]);
      // final, 3 containers: 3000 + 700 × 2
      const fee = await ctx.prisma.clearerFee.findUniqueOrThrow({
        where: { shipmentId },
      });
      feeId = fee.id;
      expect(Number(fee.amount)).toBe(4400);
    });

    it('a re-settlement replaces the items and keeps one fee', async () => {
      const start = await balance(cashEgp);
      await ctx
        .api(accountant)
        .post(`/api/finance/custodies/${id}/settlement`, {
          version: await version(id),
          items: [{ expenseType: 'تخليص', amount: 3800, receiptNo: '1003' }],
        })
        .expect(201);
      // was 500 over, paid back to the box; the 200 left is kept by the clearer
      expect(await balance(cashEgp)).toBe(start + 500);
      const custody = await ctx.prisma.custody.findUniqueOrThrow({
        where: { id },
      });
      expect(Number(custody.keptAmount)).toBe(200);
      expect(Number(custody.returnedAmount)).toBe(0);
      expect(await ctx.prisma.clearerFee.count({ where: { shipmentId } })).toBe(
        1,
      );
    });

    it('fixes the clearer and adjusts the fee when containers change', async () => {
      const other = await ctx
        .api(ctx.ceoToken)
        .post('/api/clearers', {
          fullName: 'مستخلص تاني',
          phone: '01260080002',
          nationalId: '26010100080002',
          importFinalBase: 1,
          importTemporaryBase: 1,
          importExtraContainer: 1,
          exportBase: 1,
          exportExtraContainer: 1,
        })
        .expect(201);
      await ctx
        .api(fx.tokens.scan)
        .patch(`/api/shipments/${shipmentId}/basic`, {
          version: shipmentVersion,
          clearerId: other.body.id,
        })
        .expect(400);
      const res = await ctx
        .api(fx.tokens.scan)
        .patch(`/api/shipments/${shipmentId}/basic`, {
          version: shipmentVersion,
          containers: [
            {
              containerNo: containerNo('MSKU800001'),
              type: 'HQ40',
              weight: 1000,
            },
            {
              containerNo: containerNo('MSKU800002'),
              type: 'HQ40',
              weight: 1000,
            },
          ],
        })
        .expect(200);
      shipmentVersion = res.body.version;
      const fee = await ctx
        .api(treasury)
        .get(`/api/finance/clearer-fees/${feeId}`)
        .expect(200);
      // what the clearer kept of his custody comes off his fee
      expect(fee.body).toMatchObject({
        total: '3700',
        paid: '0',
        offset: '200',
        remaining: '3500',
      });
      expect(fee.body.offsets[0]).toMatchObject({ amount: '200' });
      expect(fee.body.adjustments[0]).toMatchObject({
        reason: 'CONTAINERS_CHANGED',
        amount: '-700',
      });
    });

    it('pays a fee by bank transfer into the clearer own account only', async () => {
      const own = await ctx
        .api(treasury)
        .post('/api/finance/beneficiaries', {
          name: 'حساب المستخلص',
          kind: 'CLEARER',
          clearerId: fx.ids.clearer,
          bankName: 'NBE',
          accountNumber: '8800990011',
        })
        .expect(201);
      await ctx
        .api(treasury)
        .post('/api/finance/clearer-fees/payments', {
          feeId,
          amount: 500,
          accountId: bankEgp,
        })
        .expect(400);
      await ctx
        .api(treasury)
        .post('/api/finance/clearer-fees/payments', {
          feeId,
          amount: 500,
          accountId: bankEgp,
          beneficiaryId: agencyId,
        })
        .expect(400);
      const pay = {
        feeId,
        accountId: bankEgp,
        beneficiaryId: own.body.id,
        paymentMethod: 'TRANSFER',
        transferRef: 'TR-1',
      };
      // paid once, the whole remaining
      const partial = await ctx.api(treasury).post('/api/finance/clearer-fees/payments', { ...pay, amount: 500 }).expect(400);
      expect(partial.body.message).toContain('3,500.00');
      const bankBefore = await balance(bankEgp);
      const res = await ctx
        .api(treasury)
        .post('/api/finance/clearer-fees/payments', { ...pay, amount: 3500 })
        .expect(201);
      expect(res.body.beneficiary.name).toBe('حساب المستخلص');
      expect(await balance(bankEgp)).toBe(bankBefore - 3500);
    });

    it('pays a shipment fee once: then it is paid, and a second payment is refused', async () => {
      const fee = await ctx.api(treasury).get(`/api/finance/clearer-fees?shipmentId=${shipmentId}`).expect(200);
      expect(fee.body.items[0]).toMatchObject({ status: 'PAID', remaining: '0' });
      const res = await ctx
        .api(treasury)
        .post('/api/finance/clearer-fees/payments', { feeId, amount: 1 })
        .expect(400);
      expect(res.body.message).toContain('اتصرفت قبل كده');
      const unpaid = await ctx.api(treasury).get('/api/finance/clearer-fees?unpaid=true').expect(200);
      expect(unpaid.body.items.map((f: { id: number }) => f.id)).not.toContain(feeId);
    });

    it('only the CEO adjusts a fee, with a reason', async () => {
      await ctx
        .api(treasury)
        .post('/api/finance/clearer-fees/adjustments', {
          feeId,
          amount: 300,
          notes: 'شغل زيادة',
        })
        .expect(403);
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/clearer-fees/adjustments', {
          feeId,
          amount: 300,
          notes: '',
        })
        .expect(400);
      const res = await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/clearer-fees/adjustments', {
          feeId,
          amount: 300,
          notes: 'معاينة إضافية',
        })
        .expect(201);
      expect(res.body).toMatchObject({ total: '4000', remaining: '300' });
    });

    it('builds the clearer statement from the documents', async () => {
      const res = await ctx
        .api(treasury)
        .get(`/api/finance/ledgers/clearers/${fx.ids.clearer}`)
        .expect(200);
      // debit: issue 4000 + payments 3500 + the −700 containers adjustment;
      // credit: items 3800 + fee 4400 + the CEO's 300 (the 200 kept stays in the issue line)
      expect(res.body.totals).toEqual({
        debit: '8200',
        credit: '8500',
        balance: '-300',
      });
      expect(res.body.lines.at(-1).balance).toBe('-300');
    });

    it('lets the clearer see their own statement only', async () => {
      const own = await ctx
        .api(clearerToken)
        .get('/api/finance/ledgers/me')
        .expect(200);
      expect(own.body.totals.balance).toBe('-300');
      await ctx
        .api(clearerToken)
        .get(`/api/finance/ledgers/clearers/${fx.ids.clearer}`)
        .expect(403);
      await ctx
        .api(relations)
        .get(`/api/finance/ledgers/clearers/${fx.ids.clearer}`)
        .expect(200);
    });

    it('lists the agent statement: issued, accounted for, returned', async () => {
      const res = await ctx
        .api(relations)
        .get(`/api/finance/ledgers/agents/${agentId}`)
        .expect(200);
      expect(res.body.totals).toEqual({
        debit: '5000',
        credit: '5000',
        balance: '0',
      });
    });
  });

  describe('one clearer custody per shipment: moving it, cancelling it', () => {
    let a: number;
    let b: number;
    let otherClearerShipment: number;
    let custody: { id: number; version: number };

    const ship = async (prefix: string, extra = {}) =>
      (
        await ctx
          .api(fx.tokens.scan)
          .post('/api/shipments', fx.seaImport({ containers: [{ containerNo: containerNo(prefix), type: 'HQ40', weight: 1000 }], ...extra }))
          .expect(201)
      ).body.id as number;

    beforeAll(async () => {
      a = await ship('MSKU870001');
      b = await ship('MSKU870002');
      const other = await ctx
        .api(ctx.ceoToken)
        .post('/api/clearers', { fullName: 'مستخلص تاني للعهد', phone: '01260087001', nationalId: '26010100087001', ...CLEARER_PRICES })
        .expect(201);
      otherClearerShipment = await ship('MSKU870003', { clearerId: other.body.id });
    });

    it('refuses a second clearer custody on a shipment, and has no purpose', async () => {
      const res = await ctx.api(treasury).post('/api/finance/custodies', { shipmentId: a, holderType: 'CLEARER', purpose: 'CLEARANCE', amount: 1000 }).expect(201);
      expect(res.body.purpose).toBeNull();
      custody = { id: res.body.id, version: res.body.version };
      const again = await ctx.api(treasury).post('/api/finance/custodies', { shipmentId: a, holderType: 'CLEARER', amount: 500 }).expect(400);
      expect(again.body.message).toContain(res.body.custodyNo);
      // an agent's custody on the same shipment is fine
      await ctx.api(treasury).post('/api/finance/custodies', { shipmentId: a, holderType: 'AGENT', purpose: 'UNLOADING', agentEmployeeId: agentId, amount: 100 }).expect(201);
    });

    it('moves an open custody to the right shipment of the same clearer, never another clearer', async () => {
      // the treasury manager only: not the accountant
      await ctx.api(accountant).patch(`/api/finance/custodies/${custody.id}`, { version: custody.version, shipmentId: b }).expect(403);
      const wrong = await ctx.api(treasury).patch(`/api/finance/custodies/${custody.id}`, { version: custody.version, shipmentId: otherClearerShipment }).expect(400);
      expect(wrong.body.message).toContain('ألغِ العهدة');
      const moved = await ctx.api(treasury).patch(`/api/finance/custodies/${custody.id}`, { version: await version(custody.id), shipmentId: b }).expect(200);
      expect(moved.body.shipment.id ?? moved.body.shipmentId).toBe(b);
      expect(moved.body.approvalStatus).toBe('PENDING');
      // shipment a is free again
      const free = await ctx.api(treasury).post('/api/finance/custodies', { shipmentId: a, holderType: 'CLEARER', amount: 300 }).expect(201);
      expect(free.body.id).not.toBe(custody.id);
    });

    it('cancels an open custody: the whole amount back to where it came from, no fee', async () => {
      const before = await balance(cashEgp);
      await ctx.api(accountant).post(`/api/finance/custodies/${custody.id}/cancel`, { version: await version(custody.id), reason: 'مستخلص غلط' }).expect(403);
      await ctx.api(treasury).post(`/api/finance/custodies/${custody.id}/cancel`, { version: await version(custody.id) }).expect(400);
      const res = await ctx.api(treasury).post(`/api/finance/custodies/${custody.id}/cancel`, { version: await version(custody.id), reason: 'مستخلص غلط' }).expect(201);
      expect(res.body).toMatchObject({ status: 'SETTLED', returnedAmount: '1000', spentAmount: '0', keptAmount: '0', cancelReason: 'مستخلص غلط' });
      expect(await balance(cashEgp)).toBe(before + 1000);
      expect(await ctx.prisma.clearerFee.findUnique({ where: { shipmentId: b } })).toBeNull();
      // nothing more on it
      await ctx.api(accountant).post(`/api/finance/custodies/${custody.id}/settlement`, { version: await version(custody.id), items: [] }).expect(400);
      await ctx.api(treasury).post(`/api/finance/custodies/${custody.id}/cancel`, { version: await version(custody.id), reason: 'مرة تانية' }).expect(400);
      // the shipment takes a new clearer custody
      await ctx.api(treasury).post('/api/finance/custodies', { shipmentId: b, holderType: 'CLEARER', amount: 400 }).expect(201);
      const check = await ctx.api(ctx.ceoToken).get('/api/finance/gl/check').expect(200);
      expect(check.body.problems).toEqual([]);
    });
  });
});
