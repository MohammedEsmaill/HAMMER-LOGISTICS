import { NotificationsService } from '../src/notifications/notifications.service';
import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

interface Tab {
  state: { status: string; step: string; problem: boolean };
  attachments: { itemId: number; state: string; name: string; byName: string }[];
  docs: { itemId: number; name: string; received: { byName: string } | null; uploaded: { byName: string } | null }[];
  freightAsked: boolean;
  holds: { id: number; resolvedAt: string | null; type: { name: string } }[];
  followUps: { text: string; by: string }[];
  manifest: { byName: string } | null;
  bank: { bankName: string } | null;
  declaredValue: string | null;
  agreement: { name: string } | null;
}

/** The Nafeza follow-up of sea imports: the tab, the board and the ACID numbers. */
describe('Nafeza follow-up (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let shipmentId: number;
  let acid: string;

  const item = async (list: string, name: string) =>
    (await ctx.prisma.nafezaListItem.findFirstOrThrow({ where: { list: list as never, name } })).id;
  const tab = async (token = fx.tokens.nafeza) =>
    (await ctx.api(token).get(`/api/nafeza/shipments/${shipmentId}`).expect(200)).body as Tab;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '93', '70');
  });

  afterAll(() => closeTestContext(ctx));

  it('books an ACID ahead; registering the shipment with it removes the row', async () => {
    acid = `70${'0'.repeat(13)}4321`;
    const body = fx.seaImport({ referenceNumber: acid });
    await ctx.api(fx.tokens.scan).post('/api/nafeza/acids', {}).expect(403);
    const acidBody = {
      acidNo: acid,
      clientId: fx.ids.clientA,
      factoryId: fx.ids.factoryA,
      shipper: 'Supplier',
      dischargePortId: fx.ids.alexandria,
      issuedOn: '2026-01-02',
      regime: 'TEMPORARY',
    };
    const booked = await ctx.api(fx.tokens.nafeza).post('/api/nafeza/acids', acidBody).expect(201);
    // more than six months ago: «مد فترة»; extended today, it counts again
    let list = (await ctx.api(fx.tokens.opsA).get('/api/nafeza/acids?status=EXTEND').expect(200)).body;
    expect(list.items.map((a: { id: number }) => a.id)).toContain(booked.body.id);
    await ctx.api(fx.tokens.nafeza).post(`/api/nafeza/acids/${booked.body.id}/extend`, {}).expect(201);
    list = (await ctx.api(fx.tokens.opsA).get('/api/nafeza/acids?status=EXTEND').expect(200)).body;
    expect(list.items.map((a: { id: number }) => a.id)).not.toContain(booked.body.id);
    await ctx.api(fx.tokens.nafeza).post('/api/nafeza/acids', acidBody).expect(409);

    const fob = await item('CONTRACT_TERM', 'FOB');
    const res = await ctx.api(fx.tokens.scan).post('/api/shipments', { ...body, contractTermId: fob }).expect(201);
    shipmentId = res.body.id;
    expect(await ctx.prisma.acidReservation.count({ where: { acidNo: acid } })).toBe(0);
    // a number on a shipment is not booked again
    await ctx
      .api(fx.tokens.nafeza)
      .post('/api/nafeza/acids', {
        acidNo: acid,
        clientId: fx.ids.clientA,
        factoryId: fx.ids.factoryA,
        shipper: 'Supplier S',
        issuedOn: '2026-12-01',
        regime: 'FINAL',
      })
      .expect(409);
  });

  it('starts with the default attachments missing: «بدون مرفقات», a problem', async () => {
    const t = await tab();
    expect(t.state).toMatchObject({ status: 'NO_ATTACHMENTS', step: 'ATTACHMENTS', problem: true });
    expect(t.attachments.map((a) => a.name)).toEqual(['الفاتورة التجارية', 'قائمة التعبئة', 'البوليصة']);
    expect(t.attachments.every((a) => a.state === 'MISSING')).toBe(true);
    expect(t.docs).toEqual([]);
    expect(t.freightAsked).toBe(true);
    // the new sea import reached the Nafeza team
    const nafezaUser = await ctx.prisma.user.findFirstOrThrow({ where: { employee: { code: '7004' } } });
    expect(await ctx.prisma.inboxItem.count({ where: { userId: nafezaUser.id, dedupeKey: `NAFEZA_NEW:${shipmentId}` } })).toBe(1);
  });

  it('one attachment with a problem: waiting for the right ones; all sound: waiting for the DO', async () => {
    const origin = await item('ATTACHMENT', 'البوليصة');
    await ctx
      .api(fx.tokens.nafeza)
      .put(`/api/nafeza/shipments/${shipmentId}/attachments`, { itemId: origin, state: 'PROBLEM' })
      .expect(400);
    // anyone outside the follow-up may look, not change
    await ctx.api(fx.tokens.scan).put(`/api/nafeza/shipments/${shipmentId}/attachments`, { itemId: origin, state: 'OK' }).expect(403);
    let t = (
      await ctx
        .api(fx.tokens.nafeza)
        .put(`/api/nafeza/shipments/${shipmentId}/attachments`, { itemId: origin, state: 'PROBLEM', reason: 'الختم غير واضح' })
        .expect(200)
    ).body as Tab;
    expect(t.state.status).toBe('BAD_ATTACHMENTS');
    expect(t.attachments.find((a) => a.itemId === origin)!.byName).toBeTruthy();
    t = (await ctx.api(fx.tokens.opsA).post(`/api/nafeza/shipments/${shipmentId}/attachments/all-ok`).expect(201)).body as Tab;
    expect(t.state).toMatchObject({ status: 'AWAITING_DO', problem: false });
  });

  it('«مستندات تشغيل الشهادة»: picked per shipment, received and uploaded stamped, missing until uploaded', async () => {
    const sample = await item('CERT_DOC', 'محضر حجز عينة');
    const annex = await item('CERT_DOC', 'ملحق 4');
    // the old checks' lists take no papers
    const old = await ctx.prisma.nafezaListItem.create({ data: { list: 'EXAM_CHECK', name: 'بند قديم 38', isActive: false } });
    await ctx.api(fx.tokens.nafeza).put(`/api/nafeza/shipments/${shipmentId}/docs`, { itemId: old.id }).expect(400);
    await ctx.api(fx.tokens.scan).put(`/api/nafeza/shipments/${shipmentId}/docs`, { itemId: sample }).expect(403);
    await ctx.api(fx.tokens.nafeza).put(`/api/nafeza/shipments/${shipmentId}/docs`, { itemId: annex }).expect(200);
    let t = (
      await ctx.api(fx.tokens.nafeza).put(`/api/nafeza/shipments/${shipmentId}/docs`, { itemId: sample, received: true }).expect(200)
    ).body as Tab;
    expect(t.docs.map((d) => d.name)).toEqual(['ملحق 4', 'محضر حجز عينة']);
    const row = () => t.docs.find((d) => d.itemId === sample)!;
    expect(row().received?.byName).toBeTruthy();
    expect(row().uploaded).toBeNull();
    let board = (await ctx.api(fx.tokens.nafeza).get('/api/nafeza/board').expect(200)).body;
    const missing = () => board.rows.find((r: { id: number }) => r.id === shipmentId).missing.map((m: { key: string }) => m.key);
    expect(missing()).toEqual(expect.arrayContaining([`D${sample}`, `D${annex}`]));
    t = (await ctx.api(fx.tokens.nafeza).put(`/api/nafeza/shipments/${shipmentId}/docs`, { itemId: sample, uploaded: true }).expect(200)).body as Tab;
    expect(row().uploaded?.byName).toBeTruthy();
    board = (await ctx.api(fx.tokens.nafeza).get('/api/nafeza/board').expect(200)).body;
    expect(missing()).not.toContain(`D${sample}`);
    // cleared again, then taken off
    t = (await ctx.api(fx.tokens.nafeza).put(`/api/nafeza/shipments/${shipmentId}/docs`, { itemId: sample, received: false }).expect(200)).body as Tab;
    expect(row().received).toBeNull();
    t = (await ctx.api(fx.tokens.nafeza).delete(`/api/nafeza/shipments/${shipmentId}/docs/${annex}`).expect(200)).body as Tab;
    expect(t.docs.map((d) => d.name)).toEqual(['محضر حجز عينة']);
  });

  it('ticks, values, agreement, holds and the daily follow-up, each with who did it', async () => {
    let t = (
      await ctx.api(fx.tokens.nafeza).put(`/api/nafeza/shipments/${shipmentId}/flags`, { flag: 'MANIFEST', on: true }).expect(200)
    ).body as Tab;
    expect(t.manifest?.byName).toBeTruthy();
    await ctx.api(fx.tokens.nafeza).put(`/api/nafeza/shipments/${shipmentId}/bank`, { on: true }).expect(400);
    t = (
      await ctx
        .api(fx.tokens.nafeza)
        .put(`/api/nafeza/shipments/${shipmentId}/bank`, { on: true, bankName: 'بنك تجريبي', ref: 'F4-1', date: '2026-12-01' })
        .expect(200)
    ).body as Tab;
    expect(t.bank?.bankName).toBe('بنك تجريبي');
    const turkey = await item('AGREEMENT', 'اتفاقية تركيا');
    t = (
      await ctx
        .api(fx.tokens.nafeza)
        .patch(`/api/nafeza/shipments/${shipmentId}`, { declaredValue: 1520000, acceptedValue: 1610000, agreementApplies: true, agreementId: turkey })
        .expect(200)
    ).body as Tab;
    expect(t).toMatchObject({ declaredValue: '1520000.00', agreement: { name: 'اتفاقية تركيا' } });

    const client = await item('HOLD_TYPE', 'انتظار المتعامل');
    t = (
      await ctx
        .api(fx.tokens.nafeza)
        .post(`/api/nafeza/shipments/${shipmentId}/holds`, { typeId: client, note: 'تأشيرة إعفاءات', expectedOn: '2026-01-01' })
        .expect(201)
    ).body as Tab;
    await ctx.api(fx.tokens.nafeza).post(`/api/nafeza/shipments/${shipmentId}/holds`, { typeId: client }).expect(400);
    const board = (await ctx.api(fx.tokens.nafeza).get(`/api/nafeza/board?hold=${client}&late=1`).expect(200)).body;
    expect(board.rows.map((r: { id: number }) => r.id)).toContain(shipmentId);
    const none = (await ctx.api(fx.tokens.nafeza).get('/api/nafeza/board?hold=0').expect(200)).body;
    expect(none.rows.map((r: { id: number }) => r.id)).not.toContain(shipmentId);
    // an open hold asks to be confirmed before the client's invoices; the Nafeza team is told
    const check = (await ctx.api(ctx.ceoToken).get(`/api/finance/shipment-accounts/${shipmentId}/precheck`).expect(200)).body;
    const nafeza = check.problems.find((p: { key: string }) => p.key === 'NAFEZA');
    expect(nafeza).toMatchObject({ level: 'WARN', confirm: 'confirmNafeza', ownerLabel: 'فريق النافذة' });
    expect(nafeza.lines[0]).toContain('انتظار المتعامل');
    const team = await ctx.prisma.user.findFirstOrThrow({ where: { employee: { code: '7004' } } });
    expect(nafeza.owners.map((o: { id: number }) => o.id)).toContain(team.id);
    t = (await ctx.api(fx.tokens.nafeza).post(`/api/nafeza/shipments/${shipmentId}/holds/${t.holds[0].id}/resolve`).expect(201)).body as Tab;
    expect(t.holds[0].resolvedAt).toBeTruthy();

    t = (await ctx.api(fx.tokens.opsA).post(`/api/nafeza/shipments/${shipmentId}/follow-ups`, { text: 'كلمت العميل' }).expect(201)).body as Tab;
    expect(t.followUps[0].text).toBe('كلمت العميل');
  });

  it('the board filters many values at once; the DO and the approval move the state', async () => {
    const both = (
      await ctx.api(fx.tokens.nafeza).get('/api/nafeza/board?status=AWAITING_DO,NO_ATTACHMENTS').expect(200)
    ).body;
    expect(both.rows.find((r: { id: number }) => r.id === shipmentId)?.status).toBe('AWAITING_DO');
    const s = await ctx.prisma.shipment.findUniqueOrThrow({ where: { id: shipmentId } });
    await ctx
      .api(fx.tokens.nafeza)
      .patch(`/api/shipments/${shipmentId}/customs`, { version: s.version, arrivalDate: '2026-12-01', deliveryOrderDate: '2026-12-02' })
      .expect(200);
    expect((await tab()).state.status).toBe('AWAITING_CERTIFICATE');
    const s2 = await ctx.prisma.shipment.findUniqueOrThrow({ where: { id: shipmentId } });
    await ctx
      .api(fx.tokens.nafeza)
      .patch(`/api/shipments/${shipmentId}/customs`, {
        version: s2.version,
        certificateNo: '700001',
        examinationDate: '2026-12-04',
        noInspection: true,
        approvalDate: '2026-12-05',
      })
      .expect(200);
    expect((await tab()).state).toMatchObject({ status: 'APPROVED', step: 'APPROVED' });
  });

  it('works on sea imports only, and the morning tells the team', async () => {
    const air = await ctx.prisma.shipment.findFirst({ where: { NOT: { mode: 'SEA' } } });
    if (air) await ctx.api(ctx.ceoToken).get(`/api/nafeza/shipments/${air.id}`).expect(400);
    const wait = await item('HOLD_TYPE', 'انتظار السداد');
    await ctx
      .api(fx.tokens.nafeza)
      .post(`/api/nafeza/shipments/${shipmentId}/holds`, { typeId: wait, expectedOn: '2026-01-01' })
      .expect(201);
    const sent = await ctx.app.get(NotificationsService).nafezaMorning(new Date());
    expect(sent).toBeGreaterThanOrEqual(1);
  });
  it('leaves out the special-case clients (H.E): no tab, not on the board, no alert', async () => {
    await ctx.prisma.client.update({ where: { id: fx.ids.clientB }, data: { specialCase: true } });
    const res = await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          referenceNumber: `93${'0'.repeat(13)}8765`,
          mblNumber: 'QA93HE1',
          clientId: fx.ids.clientB,
          factoryId: fx.ids.factoryB,
        }),
      )
      .expect(201);
    await ctx.api(fx.tokens.nafeza).get(`/api/nafeza/shipments/${res.body.id}`).expect(400);
    await ctx.api(fx.tokens.nafeza).post(`/api/nafeza/shipments/${res.body.id}/follow-ups`, { text: 'تجربة' }).expect(400);
    const board = (await ctx.api(fx.tokens.nafeza).get('/api/nafeza/board').expect(200)).body;
    expect(board.rows.map((r: { id: number }) => r.id)).not.toContain(res.body.id);
    expect(await ctx.prisma.inboxItem.count({ where: { dedupeKey: `NAFEZA_NEW:${res.body.id}` } })).toBe(0);
  });
});
