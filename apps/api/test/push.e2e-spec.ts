import webpush from 'web-push';
import { hideAmounts, inQuiet, prefsOf } from '../src/push/push-groups';
import { PushService } from '../src/push/push.service';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * Dec 2026: the bell's alerts reach the user's devices with the site closed (Web Push),
 * by the groups they keep on, out of their quiet hours, amounts hidden if they asked.
 */
describe('Notifications with the site closed (e2e)', () => {
  let ctx: TestContext;
  let user: { token: string; userId: number };
  let sent: {
    endpoint: string;
    payload: { title: string; body: string; link: string };
  }[];
  const device = {
    endpoint: 'https://push.example.com/send/abc-3601',
    p256dh:
      'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
    auth: 'tBHItJI5svbpez7KI4CCXg',
    label: 'Chrome · Windows',
  };
  let seq = 0;
  const push = () => ctx.app.get(PushService);
  const alert = (kind: string, title: string, body = '') =>
    ctx.prisma.inboxItem.create({
      data: {
        userId: user.userId,
        kind: kind as never,
        title,
        body,
        link: '/shipments',
        dedupeKey: `push-test-${++seq}`,
      },
    });

  beforeAll(async () => {
    ctx = await createTestContext();
    user = await ctx.userWithRole('3601', 'OPERATION', 'OPERATION');
    sent = [];
    jest
      .spyOn(webpush, 'sendNotification')
      .mockImplementation(async (sub, payload) => {
        sent.push({
          endpoint: sub.endpoint,
          payload: JSON.parse(String(payload)),
        });
        return { statusCode: 201, body: '', headers: {} };
      });
    // everything written before this file is not this user's business
    await push().deliver();
  });
  afterAll(() => closeTestContext(ctx));

  it('gives the key, keeps a device once, and starts with the agreed choices', async () => {
    const cfg = await ctx.api(user.token).get('/api/push/config').expect(200);
    expect(cfg.body.publicKey).toMatch(/^[A-Za-z0-9_-]{80,}$/);
    await ctx
      .api(user.token)
      .post('/api/push/devices', { ...device, endpoint: 'http://x' })
      .expect(400);
    await ctx.api(user.token).post('/api/push/devices', device).expect(201);
    await ctx.api(user.token).post('/api/push/devices', device).expect(201);
    const list = await ctx.api(user.token).get('/api/push/devices').expect(200);
    expect(list.body).toHaveLength(1);
    // kept exactly as the browser gave them (not in capitals)
    expect(list.body[0].endpoint).toBe(device.endpoint);
    const row = await ctx.prisma.pushSubscription.findFirstOrThrow({
      where: { endpoint: device.endpoint },
    });
    expect([row.p256dh, row.auth]).toEqual([device.p256dh, device.auth]);
    const prefs = await ctx.api(user.token).get('/api/push/prefs').expect(200);
    expect(prefs.body).toEqual({
      off: [],
      quiet: { on: true, from: '22:00', to: '08:00' },
      hideAmounts: true,
    });
    // the tests run at any hour: no quiet hours from here
    await ctx
      .api(user.token)
      .put('/api/push/prefs', {
        quiet: { on: false, from: '22:00', to: '08:00' },
      })
      .expect(200);
    await ctx
      .api(user.token)
      .put('/api/push/prefs', { off: ['NOPE'] })
      .expect(400);
  });

  it('sends a new alert, hides its amounts, skips a group turned off and the activity feed', async () => {
    sent = [];
    await alert(
      'CUSTODY_REQUEST',
      'طلب عهدة جديد · HL26-0011',
      'المبلغ 5,000.00 ج',
    );
    await alert('ACTIVITY', 'سجّل تحصيل');
    await push().deliver();
    expect(sent).toHaveLength(1);
    expect(sent[0].payload).toMatchObject({
      title: 'طلب عهدة جديد · HL26-0011',
      body: 'المبلغ ••• ج',
      link: '/shipments',
    });

    await ctx
      .api(user.token)
      .put('/api/push/prefs', { off: ['CUSTODY'], hideAmounts: false })
      .expect(200);
    sent = [];
    await alert('CUSTODY_REQUEST', 'طلب آخر');
    await alert('SHIPMENT_NEW', 'شحنة جديدة', 'قيمة 1,250');
    await push().deliver();
    expect(sent.map((s) => s.payload.title)).toEqual(['شحنة جديدة']);
    expect(sent[0].payload.body).toBe('قيمة 1,250');
  });

  it('many at once: one line with how many', async () => {
    sent = [];
    for (let i = 1; i <= 5; i++) await alert('SHIPMENT_ETA', `وصول قريب ${i}`);
    await push().deliver();
    expect(sent).toHaveLength(1);
    expect(sent[0].payload.title).toBe('لديك 5 تنبيهات جديدة');
  });

  it('a device the browser dropped is forgotten; a test goes to the one asked', async () => {
    const [d] = (await ctx.api(user.token).get('/api/push/devices').expect(200))
      .body;
    sent = [];
    const res = await ctx
      .api(user.token)
      .post(`/api/push/devices/${d.id}/test`)
      .expect(201);
    expect(res.body.sent).toBe(true);
    expect(sent[0].payload.body).toContain('تعمل');
    (webpush.sendNotification as jest.Mock).mockRejectedValueOnce(
      Object.assign(new Error('gone'), { statusCode: 410 }),
    );
    await alert('SHIPMENT_NEW', 'آخر');
    await push().deliver();
    expect(
      (await ctx.api(user.token).get('/api/push/devices').expect(200)).body,
    ).toHaveLength(0);
    await ctx
      .api(user.token)
      .post(`/api/push/devices/${d.id}/test`)
      .expect(404);
  });

  it('quiet hours cross midnight; amounts hidden, file numbers kept', () => {
    const p = prefsOf({});
    const at = (h: number) => new Date(Date.UTC(2026, 11, 19, h - 2, 30)); // Cairo = UTC+2
    expect(inQuiet(p, at(23))).toBe(true);
    expect(inQuiet(p, at(7))).toBe(true);
    expect(inQuiet(p, at(12))).toBe(false);
    expect(hideAmounts('HL26-0009 · 120,324.06 ج · 3000.50')).toBe(
      'HL26-0009 · ••• ج · •••',
    );
  });
});
