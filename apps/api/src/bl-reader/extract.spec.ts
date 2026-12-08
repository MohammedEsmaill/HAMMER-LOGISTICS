import { extract, parseNumber, type BlTemplate } from './extract';
import type { Word } from './pages';

/** A made-up bill: words placed as on a printed page (shares of the page, top-left). */
function page(rows: [string, number, number][]): Word[] {
  const words: Word[] = [];
  for (const [text, x, y] of rows) {
    let at = x;
    for (const part of text.split(' ')) {
      words.push({
        text: part,
        x0: at,
        y0: y,
        x1: at + part.length * 0.008,
        y1: y + 0.01,
        conf: 90,
      });
      at += part.length * 0.008 + 0.006;
    }
  }
  return words;
}

const BILL = page([
  ['OCEAN TEST LINES', 0.05, 0.02],
  ['SHIPPER', 0.05, 0.06],
  ['BILL OF LADING NO.', 0.6, 0.06],
  ['ACME TEXTILE CO.,LTD', 0.05, 0.075],
  ['OTLU12345678', 0.6, 0.075],
  ['12 SOME ROAD, NINGBO', 0.05, 0.088],
  ['CONSIGNEE', 0.05, 0.13],
  ['TO ORDER', 0.05, 0.145],
  ['NOTIFY PARTY', 0.05, 0.2],
  ['NILE GARMENTS SAE', 0.05, 0.215],
  ['TAX ID: 123-456-789', 0.05, 0.228],
  ['OCEAN VESSEL', 0.05, 0.3],
  ['PORT OF LOADING', 0.35, 0.3],
  ['GREEN STAR 049W', 0.05, 0.315],
  ['NINGBO, CHINA', 0.35, 0.315],
  ['PORT OF DISCHARGE', 0.05, 0.34],
  ['ALEXANDRIA, EGYPT', 0.05, 0.355],
  ['TSTU 123456-8 / SEAL KX12345 40HC 343 BALES 19,810.000 KGS', 0.05, 0.42],
  ['SAID TO CONTAIN', 0.3, 0.44],
  ['POLYESTER FABRICS', 0.3, 0.455],
  ['ACID NO. 1234567890123456789', 0.3, 0.47],
]);

const TEMPLATES: BlTemplate[] = [
  {
    carrier: 'OCEAN TEST',
    detect: ['OCEAN TEST LINES'],
    fields: { mblNumber: { pattern: '^OTLU\\d{8}$' } },
  },
];

describe('B/L extraction', () => {
  const r = extract([BILL], TEMPLATES, false);
  const v = (k: keyof typeof r.fields) => r.fields[k]?.value;

  it('knows the carrier by its words, and reads its B/L number by its shape', () => {
    expect(r.carrier).toBe('OCEAN TEST');
    expect(v('mblNumber')).toBe('OTLU12345678');
  });

  it('reads the values under their labels, each in its own column', () => {
    expect(v('shipper')).toBe('ACME TEXTILE CO.,LTD');
    expect(v('vesselName')).toBe('GREEN STAR');
    expect(v('voyageNo')).toBe('049W');
    expect(v('loadingPort')).toBe('NINGBO');
    expect(v('dischargePort')).toBe('ALEXANDRIA');
  });

  it('consigned «to order»: the importer is the party to tell, his tax number for the factory', () => {
    expect(v('consignee')).toBe('NILE GARMENTS SAE');
    expect(v('taxNumber')).toBe('123456789');
  });

  it('finds the containers by their check digit, with seal, size and weight', () => {
    expect(r.containers).toEqual([
      expect.objectContaining({
        containerNo: 'TSTU1234568',
        seal: 'KX12345',
        type: 'HQ40',
        weight: 19810,
        repaired: false,
      }),
    ]);
    expect(v('referenceNumber')).toBe('1234567890123456789');
    expect(v('packagesCount')).toBe('343');
    expect(r.packagesUnit).toBe('BALES');
    expect(v('totalWeight')).toBe('19810');
    expect(v('commodity')).toBe('POLYESTER FABRICS');
  });

  it('a stray mark in a container number is left out when the check digit tells it', () => {
    const scan = extract(
      [page([['TSTUS1234568 40 DRY', 0.05, 0.4]])],
      [],
      false,
    );
    expect(scan.containers.map((c) => [c.containerNo, c.repaired])).toEqual([
      ['TSTU1234568', true],
    ]);
  });

  it('several containers: the packages are the sum of each one’s, not one line’s count', () => {
    const got = extract(
      [
        page([
          ['TSTU1234568 1 x 40HC 1120 BAGS 28056.000 KGS', 0.02, 0.34],
          ['SEAL K0012345', 0.02, 0.36],
          ['CAAU5315530 1 x 40HC 1120 BAGS 28056.000 KGS', 0.02, 0.38],
          ['SEAL K0012346', 0.02, 0.4],
          ['MSCU1234566 1 x 40HC 1100 BAGS 27500.000 KGS', 0.02, 0.42],
        ]),
      ],
      [],
      true,
    );
    expect(got.containers).toHaveLength(3);
    expect(got.fields.packagesCount?.value).toBe('3340');
    expect(got.packagesUnit).toBe('BAGS');
  });

  it('a weight printed bare under the «GROSS WEIGHT» column is the container’s', () => {
    const got = extract(
      [
        page([
          ['DESCRIPTION OF GOODS', 0.3, 0.3],
          ['GROSS WEIGHT', 0.72, 0.3],
          ['TARE', 0.85, 0.3],
          ['KGS', 0.75, 0.32],
          ['TSTU1234568 1 x 40HC 1120 BAGS', 0.02, 0.34],
          ['28056.000', 0.73, 0.34],
          ['3810', 0.84, 0.34],
        ]),
      ],
      [],
      true,
    );
    expect(got.containers[0]).toMatchObject({
      containerNo: 'TSTU1234568',
      weight: 28056,
    });
  });

  it('a template places a field where the bill prints no label', () => {
    const t: BlTemplate[] = [
      {
        carrier: 'X',
        detect: ['X LINE'],
        fields: { vesselName: { box: [0.6, 0.5, 0.9, 0.52] } },
      },
    ];
    const got = extract(
      [
        page([
          ['X LINE', 0.05, 0.02],
          ['SEA STAR / XY12S01', 0.62, 0.505],
        ]),
      ],
      t,
      true,
    );
    expect(got.fields.vesselName?.value).toBe('SEA STAR');
    expect(got.fields.voyageNo?.value).toBe('XY12S01');
    expect(got.fields.vesselName?.sure).toBe(true);
  });
});

describe('numbers as bills print them', () => {
  it.each([
    ['68,192.85', 68192.85],
    ['15.350,000', 15350],
    ['6286.000', 6286],
    ['22,250', 22250],
    ['19.261,44', 19261.44],
  ])('%s', (raw, n) => expect(parseNumber(raw)).toBe(n));
});
