import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('Shipment registration (e2e)', () => {
  let ctx: TestContext;
  let scan: string;
  let opsA: { token: string; employeeId: number };
  let opsB: { token: string; employeeId: number };
  let clearerToken: string;
  const ids = {} as Record<
    | 'clientA'
    | 'factoryA'
    | 'clientB'
    | 'factoryB'
    | 'clearer'
    | 'otherClearer'
    | 'china'
    | 'alexandria'
    | 'shanghai'
    | 'cairo'
    | 'pudong'
    | 'msc'
    | 'egyptair'
    | 'freeZone',
    number
  >;

  let acid = 1000000000000000000n;
  const nextAcid = () => String(acid++);

  /** A valid sea import for client A; override any field. */
  const seaImport = (extra: object = {}) => ({
    direction: 'IMPORT',
    mode: 'SEA',
    clientId: ids.clientA,
    factoryId: ids.factoryA,
    clearerId: ids.clearer,
    foreignPartyName: 'Qingdao Textile Co.',
    countryId: ids.china,
    consignee: 'KNC',
    commodity: 'FABRIC',
    customsRegime: 'FINAL',
    packagesCount: 120,
    carrierId: ids.msc,
    loadingPortId: ids.shanghai,
    dischargePortId: ids.alexandria,
    referenceNumber: nextAcid(),
    mblNumber: `MBL${acid}`,
    voyageNo: 'V12',
    bookingNo: 'BK1',
    loadType: 'FCL',
    // the same test containers on many shipments within 60 days
    confirmContainers: true,
    containers: [
      { containerNo: 'MKLU4022447', type: 'HQ40', weight: 15350.5 },
      { containerNo: 'TCLU5965621', type: 'HQ20', weight: 9000 },
    ],
    ...extra,
  });

  beforeAll(async () => {
    ctx = await createTestContext();
    const { prisma } = ctx;
    scan = (await ctx.userWithRole('501', 'SCAN')).token;
    opsA = await ctx.userWithRole('502', 'OPERATION', 'OPERATION');
    opsB = await ctx.userWithRole('503', 'OPERATION', 'OPERATION');
    const relations = (
      await ctx.userWithRole('504', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;

    const quote = {
      quoteFinalBase: 7000,
      quoteTemporaryBase: 6500,
      quoteImportExtraContainer: 1000,
      quoteExportBase: 5000,
      quoteExportExtraContainer: 800,
    };
    const client = async (name: string, opsId: number, tax: string) =>
      (
        await ctx
          .api(relations)
          .post('/api/clients', {
            name,
            mobile: '01012345678',
            email: 'c@c.com',
            // the scan desk registers these test clients' shipments (like WAY OUT)
            scanRegisters: true,
            importOperationEmployeeId: opsId,
            factories: [
              {
                ...quote,
                name: `${name} factory`,
                taxNumber: tax,
                commercialRegister: '1',
                address: 'Alex',
              },
            ],
          })
          .expect(201)
      ).body;
    const a = await client('Shipments client A', opsA.employeeId, '900000001');
    const b = await client('Shipments client B', opsB.employeeId, '900000002');
    ids.clientA = a.id;
    ids.factoryA = a.factories[0].id;
    ids.clientB = b.id;
    ids.factoryB = b.factories[0].id;

    const clearer = async (nationalId: string) =>
      (
        await ctx
          .api(ctx.ceoToken)
          .post('/api/clearers', {
            fullName: `Clearer ${nationalId}`,
            phone: `01${nationalId.slice(-9)}`,
            nationalId,
            importFinalBase: 3000,
            importTemporaryBase: 2600,
            importExtraContainer: 700,
            exportBase: 2000,
            exportExtraContainer: 500,
          })
          .expect(201)
      ).body.id as number;
    ids.clearer = await clearer('27001010000501');
    ids.otherClearer = await clearer('27001010000502');

    const clearerRole = await prisma.role.findUniqueOrThrow({
      where: { name: 'CLEARER' },
    });
    await ctx
      .api(ctx.ceoToken)
      .post('/api/users', {
        accountType: 'CLEARER',
        ownerId: ids.clearer,
        email: 'clearer501@hammerline.com',
        password: 'Passw0rd1',
        roleId: clearerRole.id,
      })
      .expect(201);
    clearerToken = await ctx.login('clearer501@hammerline.com', 'Passw0rd1');
    const port = (code: string) =>
      prisma.port.findFirstOrThrow({ where: { code } }).then((p) => p.id);
    ids.alexandria = await port('EGALY');
    ids.shanghai = await port('CNSHA');
    ids.cairo = await port('CAI');
    ids.pudong = await port('PVG');
    ids.china = (
      await prisma.country.findUniqueOrThrow({ where: { code: 'CN' } })
    ).id;
    ids.msc = (
      await prisma.carrier.findFirstOrThrow({ where: { name: 'MSC' } })
    ).id;
    ids.egyptair = (
      await prisma.carrier.findFirstOrThrow({
        where: { name: 'EGYPTAIR CARGO' },
      })
    ).id;
    ids.freeZone = (await prisma.freeZone.findFirstOrThrow()).id;
  });

  afterAll(() => closeTestContext(ctx));

  describe('sea import', () => {
    let first: { id: number; fileNo: string; mblNumber: string };

    it('registers with a yearly file number, summed weight and the client’s operation employee', async () => {
      const res = await ctx
        .api(scan)
        .post('/api/shipments', seaImport())
        .expect(201);
      first = res.body;
      expect(res.body.fileNo).toMatch(/^HL\d{2}-\d{4}$/);
      expect(res.body.totalWeight).toBe('24350.5');
      expect(res.body.containersCount).toBe(2);
      expect(res.body.operationEmployee.id).toBe(opsA.employeeId);
      expect(res.body.currentStage).toBe('REGISTERED');
      expect(res.body.stageHistory).toHaveLength(1);
      expect(res.body.hblDisplay).toBe(res.body.mblNumber); // no HB/L sent
      expect(res.body.stages[0]).toMatchObject({
        label: 'تم التسجيل',
        done: true,
      });
    });

    it('keeps the ETA it replaced and who wrote it, and tells the team when it moves', async () => {
      const version = async () =>
        (
          await ctx.prisma.shipment.findUniqueOrThrow({
            where: { id: first.id },
          })
        ).version;
      await ctx
        .api(opsA.token)
        .patch(`/api/shipments/${first.id}/operation`, {
          version: await version(),
          eta: '2027-03-10',
        })
        .expect(200);
      const moved = await ctx
        .api(opsA.token)
        .patch(`/api/shipments/${first.id}/operation`, {
          version: await version(),
          eta: '2027-03-13',
        })
        .expect(200);
      expect(moved.body.eta).toContain('2027-03-13');
      expect(moved.body.etaPrevious).toContain('2027-03-10');
      expect(moved.body.etaUpdatedBy.id).toBeDefined();
      expect(moved.body.carrier.trackingUrl).toContain('{no}');
      const alert = await ctx.prisma.inboxItem.findFirst({
        where: { dedupeKey: `ETA_MOVED:${first.id}:2027-03-13` },
      });
      expect(alert?.title).toBe(`تأخر ميعاد وصول ${first.fileNo}`);
      expect(alert?.body).toContain('(3 أيام)');
    });

    it('names the line that carries a forwarder’s shipment, never a forwarder', async () => {
      const version = async () =>
        (
          await ctx.prisma.shipment.findUniqueOrThrow({
            where: { id: first.id },
          })
        ).version;
      const forwarder = await ctx
        .api(ctx.ceoToken)
        .post('/api/lookups/carriers', {
          name: 'TEST FORWARDER',
          kind: 'SEA',
          isForwarder: true,
        })
        .expect(201);
      expect(forwarder.body.isForwarder).toBe(true);
      await ctx
        .api(opsA.token)
        .patch(`/api/shipments/${first.id}/operation`, {
          version: await version(),
          trackingCarrierId: forwarder.body.id,
        })
        .expect(400);
      const named = await ctx
        .api(opsA.token)
        .patch(`/api/shipments/${first.id}/operation`, {
          version: await version(),
          trackingCarrierId: ids.msc,
        })
        .expect(200);
      expect(named.body.trackingCarrier.name).toBe('MSC');
      expect(named.body.trackingCarrierBy.id).toBeDefined();
      const cleared = await ctx
        .api(opsA.token)
        .patch(`/api/shipments/${first.id}/operation`, {
          version: await version(),
          trackingCarrierId: null,
        })
        .expect(200);
      expect(cleared.body.trackingCarrier).toBeNull();
    });

    it('numbers the next file one higher, as shown beforehand on the form', async () => {
      const peek = await ctx
        .api(scan)
        .get('/api/shipments/next-file-no')
        .expect(200);
      const res = await ctx
        .api(scan)
        .post('/api/shipments', seaImport())
        .expect(201);
      expect(res.body.fileNo).toBe(peek.body.fileNo);
      const n = (fileNo: string) => Number(fileNo.slice(-4));
      expect(n(res.body.fileNo)).toBe(n(first.fileNo) + 1);
    });

    it('refuses a used ACID, naming the file that has it', async () => {
      const used = await ctx.prisma.shipment.findUniqueOrThrow({
        where: { id: first.id },
      });
      const res = await ctx
        .api(scan)
        .post(
          '/api/shipments',
          seaImport({ referenceNumber: used.referenceNumber }),
        )
        .expect(409);
      expect(res.body.message).toContain(first.fileNo);
    });

    it('refuses another shipment’s MB/L even in the HB/L field', async () => {
      const res = await ctx
        .api(scan)
        .post(
          '/api/shipments',
          seaImport({ hblNumber: first.mblNumber, mblNumber: 'NEWMBL1' }),
        )
        .expect(409);
      expect(res.body.message).toContain(first.fileNo);
    });

    it('allows the same number as HB/L and MB/L on one shipment', () =>
      ctx
        .api(scan)
        .post(
          '/api/shipments',
          seaImport({ hblNumber: 'SAMEBL1', mblNumber: 'SAMEBL1' }),
        )
        .expect(201));

    it('checks container numbers, LCL rules and port sides', async () => {
      const bad = await ctx
        .api(scan)
        .post(
          '/api/shipments',
          seaImport({
            containers: [
              { containerNo: 'MKLU4022448', type: 'HQ40', weight: 1 },
            ],
          }),
        )
        .expect(400);
      expect(bad.body.message.join()).toContain('MKLU4022448');

      await ctx
        .api(scan)
        .post(
          '/api/shipments',
          seaImport({
            loadType: 'LCL',
            containers: [
              { type: 'LCL', weight: 1 },
              { type: 'LCL', weight: 1 },
            ],
          }),
        )
        .expect(400);

      const lcl = await ctx
        .api(scan)
        .post(
          '/api/shipments',
          seaImport({
            loadType: 'LCL',
            containers: [{ type: 'LCL', weight: 800 }],
          }),
        )
        .expect(201);
      expect(lcl.body.containers[0].containerNo).toBeNull();

      const ports = await ctx
        .api(scan)
        .post('/api/shipments', seaImport({ loadingPortId: ids.alexandria }))
        .expect(400);
      expect(ports.body.message.join()).toContain(
        'يجب أن يكون ميناء الشحن ميناء عالمي',
      );
    });

    it('refuses a factory of another client and a missing regime', async () => {
      await ctx
        .api(scan)
        .post('/api/shipments', seaImport({ factoryId: ids.factoryB }))
        .expect(400);
      await ctx
        .api(scan)
        .post('/api/shipments', seaImport({ customsRegime: undefined }))
        .expect(400);
    });
  });

  describe('other types', () => {
    it('free zone: no carrier, ports or containers; weight sent directly', async () => {
      const base = {
        direction: 'IMPORT',
        mode: 'FREE_ZONE',
        clientId: ids.clientA,
        factoryId: ids.factoryA,
        clearerId: ids.clearer,
        foreignPartyName: 'Supplier',
        countryId: ids.china,
        consignee: 'KNC',
        commodity: 'YARN',
        customsRegime: 'TEMPORARY',
        packagesCount: 10,
        totalWeight: 500,
        freeZoneId: ids.freeZone,
      };
      const refused = await ctx
        .api(scan)
        .post('/api/shipments', { ...base, carrierId: ids.msc })
        .expect(400);
      expect(refused.body.message.join()).toContain('غير مستخدم');
      const res = await ctx.api(scan).post('/api/shipments', base).expect(201);
      expect(res.body.freeZone.id).toBe(ids.freeZone);
      expect(res.body.containers).toHaveLength(0);
      expect(res.body.stages.at(-1).label).toBe('تم الصرف');
      // a free-zone shipment has no arrival and no delivery order
      expect(
        res.body.stages.map((s: { stage: string }) => s.stage),
      ).not.toContain('ARRIVED');
    });

    it('air import: airports and airline, no containers', async () => {
      const air = {
        direction: 'IMPORT',
        mode: 'AIR',
        clientId: ids.clientA,
        factoryId: ids.factoryA,
        clearerId: ids.clearer,
        foreignPartyName: 'Supplier',
        countryId: ids.china,
        consignee: 'KNC',
        commodity: 'SPARE PARTS',
        customsRegime: 'FINAL',
        packagesCount: 4,
        totalWeight: 120.25,
        carrierId: ids.egyptair,
        loadingPortId: ids.pudong,
        dischargePortId: ids.cairo,
        referenceNumber: nextAcid(),
        mblNumber: 'MAWB-077-1',
        voyageNo: 'MS956',
        bookingNo: 'B1',
      };
      await ctx
        .api(scan)
        .post('/api/shipments', { ...air, carrierId: ids.msc })
        .expect(400);
      const res = await ctx.api(scan).post('/api/shipments', air).expect(201);
      expect(res.body.mblNumber).toBe('MAWB-077-1');
      expect(res.body.stages.map((s: { stage: string }) => s.stage)).toEqual([
        'REGISTERED',
        'ARRIVED',
        'DO_COLLECTED',
        'EXAMINATION',
        'VALUATION',
        'APPROVAL_PENDING',
        'APPROVED',
        'DUTIES_PAID',
        'CLEARED',
      ]);
    });

    it('sea export: no regime, bills optional, export goes to the import operation employee when none is set', async () => {
      const res = await ctx
        .api(scan)
        .post('/api/shipments', {
          direction: 'EXPORT',
          mode: 'SEA',
          clientId: ids.clientA,
          factoryId: ids.factoryA,
          clearerId: ids.clearer,
          foreignPartyName: 'Importer GmbH',
          countryId: ids.china,
          consignee: 'Importer GmbH',
          commodity: 'GARMENTS',
          packagesCount: 300,
          carrierId: ids.msc,
          loadingPortId: ids.alexandria,
          dischargePortId: ids.shanghai,
          referenceNumber: nextAcid(),
          voyageNo: 'V9',
          bookingNo: 'BK9',
          loadType: 'FCL',
          // the same test containers on many shipments within 60 days
          confirmContainers: true,
          containers: [
            { containerNo: 'CSQU3054383', type: 'HQ40', weight: 12000 },
          ],
        })
        .expect(201);
      expect(res.body.customsRegime).toBeNull();
      expect(res.body.operationEmployee.id).toBe(opsA.employeeId);
      expect(res.body.stages.at(-1).label).toBe('تم الشحن');
    });

    it('refuses an export free-zone shipment', () =>
      ctx
        .api(scan)
        .post(
          '/api/shipments',
          seaImport({ direction: 'EXPORT', mode: 'FREE_ZONE' }),
        )
        .expect(400));
  });

  describe('who sees what', () => {
    let clientBShipment: number;

    beforeAll(async () => {
      clientBShipment = (
        await ctx
          .api(scan)
          .post(
            '/api/shipments',
            seaImport({
              clientId: ids.clientB,
              factoryId: ids.factoryB,
              clearerId: ids.otherClearer,
              // the same test containers on many shipments within 60 days
              confirmContainers: true,
              containers: [
                { containerNo: 'CSQU3054383', type: 'HQ40', weight: 1 },
              ],
            }),
          )
          .expect(201)
      ).body.id;
    });

    it('the report holds every shipment the filters match, not one page, within the user scope', async () => {
      // the CEO: as many rows as the list's total, beyond one page
      const all = await ctx
        .api(ctx.ceoToken)
        .get('/api/shipments')
        .query({ direction: 'IMPORT', mode: 'SEA', pageSize: 1 })
        .expect(200);
      const report = await ctx
        .api(ctx.ceoToken)
        .get('/api/shipments/report')
        .query({ direction: 'IMPORT', mode: 'SEA', pageSize: 1 })
        .expect(200);
      expect(report.body.items).toHaveLength(all.body.total);
      expect(report.body.summary.count).toBe(all.body.total);
      expect(
        report.body.items.every(
          (s: { direction: string; mode: string }) =>
            s.direction === 'IMPORT' && s.mode === 'SEA',
        ),
      ).toBe(true);
      const packages = report.body.items.reduce(
        (t: number, s: { packagesCount: number }) => t + s.packagesCount,
        0,
      );
      expect(report.body.summary.packages).toBe(packages);
      // an operation employee: their own shipments only
      const mine = await ctx
        .api(opsA.token)
        .get('/api/shipments/report')
        .expect(200);
      expect(
        mine.body.items.every(
          (s: { operationEmployee: { id: number } }) =>
            s.operationEmployee.id === opsA.employeeId,
        ),
      ).toBe(true);
      expect(
        mine.body.items.some((s: { id: number }) => s.id === clientBShipment),
      ).toBe(false);
    });

    it('an operation employee sees only their own shipments; others read as not found', async () => {
      const list = await ctx
        .api(opsA.token)
        .get('/api/shipments?pageSize=200')
        .expect(200);
      expect(list.body.total).toBeGreaterThan(0);
      expect(
        list.body.items.every(
          (s: { operationEmployee: { id: number } }) =>
            s.operationEmployee.id === opsA.employeeId,
        ),
      ).toBe(true);
      await ctx
        .api(opsA.token)
        .get(`/api/shipments/${clientBShipment}`)
        .expect(404);
      await ctx
        .api(opsB.token)
        .get(`/api/shipments/${clientBShipment}`)
        .expect(200);
    });

    it('a clearer sees only the shipments they clear, from their certificate, never a special-case client’s', async () => {
      await ctx
        .api(clearerToken)
        .get(`/api/shipments/${clientBShipment}`)
        .expect(404);
      const mine = await ctx.prisma.shipment.findFirstOrThrow({
        where: { clearerId: ids.clearer },
        orderBy: { id: 'asc' },
      });
      const list = () =>
        ctx
          .api(clearerToken)
          .get('/api/shipments')
          .expect(200)
          .then((r) => r.body.total as number);
      // no certificate yet: not his to see
      expect(await list()).toBe(0);
      await ctx.api(clearerToken).get(`/api/shipments/${mine.id}`).expect(404);
      await ctx.prisma.shipment.update({
        where: { id: mine.id },
        data: { certificateNo: '501501', certificateDate: new Date() },
      });
      expect(await list()).toBe(1);
      await ctx.api(clearerToken).get(`/api/shipments/${mine.id}`).expect(200);
      // «شحناتي»: the card, still under work
      const cards = (
        await ctx.api(clearerToken).get('/api/shipments/mine/cards').expect(200)
      ).body as {
        id: number;
        certificateNo: string;
        released: boolean;
        daysSinceCertificate: number;
      }[];
      expect(cards).toHaveLength(1);
      expect(cards[0]).toMatchObject({
        id: mine.id,
        certificateNo: '501501',
        released: false,
        daysSinceCertificate: 0,
      });
      await ctx.api(scan).get('/api/shipments/mine/cards').expect(403);
      // a special-case client's (H.E): hidden even with a certificate
      await ctx.prisma.client.update({
        where: { id: mine.clientId },
        data: { specialCase: true },
      });
      expect(await list()).toBe(0);
      expect(
        (
          await ctx
            .api(clearerToken)
            .get('/api/shipments/mine/cards')
            .expect(200)
        ).body,
      ).toHaveLength(0);
      await ctx.prisma.client.update({
        where: { id: mine.clientId },
        data: { specialCase: false },
      });
    });

    it('«شحنات تحت التشغيل»: from the certificate to the release, the hold as the status', async () => {
      const mine = await ctx.prisma.shipment.findFirstOrThrow({
        where: { clearerId: ids.clearer, certificateNo: '501501' },
      });
      const list = async () =>
        (
          await ctx
            .api(ctx.ceoToken)
            .get('/api/shipments/under-work')
            .expect(200)
        ).body as {
          id: number;
          status: string;
          statusNote: string | null;
          released: boolean;
        }[];
      // a certificate and no examination date yet: waiting for its appointment
      expect((await list()).find((r) => r.id === mine.id)).toMatchObject({
        released: false,
        status: 'انتظار تأكيد ميعاد كشف',
        statusNote: 'WAITING FOR CONFIRMATION',
      });
      await ctx.prisma.shipment.update({
        where: { id: mine.id },
        data: { examinationDate: new Date() },
      });
      expect((await list()).find((r) => r.id === mine.id)?.status).not.toBe(
        'انتظار تأكيد ميعاد كشف',
      );
      // released yesterday: off the list
      await ctx.prisma.shipment.update({
        where: { id: mine.id },
        data: { releaseDate: new Date(Date.now() - 2 * 86_400_000) },
      });
      expect((await list()).some((r) => r.id === mine.id)).toBe(false);
      await ctx.prisma.shipment.update({
        where: { id: mine.id },
        data: { releaseDate: null },
      });
      // the clearer has «شحناتي» instead
      await ctx.api(clearerToken).get('/api/shipments/under-work').expect(403);
    });

    it('operation registers only its own clients; search finds a shipment by container number', async () => {
      await ctx.api(opsB.token).post('/api/shipments', seaImport()).expect(403);
      const res = await ctx
        .api(scan)
        .get('/api/shipments?search=tclu5965621')
        .expect(200);
      expect(res.body.total).toBeGreaterThan(0);
    });

    it('records the registration in the audit log', async () => {
      const count = await ctx.prisma.auditLog.count({
        where: { entity: 'shipment', action: 'CREATE' },
      });
      expect(count).toBeGreaterThan(5);
    });
  });
});
