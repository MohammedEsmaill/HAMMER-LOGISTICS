import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext, PURPOSE } from './helpers';

describe('Finance: shipment account, invoices, collections (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let treasury: string;
  let accountant: string;
  let settler: string;
  let relations: string;
  let auditor: string;
  let accountantUserId: number;
  let manager: string;
  let shipmentId: number;
  let fileNo: string;
  let cashEgp: number;
  let bankEgp: number;
  let agentId: number;

  const account = (token = accountant) =>
    ctx
      .api(token)
      .get(`/api/finance/shipment-accounts/${shipmentId}`)
      .expect(200);
  const custodyVersion = async (id: number) =>
    (await ctx.prisma.custody.findUniqueOrThrow({ where: { id } })).version;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '0');
    treasury = (await ctx.userWithRole('931', 'TREASURY_MANAGER', 'ACCOUNTS'))
      .token;
    const clientAccountant = await ctx.userWithRole(
      '932',
      'CLIENT_ACCOUNTANT',
      'ACCOUNTS',
    );
    accountant = clientAccountant.token;
    accountantUserId = clientAccountant.userId;
    // the client accountant works on the clients named on them
    await ctx.prisma.client.updateMany({
      where: { id: { in: [fx.ids.clientA, fx.ids.clientB] } },
      data: { accountantEmployeeId: clientAccountant.employeeId },
    });
    settler = (await ctx.userWithRole('935', 'ACCOUNTANT', 'ACCOUNTS')).token;
    relations = (
      await ctx.userWithRole('933', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    auditor = (await ctx.userWithRole('936', 'GENERAL_AUDITOR', 'ACCOUNTS'))
      .token;
    manager = (await ctx.userWithRole('937', 'ACCOUNTS_MANAGER', 'ACCOUNTS'))
      .token;
    agentId = (
      await ctx.prisma.employee.create({
        data: {
          code: '934',
          fullName: 'مندوب الحساب',
          nationalId: '29001010009340',
          phone: '01000000934',
          department: 'AGENTS',
          jobTitle: 'Agent',
          hireDate: new Date('2024-01-01'),
        },
      })
    ).id;
    const boxes = await ctx.prisma.moneyAccount.findMany({
      where: { type: 'CASH' },
    });
    cashEgp = boxes.find((b) => b.currency === 'EGP')!.id;
    const cashUsd = boxes.find((b) => b.currency === 'USD')!.id;
    for (const [accountId, amount] of [
      [cashEgp, 50000],
      [cashUsd, 3000],
    ]) {
      await ctx
        .api(treasury)
        .post('/api/finance/other-movements', {
          accountId,
          kind: 'FUNDING',
          amount,
          reason: 'تمويل',
        })
        .expect(201);
    }
    bankEgp = (
      await ctx
        .api(ctx.ceoToken)
        .post('/api/finance/accounts', {
          name: 'بنك التحصيل',
          bankName: 'QNB',
          accountNumber: '4400112233',
          currency: 'EGP',
          openingBalance: 0,
        })
        .expect(201)
    ).body.id;
    const shipment = await ctx
      .api(fx.tokens.scan)
      .post('/api/shipments', fx.seaImport())
      .expect(201);
    shipmentId = shipment.body.id;
    fileNo = shipment.body.fileNo;
  });

  afterAll(() => closeTestContext(ctx));

  it("issues in the factory's name, on the client's account", async () => {
    const res = await account();
    const factory = await ctx.prisma.factory.findUniqueOrThrow({
      where: { id: fx.ids.factoryA },
    });
    expect(res.body.shipment.factory).toMatchObject({
      id: factory.id,
      name: factory.name,
      taxNumber: factory.taxNumber,
      address: factory.address,
    });
    expect(res.body.shipment.client.id).toBe(fx.ids.clientA);
  });

  it('builds the client statement from the settled custody items', async () => {
    const agent = await ctx
      .api(treasury)
      .post('/api/finance/custodies', {
        shipmentId,
        holderType: 'AGENT',
        agentEmployeeId: agentId,
        purposeId: PURPOSE.RELEASE,
        amount: 5000,
      })
      .expect(201);
    await ctx
      .api(settler)
      .post(`/api/finance/custodies/${agent.body.id}/settlement`, {
        version: agent.body.version,
        items: [
          { expenseType: 'صرف', amount: 3000, receiptNo: '861-26' },
          {
            expenseType: 'ضريبة',
            amount: 500,
            receiptNo: '670-26',
            receiptKind: 'VAT',
          },
          { expenseType: 'استمارة', amount: 200, description: 'استمارة 9 ك.م' },
        ],
      })
      .expect(201);
    // a USD spend: on the statement at once, no settlement
    await ctx
      .api(treasury)
      .post('/api/finance/custodies', {
        shipmentId,
        holderType: 'WAY_OUT',
        purposeId: PURPOSE.RELEASE,
        amount: 800,
        receiptNo: '00663-26',
      })
      .expect(201);

    const res = await account();
    expect(
      res.body.draft.EGP.lines.map(
        (l: { description: string }) => l.description,
      ),
    ).toEqual(['PAYMENT RECEIPT NO-861-26', 'VAT NO-670-26', 'استمارة 9 ك.م']);
    expect(res.body.draft.EGP.total).toBe('3700');
    expect(res.body.draft.USD.total).toBe('800');
  });

  it('refuses a receipt that is not digits and dashes', async () => {
    const c = await ctx
      .api(treasury)
      .post('/api/finance/custodies', {
        shipmentId,
        holderType: 'AGENT',
        agentEmployeeId: agentId,
        purposeId: PURPOSE.GUARD,
        amount: 100,
      })
      .expect(201);
    await ctx
      .api(settler)
      .post(`/api/finance/custodies/${c.body.id}/settlement`, {
        version: c.body.version,
        items: [{ expenseType: 'أرضيات', amount: 100, receiptNo: 'A-12' }],
      })
      .expect(400);
  });

  it('lets the accountant drop, re-price and add lines without touching the actual expense', async () => {
    const res = await account();
    const [, vat, form] = res.body.draft.EGP.lines;
    await ctx
      .api(accountant)
      .patch(`/api/finance/shipment-accounts/items/${form.id}`, {
        excluded: true,
      })
      .expect(200);
    await ctx
      .api(accountant)
      .patch(`/api/finance/shipment-accounts/items/${vat.id}`, {
        amount: 550,
        description: 'VAT NO-670-26 (معدّل)',
      })
      .expect(200);
    const after = await ctx
      .api(accountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/extra-lines`, {
        currency: 'EGP',
        description: 'فرق وزن باب الجمرك',
        amount: 150,
      })
      .expect(201);
    expect(after.body.draft.EGP.total).toBe('3700'); // 3000 + 550 + 150
    expect(after.body.draft.EGP.actualTotal).toBe('3700'); // 3000 + 500 + 200, unchanged
    await ctx
      .api(treasury)
      .patch(`/api/finance/shipment-accounts/items/${vat.id}`, { amount: 1 })
      .expect(403);
  });

  it('will not finish while a custody is open', async () => {
    const res = await ctx
      .api(accountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
        noSettlement: true,
        version: 0,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
      })
      .expect(400);
    expect(res.body.message).toContain('لم تُصفَّ');
    const open = await ctx.prisma.custody.findFirstOrThrow({
      where: { shipmentId, status: 'OPEN' },
    });
    await ctx
      .api(settler)
      .post(`/api/finance/custodies/${open.id}/settlement`, {
        version: await custodyVersion(open.id),
        items: [{ expenseType: 'أرضيات', amount: 100, receiptNo: '9407' }],
      })
      .expect(201);
  });

  it('will not finish while its operations wait for approval, and tells who can approve them', async () => {
    const res = await ctx
      .api(accountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
        noSettlement: true,
        version: 0,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
      })
      .expect(400);
    expect(res.body.message).toContain('لم تُعتمد');
    // «مراجعة قبل الإصدار»: the problem, the lines, who can solve it
    const check = (
      await ctx.api(accountant).get(`/api/finance/shipment-accounts/${shipmentId}/precheck`).expect(200)
    ).body as {
      problems: { key: string; level: string; lines: string[]; owners: { id: number }[]; notifiedAt: string | null }[];
      passed: string[];
    };
    const waiting = check.problems.find((p) => p.key === 'WAITING_APPROVAL')!;
    expect(waiting.level).toBe('BLOCK');
    expect(waiting.lines[0]).toContain('بانتظار مراجعة المراجع العام');
    expect(waiting.notifiedAt).toBeNull();
    const auditorUser = await ctx.prisma.user.findFirstOrThrow({ where: { employee: { code: '936' } } });
    expect(waiting.owners.map((o) => o.id)).toContain(auditorUser.id);
    expect(check.problems.find((p) => p.key === 'CERTIFICATE')).toMatchObject({ level: 'WARN', confirm: 'confirmNoCertificate' });
    expect(check.passed).toContain('لا عهد مفتوحة');
    // «نبّه»: each owner told once an hour
    const told = () => ctx.prisma.inboxItem.count({ where: { kind: 'INVOICE_CHECK', shipmentId, userId: auditorUser.id } });
    const after = (
      await ctx
        .api(accountant)
        .post(`/api/finance/shipment-accounts/${shipmentId}/precheck/notify`, { keys: ['WAITING_APPROVAL'] })
        .expect(201)
    ).body as typeof check;
    expect(after.problems.find((p) => p.key === 'WAITING_APPROVAL')!.notifiedAt).toBeTruthy();
    expect(await told()).toBe(1);
    const alert = await ctx.prisma.inboxItem.findFirstOrThrow({ where: { kind: 'INVOICE_CHECK', shipmentId, userId: auditorUser.id } });
    expect(alert.title).toBe(`مطلوب منك لإصدار فواتير ${fileNo}`);
    expect(alert.body).toContain('عهدة');
    expect(alert.link).toBe('/approvals');
    await ctx.api(accountant).post(`/api/finance/shipment-accounts/${shipmentId}/precheck/notify`, {}).expect(201);
    expect(await told()).toBe(1);
    // approved: the invoices may go out
    const pending = await ctx.prisma.custody.findMany({ where: { shipmentId, approvalStatus: 'PENDING', cancelledAt: null } });
    for (const c of pending) {
      const reviewed = (
        await ctx.api(ctx.ceoToken).post(`/api/finance/approvals/CUSTODY/${c.id}/review`, { version: await custodyVersion(c.id) }).expect(201)
      ).body;
      await ctx.api(ctx.ceoToken).post(`/api/finance/approvals/CUSTODY/${c.id}/approve`, { version: reviewed.version }).expect(201);
    }
    const clear = (await ctx.api(accountant).get(`/api/finance/shipment-accounts/${shipmentId}/precheck`).expect(200)).body as typeof check;
    expect(clear.problems.map((p) => p.key)).not.toContain('WAITING_APPROVAL');
    expect(clear.passed).toContain('كل المعاملات معتمدة');
  });

  it('warns about a missing certificate number before finishing', async () => {
    const res = await ctx
      .api(accountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
        noSettlement: true,
        version: 0,
      })
      .expect(409);
    expect(res.body.message).toContain('رقم الشهادة');
  });

  it('shows the shipment profit as an estimate while the account is open, to its holders only', async () => {
    const res = await ctx
      .api(relations)
      .get(`/api/finance/shipment-accounts/${shipmentId}/profit`)
      .expect(200);
    expect(res.body.status).toBe('ESTIMATE');
    const egp = res.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    // revenue = the draft statement + the client's clearance price
    expect(Number(egp.revenue.total)).toBeCloseTo(
      Number(egp.revenue.statement) + Number(egp.revenue.clearance),
    );
    expect(Number(egp.net)).toBeCloseTo(
      Number(egp.revenue.total) - Number(egp.cost.total),
    );
    // the accountants and the treasury do not see it
    for (const token of [settler, accountant, treasury]) {
      await ctx
        .api(token)
        .get(`/api/finance/shipment-accounts/${shipmentId}/profit`)
        .expect(403);
    }
  });

  it('finishes: STATEMENT per currency and CLEARANCE from the quote with VAT', async () => {
    const res = await ctx
      .api(accountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
        noSettlement: true,
        version: 0,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
        clearanceLines: [
          { description: 'مصاريف عرض مخدرات', quantity: 1, unitPrice: 500 },
        ],
      })
      .expect(201);
    // issued: it waits for the general auditor, then the accounts manager
    expect(res.body.account).toMatchObject({
      status: 'ISSUED',
      paymentStatus: 'UNPAID',
    });
    const live = res.body.invoices.filter(
      (i: { voidedAt: string | null }) => !i.voidedAt,
    );
    const egp = live.find(
      (i: { type: string; currency: string }) =>
        i.type === 'STATEMENT' && i.currency === 'EGP',
    );
    const usd = live.find(
      (i: { type: string; currency: string }) =>
        i.type === 'STATEMENT' && i.currency === 'USD',
    );
    const clearance = live.find(
      (i: { type: string }) => i.type === 'CLEARANCE',
    );
    // no certificate: the file number, -1 for the one issued with the invoices
    expect(egp).toMatchObject({ invoiceNo: `${fileNo}-1`, total: '3800' }); // + the 100 storage line
    expect(usd).toMatchObject({ invoiceNo: `${fileNo}-1-USD`, total: '800' });
    // the office's own invoice HL0447: 7000 + 500, VAT 10% = 8250
    expect(clearance).toMatchObject({
      subtotal: '7500',
      vatAmount: '750',
      total: '8250',
      cycle: 1,
    });
    expect(clearance.invoiceNo).toMatch(/^HL\d{4}$/);
    expect(
      clearance.lines.map((l: { description: string }) => l.description),
    ).toEqual(['CLEARANCE', 'مصاريف عرض مخدرات']);
  });

  it('the auditor reviews, then the accounts manager finishes all the invoices at once; a rejection reopens', async () => {
    const live = async () =>
      (
        (await account()).body.invoices as {
          id: number;
          version: number;
          voidedAt: string | null;
          approvalStatus: string;
          invoiceNo: string;
        }[]
      ).filter((i) => !i.voidedAt);
    // no collecting before the shipment is finished
    await ctx
      .api(relations)
      .post('/api/finance/collections', {
        shipmentId,
        currency: 'EGP',
        amount: 10,
        method: 'CASH',
      })
      .expect(400);
    // the statement is locked while the invoices wait
    const item = (await account()).body.draft.EGP.lines[0];
    await ctx
      .api(accountant)
      .patch(`/api/finance/shipment-accounts/items/${item.id}`, { amount: 1 })
      .expect(400);

    // the auditor rejects: every invoice is voided and the account opens again
    let invoices = await live();
    const numbers = invoices.map((i) => i.invoiceNo).sort();
    await ctx
      .api(auditor)
      .post(`/api/finance/approvals/INVOICE/${invoices[0].id}/reject`, {
        version: invoices[0].version,
        reason: 'البند غلط',
      })
      .expect(201);
    let res = await account();
    expect(res.body.account.status).toBe('OPEN');
    expect(await live()).toHaveLength(0);

    // issued again with the same numbers
    await ctx
      .api(accountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
        noSettlement: true,
        version: res.body.account.version,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
        clearanceLines: [
          { description: 'مصاريف عرض مخدرات', quantity: 1, unitPrice: 500 },
        ],
      })
      .expect(201);
    invoices = await live();
    expect(invoices.map((i) => i.invoiceNo).sort()).toEqual(numbers);

    // one review moves them all; the manager's approval finishes the shipment
    await ctx
      .api(auditor)
      .post(`/api/finance/approvals/INVOICE/${invoices[0].id}/review`, {
        version: invoices[0].version,
      })
      .expect(201);
    invoices = await live();
    expect(invoices.every((i) => i.approvalStatus === 'REVIEWED')).toBe(true);
    expect((await account()).body.account.status).toBe('ISSUED');
    await ctx
      .api(manager)
      .post(`/api/finance/approvals/INVOICE/${invoices[1].id}/approve`, {
        version: invoices[1].version,
      })
      .expect(201);
    invoices = await live();
    expect(invoices.every((i) => i.approvalStatus === 'APPROVED')).toBe(true);
    res = await account();
    expect(res.body.account.status).toBe('FINISHED');
  });

  it('prints each step with the name and the Ruqaa signature name of who took it; only the CEO and the moderator set them', async () => {
    // HR manages users but not signatures
    const hr = (await ctx.userWithRole('938', 'HR', 'MANAGEMENT')).token;
    await ctx
      .api(hr)
      .put(`/api/users/${accountantUserId}/signature`, { name: 'منى' })
      .expect(403);
    await ctx
      .api(ctx.ceoToken)
      .put(`/api/users/${accountantUserId}/signature`, { name: '<script>' })
      .expect(400);
    await ctx
      .api(ctx.ceoToken)
      .put(`/api/users/${accountantUserId}/signature`, {
        name: '  منى  المحاسبة ',
      })
      .expect(200);

    const invoice = (await account()).body.invoices.find(
      (i: { voidedAt: string | null }) => !i.voidedAt,
    );
    const printed = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/invoices/${invoice.id}`)
      .expect(200);
    expect(printed.body.signers.issued).toMatchObject({
      signature: 'منى المحاسبة',
    });
    // no signature name set: the employee's name signs
    expect(printed.body.signers.reviewed.signature).toBe(
      printed.body.signers.reviewed.name,
    );
    const users = await ctx.api(ctx.ceoToken).get('/api/users').expect(200);
    const row = users.body.find(
      (u: { id: number }) => u.id === accountantUserId,
    );
    expect(row.signatureName).toBe('منى المحاسبة');
    // cleared: back to the employee's name
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/users/${accountantUserId}/signature`)
      .expect(200);
  });

  it('takes the profit from the invoices once finished, before VAT, with the custody costs', async () => {
    const res = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/shipment-accounts/${shipmentId}/profit`)
      .expect(200);
    expect(res.body.status).toBe('FINAL');
    const egp = res.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    expect(egp.revenue).toMatchObject({
      statement: '3800.00',
      clearance: '7500.00', // the VAT is not ours
      total: '11300.00',
    });
    const custodies = await ctx.prisma.custody.findMany({
      where: {
        shipmentId,
        currency: 'EGP',
        approvalStatus: { not: 'REJECTED' },
      },
    });
    const spent = custodies
      .filter((c) => c.status === 'SETTLED')
      .reduce((t, c) => t + Number(c.spentAmount) + Number(c.bankCharges), 0);
    expect(Number(egp.cost.spent) + Number(egp.cost.bankCharges)).toBeCloseTo(
      spent,
    );
    expect(Number(egp.expenseProfit)).toBeCloseTo(
      3800 - Number(egp.cost.spent) - Number(egp.cost.bankCharges),
    );
    expect(Number(egp.net)).toBeCloseTo(11300 - Number(egp.cost.total));
    expect(egp.billed).toBe('12050.00'); // 3800 + 8250 with VAT
  });

  it('the client profit and loss: the finished accounts of the period, one client or all', async () => {
    const one = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/shipment-accounts/${shipmentId}/profit`)
      .expect(200);
    const egp = one.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    const account = await ctx.prisma.shipmentAccount.findUniqueOrThrow({
      where: { shipmentId },
    });
    const day = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
    }).format(account.finishedAt!);
    const period = `from=${day}&to=${day}`;

    const mine = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/clients/profit?${period}&clientId=${fx.ids.clientA}`)
      .expect(200);
    const pound = mine.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    expect(pound.shipments).toEqual([
      expect.objectContaining({ shipmentId, fileNo, net: egp.net }),
    ]);
    expect(pound.totals).toMatchObject({ shipments: 1, net: egp.net });
    expect(pound.general).toBeNull();
    // the client's other shipments, their accounts not finished: told, not counted
    expect(mine.body.open).toBe(
      await ctx.prisma.shipment.count({
        where: {
          clientId: fx.ids.clientA,
          NOT: { account: { status: 'FINISHED' } },
        },
      }),
    );

    const all = await ctx
      .api(ctx.ceoToken)
      .get(`/api/finance/clients/profit?${period}`)
      .expect(200);
    const total = all.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    expect(total.clients).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ clientId: fx.ids.clientA, net: egp.net }),
      ]),
    );
    expect(total.shipments).toEqual([]);
    // then the company's own expenses, and what is left
    expect(Number(total.companyNet)).toBeCloseTo(
      Number(total.totals.net) - Number(total.general.total),
    );

    // another day: nothing finished in it
    const none = await ctx
      .api(ctx.ceoToken)
      .get(
        `/api/finance/clients/profit?from=2020-01-01&to=2020-01-31&clientId=${fx.ids.clientA}`,
      )
      .expect(200);
    expect(none.body.currencies[0].totals.shipments).toBe(0);
    // the profit is for its holders only
    await ctx
      .api(accountant)
      .get(`/api/finance/clients/profit?${period}`)
      .expect(403);
    await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/clients/profit?from=2026-02-01&to=2026-01-01')
      .expect(400);
  });

  it('lets the client accountant give a VAT invoice its tax serial, once in the system, even after the approval', async () => {
    const view = (await account()).body;
    const clearance = view.invoices.find(
      (i: { type: string; voidedAt: string | null }) =>
        i.type === 'CLEARANCE' && !i.voidedAt,
    );
    const statement = view.invoices.find(
      (i: { type: string; voidedAt: string | null }) =>
        i.type === 'STATEMENT' && !i.voidedAt,
    );
    expect(clearance.approvalStatus).toBe('APPROVED');
    const missing = async () =>
      (
        await ctx
          .api(accountant)
          .get('/api/finance/shipment-accounts')
          .query({ taxSerial: 'MISSING', pageSize: 100 })
          .expect(200)
      ).body.items.map((r: { id: number }) => r.id);
    expect(await missing()).toContain(shipmentId);
    // the treasury manager does not hold the statement
    await ctx
      .api(treasury)
      .patch(`/api/finance/invoices/${clearance.id}/tax-serial`, {
        serial: 'EG-1',
      })
      .expect(403);
    // a STATEMENT carries no VAT, so no serial
    await ctx
      .api(accountant)
      .patch(`/api/finance/invoices/${statement.id}/tax-serial`, {
        serial: 'EG-1',
      })
      .expect(400);
    // once in the system
    await ctx.prisma.invoice.update({
      where: { id: statement.id },
      data: { taxSerial: 'EG-TAKEN' },
    });
    const clash = await ctx
      .api(accountant)
      .patch(`/api/finance/invoices/${clearance.id}/tax-serial`, {
        serial: ' eg-taken ',
      })
      .expect(400);
    expect(JSON.stringify(clash.body)).toContain(statement.invoiceNo);
    await ctx.prisma.invoice.update({
      where: { id: statement.id },
      data: { taxSerial: null },
    });
    const set = await ctx
      .api(accountant)
      .patch(`/api/finance/invoices/${clearance.id}/tax-serial`, {
        serial: ' EG-3091-0447 ',
      })
      .expect(200);
    // the approval stays
    expect(set.body).toMatchObject({
      taxSerial: 'EG-3091-0447',
      approvalStatus: 'APPROVED',
    });
    expect(await missing()).not.toContain(shipmentId);
    const found = await ctx
      .api(ctx.ceoToken)
      .get('/api/search')
      .query({ q: '3091-0447' })
      .expect(200);
    expect(JSON.stringify(found.body)).toContain(clearance.invoiceNo);
    // the serial is its number now: shown first, and the shipment found by it
    expect(JSON.stringify(found.body)).toContain(
      `فاتورة EG-3091-0447 · ${clearance.invoiceNo}`,
    );
    const listed = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/shipment-accounts')
      .query({ search: 'EG-3091-0447', pageSize: 100 })
      .expect(200);
    expect(
      (listed.body.items as { shipmentId?: number; id?: number }[]).some(
        (r) => (r.shipmentId ?? r.id) === shipmentId,
      ),
    ).toBe(true);
    const vat = await ctx
      .api(ctx.ceoToken)
      .get('/api/finance/gl/vat')
      .query({ currency: 'EGP' })
      .expect(200);
    const nos = (vat.body.invoices as { invoiceNo: string }[]).map(
      (i) => i.invoiceNo,
    );
    expect(nos).toContain('EG-3091-0447');
    expect(nos).not.toContain(clearance.invoiceNo);
  });

  it('freezes the statement and the custodies once finished', async () => {
    const res = await account();
    const item = res.body.draft.EGP.lines[0];
    await ctx
      .api(accountant)
      .patch(`/api/finance/shipment-accounts/items/${item.id}`, { amount: 1 })
      .expect(400);
    await ctx
      .api(treasury)
      .post('/api/finance/custodies', {
        shipmentId,
        holderType: 'WAY_OUT',
        purposeId: PURPOSE.RELEASE,
        amount: 10,
        receiptNo: '1-26',
      })
      .expect(400);
  });

  it('collects payments on the client account (no shipment), paying the oldest first', async () => {
    const onShipment = await ctx
      .api(relations)
      .post('/api/finance/collections', {
        shipmentId,
        currency: 'EGP',
        amount: 5000,
        method: 'CASH',
      })
      .expect(400);
    expect(onShipment.body.message).toContain('دفعات');
    await ctx
      .api(relations)
      .post('/api/finance/collections', {
        clientId: fx.ids.clientA,
        currency: 'EGP',
        amount: 5000,
        method: 'CASH',
      })
      .expect(201);
    expect((await account()).body.account.paymentStatus).toBe('PARTIAL');
    await ctx
      .api(relations)
      .post('/api/finance/collections', {
        clientId: fx.ids.clientA,
        currency: 'EGP',
        amount: 7050,
        method: 'TRANSFER',
        bankAccountId: bankEgp,
        reference: 'TRX-1',
        // already in the account: it counts at once
        deposited: true,
      })
      .expect(201);
    expect((await account()).body.account.paymentStatus).toBe('PARTIAL'); // the dollars are still owed
    await ctx
      .api(relations)
      .post('/api/finance/collections', {
        clientId: fx.ids.clientA,
        currency: 'USD',
        amount: 800,
        method: 'CASH',
      })
      .expect(201);
    expect((await account()).body.account.paymentStatus).toBe('PAID');
    const bank = await ctx.prisma.moneyAccount.findUniqueOrThrow({
      where: { id: bankEgp },
    });
    expect(Number(bank.balance)).toBe(7050);
  });

  it('a paid account is reopened by financial relations only, and reissued with the same numbers', async () => {
    const before = (await account()).body;
    const clearanceNo = before.invoices.find(
      (i: { type: string }) => i.type === 'CLEARANCE',
    ).invoiceNo;
    await ctx
      .api(accountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/reopen`, {
        version: before.account.version,
        reason: 'تعديل بند',
      })
      .expect(403);
    const reopened = await ctx
      .api(relations)
      .post(`/api/finance/shipment-accounts/${shipmentId}/reopen`, {
        version: before.account.version,
        reason: 'تعديل بند',
      })
      .expect(201);
    expect(reopened.body.account.status).toBe('OPEN');
    expect(
      reopened.body.invoices.every(
        (i: { voidedAt: string | null }) => i.voidedAt,
      ),
    ).toBe(true);
    const again = await ctx
      .api(accountant)
      .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
        noSettlement: true,
        version: reopened.body.account.version,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
      })
      .expect(201);
    const live = again.body.invoices.filter(
      (i: { voidedAt: string | null }) => !i.voidedAt,
    );
    expect(
      live.find((i: { type: string }) => i.type === 'CLEARANCE'),
    ).toMatchObject({ invoiceNo: clearanceNo, total: '7700' });
    // the reissued invoices count once approved: until then the payments wait on the account
    expect(again.body.account.paymentStatus).toBe('UNPAID');
  });

  it('keeps the client statement per currency: invoices in, collections out', async () => {
    const res = await ctx
      .api(relations)
      .get(`/api/finance/clients/${fx.ids.clientA}/ledger`)
      .expect(200);
    const egp = res.body.currencies.find(
      (c: { currency: string }) => c.currency === 'EGP',
    );
    // the reissued invoices wait for approval; the payments count from when recorded
    expect(egp.summary.balance).toBe('-12050');
    expect(egp.summary.pending).toMatchObject({
      billed: '11500',
      collected: '0',
    });
    expect(egp.pending.length).toBe(egp.summary.pending.count);

    // once approved, they make the balance, the statement and the shipments
    await ctx.prisma.invoice.updateMany({
      where: { shipment: { clientId: fx.ids.clientA } },
      data: { approvalStatus: 'APPROVED' },
    });
    await ctx.prisma.collection.updateMany({
      where: { clientId: fx.ids.clientA },
      data: { approvalStatus: 'APPROVED' },
    });
    const after = (
      await ctx
        .api(relations)
        .get(`/api/finance/clients/${fx.ids.clientA}/ledger`)
        .expect(200)
    ).body.currencies.find((c: { currency: string }) => c.currency === 'EGP');
    expect(after.summary).toMatchObject({
      billed: '11500',
      collected: '12050',
      balance: '-550',
      // paid over the shipment: it waits on the account for the next debt
      advance: '550',
    });
    expect(after.statement).toMatchObject({ opening: '0', closing: '-550' });
    expect(after.statement.lines.at(-1).balance).toBe('-550');
    expect(after.shipments[0]).toMatchObject({
      shipmentId,
      remaining: '0',
      ageDays: null,
    });
    expect(after.aging.over90).toBe('0');
    // a period after everything: all of it is the opening balance
    const later = (
      await ctx
        .api(relations)
        .get(
          `/api/finance/clients/${fx.ids.clientA}/ledger?from=2099-01-01&to=2099-12-31`,
        )
        .expect(200)
    ).body.currencies.find((c: { currency: string }) => c.currency === 'EGP');
    expect(later.statement).toMatchObject({
      opening: '-550',
      lines: [],
      closing: '-550',
    });
    const balances = await ctx
      .api(relations)
      .get('/api/finance/clients/balances')
      .expect(200);
    expect(
      balances.body.find(
        (b: { client: { id: number } }) => b.client.id === fx.ids.clientA,
      ).currencies.USD.balance,
    ).toBe('0');
    await ctx
      .api(fx.tokens.scan)
      .get(`/api/finance/clients/${fx.ids.clientA}/ledger`)
      .expect(403);
  });

  it('lets the CEO set the company data printed on invoices', async () => {
    await ctx
      .api(accountant)
      .patch('/api/settings/company', { emails: ['acc@hammerline.com'] })
      .expect(403);
    const res = await ctx
      .api(ctx.ceoToken)
      .patch('/api/settings/company', {
        emails: ['ACC@hammerline.com', 'ops@hammerline.com'],
      })
      .expect(200);
    expect(res.body).toMatchObject({
      taxNumber: '655-517-626',
      emails: ['acc@hammerline.com', 'ops@hammerline.com'],
    });
    const read = await ctx
      .api(accountant)
      .get('/api/settings/company')
      .expect(200);
    expect(read.body.crNumber).toBe('11731');
  });
});
