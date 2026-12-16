import { shipmentFixtures, ShipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

/** The search boxes: codes with spaces or dashes, Arabic digits, the names shown. */
describe('Search: the numbers as typed, the names shown (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let fileNo: string;
  let id: number;

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '63', '63');
    const res = await ctx
      .api(fx.tokens.scan)
      .post(
        '/api/shipments',
        fx.seaImport({
          referenceNumber: '6300000000000000001',
          mblNumber: 'SRCH63-001',
        }),
      )
      .expect(201);
    id = res.body.id;
    fileNo = res.body.fileNo;
  });

  afterAll(() => closeTestContext(ctx));

  const found = async (path: string) =>
    (await ctx.api(ctx.ceoToken).get(path).expect(200)).body;

  it('finds a shipment by its file number or bill with spaces, without dashes, or in Arabic digits', async () => {
    const arabic = fileNo.replace(/[0-9]/g, (d) =>
      String.fromCharCode(0x0660 + Number(d)),
    );
    for (const typed of [
      fileNo,
      fileNo.replace('-', ' '),
      fileNo.replace('-', ''),
      arabic,
      'srch63 001',
      'SRCH63001',
    ]) {
      const q = encodeURIComponent(typed);
      const list = await found(`/api/shipments?search=${q}`);
      expect(list.items.map((s: { id: number }) => s.id)).toContain(id);
      const accounts = await found(
        `/api/finance/shipment-accounts?search=${q}`,
      );
      expect(accounts.items.map((s: { id: number }) => s.id)).toContain(id);
      const quick = await found(`/api/search?q=${q}`);
      // the file number first, its client beside it
      expect(
        quick.hits.some((h: { title: string }) => h.title.startsWith(fileNo)),
      ).toBe(true);
    }
  });

  it('cuts a long paste in the quick search instead of refusing it', async () => {
    await found(`/api/search?q=${'X'.repeat(200)}`);
  });

  it('finds a client by its operation employee, an employee by the job title', async () => {
    const ops = await ctx.prisma.employee.findUniqueOrThrow({
      where: { id: fx.employees.opsA },
    });
    const clients = await found(
      `/api/clients?search=${encodeURIComponent(ops.fullName)}`,
    );
    expect(clients.items.length).toBeGreaterThan(0);
    const employees = await found(
      // every test file adds employees with this title: all of them on one page
      `/api/employees?search=${encodeURIComponent(ops.jobTitle)}&pageSize=200`,
    );
    expect(employees.items.map((e: { id: number }) => e.id)).toContain(ops.id);
  });
});
