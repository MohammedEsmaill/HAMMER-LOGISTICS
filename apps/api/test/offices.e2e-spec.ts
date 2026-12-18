import { closeTestContext, createTestContext, TestContext } from './helpers';

/**
 * Offices and departments (the CEO's office, the buffet …): a fixed list with who
 * answers for each and who works in it; a fixed asset belongs to an office or a person.
 */
describe('Offices (e2e)', () => {
  let ctx: TestContext;
  let hr: string;
  let buffet: { id: number };
  let worker: { id: number };
  let head: { id: number };

  const employee = (code: string, fullName: string, department: string) =>
    ctx.prisma.employee.create({
      data: { code, fullName, nationalId: `2900101${code.padStart(7, '0')}`, phone: '01000000000', department: department as never, jobTitle: 'عامل', hireDate: new Date('2026-01-01') },
    });

  beforeAll(async () => {
    ctx = await createTestContext();
    hr = (await ctx.userWithRole('6091', 'HR', 'MANAGEMENT')).token;
    head = await employee('6092', 'مسؤول البوفيه التجريبي', 'SERVICES');
    worker = await employee('6093', 'عامل البوفيه التجريبي', 'SERVICES');
  });

  afterAll(() => closeTestContext(ctx));

  it('adds an office with its head and workers; a worker belongs to one office', async () => {
    await ctx.api(hr).post('/api/offices', { name: 'بوفيه تجريبي' }).expect(403);
    const res = await ctx
      .api(ctx.ceoToken)
      .post('/api/offices', { name: 'بوفيه تجريبي', managerEmployeeId: head.id, memberIds: [head.id, worker.id] })
      .expect(201);
    buffet = res.body;
    expect(res.body.manager.id).toBe(head.id);
    expect(res.body.members.map((m: { id: number }) => m.id).sort()).toEqual([head.id, worker.id].sort());
    await ctx.api(ctx.ceoToken).post('/api/offices', { name: 'بوفيه تجريبي' }).expect(400);

    // the worker moves to another office: he leaves the buffet
    const other = await ctx.api(ctx.ceoToken).post('/api/offices', { name: 'مكتب تجريبي آخر', memberIds: [worker.id] }).expect(201);
    const list = (await ctx.api(hr).get('/api/offices').expect(200)).body as { id: number; members: { id: number }[] }[];
    expect(list.find((o) => o.id === buffet.id)!.members.map((m) => m.id)).toEqual([head.id]);
    expect(list.find((o) => o.id === other.body.id)!.members.map((m) => m.id)).toEqual([worker.id]);
    await ctx.api(ctx.ceoToken).delete(`/api/offices/${other.body.id}`).expect(200);
    expect((await ctx.prisma.employee.findUniqueOrThrow({ where: { id: worker.id } })).officeId).toBeNull();
  });

  it('registers an asset in an office, moves it, and counts it on the office', async () => {
    const res = await ctx
      .api(hr)
      .post('/api/finance/assets/existing', { category: 'APPLIANCE', name: 'ثلاجة البوفيه', acquiredOn: '2026-01-05', cost: 18500, officeId: buffet.id, custodianEmployeeId: head.id })
      .expect(201);
    expect(res.body.office).toMatchObject({ id: buffet.id, name: 'بوفيه تجريبي' });
    await ctx.api(hr).post('/api/finance/assets/existing', { category: 'FURNITURE', name: 'كرسي', acquiredOn: '2026-01-05', cost: 3000, officeId: 999999 }).expect(400);

    const offices = (await ctx.api(hr).get('/api/offices').expect(200)).body as { id: number; assets: { count: number; cost: string } }[];
    expect(offices.find((o) => o.id === buffet.id)!.assets).toEqual({ count: 1, cost: '18500.00' });
    const filtered = await ctx.api(hr).get(`/api/finance/assets?officeId=${buffet.id}`).expect(200);
    expect(filtered.body.items.map((a: { id: number }) => a.id)).toEqual([res.body.id]);
    const found = await ctx.api(hr).get('/api/finance/assets?search=بوفيه تجريبي').expect(200);
    expect(found.body.items.map((a: { id: number }) => a.id)).toContain(res.body.id);

    // an office with assets is not deleted
    await ctx.api(ctx.ceoToken).delete(`/api/offices/${buffet.id}`).expect(400);

    // moved to one person, out of the office
    const moved = await ctx.api(hr).patch(`/api/finance/assets/${res.body.id}`, { version: res.body.version, officeId: null, custodianEmployeeId: worker.id }).expect(200);
    expect(moved.body).toMatchObject({ officeId: null, custodianEmployeeId: worker.id });
    const history = await ctx.prisma.auditLog.findFirst({ where: { entity: 'fixed_asset', entityId: String(res.body.id), action: 'UPDATE' } });
    expect(history).toBeTruthy();
  });
});
