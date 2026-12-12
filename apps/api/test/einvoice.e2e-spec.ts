import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { EtaClient } from '../src/einvoice/eta-client';
import { EinvoiceService } from '../src/einvoice/einvoice.service';
import { NotificationsService } from '../src/notifications/notifications.service';
import { etaCanonical } from '../src/einvoice/eta-document';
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
  const sent: {
    url: string;
    body: string;
    headers?: Record<string, string>;
  }[] = [];
  const HAMMER = '772516634';

  const overview = async () =>
    (await ctx.api(accountant).get('/api/finance/einvoice').expect(200))
      .body as {
      env: string;
      version: string;
      counts: Record<string, number>;
      invoices: Row[];
    };
  // an invoice's row (a note may have the same id)
  const row = async (id: number) =>
    (await overview()).invoices.find(
      (r) => r.id === id && (r as Row & { kind: string }).kind === 'INVOICE',
    )!;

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
      sent.push({
        url,
        body: sentBody,
        headers: init.headers as Record<string, string> | undefined,
      });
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
      if (url.endsWith('/state')) return json({});
      if (url.endsWith('/sign')) return json({ signature: 'SIGNED' });
      if (url.endsWith('/health'))
        return json({
          companies: [
            {
              taxNumber: HAMMER,
              found: true,
              subject: 'CN=T',
              notAfter: '2027-01-01',
            },
          ],
        });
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

  it('within the cancel days, a changed invoice is cancelled and sent again with its own date; the serial comes from the portal', async () => {
    const invoice = await ctx.prisma.invoice.findUniqueOrThrow({
      where: { id: clearance },
      include: { lines: true },
    });
    // valid: its e-invoice serial is the portal's uuid
    expect(invoice.taxSerial).toBe(`U-${invoice.invoiceNo}`);
    const docOf = (no: string) =>
      sent
        .filter((x) => x.url.endsWith('/documentsubmissions'))
        .flatMap(
          (x) =>
            (
              JSON.parse(x.body) as {
                documents: { internalID: string; dateTimeIssued: string }[];
              }
            ).documents,
        )
        .filter((d) => d.internalID === no);
    const first = docOf(invoice.invoiceNo)[0];
    // nothing changed yet: nothing to resend
    await ctx
      .api(accountant)
      .post(`/api/finance/einvoice/invoices/${clearance}/resend`, {
        reason: 'خصم متفق عليه',
      })
      .expect(400);
    const ceo = await ctx.prisma.user.findFirstOrThrow({
      where: { email: 'ceo@hammerline.com' },
    });
    const adjustment = await ctx.prisma.invoiceAdjustment.create({
      data: {
        invoiceId: clearance,
        lineId: invoice.lines[0].id,
        description: invoice.lines[0].description,
        quantity: 1,
        oldUnitPrice: 1000,
        newUnitPrice: 950,
        deltaSubtotal: -50,
        deltaVat: -5,
        revenue: 'CLEARANCE',
        reason: 'خصم',
        status: 'APPLIED',
        adjustmentDate: new Date(),
        requestedById: ceo.id,
        decidedById: ceo.id,
        decidedAt: new Date(),
      },
    });
    const listed = await overview();
    const r = listed.invoices.find(
      (x) =>
        (x as Row & { kind: string }).kind === 'INVOICE' && x.id === clearance,
    ) as Row & {
      changedAfterSending: { change: string; canResend: boolean } | null;
    };
    expect(r.changedAfterSending).toMatchObject({
      change: '-55.00',
      canResend: true,
    });
    // no note while it may be resent
    expect(
      listed.invoices.some(
        (x) =>
          (x as Row & { kind: string }).kind === 'NOTE' &&
          x.id === adjustment.id,
      ),
    ).toBe(false);

    const res = await ctx
      .api(accountant)
      .post(`/api/finance/einvoice/invoices/${clearance}/resend`, {
        reason: 'خصم متفق عليه',
      })
      .expect(201);
    expect(res.body).toMatchObject({ ok: true, invoiceNo: invoice.invoiceNo });
    // cancelled first, then sent again with its own number and date
    const cancelIndex = sent.findIndex((x) =>
      x.url.endsWith(`U-${invoice.invoiceNo}/state`),
    );
    expect(cancelIndex).toBeGreaterThan(-1);
    expect(sent[cancelIndex].body).toContain('خصم متفق عليه');
    const again = docOf(invoice.invoiceNo).at(-1)!;
    expect(again.dateTimeIssued).toBe(first.dateTimeIssued);
    const after = await ctx.prisma.invoice.findUniqueOrThrow({
      where: { id: clearance },
    });
    expect(after).toMatchObject({ etaStatus: 'SUBMITTED', taxSerial: null });
    // the portal's check: valid, and the serial back by itself
    await ctx
      .api(accountant)
      .post('/api/finance/einvoice/refresh', {})
      .expect(201);
    expect(
      (await ctx.prisma.invoice.findUniqueOrThrow({ where: { id: clearance } }))
        .taxSerial,
    ).toBe(`U-${invoice.invoiceNo}`);
  });

  it('an adjustment after sending goes as a credit note on the invoice; the print has the QR; a cancel', async () => {
    const invoice = await ctx.prisma.invoice.findUniqueOrThrow({
      where: { id: clearance },
      include: { lines: true },
    });
    // the portal's cancel days are over: the changes go as notes
    await ctx.prisma.invoice.update({
      where: { id: clearance },
      data: { etaSubmittedAt: new Date(Date.now() - 8 * 86400000) },
    });
    const ceo = await ctx.prisma.user.findFirstOrThrow({
      where: { email: 'ceo@hammerline.com' },
    });
    const note = await ctx.prisma.invoiceAdjustment.create({
      data: {
        invoiceId: clearance,
        lineId: invoice.lines[0].id,
        description: invoice.lines[0].description,
        quantity: 1,
        oldUnitPrice: 1000,
        newUnitPrice: 900,
        deltaSubtotal: -100,
        deltaVat: -10,
        revenue: 'CLEARANCE',
        reason: 'خصم',
        status: 'APPLIED',
        adjustmentDate: new Date(),
        requestedById: ceo.id,
        decidedById: ceo.id,
        decidedAt: new Date(),
      },
    });
    const listed = (await overview()).invoices.find(
      (r) => (r as Row & { kind: string }).kind === 'NOTE' && r.id === note.id,
    ) as Row & { credit: boolean; of: string };
    expect(listed).toMatchObject({
      credit: true,
      of: invoice.invoiceNo,
      ready: true,
    });

    const res = await ctx
      .api(accountant)
      .post('/api/finance/einvoice/submit', { noteIds: [note.id] })
      .expect(201);
    expect(res.body[0]).toMatchObject({
      ok: true,
      invoiceNo: `${invoice.invoiceNo}-C1`,
    });
    const doc = JSON.parse(
      sent.filter((x) => x.url.endsWith('/documentsubmissions')).at(-1)!.body,
    ).documents[0];
    expect(doc).toMatchObject({
      documentType: 'C',
      references: [`U-${invoice.invoiceNo}`],
      totalAmount: 110,
    });

    const printed = await ctx
      .api(accountant)
      .get(`/api/finance/invoices/${clearance}`)
      .expect(200);
    expect(printed.body.etaQr).toMatch(/^data:image\/png;base64,/);
    expect(printed.body.etaUrl).toContain('/LONG2');

    await ctx
      .api(accountant)
      .post('/api/finance/einvoice/cancel', {
        kind: 'INVOICE',
        id: clearance,
        reason: 'خ',
      })
      .expect(400);
    await ctx
      .api(accountant)
      .post('/api/finance/einvoice/cancel', {
        kind: 'INVOICE',
        id: clearance,
        reason: 'فاتورة مكررة',
      })
      .expect(201);
    expect((await row(clearance)).etaStatus).toBe('CANCELLED');
    expect(sent.at(-1)!.body).toContain('cancelled');
  });

  it('with the signing service: version 1.0, the signature over the document’s text', async () => {
    process.env.ETA_SIGNER_URL = 'http://localhost:4590';
    try {
      const over = await overview();
      expect(over.version).toBe('1.0');
      expect((over as unknown as { signer: { ok: boolean } }).signer.ok).toBe(
        true,
      );
      // the refused invoice, sent again (now signed)
      const res = await ctx
        .api(accountant)
        .post('/api/finance/einvoice/submit', { invoiceIds: [trucking] })
        .expect(201);
      expect(res.body[0].message ?? '').not.toContain('توقيع');
      const sign = sent.filter((x) => x.url.endsWith('/sign')).at(-1)!;
      const doc = JSON.parse(
        sent.filter((x) => x.url.endsWith('/documentsubmissions')).at(-1)!.body,
      ).documents[0];
      expect(doc.documentTypeVersion).toBe('1.0');
      expect(doc.signatures).toEqual([{ signatureType: 'I', value: 'SIGNED' }]);
      // what was signed is the text of the very document sent (without its signatures)
      expect(JSON.parse(sign.body)).toEqual({
        taxNumber: HAMMER,
        data: etaCanonical(doc),
      });
    } finally {
      delete process.env.ETA_SIGNER_URL;
    }
  });

  it('signed in the browser: the text to sign, then the signatures, checked against the document', async () => {
    expect((await overview()) as unknown as { signing: string }).toMatchObject({
      signing: 'browser',
    });
    const prepared = (
      await ctx
        .api(accountant)
        .post('/api/finance/einvoice/prepare', { invoiceIds: [trucking] })
        .expect(201)
    ).body as {
      documents: {
        id: number;
        taxNumber: string;
        data: string;
        hash: string;
      }[];
    };
    const [d] = prepared.documents;
    expect(d.taxNumber).toBe(HAMMER);
    expect(d.data).toContain('"DOCUMENTTYPEVERSION""1.0"');
    expect(d.hash).toBe(createHash('sha256').update(d.data).digest('hex'));
    const signsBefore = sent.filter((x) => x.url.endsWith('/sign')).length;

    // signed for another text: refused, nothing sent
    const wrong = await ctx
      .api(accountant)
      .post('/api/finance/einvoice/submit', {
        invoiceIds: [trucking],
        signatures: [
          { kind: 'INVOICE', id: trucking, hash: 'x', signature: 'SIG' },
        ],
      })
      .expect(201);
    expect(wrong.body[0]).toMatchObject({ ok: false });
    expect(wrong.body[0].message).toContain('تغيّرت');

    await ctx
      .api(accountant)
      .post('/api/finance/einvoice/submit', {
        invoiceIds: [trucking],
        signatures: [
          {
            kind: 'INVOICE',
            id: trucking,
            hash: d.hash,
            signature: 'Browser+Sig/0a=',
          },
        ],
      })
      .expect(201);
    const doc = JSON.parse(
      sent.filter((x) => x.url.endsWith('/documentsubmissions')).at(-1)!.body,
    ).documents[0];
    expect(doc.documentTypeVersion).toBe('1.0');
    expect(doc.signatures).toEqual([
      { signatureType: 'I', value: 'Browser+Sig/0a=' },
    ]);
    expect(etaCanonical(doc)).toBe(d.data);
    // the signature arrives as signed: its letters are not made capital
    // the server's signing service was not asked
    expect(sent.filter((x) => x.url.endsWith('/sign')).length).toBe(
      signsBefore,
    );

    // the real portal takes nothing unsigned
    process.env.ETA_ENV = 'prod';
    try {
      const unsigned = await ctx
        .api(accountant)
        .post('/api/finance/einvoice/submit', { invoiceIds: [trucking] })
        .expect(201);
      expect(unsigned.body[0].message).toContain('بدون توقيع');
    } finally {
      delete process.env.ETA_ENV;
    }
  });

  it('each sending kept as it went: the request and the answer, to download, and in files when asked', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'eta-json-'));
    process.env.ETA_SAVE_JSON = '1';
    process.env.ETA_JSON_DIR = dir;
    try {
      const res = await ctx
        .api(accountant)
        .post('/api/finance/einvoice/submit', { invoiceIds: [trucking] })
        .expect(201);
      const id = res.body[0].exchangeId as string;
      expect(id).toBeTruthy();
      const x = (
        await ctx
          .api(accountant)
          .get(`/api/finance/einvoice/exchanges/${id}`)
          .expect(200)
      ).body;
      expect(x.taxNumber).toBe(HAMMER);
      expect(x.request.documents[0].internalID).toBe(refusedNo);
      expect(x.response.status).toBe(202);
      expect(x.response.body.submissionId).toBe('SUB1');
      // no keys, no token
      expect(JSON.stringify(x)).not.toMatch(/Bearer|client_secret/);
      const files = readdirSync(dir);
      expect(files.some((f) => f.endsWith(`_${HAMMER}_request.json`))).toBe(
        true,
      );
      expect(files.some((f) => f.endsWith(`_${HAMMER}_response.json`))).toBe(
        true,
      );
      await ctx
        .api(accountant)
        .get('/api/finance/einvoice/exchanges/not-kept')
        .expect(404);
    } finally {
      delete process.env.ETA_SAVE_JSON;
      delete process.env.ETA_JSON_DIR;
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('each morning, the client accountant hears of the invoices not sent or refused', async () => {
    await ctx.prisma.invoice.update({
      where: { id: trucking },
      data: { etaStatus: 'REJECTED' },
    });
    const notifications = ctx.app.get(NotificationsService);
    // the test portal's sendings are only trials: nothing yet
    expect(await notifications.einvoicePending()).toBe(0);
    // the first one sent to the real portal
    await ctx.prisma.invoice.update({
      where: { id: clearance },
      data: { etaEnv: 'prod' },
    });
    expect(await notifications.einvoicePending()).toBeGreaterThanOrEqual(1);
    const accountantUser = await ctx.prisma.user.findFirstOrThrow({
      where: { employee: { code: '5407' } },
    });
    const alert = await ctx.prisma.inboxItem.findFirst({
      where: { userId: accountantUser.id, kind: 'EINVOICE_PENDING' },
    });
    expect(alert).toMatchObject({ link: '/einvoice' });
    expect(alert!.body).toContain('مرفوضة');
    // once a day
    await notifications.einvoicePending();
    expect(
      await ctx.prisma.inboxItem.count({
        where: { userId: accountantUser.id, kind: 'EINVOICE_PENDING' },
      }),
    ).toBe(1);
  });

  it('the account the companies delegated signs in on behalf of each company', async () => {
    delete process.env[`ETA_CLIENT_ID_${HAMMER}`];
    delete process.env[`ETA_CLIENT_SECRET_${HAMMER}`];
    expect((await row(trucking)).unavailable).toContain('ETA_CLIENT_ID');
    process.env.ETA_CLIENT_ID = 'delegated';
    process.env.ETA_CLIENT_SECRET = 'secret';
    try {
      expect((await row(trucking)).unavailable).toBeNull();
      // a fresh client: no token kept from the company's own keys
      (eta as unknown as { tokens: Map<string, unknown> }).tokens.clear();
      await ctx
        .api(accountant)
        .post('/api/finance/einvoice/submit', { invoiceIds: [trucking] })
        .expect(201);
      const login = sent
        .filter((x) => x.url.endsWith('/connect/token'))
        .at(-1)!;
      expect(login.headers?.onbehalfof).toBe(HAMMER);
      expect(login.body).toContain('client_id=delegated');
    } finally {
      delete process.env.ETA_CLIENT_ID;
      delete process.env.ETA_CLIENT_SECRET;
    }
  });

  it('a refused sign-in says why, from the portal’s code', async () => {
    const real = eta.fetcher;
    const client = eta as unknown as {
      tokens: Map<string, unknown>;
      token: (taxNumber: string) => Promise<string>;
    };
    client.tokens.clear();
    process.env.ETA_CLIENT_ID = 'delegated';
    process.env.ETA_CLIENT_SECRET = 'wrong';
    const refuse = (error: string) => {
      eta.fetcher = () =>
        Promise.resolve(
          new Response(JSON.stringify({ error }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
    };
    try {
      refuse('invalid_client');
      await expect(client.token('1')).rejects.toThrow(
        'المفاتيح غير صحيحة أو ليست من المنظومة التجريبية',
      );
      refuse('unauthorized_client');
      await expect(client.token('1')).rejects.toThrow(
        'الحساب غير مفوَّض من الشركة 1',
      );
    } finally {
      eta.fetcher = real;
      delete process.env.ETA_CLIENT_ID;
      delete process.env.ETA_CLIENT_SECRET;
    }
  });

  it('on the real portal, what went to the test one is forgotten; never the other way', async () => {
    const service = ctx.app.get(EinvoiceService);
    const sentOn = (id: number) =>
      ctx.prisma.invoice.findUniqueOrThrow({
        where: { id },
        select: { etaStatus: true, etaUuid: true, etaEnv: true },
      });
    const trial = await sentOn(trucking);
    expect(trial.etaStatus).not.toBeNull();
    expect(trial.etaEnv).toBe('preprod');
    // one sent to the real portal already
    await ctx.prisma.invoice.update({
      where: { id: clearance },
      data: { etaEnv: 'prod' },
    });
    const real = await sentOn(clearance);
    expect(await service.forgetTrials()).toBe(0);
    process.env.ETA_ENV = 'prod';
    try {
      expect(await service.forgetTrials()).toBeGreaterThan(0);
      expect(await sentOn(trucking)).toEqual({
        etaStatus: null,
        etaUuid: null,
        etaEnv: null,
      });
      expect(await sentOn(clearance)).toEqual(real);
      const notes = await ctx.prisma.invoiceAdjustment.findMany({
        where: { invoiceId: clearance, etaEnv: { not: null } },
      });
      expect(notes.every((n) => n.etaEnv === 'prod')).toBe(true);
    } finally {
      delete process.env.ETA_ENV;
    }
  });
  it('a tax serial typed for it: its number on the portal, kept once valid; sent with the time it was issued', async () => {
    process.env[`ETA_CLIENT_ID_${HAMMER}`] = 'ID';
    process.env[`ETA_CLIENT_SECRET_${HAMMER}`] = 'SECRET';
    await ctx
      .api(accountant)
      .patch(`/api/finance/invoices/${trucking}/tax-serial`, {
        serial: 'SI0500',
      })
      .expect(200);
    const res = await ctx
      .api(accountant)
      .post('/api/finance/einvoice/submit', { invoiceIds: [trucking] })
      .expect(201);
    expect(res.body[0]).toMatchObject({ ok: true });
    const doc = JSON.parse(
      sent.filter((x) => x.url.endsWith('/documentsubmissions')).at(-1)!.body,
    ).documents[0];
    expect(doc.internalID).toBe('SI0500');
    const { createdAt } = await ctx.prisma.invoice.findUniqueOrThrow({
      where: { id: trucking },
      select: { createdAt: true },
    });
    expect(doc.dateTimeIssued).toBe(
      createdAt.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    );
    await ctx
      .api(accountant)
      .post('/api/finance/einvoice/refresh', {})
      .expect(201);
    const after = await ctx.prisma.invoice.findUniqueOrThrow({
      where: { id: trucking },
      select: { etaStatus: true, taxSerial: true, etaUuid: true },
    });
    expect(after.etaStatus).toBe('VALID');
    expect(after.etaUuid).toBe('U-SI0500');
    expect(after.taxSerial).toBe('SI0500');
  });
});
