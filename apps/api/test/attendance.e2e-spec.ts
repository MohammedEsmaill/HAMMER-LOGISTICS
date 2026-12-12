import { closeTestContext, createTestContext, TestContext } from './helpers';

interface Row {
  user: { id: number };
  activeMin: number;
  presenceMin: number;
  operations: number;
  online: boolean;
  firstAt: string | null;
  spans: unknown[];
}

describe('Attendance and actual working hours (e2e)', () => {
  let ctx: TestContext;
  let worker: { token: string; id: number };
  let relations: string;

  beforeAll(async () => {
    ctx = await createTestContext();
    const w = await ctx.userWithRole('4910', 'ACCOUNTANT', 'ACCOUNTS');
    worker = {
      token: w.token,
      id: (
        await ctx.prisma.user.findFirstOrThrow({
          where: { employee: { code: '4910' } },
        })
      ).id,
    };
    relations = (
      await ctx.userWithRole('4911', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
  });

  afterAll(() => closeTestContext(ctx));

  const spans = () =>
    ctx.prisma.userActivitySpan.findMany({
      where: { userId: worker.id },
      orderBy: { id: 'asc' },
    });

  it('a minute of movement counts; an idle page (10 minutes or more) does not', async () => {
    await ctx
      .api(worker.token)
      .post('/api/me/activity', { idleSec: 700 })
      .expect(200, { counted: false });
    expect(await spans()).toHaveLength(0);
    await ctx
      .api(worker.token)
      .post('/api/me/activity', { idleSec: 5 })
      .expect(200, { counted: true });
    // a second ping at once changes nothing
    await ctx
      .api(worker.token)
      .post('/api/me/activity', { idleSec: 0 })
      .expect(200);
    expect(await spans()).toHaveLength(1);
  });

  it('a long silence starts a new stretch; close pings extend it', async () => {
    const [first] = await spans();
    // an earlier stretch of 20 minutes, ended 5 minutes ago
    await ctx.prisma.userActivitySpan.update({
      where: { id: first.id },
      data: {
        startedAt: new Date(Date.now() - 25 * 60_000),
        endedAt: new Date(Date.now() - 5 * 60_000),
      },
    });
    await ctx
      .api(worker.token)
      .post('/api/me/activity', { idleSec: 0 })
      .expect(200);
    const now = await spans();
    expect(now).toHaveLength(2);
    // a minute later, within the stretch: it grows
    await ctx.prisma.userActivitySpan.update({
      where: { id: now[1].id },
      data: { endedAt: new Date(Date.now() - 60_000) },
    });
    await ctx
      .api(worker.token)
      .post('/api/me/activity', { idleSec: 0 })
      .expect(200);
    const after = await spans();
    expect(after).toHaveLength(2);
    expect(after[1].endedAt.getTime()).toBeGreaterThan(Date.now() - 10_000);
  });

  it('the day: actual work, presence, online, for the CEO and financial relations only', async () => {
    await ctx.api(worker.token).get('/api/attendance/day').expect(403);
    const res = await ctx.api(relations).get('/api/attendance/day').expect(200);
    const row = (res.body.rows as Row[]).find((r) => r.user.id === worker.id)!;
    // 20 minutes + its last minute, and the new stretch's minute or two
    expect(row.activeMin).toBeGreaterThanOrEqual(21);
    expect(row.activeMin).toBeLessThanOrEqual(24);
    expect(row.presenceMin).toBeGreaterThanOrEqual(row.activeMin);
    expect(row.online).toBe(true);
    expect(row.firstAt).not.toBeNull();
    expect(row.spans).toHaveLength(2);
    await ctx
      .api(ctx.ceoToken)
      .get('/api/attendance/day?date=2026-13-40')
      .expect(400);
  });

  it('the month: the days worked and the hours in all', async () => {
    const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' })
      .format(new Date())
      .slice(0, 7);
    const res = await ctx
      .api(ctx.ceoToken)
      .get(`/api/attendance/month?month=${month}`)
      .expect(200);
    const row = (
      res.body.rows as (Row & { days: number; totalMin: number })[]
    ).find((r) => r.user.id === worker.id)!;
    expect(row.days).toBe(1);
    expect(row.totalMin).toBeGreaterThanOrEqual(21);
  });
});
