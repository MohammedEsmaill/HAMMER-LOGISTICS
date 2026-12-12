import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('The client portal (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let relations: string;
  let mine: number;
  let mine2: number;
  let theirs: number;
  let approved: number;
  let waiting: number;
  let portal: string;
  const EMAIL = 'buyer@client-example.com';

  const shipment = async (n: string, extra: object = {}) =>
    (
      (
        await ctx
          .api(fx.tokens.scan)
          .post(
            '/api/shipments',
            fx.seaImport({
              referenceNumber: `590000000000000000${n}`,
              ...extra,
            }),
          )
          .expect(201)
      ).body as { id: number }
    ).id;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '59', '59');
    relations = (
      await ctx.userWithRole('5907', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    mine = await shipment('1');
    theirs = await shipment('2', {
      clientId: fx.ids.clientB,
      factoryId: fx.ids.factoryB,
    });
    mine2 = await shipment('3');
    // its invoices: one through its approval, one not yet
    const issue = async (id: number) => {
      const view = (
        await ctx
          .api(ctx.ceoToken)
          .get(`/api/finance/shipment-accounts/${id}`)
          .expect(200)
      ).body;
      return (
        (
          await ctx
            .api(ctx.ceoToken)
            .post(`/api/finance/shipment-accounts/${id}/finish`, {
              noSettlement: true,
              version: view.account.version,
              confirmNoCertificate: true,
              confirmEarlyStage: true,
            })
            .expect(201)
        ).body.invoices as { id: number }[]
      )[0].id;
    };
    approved = await issue(mine);
    waiting = await issue(mine2);
    await ctx.prisma.invoice.update({
      where: { id: approved },
      data: { approvalStatus: 'APPROVED' },
    });
    // a document of each part: the client sees the agency's and the scans only
    for (const [section, name] of [
      ['SHIPPING_AGENCY', 'إذن التسليم'],
      ['SCANS', 'صورة البوليصة'],
      ['CUSTOMS', 'شهادة جمركية'],
    ] as const)
      await ctx.prisma.shipmentDocument.create({
        data: {
          shipmentId: mine,
          name,
          section,
          fileName: `${name}.pdf`,
          url: `/api/files/${section}.pdf`,
          publicId: `local:${section}.pdf`,
          mimeType: 'application/pdf',
          size: 100,
          uploadedById: (await ctx.prisma.user.findFirstOrThrow()).id,
        },
      });
  });
  afterAll(() => closeTestContext(ctx));

  it('financial relations makes the client an account with a temporary password; the staff list leaves it out', async () => {
    await ctx
      .api(fx.tokens.scan)
      .get(`/api/clients/${fx.ids.clientA}/portal-users`)
      .expect(403);
    const made = await ctx
      .api(relations)
      .post(`/api/clients/${fx.ids.clientA}/portal-users`, {
        displayName: 'مسؤول المشتريات',
        email: EMAIL,
        password: 'Temp1234x',
      })
      .expect(201);
    expect(made.body).toMatchObject({
      email: EMAIL,
      mustChangePassword: true,
      isActive: true,
    });
    // the same email twice: refused
    await ctx
      .api(relations)
      .post(`/api/clients/${fx.ids.clientB}/portal-users`, {
        displayName: 'آخر',
        email: EMAIL.toUpperCase(),
        password: 'Temp1234x',
      })
      .expect(409);
    const staff = (await ctx.api(ctx.ceoToken).get('/api/users').expect(200))
      .body as { email: string }[];
    expect(staff.some((u) => u.email === EMAIL)).toBe(false);
  });

  it('signs in, must change its temporary password, then signs in with the new one', async () => {
    const first = await ctx.login(EMAIL, 'Temp1234x');
    const me = (await ctx.api(first).get('/api/auth/me').expect(200)).body;
    expect(me).toMatchObject({
      accountType: 'CLIENT',
      name: 'مسؤول المشتريات',
      mustChangePassword: true,
      permissions: [],
    });
    expect(me.client.id).toBe(fx.ids.clientA);
    await ctx
      .api(first)
      .post('/api/auth/change-password', {
        currentPassword: 'Temp1234x',
        newPassword: 'MyOwn5678y',
      })
      .expect(204);
    portal = await ctx.login(EMAIL, 'MyOwn5678y');
    expect(
      (await ctx.api(portal).get('/api/auth/me').expect(200)).body
        .mustChangePassword,
    ).toBe(false);
  });

  it('keeps out of the system: every route but the portal’s refuses it', async () => {
    for (const path of [
      '/api/shipments',
      `/api/shipments/${mine}`,
      '/api/search?q=HL',
      '/api/inbox',
      '/api/dashboard',
      '/api/lookups/ports',
      '/api/settings/company',
      `/api/finance/invoices/${approved}`,
      `/api/finance/clients/${fx.ids.clientA}/ledger`,
    ])
      await ctx.api(portal).get(path).expect(403);
    await ctx.api(portal).post('/api/me/activity', { idleSec: 0 }).expect(403);
    // and the staff never the portal's own
    await ctx.api(ctx.ceoToken).get('/api/portal/shipments').expect(403);
  });

  it('its own shipments only, with their stages, and of their documents the agency’s and the scans', async () => {
    const list = (
      await ctx.api(portal).get('/api/portal/shipments').expect(200)
    ).body as { id: number; stages: string[]; stageIndex: number }[];
    expect(list.map((s) => s.id).sort()).toEqual([mine, mine2].sort());
    expect(list[0].stages[0]).toBe('REGISTERED');
    expect(list[0].stageIndex).toBe(0);
    await ctx.api(portal).get(`/api/portal/shipments/${theirs}`).expect(404);
    const one = (
      await ctx.api(portal).get(`/api/portal/shipments/${mine}`).expect(200)
    ).body as {
      documents: { section: string }[];
      invoices: { id: number }[];
    };
    expect(one.documents.map((d) => d.section).sort()).toEqual([
      'SCANS',
      'SHIPPING_AGENCY',
    ]);
    expect(one.invoices.map((i) => i.id)).toEqual([approved]);
  });

  it('its approved invoices only, printed without the staff’s names', async () => {
    const list = (await ctx.api(portal).get('/api/portal/invoices').expect(200))
      .body as { id: number }[];
    expect(list.map((i) => i.id)).toEqual([approved]);
    const printed = (
      await ctx.api(portal).get(`/api/portal/invoices/${approved}`).expect(200)
    ).body as Record<string, unknown>;
    expect(printed.invoiceNo).toBeTruthy();
    expect(printed.lines).toBeTruthy();
    expect(printed).not.toHaveProperty('reviewedBy');
    expect(printed).not.toHaveProperty('rejectedBy');
    await ctx.api(portal).get(`/api/portal/invoices/${waiting}`).expect(404);
  });

  it('its statement: what counts only, nothing waiting', async () => {
    const st = (await ctx.api(portal).get('/api/portal/statement').expect(200))
      .body as {
      client: Record<string, unknown>;
      currencies: {
        pending: unknown[];
        summary: { billed: string; pending: { count: number } };
      }[];
    };
    expect(Object.keys(st.client).sort()).toEqual(['id', 'name']);
    for (const c of st.currencies) {
      expect(c.pending).toEqual([]);
      expect(c.summary.pending.count).toBe(0);
    }
    expect(st.currencies.some((c) => Number(c.summary.billed) > 0)).toBe(true);
  });

  it('stopped: signed out at once and refused at the next sign-in', async () => {
    const [u] = (
      await ctx
        .api(relations)
        .get(`/api/clients/${fx.ids.clientA}/portal-users`)
        .expect(200)
    ).body as { id: number }[];
    await ctx
      .api(relations)
      .patch(`/api/clients/${fx.ids.clientA}/portal-users/${u.id}`, {
        isActive: false,
      })
      .expect(200);
    await ctx.api(portal).get('/api/portal/shipments').expect(401);
    const res = await ctx
      .api('')
      .post('/api/auth/login', { email: EMAIL, password: 'MyOwn5678y' });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
});
