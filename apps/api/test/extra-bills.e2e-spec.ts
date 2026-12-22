import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('A shipment with bills beyond its MB/L and H/BL (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let id: number;

  const get = async () =>
    (await ctx.api(fx.tokens.scan).get(`/api/shipments/${id}`).expect(200))
      .body as {
      version: number;
      extraBills: { kind: string; number: string }[];
    };

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '25', '25');
  });

  afterAll(() => closeTestContext(ctx));

  it('registers its extra H/BL and M/BL; a number twice on it is refused', async () => {
    await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          referenceNumber: '2500000000000000009',
          mblNumber: 'QA25MBL9',
          hblNumber: 'QA25HBL9',
          extraBills: [{ kind: 'HBL', number: 'QA25HBL9' }],
        }),
      )
      .expect(400);
    const res = await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          referenceNumber: '2500000000000000001',
          mblNumber: 'QA25MBL1',
          hblNumber: 'QA25HBL1',
          extraBills: [
            { kind: 'HBL', number: 'qa25 hbl2' },
            { kind: 'MBL', number: 'QA25SUP1' },
          ],
        }),
      )
      .expect(201);
    id = res.body.id;
    expect((await get()).extraBills).toEqual([
      { kind: 'HBL', number: 'QA25HBL2' },
      { kind: 'MBL', number: 'QA25SUP1' },
    ]);
  });

  it('each number is its own: another shipment cannot take it, and it finds the shipment', async () => {
    const taken = await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          referenceNumber: '2500000000000000002',
          mblNumber: 'QA25MBL3',
          extraBills: [{ kind: 'MBL', number: 'QA25SUP1' }],
        }),
      )
      .expect(409);
    expect(taken.body.message).toContain('QA25SUP1');
    const list = await ctx
      .api(fx.tokens.scan)
      .get('/api/shipments?search=QA25SUP1')
      .expect(200);
    expect(list.body.items.map((s: { id: number }) => s.id)).toEqual([id]);
  });

  it('the edit replaces them, and keeps them when not sent', async () => {
    await ctx
      .api(fx.tokens.scan)
      .patch(`/api/shipments/${id}/basic`, {
        version: (await get()).version,
        commodity: 'FABRIC ROLLS',
      })
      .expect(200);
    expect((await get()).extraBills).toHaveLength(2);
    await ctx
      .api(fx.tokens.scan)
      .patch(`/api/shipments/${id}/basic`, {
        version: (await get()).version,
        extraBills: [{ kind: 'HBL', number: 'QA25HBL2' }],
      })
      .expect(200);
    expect((await get()).extraBills).toEqual([
      { kind: 'HBL', number: 'QA25HBL2' },
    ]);
    // the number dropped is free again
    await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          referenceNumber: '2500000000000000003',
          mblNumber: 'QA25SUP1',
        }),
      )
      .expect(201);
  });
});
