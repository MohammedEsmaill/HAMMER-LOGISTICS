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
      expect(res.body.message).toContain('للمستخلص فقط');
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
    it('spends dollars from the USD cash box on a shipment: on its account at once, no settlement', async () => {
      const start = await balance(cashUsd);
      // a receipt is required
      await ctx
        .api(treasury)
        .post('/api/finance/custodies', {
          shipmentId,
          holderType: 'WAY_OUT',
          purpose: 'RELEASE',
          amount: 700,
        })
        .expect(400);
      const res = await ctx
        .api(treasury)
        .post('/api/finance/custodies', {
          shipmentId,
          holderType: 'WAY_OUT',
          purpose: 'RELEASE',
          amount: 700,
          receiptNo: '7001-26',
        })
        .expect(201);
      expect(res.body).toMatchObject({
        currency: 'USD',
        status: 'SETTLED',
        directTransfer: true,
        spentAmount: '700',
      });
      expect(res.body.custodyNo).toMatch(/^UD\d{2}-\d{4}$/);
      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0]).toMatchObject({
        amount: '700',
        receiptNo: '7001-26',
      });
      expect(await balance(cashUsd)).toBe(start - 700);
    });

    it('feeds the USD cash box by a cheque from a USD bank account, its number optional', async () => {
      const bankUsd = (
        await ctx
          .api(ctx.ceoToken)
          .post('/api/finance/accounts', {
            name: 'بنك الدولار',
            bankName: 'بنك مصر',
            accountNumber: '8800445566',
            currency: 'USD',
            openingBalance: 9000,
          })
          .expect(201)
      ).body.id as number;
      const start = await balance(cashUsd);
      await ctx
        .api(treasury)
        .post('/api/finance/transfers', {
          fromAccountId: bankUsd,
          toAccountId: cashUsd,
          amount: 3000,
          paymentMethod: 'CHEQUE',
        })
        .expect(201);
      expect(await balance(cashUsd)).toBe(start + 3000);
      expect(await balance(bankUsd)).toBe(6000);
      // elsewhere a cheque still needs its number
      await ctx
        .api(treasury)
        .post('/api/finance/transfers', {
          fromAccountId: bankEgp,
          toAccountId: cashEgp,
          amount: 100,
          paymentMethod: 'CHEQUE',
        })
        .expect(400);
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

    it('a transfer to a shipping line is closed on its receipt, no settlement', async () => {
      const body = {
        shipmentId,
        holderType: 'BANK_TRANSFER',
        bankAccountId: bankEgp,
        beneficiaryId: agencyId,
        paymentMethod: 'TRANSFER',
        purpose: 'GUARD',
        bankCharges: 25,
        amount: 2500,
      };
      const missing = await ctx
        .api(treasury)
        .post('/api/finance/custodies', body)
        .expect(400);
      expect(missing.body.message).toContain('رقم إيصال');
      // no transfer reference asked
      const res = await ctx
        .api(treasury)
        .post('/api/finance/custodies', { ...body, receiptNo: '7001' })
        .expect(201);
      expect(res.body.beneficiary.name).toBe('توكيل ميرسك');
      expect(res.body.transferRef).toBeNull();
      expect(res.body.status).toBe('SETTLED');
      expect(res.body.directTransfer).toBe(true);
      // its own numbers: not a custody
      expect(res.body.custodyNo).toMatch(/^TL\d{2}-\d{4}$/);
      expect(res.body.spentAmount).toBe('2500');
      const items = await ctx.prisma.custodyItem.findMany({
        where: { custodyId: res.body.id },
        include: { expenseType: true },
      });
      expect(
        items.map((i) => [i.expenseType.name, Number(i.amount), i.receiptNo]),
      // the client pays it with the bank's charges, on one line
      ).toEqual([['حراسة', 2525, '7001']]);
      // and it is not listed with the custodies
      const custodies = (
        await ctx
          .api(treasury)
          .get('/api/finance/custodies')
          .query({ shipmentId, pageSize: 100 })
          .expect(200)
      ).body.items;
      expect(
        custodies.some((c: { id: number }) => c.id === res.body.id),
      ).toBe(false);
      expect(await balance(bankEgp)).toBe(47475);

      // edited before review: the item follows it
      const edited = await ctx
        .api(treasury)
        .patch(`/api/finance/custodies/${res.body.id}`, {
          version: res.body.version,
          amount: 2000,
          receiptNo: '7002',
        })
        .expect(200);
      expect(edited.body.status).toBe('SETTLED');
      const after = await ctx.prisma.custodyItem.findMany({
        where: { custodyId: res.body.id },
      });
      expect(after.map((i) => [Number(i.amount), i.receiptNo])).toEqual([
        [2025, '7002'],
      ]);
      expect(await balance(bankEgp)).toBe(47975);
    });

    it('paid through the agencies\' representative\'s visa: a name only, the same transfer', async () => {
      const rep = (
        await ctx
          .api(treasury)
          .post('/api/finance/beneficiaries', {
            name: 'محمود علي',
            kind: 'AGENCY_REP',
          })
          .expect(201)
      ).body;
      expect(rep.bankName).toBeNull();
      const body = {
        shipmentId,
        holderType: 'BANK_TRANSFER',
        bankAccountId: bankEgp,
        beneficiaryId: agencyId,
        paymentMethod: 'TRANSFER',
        purpose: 'FINE',
        bankCharges: 30,
        amount: 1000,
        receiptNo: '7101',
      };
      // the agency is no representative
      await ctx
        .api(treasury)
        .post('/api/finance/custodies', { ...body, repId: agencyId })
        .expect(400);
      const res = await ctx
        .api(treasury)
        .post('/api/finance/custodies', { ...body, repId: rep.id })
        .expect(201);
      expect(res.body.rep).toEqual({ id: rep.id, name: 'محمود علي' });
      expect(res.body.status).toBe('SETTLED');
      const items = await ctx.prisma.custodyItem.findMany({
        where: { custodyId: res.body.id },
      });
      expect(items.map((i) => Number(i.amount))).toEqual([1030]);
      // on the client's statement: the item's name and its receipt
      const account = (
        await ctx
          .api(ctx.ceoToken)
          .get(`/api/finance/shipment-accounts/${shipmentId}`)
          .expect(200)
      ).body;
      const line = (
        account.draft.EGP.lines as { description: string; amount: string }[]
      ).find((l) => l.description.includes('7101'));
      expect(line).toMatchObject({
        description: 'غرامة \u20667101\u2069',
        amount: '1030',
      });
      // changed to a bank transfer to the agency
      const edited = await ctx
        .api(treasury)
        .patch(`/api/finance/custodies/${res.body.id}`, {
          version: res.body.version,
          repId: null,
        })
        .expect(200);
      expect(edited.body.rep).toBeNull();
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
