import { TestContext } from './helpers';
import { isValidContainerNumber } from '../src/shipments/container-number';

const QUOTE = {
  quoteFinalBase: 7000,
  quoteTemporaryBase: 6500,
  quoteImportExtraContainer: 1000,
  quoteExportBase: 5000,
  quoteExportExtraContainer: 800,
};

export const CLEARER_PRICES = {
  importFinalBase: 3000,
  importTemporaryBase: 2600,
  importExtraContainer: 700,
  exportBase: 2000,
  exportExtraContainer: 500,
};

export interface ShipmentFixtures {
  tokens: { scan: string; opsA: string; opsB: string; nafeza: string };
  employees: { opsA: number; opsB: number; scan: number };
  ids: Record<
    | 'clientA'
    | 'factoryA'
    | 'clientB'
    | 'factoryB'
    | 'clearer'
    | 'china'
    | 'alexandria'
    | 'sokhna'
    | 'shanghai'
    | 'msc'
    | 'alexYard'
    | 'sokhnaYard'
    | 'authority',
    number
  >;
  /** A valid sea import for client A with a fresh ACID and MB/L; override any field. */
  seaImport: (extra?: object) => Record<string, unknown>;
}

/** A valid container number (ISO 6346) of its own for each fixture shipment. */
function containerFor(prefix: string, serial: number): string {
  const digits =
    `${parseInt(prefix, 36) % 1000}`.padStart(3, '0') +
    `${serial % 1000}`.padStart(3, '0');
  for (let check = 0; check < 10; check++) {
    const no = `MKLU${digits}${check}`;
    if (isValidContainerNumber(no)) return no;
  }
  // a check digit of 10 (written 0) has no other spelling
  return `MKLU${digits}0`;
}

/**
 * Users, clients, a clearer and lookup ids for shipment tests. `prefix` (one or two
 * digits; with two, pass `referenceNumber` to seaImport) keeps employee codes, national ids, tax numbers and ACIDs apart between test files.
 */
export async function shipmentFixtures(
  ctx: TestContext,
  prefix: string,
  /** The employee codes' start, when the prefix's x01–x04 are taken by another file. */
  codeBase = prefix,
): Promise<ShipmentFixtures> {
  const { prisma } = ctx;
  const scan = await ctx.userWithRole(`${codeBase}01`, 'SCAN');
  const opsA = await ctx.userWithRole(
    `${codeBase}02`,
    'OPERATION',
    'OPERATION',
  );
  const opsB = await ctx.userWithRole(
    `${codeBase}03`,
    'OPERATION',
    'OPERATION',
  );
  const nafeza = await ctx.userWithRole(`${codeBase}04`, 'NAFEZA', 'NAFEZA');

  const client = async (suffix: string, opsId: number) => {
    const res = await ctx
      .api(ctx.ceoToken)
      .post('/api/clients', {
        name: `Fixture client ${prefix}${suffix}`,
        mobile: '01012345678',
        email: 'c@c.com',
        // the scan desk registers the fixtures' shipments (like WAY OUT)
        scanRegisters: true,
        importOperationEmployeeId: opsId,
        factories: [
          {
            ...QUOTE,
            name: `Factory ${prefix}${suffix}`,
            taxNumber: `8${prefix}${'0'.repeat(7 - prefix.length)}${suffix}`,
            commercialRegister: '1',
            address: 'Alex',
          },
        ],
      })
      .expect(201);
    return res.body as { id: number; factories: { id: number }[] };
  };
  const a = await client('1', opsA.employeeId);
  const b = await client('2', opsB.employeeId);

  const clearer = await ctx
    .api(ctx.ceoToken)
    .post('/api/clearers', {
      fullName: `Fixture clearer ${prefix}`,
      phone: `0126${prefix.padStart(7, '0')}`,
      nationalId: `260101000${prefix}0001`.slice(0, 14),
      ...CLEARER_PRICES,
    })
    .expect(201);

  const portByCode = (code: string) =>
    prisma.port.findFirstOrThrow({ where: { code } }).then((p) => p.id);
  const alexandria = await portByCode('EGALY');
  const sokhna = await portByCode('EGSOK');
  const yardIn = (portId: number) =>
    prisma.storageYard
      .findFirstOrThrow({ where: { portId } })
      .then((y) => y.id);

  const ids: ShipmentFixtures['ids'] = {
    clientA: a.id,
    factoryA: a.factories[0].id,
    clientB: b.id,
    factoryB: b.factories[0].id,
    clearer: clearer.body.id,
    china: (await prisma.country.findUniqueOrThrow({ where: { code: 'CN' } }))
      .id,
    alexandria,
    sokhna,
    shanghai: await portByCode('CNSHA'),
    msc: (await prisma.carrier.findFirstOrThrow({ where: { name: 'MSC' } })).id,
    alexYard: await yardIn(alexandria),
    sokhnaYard: await yardIn(sokhna),
    authority: (await prisma.inspectionAuthority.findFirstOrThrow()).id,
  };

  let serial = 0;
  const seaImport = (extra: object = {}) => {
    serial++;
    return {
      direction: 'IMPORT',
      mode: 'SEA',
      clientId: ids.clientA,
      factoryId: ids.factoryA,
      clearerId: ids.clearer,
      foreignPartyName: 'Supplier',
      countryId: ids.china,
      consignee: 'KNC',
      commodity: 'FABRIC',
      customsRegime: 'FINAL',
      packagesCount: 10,
      carrierId: ids.msc,
      loadingPortId: ids.shanghai,
      dischargePortId: ids.alexandria,
      referenceNumber: `${prefix}${String(serial).padStart(18, '0')}`,
      mblNumber: `FX${prefix}MBL${serial}`,
      voyageNo: 'V1',
      bookingNo: 'B1',
      loadType: 'FCL',
      // a container of its own: the same one within 60 days is asked about
      containers: [
        {
          containerNo: containerFor(prefix, serial),
          type: 'HQ40',
          weight: 1000,
        },
      ],
      ...extra,
    };
  };

  return {
    tokens: {
      scan: scan.token,
      opsA: opsA.token,
      opsB: opsB.token,
      nafeza: nafeza.token,
    },
    employees: {
      opsA: opsA.employeeId,
      opsB: opsB.employeeId,
      scan: scan.employeeId,
    },
    ids,
    seaImport,
  };
}
