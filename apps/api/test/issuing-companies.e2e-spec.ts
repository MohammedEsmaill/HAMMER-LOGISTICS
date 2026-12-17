import { ShipmentFixtures, shipmentFixtures } from './fixtures';
import { closeTestContext, createTestContext, TestContext } from './helpers';

interface Invoice {
  id: number;
  type: string;
  vatRate: string;
  vatAmount: string;
  issuingCompanyId: number | null;
  voidedAt: string | null;
}
interface Company {
  id: number;
  name: string;
  taxNumber: string;
}

/**
 * Dec 2026: the invoices go out in the name of one of two companies (HAMMER LINE, HORUS
 * NEW): the factory's, or another chosen when issuing. An export shipment's invoices
 * carry no tax, even for a factory billed with tax.
 */
describe('Issuing companies and export invoices without tax (e2e)', () => {
  let ctx: TestContext;
  let fx: ShipmentFixtures;
  let clientAccountant: string;
  let hammer: Company;
  let horus: Company;

  const view = async (id: number) =>
    (
      await ctx
        .api(clientAccountant)
        .get(`/api/finance/shipment-accounts/${id}`)
        .expect(200)
    ).body;
  const finish = async (id: number, extra: object = {}) =>
    (
      await ctx
        .api(clientAccountant)
        .post(`/api/finance/shipment-accounts/${id}/finish`, {
          noSettlement: true,
          version: (await view(id)).account.version,
          confirmNoCertificate: true,
          confirmEarlyStage: true,
          ...extra,
        })
        .expect(201)
    ).body.invoices.filter((i: Invoice) => !i.voidedAt) as Invoice[];

  beforeAll(async () => {
    ctx = await createTestContext();
    fx = await shipmentFixtures(ctx, '55', '55');
    const acc = await ctx.userWithRole('5507', 'CLIENT_ACCOUNTANT', 'ACCOUNTS');
    clientAccountant = acc.token;
    await ctx.prisma.client.updateMany({
      where: { id: { in: [fx.ids.clientA, fx.ids.clientB] } },
      data: { accountantEmployeeId: acc.employeeId },
    });
    const companies = (
      await ctx
        .api(clientAccountant)
        .get('/api/settings/issuing-companies')
        .expect(200)
    ).body as Company[];
    hammer = companies.find((c) => /HAMMER/.test(c.name))!;
    horus = companies.find((c) => /HORUS/.test(c.name))!;
  });
  afterAll(async () => {
    await ctx.prisma.factory.update({
      where: { id: fx.ids.factoryA },
      data: { issuingCompanyId: null },
    });
    await closeTestContext(ctx);
  });

  it('serves the two companies, HAMMER LINE first; only the settings managers edit them', async () => {
    expect(hammer.taxNumber).toBe('772516634');
    expect(horus.taxNumber).toBe('655517626');
    await ctx
      .api(clientAccountant)
      .patch(`/api/settings/issuing-companies/${horus.id}`, { crNumber: '1' })
      .expect(403);
    const bad = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/settings/issuing-companies/${horus.id}`, {
        taxNumber: '12345',
      })
      .expect(400);
    expect(JSON.stringify(bad.body)).toContain('9 أرقام');
    const saved = await ctx
      .api(ctx.ceoToken)
      .patch(`/api/settings/issuing-companies/${horus.id}`, {
        address: '35 El-Mostashfa El-Italy St., Alexandria',
      })
      .expect(200);
    // English letters are kept in capitals, as everywhere
    expect(saved.body.address).toBe('35 EL-MOSTASHFA EL-ITALY ST., ALEXANDRIA');
  });

  it('issues in the name of the factory’s company, with the tax of an import', async () => {
    await ctx
      .api(ctx.ceoToken)
      .patch(`/api/factories/${fx.ids.factoryA}`, {
        issuingCompanyId: horus.id,
      })
      .expect(200);
    const s = (
      await ctx
        .api(fx.tokens.scan)
        .post(
          '/api/shipments',
          fx.seaImport({ referenceNumber: '5500000000000000001' }),
        )
        .expect(201)
    ).body as { id: number };
    const v = await view(s.id);
    expect(v.issuingCompanyId).toBe(horus.id);
    expect(v.withVat).toBe(true);
    const invoices = await finish(s.id);
    const clearance = invoices.find((i) => i.type === 'CLEARANCE')!;
    expect(clearance.vatRate).toBe('10');
    expect(invoices.every((i) => i.issuingCompanyId === horus.id)).toBe(true);
    const printed = await ctx
      .api(clientAccountant)
      .get(`/api/finance/invoices/${clearance.id}`)
      .expect(200);
    expect(printed.body.issuingCompany.name).toBe(horus.name);
  });

  it('an export shipment’s invoices carry no tax; another company may be chosen when issuing', async () => {
    const s = (
      await ctx
        .api(fx.tokens.scan)
        .post('/api/shipments', {
          direction: 'EXPORT',
          mode: 'SEA',
          clientId: fx.ids.clientA,
          factoryId: fx.ids.factoryA,
          clearerId: fx.ids.clearer,
          foreignPartyName: 'Importer GmbH',
          countryId: fx.ids.china,
          consignee: 'Importer GmbH',
          commodity: 'GARMENTS',
          packagesCount: 300,
          carrierId: fx.ids.msc,
          loadingPortId: fx.ids.alexandria,
          dischargePortId: fx.ids.shanghai,
          referenceNumber: '5500000000000000002',
          voyageNo: 'V9',
          bookingNo: 'BK9',
          loadType: 'FCL',
          // the same test containers on many shipments within 60 days
          confirmContainers: true,
          containers: [
            { containerNo: 'CSQU3054383', type: 'HQ40', weight: 12000 },
          ],
        })
        .expect(201)
    ).body as { id: number };
    const v = await view(s.id);
    expect(v.withVat).toBe(false);
    expect(
      v.draft.EGP.invoices.every((i: { vatRate: string }) => i.vatRate === '0'),
    ).toBe(true);
    await ctx
      .api(clientAccountant)
      .post(`/api/finance/shipment-accounts/${s.id}/finish`, {
        noSettlement: true,
        version: v.account.version,
        confirmNoCertificate: true,
        confirmEarlyStage: true,
        issuingCompanyId: 999999,
      })
      .expect(400);
    const invoices = await finish(s.id, { issuingCompanyId: hammer.id });
    expect(invoices.some((i) => i.type === 'CLEARANCE')).toBe(true);
    for (const i of invoices) {
      expect(i.vatRate).toBe('0');
      expect(i.vatAmount).toBe('0');
      expect(i.issuingCompanyId).toBe(hammer.id);
    }
  });

  it('the accounts manager and financial relations add and edit the companies', async () => {
    const relations = (
      await ctx.userWithRole('5508', 'FINANCIAL_RELATIONS', 'ACCOUNTS')
    ).token;
    await ctx
      .api(clientAccountant)
      .post('/api/settings/issuing-companies', { name: 'THIRD CO' })
      .expect(403);
    const added = await ctx
      .api(relations)
      .post('/api/settings/issuing-companies', {
        name: 'Third Co',
        taxNumber: '300000003',
        activityCode: '5229',
      })
      .expect(201);
    expect(added.body).toMatchObject({ name: 'THIRD CO', branchId: '0' });
    await ctx
      .api(relations)
      .post('/api/settings/issuing-companies', { name: 'Third Co' })
      .expect(409);
    await ctx
      .api(relations)
      .patch(`/api/settings/issuing-companies/${added.body.id}`, {
        crNumber: '999',
      })
      .expect(200);
    const all = (
      await ctx
        .api(relations)
        .get('/api/settings/issuing-companies')
        .expect(200)
    ).body as Company[];
    // the new one comes after the two
    expect(all.at(-1)!.id).toBe(added.body.id);
    await ctx.prisma.issuingCompany.delete({ where: { id: added.body.id } });
  });
});
