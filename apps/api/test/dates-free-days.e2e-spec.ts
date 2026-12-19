import { NotificationsService } from '../src/notifications/notifications.service';
import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

const DAY = 86_400_000;

/** A Cairo date n days from today, as YYYY-MM-DD. */
function cairoDay(offset: number): string {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
  }).format(new Date());
  return new Date(new Date(`${today}T00:00:00.000Z`).getTime() + offset * DAY)
    .toISOString()
    .slice(0, 10);
}

/**
 * Dec 2026: a Nafeza date moves the shipment to its stage; the arrival date ends the
 * ETA alerts; the port's free days warn the operation employee the day before the last.
 */
describe('Nafeza dates move the stage, free days alert (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let n = 0;
  let declarant: number;

  const register = async () => {
    n++;
    return (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({
            referenceNumber: `870000000000000000${n}`,
            mblNumber: `QA87MBL${n}`,
          }),
        )
        .expect(201)
    ).body as { id: number; fileNo: string };
  };
  const shipment = (id: number) =>
    ctx.prisma.shipment.findUniqueOrThrow({ where: { id } });
  const customs = async (id: number, body: object, expect = 200) =>
    ctx
      .api(fx.tokens.nafeza)
      .patch(`/api/shipments/${id}/customs`, {
        version: (await shipment(id)).version,
        ...body,
      })
      .expect(expect);

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '87', '87');
    declarant = (
      await ctx.prisma.declarant.upsert({
        where: { name: 'مقدم بيان 87' },
        update: {},
        create: { name: 'مقدم بيان 87' },
      })
    ).id;
  });

  afterAll(() => closeTestContext(ctx));

  it('a date moves the shipment to its stage, the furthest one, forward only', async () => {
    const { id } = await register();
    await customs(id, { arrivalDate: cairoDay(-3) });
    let s = await shipment(id);
    expect(s.currentStage).toBe('ARRIVED');
    const last = (s.stageHistory as { to: string; reason?: string }[]).at(-1)!;
    expect(last).toMatchObject({ to: 'ARRIVED', reason: 'من تاريخ الوصول' });

    // several at once: the furthest; the inspection date stands for «جاري إنهاء التثمين»
    await customs(id, {
      deliveryOrderDate: cairoDay(-2),
      examinationDate: cairoDay(-1),
      inspectionDate: cairoDay(-1),
    });
    expect((await shipment(id)).currentStage).toBe('VALUATION');

    // form 46 is a date only
    await customs(id, { form46Date: cairoDay(0) });
    expect((await shipment(id)).currentStage).toBe('VALUATION');

    // a date of an earlier stage, or a cleared one, moves nothing back
    await customs(id, { deliveryOrderDate: cairoDay(-1), examinationDate: null });
    s = await shipment(id);
    expect(s.currentStage).toBe('VALUATION');

    await customs(id, { approvalDate: cairoDay(0) });
    expect((await shipment(id)).currentStage).toBe('APPROVED');
  });

  it('«تم الصرف» only once the Nafeza tab is complete; the CEO may move it with a reason', async () => {
    const { id } = await register();
    // the release date with the rest missing: refused, nothing saved
    const refused = await customs(id, { arrivalDate: cairoDay(-5), releaseDate: cairoDay(0) }, 400);
    expect(refused.body.message).toContain('ناقص');
    expect((await shipment(id)).arrivalDate).toBeNull();

    // everything but the inspection, which this shipment does not have
    await customs(id, {
      certificateNo: 'C-87-9',
      declarantId: declarant,
      arrivalDate: cairoDay(-5),
      deliveryOrderDate: cairoDay(-4),
      form46Date: cairoDay(-4),
      storageYardId: (await shipment(id)).storageYardId ?? undefined,
      examinationDate: cairoDay(-3),
      approvalDate: cairoDay(-2),
      paymentDate: cairoDay(-1),
      storageFreeDays: 7,
      demurrageFreeDays: 14,
    });
    let s = await shipment(id);
    if (!s.storageYardId) {
      const yard = await ctx.prisma.storageYard.findFirstOrThrow({
        where: { kind: 'SEA', OR: [{ portId: s.dischargePortId }, { portId: null }] },
      });
      await customs(id, { storageYardId: yard.id });
    }
    // the move by hand, then the date: both want the inspection or «no inspection»
    s = await shipment(id);
    const byHand = await ctx
      .api(fx.tokens.nafeza)
      .post(`/api/shipments/${id}/stage`, { version: s.version, to: 'CLEARED' })
      .expect(400);
    expect(byHand.body.message).toContain('تاريخ المعاينة');
    // the CEO, with a reason
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/shipments/${id}/stage`, { version: s.version, to: 'CLEARED', override: true })
      .expect(400);
    await ctx
      .api(ctx.ceoToken)
      .post(`/api/shipments/${id}/stage`, { version: s.version, to: 'CLEARED', override: true, reason: 'استثناء' })
      .expect(201);
    expect((await shipment(id)).currentStage).toBe('CLEARED');

    // another one: «no inspection» and the release date moves it
    const other = (await register()).id;
    const yard = (await shipment(id)).storageYardId;
    await customs(other, {
      certificateNo: 'C-87-10',
      declarantId: declarant,
      arrivalDate: cairoDay(-5),
      deliveryOrderDate: cairoDay(-4),
      form46Date: cairoDay(-4),
      storageYardId: yard,
      examinationDate: cairoDay(-3),
      approvalDate: cairoDay(-2),
      paymentDate: cairoDay(-1),
      storageFreeDays: 7,
      demurrageFreeDays: 14,
      noInspection: true,
      releaseDate: cairoDay(0),
    });
    expect((await shipment(other)).currentStage).toBe('CLEARED');
    // no stage before the release may carry a later date
    const early = await customs(other, { releaseDate: cairoDay(-2) }, 400);
    expect(early.body.message).toContain('لا تسبق');
    expect(early.body.message).toContain('تاريخ السداد');
    // the same day as the last of them is fine
    await customs(other, { releaseDate: cairoDay(-1) });
  });

  it('the notes: the operation team and Nafeza write them, SCAN does not', async () => {
    const { id } = await register();
    const write = async (token: string, notes: string | null, expect: number) =>
      ctx
        .api(token)
        .patch(`/api/shipments/${id}/notes`, { version: (await shipment(id)).version, notes })
        .expect(expect);
    await write(fx.tokens.opsA, 'العميل طالب التسليم قبل الخميس', 200);
    await write(fx.tokens.nafeza, 'العميل طالب التسليم قبل الخميس\nاتبلغ الخط', 200);
    expect((await shipment(id)).notes).toContain('اتبلغ الخط');
    await write(fx.tokens.scan, 'من السكان', 403);
    await write(fx.tokens.opsA, '   ', 200);
    expect((await shipment(id)).notes).toBeNull();
  });

  it('free days are for sea shipments only', async () => {
    const { id } = await register();
    await customs(id, { storageFreeDays: 10, demurrageFreeDays: 7 });
    const s = await shipment(id);
    expect([s.storageFreeDays, s.demurrageFreeDays]).toEqual([10, 7]);
    await customs(id, { storageFreeDays: 400 }, 400);
  });

  it('the arrival date ends the ETA alerts', async () => {
    const service = ctx.app.get(NotificationsService);
    const { id, fileNo } = await register();
    await ctx.prisma.shipment.update({
      where: { id },
      data: { eta: new Date(`${cairoDay(-2)}T00:00:00.000Z`) },
    });
    await customs(id, { arrivalDate: cairoDay(-2) });
    // back in «registered» by hand: still no «ETA passed» alert, it arrived
    await ctx.prisma.shipment.update({
      where: { id },
      data: { currentStage: 'REGISTERED' },
    });
    await service.etaPassed();
    const passed = await ctx.prisma.inboxItem.findMany({
      where: { kind: 'SHIPMENT_ETA_PASSED', shipmentId: id },
    });
    expect(passed).toHaveLength(0);
    expect(fileNo).toBeTruthy();
  });

  it('warns the operation employee the day before the last free day, once', async () => {
    const service = ctx.app.get(NotificationsService);
    const { id, fileNo } = await register();
    // arrived 8 days ago (day 1), 10 free days of storage: the last is tomorrow
    await customs(id, {
      certificateNo: 'C-87-1',
      arrivalDate: cairoDay(-8),
      storageFreeDays: 10,
      demurrageFreeDays: 20,
    });
    await service.freeDaysEnding();
    await service.freeDaysEnding();
    const queued = await ctx.prisma.notification.findMany({
      where: { kind: 'FREE_DAYS_ENDING', shipmentId: id },
    });
    expect(queued).toHaveLength(1);
    expect(queued[0].text).toContain('غداً آخر يوم سماح الحراسة');
    expect(queued[0].text).toContain(`بوليصة رقم QA87MBL${n}`);
    expect(queued[0].text).toContain('شهادة رقم C-87-1');
    const bell = await ctx.prisma.inboxItem.findMany({
      where: { kind: 'FREE_DAYS_ENDING', shipmentId: id },
      include: { user: { select: { employeeId: true } } },
    });
    expect(bell.length).toBeGreaterThan(0);
    expect(bell.every((b) => b.user.employeeId === fx.employees.opsA)).toBe(true);
    expect(fileNo).toBeTruthy();

    // cleared: no more alerts
    await ctx.prisma.notification.deleteMany({ where: { shipmentId: id } });
    await ctx.prisma.shipment.update({
      where: { id },
      data: { currentStage: 'CLEARED' },
    });
    await service.freeDaysEnding();
    expect(
      await ctx.prisma.notification.count({
        where: { kind: 'FREE_DAYS_ENDING', shipmentId: id },
      }),
    ).toBe(0);
  });
  it('the inspection description: optional, kept, searched, cleared', async () => {
    const { id } = await register();
    const res = await customs(id, { inspectionNote: 'عينة 3 كراتين، مطلوب تحليل مخبر للقماش' });
    expect(res.body.inspectionNote).toBe('عينة 3 كراتين، مطلوب تحليل مخبر للقماش');
    const found = await ctx.api(fx.tokens.nafeza).get('/api/shipments?search=تحليل مخبر').expect(200);
    expect(found.body.items.map((s: { id: number }) => s.id)).toContain(id);
    await customs(id, { inspectionNote: 'x'.repeat(1001) }, 400);
    await customs(id, { inspectionNote: null });
    expect((await shipment(id)).inspectionNote).toBeNull();
  });
});
