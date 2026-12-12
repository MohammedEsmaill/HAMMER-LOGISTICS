import { closeTestContext, createTestContext, TestContext } from './helpers';

interface Item {
  id: number;
  kind: string;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
}
interface Inbox {
  items: Item[];
  unread: number;
  unreadActivity: number;
  activity: boolean;
}

describe('«حركة النظام»: every action, to the CEO and financial relations (e2e)', () => {
  let ctx: TestContext;
  let relations: { token: string; id: number };
  let treasury: { token: string; id: number };
  let cash: number;

  const inbox = async (token: string, q = '') =>
    (await ctx.api(token).get(`/api/inbox${q}`).expect(200)).body as Inbox;
  const userId = (code: string) =>
    ctx.prisma.user
      .findFirstOrThrow({ where: { employee: { code } } })
      .then((u) => u.id);

  beforeAll(async () => {
    ctx = await createTestContext();
    relations = {
      token: (await ctx.userWithRole('4810', 'FINANCIAL_RELATIONS', 'ACCOUNTS'))
        .token,
      id: await userId('4810'),
    };
    treasury = {
      token: (await ctx.userWithRole('4811', 'TREASURY_MANAGER', 'ACCOUNTS'))
        .token,
      id: await userId('4811'),
    };
    cash = (
      await ctx.prisma.moneyAccount.findFirstOrThrow({
        where: { type: 'CASH', currency: 'EGP' },
      })
    ).id;
  });

  afterAll(() => closeTestContext(ctx));

  it('another’s action reaches both; its doer hears nothing of it; nobody else gets it', async () => {
    const res = await ctx
      .api(treasury.token)
      .post('/api/finance/other-movements', {
        accountId: cash,
        kind: 'FUNDING',
        amount: 480,
        reason: 'تمويل الحركة',
      })
      .expect(201);
    const mine = (await inbox(relations.token, '?tab=activity')).items;
    const item = mine.find((i) => i.link === `history:OTHER:${res.body.id}`)!;
    expect(item).toMatchObject({ kind: 'ACTIVITY', readAt: null });
    expect(item.title).toContain('أضاف معاملة');
    const ceo = (await inbox(ctx.ceoToken, '?tab=activity')).items;
    expect(ceo.some((i) => i.link === item.link)).toBe(true);
    // the treasury manager neither gets the feed nor sees the tab
    const own = await inbox(treasury.token, '?tab=activity');
    expect(own.activity).toBe(false);
    expect(own.items).toHaveLength(0);
  });

  it('kept apart from the alerts: its own count, never in the alerts tab', async () => {
    const box = await inbox(relations.token);
    expect(box.activity).toBe(true);
    expect(box.unreadActivity).toBeGreaterThanOrEqual(1);
    expect(box.items.some((i) => i.kind === 'ACTIVITY')).toBe(false);
  });

  it('read and unread: filtered, marked back unread, all read per tab', async () => {
    const [item] = (await inbox(relations.token, '?tab=activity&read=unread'))
      .items;
    await ctx
      .api(relations.token)
      .post(`/api/inbox/${item.id}/read`)
      .expect(204);
    const read = await inbox(relations.token, '?tab=activity&read=read');
    expect(read.items.map((i) => i.id)).toContain(item.id);
    expect(
      (await inbox(relations.token, '?tab=activity&read=unread')).items.map(
        (i) => i.id,
      ),
    ).not.toContain(item.id);
    await ctx
      .api(relations.token)
      .post(`/api/inbox/${item.id}/unread`)
      .expect(204);
    expect(
      (await inbox(relations.token, '?tab=activity&read=unread')).items.map(
        (i) => i.id,
      ),
    ).toContain(item.id);
    await ctx
      .api(relations.token)
      .post('/api/inbox/read-all?tab=activity')
      .expect(204);
    expect((await inbox(relations.token)).unreadActivity).toBe(0);
    await ctx.api(relations.token).get('/api/inbox?read=maybe').expect(400);
  });

  it('a sign-in is not in it', async () => {
    const before = await ctx.prisma.inboxItem.count({
      where: { userId: relations.id, kind: 'ACTIVITY' },
    });
    await ctx.userWithRole('4812', 'ACCOUNTANT', 'ACCOUNTS');
    const logins = await ctx.prisma.auditLog.count({
      where: { action: 'LOGIN' },
    });
    expect(logins).toBeGreaterThan(0);
    const created = await ctx.prisma.inboxItem.findMany({
      where: { userId: relations.id, kind: 'ACTIVITY' },
      orderBy: { id: 'desc' },
      take: 10,
    });
    expect(created.some((i) => i.title.includes('دخول'))).toBe(false);
    expect(created.length).toBeGreaterThanOrEqual(Math.min(before, 10));
  });
});
