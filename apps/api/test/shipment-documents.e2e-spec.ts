import request from 'supertest';
import { ShipmentFixtures, shipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

const PDF = Buffer.from('%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n');

describe('Shipment documents (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let shipmentId: number;

  const upload = (
    token: string,
    file: Buffer,
    fileName: string,
    name?: string,
    id = shipmentId,
    section = 'CUSTOMS',
  ) => {
    const req = request(ctx.app.getHttpServer())
      .post(`/api/shipments/${id}/documents`)
      .set('Authorization', `Bearer ${token}`)
      .field('section', section);
    if (name !== undefined) void req.field('name', name);
    return req.attach('file', file, {
      filename: fileName,
      contentType: 'application/pdf',
    });
  };

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '7');
    shipmentId = (
      await ctx
        .api(fx.tokens.scan)
        .post('/api/shipments', fx.seaImport())
        .expect(201)
    ).body.id;
  });

  afterAll(() => closeTestContext(ctx));

  it('uploads a PDF with an Arabic file name and keeps it on the shipment', async () => {
    const res = await upload(
      fx.tokens.scan,
      PDF,
      'فاتورة تجارية.pdf',
      'فاتورة تجارية',
    ).expect(201);
    expect(res.body.name).toBe('فاتورة تجارية');
    expect(res.body.section).toBe('CUSTOMS');
    expect(res.body.fileName).toBe('فاتورة تجارية.pdf');
    // its section is its folder
    expect(decodeURI(res.body.url)).toMatch(
      /^https:\/\/files\.test\/hammer\/shipments\/HL[\w-]+\/جمارك\//,
    );
    expect(ctx.storage.files.size).toBe(1);

    const detail = await ctx
      .api(fx.tokens.scan)
      .get(`/api/shipments/${shipmentId}`)
      .expect(200);
    expect(detail.body.documents).toHaveLength(1);
  });

  it('files a document in one of the four sections, and moves it to another', async () => {
    const res = await upload(
      fx.tokens.scan,
      PDF,
      'r.pdf',
      'إذن التسليم',
      shipmentId,
      'SHIPPING_AGENCY',
    ).expect(201);
    expect(res.body.section).toBe('SHIPPING_AGENCY');
    await upload(
      fx.tokens.scan,
      PDF,
      'r.pdf',
      'ملف',
      shipmentId,
      'RECEIPT',
    ).expect(400);
    await request(ctx.app.getHttpServer())
      .post(`/api/shipments/${shipmentId}/documents`)
      .set('Authorization', `Bearer ${fx.tokens.scan}`)
      .field('name', 'من غير خانة')
      .attach('file', PDF, {
        filename: 'r.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);
    const moved = await ctx
      .api(fx.tokens.scan)
      .patch(`/api/shipments/${shipmentId}/documents/${res.body.id}`, {
        section: 'TRANSPORT',
      })
      .expect(200);
    expect(moved.body.section).toBe('TRANSPORT');
  });

  it('checks the content, not the extension', async () => {
    const res = await upload(
      fx.tokens.scan,
      Buffer.from('MZ not a pdf'),
      'virus.pdf',
      'ملف',
    ).expect(400);
    expect(res.body.message).toBe('يجب أن يكون الملف PDF أو صورة (JPG / PNG)');
  });

  it('refuses files over 50 MB (in Arabic, before or after reading them) and a missing name', async () => {
    const over = Buffer.concat([PDF, Buffer.alloc(50 * 1024 * 1024)]);
    const res = await upload(fx.tokens.scan, over, 'big.pdf', 'كبير').expect(
      400,
    );
    expect(res.body.message).toContain('والحد الأقصى 50 ميجابايت');
    const huge = Buffer.concat([PDF, Buffer.alloc(52 * 1024 * 1024)]);
    const refused = await upload(
      fx.tokens.scan,
      huge,
      'big.pdf',
      'كبير',
    ).expect(413);
    expect(refused.body.message).toBe('حجم الملف أكبر من 50 ميجابايت');
    await upload(fx.tokens.scan, PDF, 'x.pdf').expect(400);
  });

  it('a PDF with a few bytes before its header (some scanners write them) is taken', async () => {
    await upload(
      fx.tokens.scan,
      Buffer.concat([Buffer.from('\r\n'), PDF]),
      'scan.pdf',
      'سكان',
    ).expect(201);
  });

  it('a broken photo is refused, the server unharmed', async () => {
    const cut = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
    const res = await upload(fx.tokens.scan, cut, 'photo.jpg', 'صورة').expect(
      400,
    );
    expect(res.body.message).toBe('هذه الصورة غير سليمة، صوّرها مرة أخرى');
    await upload(fx.tokens.scan, PDF, 'after.pdf', 'بعدها').expect(201);
  });

  it('operation staff upload to their own shipments only', async () => {
    await upload(fx.tokens.opsA, PDF, 'bl.pdf', 'بوليصة').expect(201);
    await upload(fx.tokens.opsB, PDF, 'bl.pdf', 'بوليصة').expect(404);
  });

  it('NAFEZA uploads but cannot delete; SCAN deletes (soft)', async () => {
    const doc = await upload(fx.tokens.nafeza, PDF, 'cert.pdf', 'شهادة').expect(
      201,
    );
    await ctx
      .api(fx.tokens.nafeza)
      .delete(`/api/shipments/${shipmentId}/documents/${doc.body.id}`)
      .expect(403);
    await ctx
      .api(fx.tokens.scan)
      .delete(`/api/shipments/${shipmentId}/documents/${doc.body.id}`)
      .expect(204);

    const list = await ctx
      .api(fx.tokens.scan)
      .get(`/api/shipments/${shipmentId}/documents`)
      .expect(200);
    expect(list.body.map((d: { id: number }) => d.id)).not.toContain(
      doc.body.id,
    );
    const row = await ctx.prisma.shipmentDocument.findUniqueOrThrow({
      where: { id: doc.body.id },
    });
    expect(row.deletedAt).not.toBeNull();
  });

  it('turns a phone photo into a PDF', async () => {
    // a 1×1 PNG
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );
    const res = await upload(
      fx.tokens.scan,
      png,
      'إيصال.png',
      'صورة إيصال',
    ).expect(201);
    expect(res.body.fileName).toBe('إيصال.pdf');
    const row = await ctx.prisma.shipmentDocument.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(row.mimeType).toBe('application/pdf');
  });

  it('files by the fixed list; a required paper holds the invoices back until it is there', async () => {
    const types = await ctx
      .api(ctx.ceoToken)
      .get('/api/shipment-document-types')
      .expect(200);
    const invoice = types.body.find(
      (t: { name: string }) => t.name === 'الفاتورة التجارية',
    );
    // only the fixed lists screen sets it required, for import only
    await ctx
      .api(fx.tokens.scan)
      .patch(`/api/shipment-document-types/${invoice.id}`, {
        requiredImport: true,
      })
      .expect(403);
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/shipment-document-types/${invoice.id}`, {
        requiredImport: true,
        // an import's paper only: never required on an export
        requiredExport: true,
        direction: 'IMPORT',
      })
      .expect(200);
    const before = await ctx
      .api(fx.tokens.scan)
      .get(`/api/shipments/${shipmentId}/documents/checklist`)
      .expect(200);
    expect(before.body).toEqual([
      expect.objectContaining({ id: invoice.id, present: false }),
    ]);
    // the shipment's account will not issue its invoices
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/finance/shipment-accounts/${shipmentId}/finish`, {
        noSettlement: true,
        version: 0,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
      })
      .expect(400)
      .expect((r) => expect(r.body.message).toContain('الفاتورة التجارية'));
    // filed by its type: its name and section come with it
    const res = await request(ctx.app.getHttpServer())
      .post(`/api/shipments/${shipmentId}/documents`)
      .set('Authorization', `Bearer ${fx.tokens.scan}`)
      .field('typeId', String(invoice.id))
      .attach('file', PDF, {
        filename: 'inv.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);
    expect(res.body).toMatchObject({
      name: 'الفاتورة التجارية',
      section: 'CUSTOMS',
      typeId: invoice.id,
    });
    const after = await ctx
      .api(fx.tokens.scan)
      .get(`/api/shipments/${shipmentId}/documents/checklist`)
      .expect(200);
    expect(after.body[0].present).toBe(true);
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/shipment-document-types/${invoice.id}`, {
        requiredImport: false,
        direction: null,
      })
      .expect(200);
  });

  it('required on exports only: an import does not wait for it', async () => {
    const created = await ctx
      .api(ctx.ceoToken)
      .post('/api/shipment-document-types', {
        section: 'CUSTOMS',
        name: 'شهادة المنشأ للصادر',
        requiredExport: true,
      })
      .expect(201);
    expect(created.body).toMatchObject({
      requiredImport: false,
      requiredExport: true,
      direction: null,
    });
    const list = await ctx
      .api(fx.tokens.scan)
      .get(`/api/shipments/${shipmentId}/documents/checklist`)
      .expect(200);
    expect(list.body.map((t: { id: number }) => t.id)).not.toContain(
      created.body.id,
    );
    // made an import's paper: required on exports no more
    const imported = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/shipment-document-types/${created.body.id}`, {
        direction: 'IMPORT',
      })
      .expect(200);
    expect(imported.body.requiredExport).toBe(false);
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/shipment-document-types/${created.body.id}`)
      .expect(200);
  });

  it('the fixed list: a paper renamed and deleted by who keeps the lists; one in use only stopped', async () => {
    const types = await ctx
      .api(ctx.ceoToken)
      .get('/api/shipment-document-types')
      .expect(200);
    const used = types.body.find(
      (t: { name: string }) => t.name === 'الفاتورة التجارية',
    );
    const inUse = await ctx
      .api(ctx.ceoToken)
      .delete(`/api/shipment-document-types/${used.id}`)
      .expect(400);
    expect(inUse.body.message).toContain('أوقفه');

    const created = await ctx
      .api(ctx.ceoToken)
      .post('/api/shipment-document-types', {
        section: 'CUSTOMS',
        name: 'مستند للحذف',
      })
      .expect(201);
    const renamed = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/shipment-document-types/${created.body.id}`, {
        name: 'مستند بعد التعديل',
      })
      .expect(200);
    expect(renamed.body.name).toBe('مستند بعد التعديل');
    await ctx
      .api(fx.tokens.scan)
      .delete(`/api/shipment-document-types/${created.body.id}`)
      .expect(403);
    await ctx
      .api(ctx.ceoToken)
      .delete(`/api/shipment-document-types/${created.body.id}`)
      .expect(200);
    expect(
      await ctx.prisma.shipmentDocumentType.findUnique({
        where: { id: created.body.id },
      }),
    ).toBeNull();
  });
});
