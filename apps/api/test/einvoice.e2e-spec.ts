import { EtaClient } from '../src/einvoice/eta-client';
import { ShipmentFixtures, shipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

interface Row {
  id: number;
  type: string;
  invoiceNo: string;
  etaStatus: string | null;
  etaError: string | null;
  ready: boolean;
  problems: string[];
  unavailable: string | null;
  url: string | null;
}

/**
 * Dec 2026: the approved CLEARANCE and TRUCKING invoices go to the tax portal, each in
 * the name of its company with that company's keys; the portal's refusal is kept on
 * the invoice, and its check read back. The portal is a fake here: nothing leaves.
 */
describe('E-invoice: sending the invoices to the tax portal (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let accountant: string;
  let eta: EtaClient;
  let clearance: number;
  /** the second CLEARANCE: the fake portal refuses it */
  let trucking: number;
  let refusedNo = '';
  const sent: { url: string; body: string }[] = [];
  const HAMMER = '772516634';

  const overview = async () =>
    (await ctx.api(accountant).get('/api/finance/einvoice').expect(200))
      .body as {
      env: string;
      version: string;
      counts: Record<string, number>;
      invoices: Row[];
    };
  const row = async (id: number) =>
    (await overview()).invoices.find((r) => r.id === id)!;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '54', '54');
    const acc = await ctx.userWithRole('5407', 'CLIENT_ACCOUNTANT', 'ACCOUNTS');
    accountant = acc.token;
    await ctx.prisma.client.updateMany({
      where: { id: { in: [fx.ids.clientA, fx.ids.clientB] } },
      data: { accountantEmployeeId: acc.employeeId },
    });
    eta = ctx.app.get(EtaClient);
    // the fake portal: a token, the first invoice accepted, the second refused, then valid
    eta.fetcher = (url, init) => {
      const sentBody = typeof init.body === 'string' ? init.body : '';
      sent.push({ url, body: sentBody });
      const json = (body: object, status = 200) =>
        Promise.resolve(
          new Response(JSON.stringify(body), {
            status,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      if (url.endsWith('/connect/token'))
        return json({ access_token: 'T', expires_in: 3600 });
      if (url.endsWith('/documentsubmissions')) {
        const { documents } = JSON.parse(sentBody) as {
          documents: {
            internalID: string;
            invoiceLines: { itemCode: string }[];
          }[];
        };
        return json(
          {
            submissionId: 'SUB1',
            acceptedDocuments: documents
              .filter((d) => d.internalID !== refusedNo)
              .map((d) => ({
                uuid: `U-${d.internalID}`,
                longId: 'LONG',
                internalId: d.internalID,
              })),
            rejectedDocuments: documents
              .filter((d) => d.internalID === refusedNo)
              .map((d) => ({
                internalId: d.internalID,
                error: {
                  message: 'Validation Error',
                  details: [{ message: 'Invalid item code' }],
                },
              })),
          },
          202,
        );
      }
      if (url.endsWith('/details'))
        return json({ status: 'Valid', longId: 'LONG2' });
      return json({}, 404);
    };

    // two shipments' CLEARANCE invoices (no TRUCKING: other files count the HT numbers)
    const issue = async (n: string) => {
      const s = (
        await ctx
          .api(fx.tokens.scan)
          .post(
            '/api/shipments',
            fx.seaImport({ referenceNumber: `540000000000000000${n}` }),
          )
          .expect(201)
      ).body as { id: number };
      const view = (
        await ctx
          .api(accountant)
          .get(`/api/finance/shipment-accounts/${s.id}`)
          .expect(200)
      ).body;
      const invoices = (
        await ctx
          .api(accountant)
          .post(`/api/finance/shipment-accounts/${s.id}/finish`, {
            noSettlement: true,
            version: view.account.version,
            confirmNoCertificate: true,
            confirmEarlyStage: true,
          })
          .expect(201)
      ).body.invoices as { id: number; type: string; invoiceNo: string }[];
      return invoices.find((i) => i.type === 'CLEARANCE')!;
    };
    clearance = (await issue('1')).id;
    const second = await issue('2');
    trucking = second.id;
    refusedNo = second.invoiceNo;
  });
  afterAll(async () => {
    delete process.env[`ETA_CLIENT_ID_${HAMMER}`];
    delete process.env[`ETA_CLIENT_SECRET_${HAMMER}`];
    await closeTestContext(ctx);
  });

  it('lists only approved invoices, naming what keeps each from going', async () => {
    expect((await overview()).invoices.some((r) => r.id === clearance)).toBe(
      false,
    );
    await ctx.prisma.invoice.updateMany({
      where: { id: { in: [clearance, trucking] } },
      data: { approvalStatus: 'APPROVED' },
    });
    const r = await row(clearance);
    expect(r.etaStatus).toBeNull();
    expect(r.ready).toBe(false);
    expect(r.problems.join()).toContain('عنوان المصنع');
    expect(r.unavailable).toContain(`ETA_CLIENT_ID_${HAMMER}`);
    const refused = await ctx
      .api(accountant)
      .post('/api/finance/einvoice/submit', { invoiceIds: [clearance] })
      .expect(201);
    expect(refused.body[0]).toMatchObject({ ok: false });
    expect(sent).toHaveLength(0);
  });

  it('only who may send the invoices sees and sends them', () =>
    ctx.api(fx.tokens.scan).get('/api/finance/einvoice').expect(403));

  it('sends them with the company’s keys: accepted waits for the check, refused keeps the reason', async () => {
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/factories/${fx.ids.factoryA}`, {
        etaGovernorate: 'الشرقية',
        etaCity: 'العاشر من رمضان',
        etaStreet: 'المنطقة الصناعية',
        etaBuildingNumber: '254',
      })
      .expect(200);
    process.env[`ETA_CLIENT_ID_${HAMMER}`] = 'id';
    process.env[`ETA_CLIENT_SECRET_${HAMMER}`] = 'secret';
    expect((await row(clearance)).ready).toBe(true);

    const res = await ctx
      .api(accountant)
      .post('/api/finance/einvoice/submit', {
        invoiceIds: [clearance, trucking],
      })
      .expect(201);
    const [c, t] = [clearance, trucking].map((id) =>
      res.body.find((r: { id: number }) => r.id === id),
    );
    expect(c.ok).toBe(true);
    expect(t).toMatchObject({ ok: false });
    expect(t.message).toContain('Invalid item code');
    // the test portal, unsigned (0.9), one submission for the company's two invoices
    const submission = sent.find((x) =>
      x.url.endsWith('/documentsubmissions'),
    )!;
    expect(submission.url).toContain('preprod');
    const docs = JSON.parse(submission.body).documents;
    expect(docs).toHaveLength(2);
    expect(docs[0]).toMatchObject({
      documentTypeVersion: '0.9',
      issuer: { id: HAMMER },
    });

    expect((await row(clearance)).etaStatus).toBe('SUBMITTED');
    const refused = await row(trucking);
    expect(refused.etaStatus).toBe('REJECTED');
    expect(refused.ready).toBe(true); // to fix and send again
  });

  it('reads back the portal’s check, and never sends a valid invoice twice', async () => {
    const res = await ctx
      .api(accountant)
      .post('/api/finance/einvoice/refresh', {})
      .expect(201);
    expect(res.body).toEqual({ checked: 1, changed: 1 });
    const valid = await row(clearance);
    expect(valid.etaStatus).toBe('VALID');
    expect(valid.url).toContain('/LONG2');
    const again = await ctx
      .api(accountant)
      .post('/api/finance/einvoice/submit', { invoiceIds: [clearance] })
      .expect(201);
    expect(again.body[0].message).toContain('من قبل');
    const printed = await ctx
      .api(accountant)
      .get(`/api/finance/invoices/${clearance}`)
      .expect(200);
    expect(printed.body.etaUuid).toBe(`U-${valid.invoiceNo}`);
  });
});
