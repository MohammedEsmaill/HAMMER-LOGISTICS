import request from 'supertest';
import { NotificationsService } from '../src/notifications/notifications.service';
import { ShipmentFixtures, shipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

const PDF = Buffer.from('%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n');

/**
 * Dec 2026: a shipment's papers are complete with a file (a combined one will do) in each
 * of its parts; transport only on a sea import. The SCAN desk's work list holds the
 * shipments under operation that are not, and it hears of them each morning.
 */
describe('Missing documents: the SCAN desk’s work list (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let id: number;
  let fileNo: string;

  const upload = (section: string) =>
    request(ctx.app.getHttpServer())
      .post(`/api/shipments/${id}/documents`)
      .set('Authorization', `Bearer ${fx.tokens.scan}`)
      .field('section', section)
      .field('name', `ملف ${section}`)
      .attach('file', PDF, {
        filename: 'all.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);
  const missing = async (query = '') =>
    (
      await ctx
        .api(fx.tokens.scan)
        .get(`/api/missing-documents${query}`)
        .expect(200)
    ).body as {
      total: number;
      items: { id: number; missing: string[]; sections: string[] }[];
    };
  const mine = async (query = '') =>
    (await missing(query)).items.find((s) => s.id === id);

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '62', '62');
    const res = await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          referenceNumber: '6200000000000000001',
          mblNumber: 'MD62MBL1',
        }),
      )
      .expect(201);
    id = res.body.id;
    fileNo = res.body.fileNo;
  });
  afterAll(() => closeTestContext(ctx));

  it('a new sea import misses its four parts, transport among them', async () => {
    expect(await mine()).toMatchObject({
      sections: ['SHIPPING_AGENCY', 'CUSTOMS', 'TRANSPORT', 'SCANS'],
      missing: ['SHIPPING_AGENCY', 'CUSTOMS', 'TRANSPORT', 'SCANS'],
    });
    const list = await ctx
      .api(fx.tokens.scan)
      .get(`/api/shipments?search=${fileNo}`)
      .expect(200);
    expect(list.body.items[0].documentsMissing).toHaveLength(4);
  });

  it('one file a part is enough; the list narrows by part and by client', async () => {
    await upload('CUSTOMS');
    await upload('SHIPPING_AGENCY');
    expect((await mine())?.missing).toEqual(['TRANSPORT', 'SCANS']);
    expect(await mine('?section=CUSTOMS')).toBeUndefined();
    expect(await mine('?section=TRANSPORT')).toBeDefined();
    expect(await mine(`?clientId=${fx.ids.clientB}`)).toBeUndefined();
    expect(await mine(`?clientId=${fx.ids.clientA}`)).toBeDefined();
  });

  it('the SCAN desk hears of them each morning, once a day', async () => {
    const sent = await ctx.app.get(NotificationsService).documentsMissing();
    expect(sent).toBeGreaterThanOrEqual(1);
    await ctx.app.get(NotificationsService).documentsMissing();
    const inbox = await ctx.api(fx.tokens.scan).get('/api/inbox').expect(200);
    const alerts = inbox.body.items.filter(
      (i: { kind: string }) => i.kind === 'DOCUMENTS_MISSING',
    );
    expect(alerts).toHaveLength(1);
    expect(alerts[0].title).toMatch(/شحنة مستنداتها غير مكتملة$/);
    expect(alerts[0].link).toBe('/missing-documents');
  });

  it('all its parts with a file: complete, off the list, and in the list filter', async () => {
    await upload('TRANSPORT');
    await upload('SCANS');
    expect(await mine()).toBeUndefined();
    const complete = await ctx
      .api(fx.tokens.scan)
      .get(`/api/shipments?search=${fileNo}&documents=complete`)
      .expect(200);
    expect(complete.body.items.map((s: { id: number }) => s.id)).toEqual([id]);
    const open = await ctx
      .api(fx.tokens.scan)
      .get(`/api/shipments?search=${fileNo}&documents=missing`)
      .expect(200);
    expect(open.body.items).toEqual([]);
  });
});
