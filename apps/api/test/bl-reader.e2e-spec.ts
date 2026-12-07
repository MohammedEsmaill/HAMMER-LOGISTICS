import { PDFDocument, StandardFonts } from 'pdf-lib';
import request from 'supertest';
import { shipmentFixtures, type ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/** A one-page bill as text, the words where a printed bill puts them (y from the top). */
async function bill(lines: [string, number, number][]) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([600, 800]);
  for (const [text, x, y] of lines)
    page.drawText(text, { x: x * 600, y: 800 - y * 800, size: 9, font });
  return Buffer.from(await doc.save());
}

const LINES: [string, number, number][] = [
  ['TEST OCEAN LINE 77', 0.05, 0.03],
  ['SHIPPER', 0.05, 0.08],
  ['ACME TEXTILE CO LTD', 0.05, 0.1],
  ['CONSIGNEE', 0.05, 0.16],
  ['NILE GARMENTS SAE', 0.05, 0.18],
  ['GREENSTAR', 0.62, 0.3],
  ['TSTU1234568 40HC 343 BALES 19810.000 KGS', 0.05, 0.45],
  ['ACID NO. 1234567890123456789', 0.05, 0.48],
];

/** Dec 2026: «املأ من البوليصة» and the templates taught from the settings screen. */
describe('Reading a bill of lading, and its templates (e2e)', () => {
  let ctx: TestContext;
  let tester: string;
  let pdf: Buffer;

  const read = (token: string, carrier?: string) => {
    const r = request(ctx.app.getHttpServer())
      .post('/api/bl-reader/read')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', pdf, {
        filename: 'bl.pdf',
        contentType: 'application/pdf',
      });
    return carrier ? r.field('carrier', carrier) : r;
  };

  beforeAll(async () => {
    ctx = await createTestContext();
    tester = (await ctx.userWithRole('6805', 'TESTER', 'OPERATION')).token;
    pdf = await bill(LINES);
  });
  afterAll(() => closeTestContext(ctx));

  it('reads the PDF’s own text: containers, ACID, the parties under their labels', async () => {
    const r = await read(tester).expect(201);
    expect(r.body.source).toBe('text');
    expect(r.body.carrier).toBeNull();
    expect(r.body.fields.referenceNumber.value).toBe('1234567890123456789');
    expect(r.body.fields.shipper.value).toBe('ACME TEXTILE CO LTD');
    expect(r.body.containers[0]).toMatchObject({
      containerNo: 'TSTU1234568',
      type: 'HQ40',
    });
    expect(r.body.pages).toHaveLength(1);
    expect(r.body.carriers).toContain('ONE');
  });

  it('only who manages the lookups teaches a template; it is checked', async () => {
    const body = {
      carrier: 'test ocean 77',
      detect: ['TEST OCEAN LINE 77'],
      fields: { vesselName: { box: [0.6, 0.285, 0.9, 0.31] } },
    };
    await ctx.api(tester).put('/api/bl-reader/templates', body).expect(403);
    await ctx
      .api(ctx.ceoToken)
      .put('/api/bl-reader/templates', {
        ...body,
        fields: { vesselName: { box: [0.9, 0.3, 0.6, 0.31] } },
      })
      .expect(400);
    await ctx
      .api(ctx.ceoToken)
      .put('/api/bl-reader/templates', {
        ...body,
        fields: { nothing: { box: [0.1, 0.1, 0.2, 0.2] } },
      })
      .expect(400);
    const saved = await ctx
      .api(ctx.ceoToken)
      .put('/api/bl-reader/templates', body)
      .expect(200);
    expect(saved.body).toMatchObject({
      carrier: 'TEST OCEAN 77',
      taught: ['vesselName'],
    });
    const list = await ctx
      .api(tester)
      .get('/api/bl-reader/templates')
      .expect(200);
    expect(
      list.body.find((t: { carrier: string }) => t.carrier === 'TEST OCEAN 77'),
    ).toBeTruthy();
    const audit = await ctx.prisma.auditLog.findFirst({
      where: { entity: 'bl-template', entityId: 'TEST OCEAN 77' },
    });
    expect(audit?.action).toBe('CREATE');
  });

  it('the taught template knows the carrier and reads the field where it was placed', async () => {
    const r = await read(tester).expect(201);
    expect(r.body.carrier).toBe('TEST OCEAN 77');
    expect(r.body.fields.vesselName.value).toBe('GREENSTAR');
  });

  it('a built-in carrier’s field taught again replaces only that field', async () => {
    await ctx
      .api(ctx.ceoToken)
      .put('/api/bl-reader/templates', {
        carrier: 'ONE',
        detect: ['OCEAN NETWORK EXPRESS'],
        fields: { consignee: { box: [0.05, 0.17, 0.5, 0.19] } },
      })
      .expect(200);
    const list = await ctx
      .api(tester)
      .get('/api/bl-reader/templates')
      .expect(200);
    const one = list.body.find((t: { carrier: string }) => t.carrier === 'ONE');
    expect(one.taught).toEqual(['consignee']);
    expect(one.fields.mblNumber.pattern).toBe('^ONEY[A-Z0-9]{8,}$');
  });

  let fx: ShipmentFixtures;

  it('the factory: by the importer tax number in the ACID, else by the nearest name', async () => {
    fx = await shipmentFixtures(ctx, '68', '68');
    await ctx.prisma.factory.update({
      where: { id: fx.ids.factoryA },
      data: { taxNumber: '123456789' },
    });
    let r = await read(tester).expect(201);
    expect(r.body.matches).toMatchObject({
      factoryId: fx.ids.factoryA,
      clientId: fx.ids.clientA,
      factoryBy: 'tax',
    });

    await ctx.prisma.factory.update({
      where: { id: fx.ids.factoryA },
      data: { taxNumber: '868000009' },
    });
    await ctx.prisma.factory.update({
      where: { id: fx.ids.factoryB },
      data: { name: 'Nile Garments Co.' },
    });
    r = await read(tester).expect(201);
    expect(r.body.matches).toMatchObject({
      factoryId: fx.ids.factoryB,
      clientId: fx.ids.clientB,
      factoryBy: 'name',
    });
  });

  it('an ACID typed by hand: its factory and client, and whether the user works on that client', async () => {
    await ctx.prisma.factory.update({
      where: { id: fx.ids.factoryA },
      data: { taxNumber: '123456789' },
    });
    const ask = (token: string, acid: string) =>
      ctx.api(token).get(`/api/clients/by-acid?acid=${acid}&direction=IMPORT`);
    const acid = '1234567890123456789';
    const mine = await ask(fx.tokens.opsA, acid).expect(200);
    expect(mine.body).toMatchObject({
      found: true,
      taxNumber: '123456789',
      factoryId: fx.ids.factoryA,
      clientId: fx.ids.clientA,
      allowed: true,
    });
    // another operation employee's client: known, but not theirs to register
    const theirs = await ask(fx.tokens.opsB, acid).expect(200);
    expect(theirs.body).toMatchObject({
      clientId: fx.ids.clientA,
      allowed: false,
    });
    // and the registration itself refuses it
    await ctx
      .api(fx.tokens.opsB)
      .post(
        '/api/shipments',
        fx.seaImport({ referenceNumber: '1234567890123456701' }),
      )
      .expect(403);
    const none = await ask(fx.tokens.opsA, '9990000000000000001').expect(200);
    expect(none.body).toEqual({ taxNumber: '999000000', found: false });
    await ask(fx.tokens.opsA, '12345').expect(400);
    await ask(fx.tokens.nafeza, acid).expect(403);
  });
});
