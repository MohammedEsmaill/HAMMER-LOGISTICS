import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import request from 'supertest';
import { LocalDiskStorage } from '../src/storage/local-disk.storage';
import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('Opening a stored file (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let portal: string;
  let accountant: string;
  const keys: string[] = [];
  const file: Record<string, string> = {};

  /** a file on the server's disk, owned by the record made with its link */
  const stored = async (name: string) => {
    const key = `${randomUUID()}.pdf`;
    const root = ctx.app.get(LocalDiskStorage).root;
    await mkdir(root, { recursive: true });
    await writeFile(join(root, key), '%PDF-1.4 test');
    keys.push(join(root, key));
    file[name] = key;
    return {
      fileName: `${name}.pdf`,
      url: LocalDiskStorage.url(key),
      publicId: `local:${key}`,
      localKey: key,
      mimeType: 'application/pdf',
      size: 13,
    };
  };

  const open = (token: string, name: string) =>
    ctx.api(token).get(`/api/files/${file[name]}`);

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '53', '53');
    accountant = (await ctx.userWithRole('5305', 'ACCOUNTANT', 'ACCOUNTS'))
      .token;
    const shipment = async (n: string, extra: object = {}) =>
      (
        await ctx
          .api(fx.tokens.scan)
          .post(
            '/api/shipments',
            fx.seaImport({
              referenceNumber: `530000000000000000${n}`,
              ...extra,
            }),
          )
          .expect(201)
      ).body.id as number;
    const mine = await shipment('1');
    const theirs = await shipment('2', {
      clientId: fx.ids.clientB,
      factoryId: fx.ids.factoryB,
    });
    const uploadedById = (await ctx.prisma.user.findFirstOrThrow()).id;
    for (const [name, shipmentId, section] of [
      ['agency', mine, 'SHIPPING_AGENCY'],
      ['customs', mine, 'CUSTOMS'],
      ['other', theirs, 'SCANS'],
    ] as const) {
      await ctx.prisma.shipmentDocument.create({
        data: {
          shipmentId,
          section,
          name,
          uploadedById,
          ...(await stored(name)),
        },
      });
    }
    const type = await ctx.prisma.partyDocumentType.findFirstOrThrow();
    for (const [name, clientId] of [
      ['paperA', fx.ids.clientA],
      ['paperB', fx.ids.clientB],
    ] as const) {
      await ctx.prisma.partyDocument.create({
        data: {
          clientId,
          typeId: type.id,
          issueDate: new Date('2026-01-01'),
          expiryDate: new Date('2035-01-01'),
          createdById: uploadedById,
          ...(await stored(name)),
        },
      });
    }
    await ctx.prisma.financeAttachment.create({
      data: {
        docType: 'EXPENSE',
        docId: 1,
        name: 'receipt',
        uploadedById,
        ...(await stored('receipt')),
      },
    });
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/clients/${fx.ids.clientA}/portal-users`, {
        displayName: 'Buyer',
        email: 'buyer@files-example.com',
        password: 'Temp1234x',
      })
      .expect(201);
    portal = await ctx.login('buyer@files-example.com', 'Temp1234x');
  });
  afterAll(async () => {
    await Promise.all(keys.map((k) => rm(k, { force: true })));
    await closeTestContext(ctx);
  });

  it('refuses whoever is not signed in', async () => {
    await request(ctx.app.getHttpServer())
      .get(`/api/files/${file.agency}`)
      .expect(401);
    // the link opened in a browser: a page that says to sign in
    const page = await request(ctx.app.getHttpServer())
      .get(`/api/files/${file.agency}`)
      .set('Accept', 'text/html')
      .expect(401);
    expect(page.headers['content-type']).toContain('text/html');
    expect(page.text).toContain('سجّل الدخول لفتح هذا الملف');
  });

  it('opens a shipment paper to those who see the shipment only', async () => {
    const res = await open(ctx.ceoToken, 'agency').expect(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    await open(fx.tokens.opsA, 'customs').expect(200);
    await open(fx.tokens.opsA, 'other').expect(403);
    await open(fx.tokens.opsB, 'other').expect(200);
  });

  it("a client's account: its own shipments' agency papers and scans only", async () => {
    await open(portal, 'agency').expect(200);
    await open(portal, 'customs').expect(403);
    await open(portal, 'other').expect(403);
    await open(portal, 'paperA').expect(403);
    await open(portal, 'receipt').expect(403);
  });

  it("the documents center's papers: their own clients' for the operation", async () => {
    await open(ctx.ceoToken, 'paperB').expect(200);
    await open(fx.tokens.opsA, 'paperA').expect(200);
    await open(fx.tokens.opsA, 'paperB').expect(403);
  });

  it('finance receipts: to the finance staff only', async () => {
    await open(accountant, 'receipt').expect(200);
    await open(fx.tokens.opsA, 'receipt').expect(403);
  });

  it('a key no record owns is not found', async () => {
    await ctx
      .api(ctx.ceoToken)
      .get(`/api/files/${randomUUID()}.pdf`)
      .expect(404);
  });
});
