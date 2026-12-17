import { ShipmentFixtures, shipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

interface ShipmentBody {
  id: number;
  version: number;
  mblNumber: string;
  currentStage: string;
  stageHistory: { movement: string; reason?: string }[];
  inspections: { id: string; result: string }[];
}

describe('Shipment lifecycle (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;

  const register = async (extra: object = {}) =>
    (
      await ctx
        .api(fx.tokens.scan)
        .post('/api/shipments', fx.seaImport(extra))
        .expect(201)
    ).body as ShipmentBody;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '6');
  });

  afterAll(() => closeTestContext(ctx));

  describe('editing basic data', () => {
    it('replaces the containers and recomputes weight and count', async () => {
      const s = await register();
      const res = await ctx
        .api(fx.tokens.scan)
        .patch(`/api/shipments/${s.id}/basic`, {
          version: s.version,
          commodity: 'YARN',
          // the same test containers on many shipments within 60 days
          confirmContainers: true,
          containers: [
            { containerNo: 'TGHU7371016', type: 'HQ40', weight: 1000 },
            { containerNo: 'TCLU5965621', type: 'HQ20', weight: 500 },
            { containerNo: 'CSQU3054383', type: 'HQ40', weight: 250.25 },
          ],
        })
        .expect(200);
      expect(res.body.commodity).toBe('YARN');
      expect(res.body.containersCount).toBe(3);
      expect(res.body.totalWeight).toBe('1750.25');
      expect(res.body.version).toBe(s.version + 1);
    });

    it('refuses an edit made on a stale version', async () => {
      const s = await register();
      await ctx
        .api(fx.tokens.scan)
        .patch(`/api/shipments/${s.id}/basic`, {
          version: s.version,
          commodity: 'AA',
        })
        .expect(200);
      const res = await ctx
        .api(fx.tokens.scan)
        .patch(`/api/shipments/${s.id}/basic`, {
          version: s.version,
          commodity: 'BB',
        })
        .expect(409);
      expect(res.body.message).toContain('عُدّلت');
    });

    it('keeps bill numbers unique across shipments and frees the old number', async () => {
      const first = await register({ hblNumber: 'FX6-HBL-OLD' });
      const second = await register();
      await ctx
        .api(fx.tokens.scan)
        .patch(`/api/shipments/${second.id}/basic`, {
          version: second.version,
          mblNumber: first.mblNumber,
        })
        .expect(409);

      await ctx
        .api(fx.tokens.scan)
        .patch(`/api/shipments/${first.id}/basic`, {
          version: first.version,
          hblNumber: null,
        })
        .expect(200);
      await register({ hblNumber: 'FX6-HBL-OLD' }); // free again
    });

    it('applies the type rules to the merged shipment', async () => {
      const s = await register();
      await ctx
        .api(fx.tokens.scan)
        .patch(`/api/shipments/${s.id}/basic`, {
          version: s.version,
          loadingPortId: fx.ids.alexandria,
        })
        .expect(400);
    });

    it('moving the shipment to another client brings that client’s operation employee', async () => {
      const s = await register();
      const res = await ctx
        .api(fx.tokens.scan)
        .patch(`/api/shipments/${s.id}/basic`, {
          version: s.version,
          clientId: fx.ids.clientB,
          factoryId: fx.ids.factoryB,
        })
        .expect(200);
      expect(res.body.operationEmployee.id).toBe(fx.employees.opsB);
    });
  });

  describe('operation data and reassignment', () => {
    it('the operation employee edits the data of their own shipments only', async () => {
      const own = await register();
      const res = await ctx
        .api(fx.tokens.opsA)
        .patch(`/api/shipments/${own.id}/operation`, {
          version: own.version,
          vesselName: 'MSC OLIVIA',
          eta: '2026-12-01',
        })
        .expect(200);
      expect(res.body.vesselName).toBe('MSC OLIVIA');

      await ctx
        .api(fx.tokens.opsB)
        .patch(`/api/shipments/${own.id}/operation`, {
          version: res.body.version,
          vesselName: 'X',
        })
        .expect(404);
      // the operation team edits its shipments' basic data too
      await ctx
        .api(fx.tokens.opsA)
        .patch(`/api/shipments/${own.id}/basic`, {
          version: res.body.version,
          commodity: 'XX',
        })
        .expect(200);
    });

    it('only the CEO hands a shipment to another operation employee', async () => {
      const s = await register();
      await ctx
        .api(fx.tokens.scan)
        .patch(`/api/shipments/${s.id}/operation-employee`, {
          version: s.version,
          operationEmployeeId: fx.employees.opsB,
        })
        .expect(403);
      await ctx
        .api(ctx.ceoToken)
        .patch(`/api/shipments/${s.id}/operation-employee`, {
          version: s.version,
          operationEmployeeId: fx.employees.scan,
        })
        .expect(400);
      const res = await ctx
        .api(ctx.ceoToken)
        .patch(`/api/shipments/${s.id}/operation-employee`, {
          version: s.version,
          operationEmployeeId: fx.employees.opsB,
        })
        .expect(200);
      expect(res.body.operationEmployee.id).toBe(fx.employees.opsB);
    });
  });

  describe('customs tab and inspections', () => {
    it('NAFEZA fills the import fields; export-only fields are refused', async () => {
      const s = await register();
      const res = await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/customs`, {
          version: s.version,
          certificateNo: '510338',
          deliveryOrderDate: '2026-11-02',
          paymentDate: '2026-11-10',
        })
        .expect(200);
      expect(res.body.certificateNo).toBe('510338');

      const refused = await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/customs`, {
          version: res.body.version,
          shippedDate: '2026-11-10',
        })
        .expect(400);
      expect(refused.body.message.join()).toContain('تاريخ الشحن');
    });

    it('a certificate number is on one shipment of its year (the customs number again each year)', async () => {
      const s = await register();
      // the first shipment's 510338 has no date yet: its year is the one it was registered in
      const year = new Date().getFullYear();
      const res = await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/customs`, {
          version: s.version,
          certificateNo: '510338',
        })
        .expect(409);
      expect(res.body.message).toContain(
        `رقم الشهادة 510338 مسجّل في سنة ${year} على الملف`,
      );
      // an import's certificate is dated by its form 46: the first one's last year,
      // the number is free this year
      const first = await ctx.prisma.shipment.findFirstOrThrow({
        where: { certificateNo: '510338' },
      });
      await ctx.prisma.shipment.update({
        where: { id: first.id },
        data: { form46Date: new Date(`${year - 1}-12-20`) },
      });
      const mine = await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/customs`, {
          version: s.version,
          certificateNo: '510338',
        })
        .expect(200);
      // its form 46 dated in that year that has it: refused
      await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/customs`, {
          version: mine.body.version,
          form46Date: `${year - 1}-12-28`,
        })
        .expect(409);
      // each keeps its own, and saves it again
      const own = await ctx.prisma.shipment.findUniqueOrThrow({
        where: { id: first.id },
      });
      await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${own.id}/customs`, {
          version: own.version,
          certificateNo: '510338',
        })
        .expect(200);
    });

    it('a recorded date cannot be after today; the expected arrival can', async () => {
      const s = await register();
      const future = await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/customs`, {
          version: s.version,
          examinationDate: '2999-01-01',
        })
        .expect(400);
      expect(future.body.message.join()).toContain('بعد اليوم');
      await ctx
        .api(fx.tokens.opsA)
        .patch(`/api/shipments/${s.id}/operation`, {
          version: s.version,
          eta: '2999-01-01',
        })
        .expect(200);
    });

    it('the storage yard must be in the shipment’s Egyptian port', async () => {
      const s = await register(); // discharges at Alexandria
      await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/customs`, {
          version: s.version,
          storageYardId: fx.ids.sokhnaYard,
        })
        .expect(400);
      const res = await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/customs`, {
          version: s.version,
          storageYardId: fx.ids.alexYard,
        })
        .expect(200);
      expect(res.body.storageYard.id).toBe(fx.ids.alexYard);
    });

    it('picks مقدم البيان from its list, filters the shipments by it, and keeps it while used', async () => {
      const declarant = (
        await ctx
          .api(ctx.ceoToken)
          .post('/api/lookups/declarants', { name: `مقدم بيان ${Date.now()}` })
          .expect(201)
      ).body as { id: number; name: string };
      const s = await register();
      const other = await register();
      const res = await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/customs`, {
          version: s.version,
          declarantId: declarant.id,
        })
        .expect(200);
      expect(res.body.declarant).toMatchObject({ id: declarant.id });
      // one not on the list is refused
      await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${other.id}/customs`, {
          version: other.version,
          declarantId: 999999,
        })
        .expect(400);

      const list = await ctx
        .api(ctx.ceoToken)
        .get('/api/shipments')
        .query({ declarantId: declarant.id })
        .expect(200);
      expect(list.body.items.map((i: { id: number }) => i.id)).toEqual([s.id]);

      // in use: cannot be deleted
      await ctx
        .api(ctx.ceoToken)
        .delete(`/api/lookups/declarants/${declarant.id}`)
        .expect(409);
      // cleared again
      const cleared = await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/customs`, {
          version: res.body.version,
          declarantId: null,
        })
        .expect(200);
      expect(cleared.body.declarant).toBeNull();
    });

    it('adds, resolves and removes an inspection request', async () => {
      const s = await register();
      const added = await ctx
        .api(fx.tokens.nafeza)
        .post(`/api/shipments/${s.id}/inspections`, {
          version: s.version,
          authorityId: fx.ids.authority,
          requestedAt: '2026-11-03',
        })
        .expect(201);
      const item = (added.body as ShipmentBody).inspections[0];
      expect(item.result).toBe('PENDING');

      await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/inspections/${item.id}`, {
          version: added.body.version,
          resultDate: '2026-11-05',
        })
        .expect(400); // a result date needs a result

      const resolved = await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/inspections/${item.id}`, {
          version: added.body.version,
          result: 'ACCEPTED',
          resultDate: '2026-11-05',
        })
        .expect(200);
      expect(resolved.body.inspections[0].result).toBe('ACCEPTED');

      const removed = await ctx
        .api(fx.tokens.nafeza)
        .delete(
          `/api/shipments/${s.id}/inspections/${item.id}?version=${resolved.body.version}`,
        )
        .expect(200);
      expect(removed.body.inspections).toHaveLength(0);
    });

    it('refuses an unknown inspection authority', async () => {
      const s = await register();
      await ctx
        .api(fx.tokens.nafeza)
        .post(`/api/shipments/${s.id}/inspections`, {
          version: s.version,
          authorityId: 999999,
          requestedAt: '2026-11-03',
        })
        .expect(400);
    });
  });

  describe('stages', () => {
    let s: ShipmentBody;
    const move = (token: string, to: string, extra: object = {}) =>
      ctx.api(token).post(`/api/shipments/${s.id}/stage`, {
        version: s.version,
        to,
        ...extra,
      });

    beforeAll(async () => {
      s = await register();
    });

    const step = async (token: string, to: string, extra: object = {}) => {
      const res = await move(token, to, extra).expect(201);
      s = res.body;
      return res;
    };

    it('moves forward one stage at a time', async () => {
      await step(fx.tokens.opsA, 'ARRIVED');
      const skip = await move(fx.tokens.opsA, 'EXAMINATION').expect(400);
      expect(skip.body.message).toContain('تم سحب الإذن');
    });

    it('NAFEZA moves the import stages, but not back to registration', async () => {
      await step(fx.tokens.nafeza, 'DO_COLLECTED');
      await step(fx.tokens.nafeza, 'EXAMINATION');
      expect(s.currentStage).toBe('EXAMINATION');
      expect((s as ShipmentBody & { stageLabel: string }).stageLabel).toBe(
        'جاري الكشف',
      );
      await move(fx.tokens.nafeza, 'REGISTERED').expect(403);
    });

    it('goes back to any earlier stage with an optional reason', async () => {
      const res = await step(fx.tokens.opsA, 'ARRIVED', {
        reason: 'تصحيح',
      });
      const last = res.body.stageHistory.at(-1);
      expect(last.movement).toBe('BACKWARD');
      expect(last.reason).toBe('تصحيح');
      expect(res.body.stageHistory).toHaveLength(5);
    });

    it('refuses a future date, a stage of another flow and a stage that left the flow', async () => {
      await move(fx.tokens.opsA, 'DO_COLLECTED', {
        occurredAt: '2999-01-01',
      }).expect(400);
      await move(fx.tokens.opsA, 'SHIPPED').expect(400);
      await move(fx.tokens.opsA, 'UNLOADING').expect(400);
      await ctx
        .api(fx.tokens.opsA)
        .post(`/api/shipments/${s.id}/stage`, {
          version: s.version - 1,
          to: 'DO_COLLECTED',
        })
        .expect(409);
    });

    it('records a late stage with the date it happened', async () => {
      const res = await step(fx.tokens.opsA, 'DO_COLLECTED', {
        occurredAt: '2026-11-01T08:00:00.000Z',
      });
      expect(res.body.stageHistory.at(-1).at).toBe('2026-11-01T08:00:00.000Z');
      const audits = await ctx.prisma.auditLog.count({
        where: {
          entity: 'shipment',
          entityId: String(s.id),
          action: 'STAGE_MOVE',
        },
      });
      expect(audits).toBe(5);
    });
  });

  describe('registration by operation, and optional voyage and booking', () => {
    it('voyage and booking numbers are optional, and an edit may clear them', async () => {
      const s = await register({ voyageNo: undefined, bookingNo: undefined });
      expect(s).toMatchObject({ voyageNo: null, bookingNo: null });
      const withBoth = await register();
      const res = await ctx
        .api(fx.tokens.scan)
        .patch(`/api/shipments/${withBoth.id}/basic`, {
          version: withBoth.version,
          voyageNo: null,
          bookingNo: null,
        })
        .expect(200);
      expect(res.body).toMatchObject({ voyageNo: null, bookingNo: null });
    });

    it('an operation employee picks and registers only their own clients', async () => {
      const options = await ctx
        .api(fx.tokens.opsA)
        .get('/api/clients/options?direction=IMPORT')
        .expect(200);
      const ids = (options.body as { id: number }[]).map((c) => c.id);
      expect(ids).toContain(fx.ids.clientA);
      expect(ids).not.toContain(fx.ids.clientB);

      const own = await ctx
        .api(fx.tokens.opsA)
        .post('/api/shipments', fx.seaImport())
        .expect(201);
      expect(own.body.operationEmployee.id).toBe(fx.employees.opsA);

      await ctx
        .api(fx.tokens.opsA)
        .post(
          '/api/shipments',
          fx.seaImport({
            clientId: fx.ids.clientB,
            factoryId: fx.ids.factoryB,
          }),
        )
        .expect(403);
    });
  });

  describe('the client reviewer', () => {
    const setReviewer = (body: object) =>
      ctx.api(ctx.ceoToken).patch(`/api/clients/${fx.ids.clientA}`, body);

    it('is an operation employee other than the client operation employee', async () => {
      await setReviewer({ importReviewerEmployeeId: fx.employees.opsA }).expect(
        400,
      );
      await setReviewer({ importReviewerEmployeeId: fx.employees.scan }).expect(
        400,
      );
      // no export operation employee: no export reviewer
      const res = await setReviewer({
        importReviewerEmployeeId: fx.employees.opsB,
        exportReviewerEmployeeId: fx.employees.opsB,
      }).expect(200);
      expect(res.body.importReviewerEmployee.id).toBe(fx.employees.opsB);
      expect(res.body.exportReviewerEmployee).toBeNull();
    });

    it('sees, works on and registers the client shipments; they stay on the operation employee', async () => {
      const s = await register();
      const seen = await ctx
        .api(fx.tokens.opsB)
        .get(`/api/shipments/${s.id}`)
        .expect(200);
      expect(seen.body.operationEmployee.id).toBe(fx.employees.opsA);
      await ctx
        .api(fx.tokens.opsB)
        .patch(`/api/shipments/${s.id}/operation`, {
          version: s.version,
          vesselName: 'REVIEWED',
        })
        .expect(200);

      const options = await ctx
        .api(fx.tokens.opsB)
        .get('/api/clients/options?direction=IMPORT')
        .expect(200);
      expect((options.body as { id: number }[]).map((c) => c.id)).toEqual(
        expect.arrayContaining([fx.ids.clientA, fx.ids.clientB]),
      );
      const registered = await ctx
        .api(fx.tokens.opsB)
        .post('/api/shipments', fx.seaImport())
        .expect(201);
      expect(registered.body.operationEmployee.id).toBe(fx.employees.opsA);

      // the reviewer does not reach the import side of other clients, nor clientB's
      // shipments reach opsA
      const list = await ctx
        .api(fx.tokens.opsA)
        .get('/api/shipments?pageSize=200')
        .expect(200);
      expect(
        (list.body.items as { client: { id: number } }[]).every(
          (x) => x.client.id === fx.ids.clientA,
        ),
      ).toBe(true);
    });

    it('loses access once removed', async () => {
      const s = await register();
      await ctx.api(fx.tokens.opsB).get(`/api/shipments/${s.id}`).expect(200);
      await setReviewer({ importReviewerEmployeeId: null }).expect(200);
      await ctx.api(fx.tokens.opsB).get(`/api/shipments/${s.id}`).expect(404);
      await ctx
        .api(fx.tokens.opsB)
        .post('/api/shipments', fx.seaImport())
        .expect(403);
    });
  });

  describe('the shipment history', () => {
    it('lists what was done to the shipment, for the CEO only', async () => {
      const s = await register();
      await ctx
        .api(fx.tokens.opsA)
        .patch(`/api/shipments/${s.id}/operation`, {
          version: s.version,
          vesselName: 'HISTORY',
        })
        .expect(200);
      const res = await ctx
        .api(ctx.ceoToken)
        .get(`/api/audit/shipments/${s.id}`)
        .expect(200);
      expect(res.body.map((r: { action: string }) => r.action)).toEqual(
        expect.arrayContaining(['CREATE', 'UPDATE_OPERATION']),
      );
      await ctx
        .api(fx.tokens.opsA)
        .get(`/api/audit/shipments/${s.id}`)
        .expect(403);
    });
  });

  describe('the quick search', () => {
    type Hit = { group: string; title: string; link: string };
    const find = async (token: string, q: string) =>
      (
        await ctx
          .api(token)
          .get(`/api/search?q=${encodeURIComponent(q)}`)
          .expect(200)
      ).body.hits as Hit[];

    it('finds a shipment by file, container, bill and certificate (form 46) numbers', async () => {
      const s = await register();
      const full = (
        await ctx.api(fx.tokens.scan).get(`/api/shipments/${s.id}`).expect(200)
      ).body;
      await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/shipments/${s.id}/customs`, {
          version: full.version,
          certificateNo: '4677821',
        })
        .expect(200);
      for (const q of [
        full.fileNo,
        // typed loosely: small letters and a space
        `${full.containers[0].containerNo.slice(0, 4).toLowerCase()} ${full.containers[0].containerNo.slice(4)}`,
        full.mblNumber,
        '4677821',
      ]) {
        const hits = await find(fx.tokens.scan, q);
        expect(hits.some((h) => h.link === `/shipments/${s.id}`)).toBe(true);
      }
      const list = await ctx
        .api(fx.tokens.scan)
        .get('/api/shipments?search=4677821')
        .expect(200);
      expect(list.body.items.map((i: { id: number }) => i.id)).toContain(s.id);
    });

    it('finds only what the user may see', async () => {
      const s = await register();
      const full = (
        await ctx.api(fx.tokens.scan).get(`/api/shipments/${s.id}`).expect(200)
      ).body;
      // client A belongs to opsA, not opsB
      expect(
        (await find(fx.tokens.opsB, full.fileNo)).some(
          (h) => h.link === `/shipments/${s.id}`,
        ),
      ).toBe(false);
      expect(
        (await find(fx.tokens.opsA, full.fileNo)).some(
          (h) => h.link === `/shipments/${s.id}`,
        ),
      ).toBe(true);
      // no finance permissions: no invoices, custodies or client accounts
      expect(
        (await find(fx.tokens.opsA, 'Fixture')).every(
          (h) => h.group === 'shipments',
        ),
      ).toBe(true);
      expect(await find(fx.tokens.scan, 'a')).toEqual([]);
    });
  });
});
