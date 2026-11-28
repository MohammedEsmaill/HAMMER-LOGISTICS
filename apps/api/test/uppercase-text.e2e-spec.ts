import { closeTestContext, createTestContext, TestContext } from './helpers';

describe('English letters in CAPITAL (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(() => closeTestContext(ctx));

  it('keeps what is typed in CAPITAL, emails small, Arabic as it is', async () => {
    const res = await ctx
      .api(ctx.ceoToken)
      .post('/api/clients', {
        name: 'Nile Textile عميل',
        mobile: '01012345679',
        email: 'Info@Nile-Textile.COM',
        importOperationEmployeeId: (await ctx.userWithRole('7801', 'OPERATION', 'OPERATION')).employeeId,
        quoteFinalBase: 1,
        quoteTemporaryBase: 1,
        quoteImportExtraContainer: 1,
        quoteExportBase: 1,
        quoteExportExtraContainer: 1,
      })
      .expect(201);
    const client = await ctx.api(ctx.ceoToken).get(`/api/clients/${res.body.id}`).expect(200);
    expect(client.body).toMatchObject({ name: 'NILE TEXTILE عميل', email: 'info@nile-textile.com' });
    // the search finds it however it is typed
    const found = await ctx.api(ctx.ceoToken).get('/api/clients?search=nile textile').expect(200);
    expect(found.body.items.map((c: { id: number }) => c.id)).toContain(res.body.id);
  });

  it('keeps passwords and permission keys exactly as typed', async () => {
    const role = await ctx.api(ctx.ceoToken).post('/api/roles', { name: 'Desk 78', permissions: ['shipments.view.all'] }).expect(201);
    expect(role.body).toMatchObject({ name: 'DESK 78', permissions: ['shipments.view.all'] });
    const employee = await ctx.prisma.employee.create({
      data: { code: '7802', fullName: 'Desk', nationalId: '29001010078020', phone: '01000007802', department: 'SCAN', jobTitle: 'x', hireDate: new Date() },
    });
    await ctx
      .api(ctx.ceoToken)
      .post('/api/users', { accountType: 'EMPLOYEE', ownerId: employee.id, email: 'Desk78@HammerLine.com', password: 'MiXed-Pass78', roleId: role.body.id })
      .expect(201);
    await ctx.api().post('/api/auth/login', { email: 'desk78@hammerline.com', password: 'MiXed-Pass78' }).expect(200);
    await ctx.api().post('/api/auth/login', { email: 'desk78@hammerline.com', password: 'MIXED-PASS78' }).expect(401);
  });
});
