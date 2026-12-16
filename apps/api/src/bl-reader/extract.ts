import { isValidContainerNumber } from '../shipments/container-number';
import type { Word } from './pages';

/** The shipment fields a bill of lading can fill. */
export const FIELD_KEYS = [
  'mblNumber',
  'hblNumber',
  'bookingNo',
  'referenceNumber',
  'vesselName',
  'voyageNo',
  'loadingPort',
  'dischargePort',
  'shipper',
  'consignee',
  'taxNumber',
  'commodity',
  'packagesCount',
  'totalWeight',
  'loadType',
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

export type Box = [number, number, number, number];

export interface Found {
  value: string;
  page: number;
  box: Box;
  /** sure (a check passed, or read from the PDF's own text) or to be checked by eye */
  sure: boolean;
  /** how sure the OCR was of its words (0..100; a PDF's own text is 100) */
  conf: number;
}

export interface FoundContainer {
  containerNo: string;
  /** read with a stray letter left out (TSTUS1234568 → TSTU1234568): to be checked by eye */
  repaired: boolean;
  type: string | null;
  seal: string | null;
  weight: number | null;
  /** the packages in it, as its own line says («1120 BAGS», «20 Pallets») */
  packages: { n: number; unit: string } | null;
  page: number;
  box: Box;
}

/** How one field is read on a carrier's bill: the printed label, then where the value sits. */
export interface FieldRule {
  labels?: string[];
  /** the value: under the label (default) or after it on the same line */
  dir?: 'below' | 'right';
  /** the area searched, as a share of the page: width, height, and a shift from the label */
  w?: number;
  h?: number;
  dx?: number;
  dy?: number;
  /** a pattern the value must match (the B/L number of a carrier: MEDU…, ONEY…) */
  pattern?: string;
  /** a fixed place on the page, when the bill prints no label for it */
  box?: Box;
  page?: number;
}

export interface BlTemplate {
  carrier: string;
  /** words printed on every bill of this carrier, to know it */
  detect: string[];
  fields?: Partial<Record<FieldKey, FieldRule>>;
}

export interface Extraction {
  carrier: string | null;
  fields: Partial<Record<FieldKey, Found>>;
  containers: FoundContainer[];
  packagesUnit: string | null;
}

interface Line {
  page: number;
  words: Word[];
  text: string;
  box: Box;
}

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

const union = (ws: Word[]): Box => [
  Math.min(...ws.map((w) => w.x0)),
  Math.min(...ws.map((w) => w.y0)),
  Math.max(...ws.map((w) => w.x1)),
  Math.max(...ws.map((w) => w.y1)),
];

/** Words in reading order, grouped into lines by their height on the page. */
export function toLines(pages: Word[][]): Line[] {
  const out: Line[] = [];
  pages.forEach((words, page) => {
    const sorted = [...words].sort(
      (a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2,
    );
    const lines: Word[][] = [];
    for (const w of sorted) {
      const mid = (w.y0 + w.y1) / 2;
      const h = w.y1 - w.y0;
      const line = lines.find((l) => {
        const lm = l.reduce((s, x) => s + (x.y0 + x.y1) / 2, 0) / l.length;
        return Math.abs(lm - mid) < Math.max(0.0035, h * 0.45);
      });
      if (line) line.push(w);
      else lines.push([w]);
    }
    for (const l of lines) {
      l.sort((a, b) => a.x0 - b.x0);
      out.push({
        page,
        words: l,
        text: l.map((w) => w.text).join(' '),
        box: union(l),
      });
    }
  });
  return out.sort((a, b) => a.page - b.page || a.box[1] - b.box[1]);
}

const close = (a: string, b: string) => {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1)
    return false;
  // one letter misread or missing (OCR)
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
};

/** Where a printed label is: its words, matched loosely (OCR drops a letter, joins words). */
function findLabels(lines: Line[], labels: string[]) {
  const hits: { line: Line; box: Box; start: number; end: number }[] = [];
  for (const label of labels) {
    const want = label.split(/\s+/).map(norm).filter(Boolean);
    const joined = want.join('');
    for (const line of lines) {
      const tokens = line.words.map((w) => norm(w.text));
      for (let i = 0; i < tokens.length; i++) {
        // the label's words one by one, or run together in one or two words
        let k = 0;
        let j = i;
        while (
          k < want.length &&
          j < tokens.length &&
          close(tokens[j], want[k])
        ) {
          k++;
          j++;
        }
        let end = j;
        if (k < want.length) {
          let acc = '';
          end = i;
          while (end < tokens.length && acc.length < joined.length)
            acc += tokens[end++];
          if (!close(acc, joined) && !acc.startsWith(joined)) continue;
        }
        hits.push({
          line,
          box: union(line.words.slice(i, end)),
          start: i,
          end,
        });
        break;
      }
    }
    if (hits.length) break;
  }
  return hits;
}

/** The words of an area of a page, as lines of text. */
function area(lines: Line[], page: number, [x0, y0, x1, y1]: Box, skip?: Box) {
  const out: { text: string; words: Word[] }[] = [];
  for (const line of lines) {
    if (line.page !== page) continue;
    const ws = line.words.filter((w) => {
      const cx = (w.x0 + w.x1) / 2;
      const cy = (w.y0 + w.y1) / 2;
      if (
        skip &&
        cx >= skip[0] &&
        cx <= skip[2] &&
        cy >= skip[1] &&
        cy <= skip[3]
      )
        return false;
      return cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1;
    });
    if (!ws.length) continue;
    // a value runs on past the column's edge («SEA STAR EXPRESS»): the words touching it join
    let last = line.words.indexOf(ws[ws.length - 1]);
    while (
      last + 1 < line.words.length &&
      line.words[last + 1].x0 - line.words[last].x1 < 0.012 &&
      !ws.includes(line.words[last + 1])
    )
      ws.push(line.words[++last]);
    out.push({ text: ws.map((w) => w.text).join(' '), words: ws });
  }
  return out;
}

const DEFAULTS: Record<
  Exclude<
    FieldKey,
    | 'referenceNumber'
    | 'taxNumber'
    | 'packagesCount'
    | 'totalWeight'
    | 'loadType'
  >,
  FieldRule
> = {
  mblNumber: {
    labels: [
      'BILL OF LADING NO',
      'B/L NO',
      'B/L NUMBER',
      'BL NO',
      'SEA WAYBILL NO',
      'WAYBILL NUMBER',
      'WAYBILL NO',
      'BILL OF LADING NUMBER',
      'B/L N',
      'BIL NO',
    ],
    dir: 'below',
    w: 0.3,
    h: 0.04,
  },
  hblNumber: {
    labels: ['HOUSE B/L', 'HB/L NO', 'HBL NO'],
    dir: 'below',
    w: 0.3,
    h: 0.04,
  },
  bookingNo: {
    labels: ['BOOKING NO', 'BOOKING NUMBER', 'BKG NO', 'BOOKING REF'],
    dir: 'below',
    w: 0.25,
    h: 0.04,
  },
  vesselName: {
    labels: [
      'OCEAN VESSEL',
      'VESSEL AND VOYAGE',
      'VESSEL / VOYAGE',
      'VESSEL/VOYAGE',
      'NAME OF VESSEL',
      'VESSEL',
      'VSL/VOY',
    ],
    dir: 'below',
    w: 0.32,
    h: 0.035,
  },
  voyageNo: {
    labels: ['VOYAGE NO', 'VOYAGE NUMBER', 'VOY NO', 'VOYAGE'],
    dir: 'below',
    w: 0.15,
    h: 0.035,
  },
  loadingPort: {
    labels: ['PORT OF LOADING', 'LOADING PORT', 'POL'],
    dir: 'below',
    w: 0.3,
    h: 0.035,
  },
  dischargePort: {
    labels: ['PORT OF DISCHARGE', 'DISCHARGE PORT', 'POD'],
    dir: 'below',
    w: 0.3,
    h: 0.035,
  },
  shipper: {
    labels: ['SHIPPER/EXPORTER', 'SHIPPER', 'CONSIGNOR', 'EXPORTER'],
    dir: 'below',
    w: 0.45,
    h: 0.07,
  },
  consignee: { labels: ['CONSIGNEE'], dir: 'below', w: 0.45, h: 0.07 },
  commodity: {
    labels: [
      'DESCRIPTION OF GOODS',
      'DESCRIPTION OF PACKAGES AND GOODS',
      'KIND OF PACKAGES',
    ],
    dir: 'below',
    w: 0.45,
    h: 0.2,
  },
};

/** Words of the printed labels and the bill's small print, never a value. */
const LABEL_WORDS = new Set(
  `PORT OF LOADING DISCHARGE PLACE RECEIPT DELIVERY FINAL DESTINATION OCEAN VESSEL VOYAGE VOY NO NUMBER
  FLAG PRE CARRIAGE BY SEE CLAUSE NOTIFY PARTY CONSIGNEE SHIPPER EXPORTER CONSIGNOR BOOKING BILL LADING BL
  REFERENCES REFERENCE EXPORT FORWARDING AGENT AGENTS TRANSSHIPMENT ADDRESS FULL NAME COMPLETE AND PHONE FAX INSERT
  MARKS NUMBERS CONTAINER CONTAINERS SEAL DESCRIPTION GOODS PACKAGES GROSS WEIGHT MEASUREMENT KIND NET TYPE MOVEMENT
  FREIGHT CHARGES PAYABLE AT COUNTRY ORIGIN APPLICABLE ONLY WHEN USED AS MULTIMODAL THROUGH TRANSPORT DOCUMENT
  IF FOR THE OR TO A AN IN ON BE IS WAYBILL SEA FMC PAGE NEGOTIABLE UNLESS ORDER CONSIGNED NON CARRIER CARRIERS
  INTENDED PARTICULARS FURNISHED DECLARED SHIPPERS QUANTITY DATE ISSUE CODE SERVICE CONTRACT VALUE`.split(
    /\s+/,
  ),
);
const labelish = (t: string) => LABEL_WORDS.has(norm(t));
/** A row of labels or small print: mostly label words, or an instruction in brackets. */
function isLabelRow(text: string) {
  const tokens = text.split(/\s+/).map(norm).filter(Boolean);
  if (!tokens.length) return true;
  const share = tokens.filter((t) => LABEL_WORDS.has(t)).length / tokens.length;
  return (
    share >= 0.6 ||
    /\((?:SEE|AS|IF|WHEN|NOT|COMPLETE|INSERT|FOR|NEGOTIABLE)\b/i.test(text) ||
    /\b(CLAUSE|HEREIN|HEREOF|THEREOF|CARRIER'?S? AGENT)\b/i.test(text)
  );
}

const NOT_A_NUMBER =
  /^(NO|NUMBER|BOOKING|BILL|LADING|PAGE|ORIGINAL|COPY|DRAFT|FREIGHT)$/;

/** The fields known by their shape, not their words: read from a template's box by it. */
const SHAPED: Partial<Record<FieldKey, (text: string) => string | null>> = {
  totalWeight: (t) => {
    const m = /\d[\d.,]*\d|\d/.exec(t);
    const n = m ? parseNumber(m[0]) : NaN;
    return n > 0 ? String(n) : null;
  },
  packagesCount: (t) => /\d[\d,]*/.exec(t)?.[0].replace(/,/g, '') ?? null,
  taxNumber: (t) =>
    /\d{3}[- ]?\d{3}[- ]?\d{3}/.exec(t)?.[0].replace(/\D/g, '') ?? null,
  referenceNumber: (t) => /\d{19}/.exec(t.replace(/[\s-]/g, ''))?.[0] ?? null,
  loadType: (t) =>
    /\bLCL\b/i.test(t) ? 'LCL' : /\bFCL\b/i.test(t) ? 'FCL' : null,
};

/** The value of a field from the lines read in its area. */
function clean(
  key: FieldKey,
  given: { text: string; words: Word[] }[],
  pattern?: RegExp,
) {
  const shaped = SHAPED[key];
  if (shaped) {
    const text = given.map((r) => r.text).join(' ');
    const value = shaped(text.toUpperCase());
    return value
      ? { value, words: given.flatMap((r) => r.words), voyage: null }
      : null;
  }
  const rows = given
    .map((r) => {
      // the labels' words dropped from a row; a row of only labels dropped whole
      const words = r.words.filter(
        (w) =>
          !(
            key === 'mblNumber' ||
            key === 'bookingNo' ||
            key === 'hblNumber' ||
            key === 'voyageNo'
          ) || !labelish(w.text),
      );
      return { text: words.map((w) => w.text).join(' '), words };
    })
    .filter((r) => r.words.length && !isLabelRow(r.text));
  const all = rows.flatMap((r) => r.words);
  if (['mblNumber', 'hblNumber', 'bookingNo'].includes(key)) {
    // a number split in two by the print («ABCD260 425»): its parts joined
    const tokens = all.map((x, i) => {
      const t = x.text
        .replace(/[^A-Z0-9.-]/gi, '')
        .replace(/^[.-]+|[.-]+$/g, '')
        .toUpperCase();
      const nx = all[i + 1];
      const joined =
        nx &&
        /^\d{2,4}$/.test(nx.text) &&
        nx.x0 - x.x1 < 0.012 &&
        Math.abs(nx.y0 - x.y0) < 0.006
          ? t + nx.text
          : t;
      return { t: joined, ws: joined === t ? [x] : [x, nx] };
    });
    const hit = tokens.find(({ t }) => {
      const fixed =
        t.slice(0, 4).replace(/[0-9]/g, (d) => LETTERS[d] ?? d) + t.slice(4);
      if (pattern) return pattern.test(t) || pattern.test(fixed);
      return (
        t.length >= 6 &&
        t.length <= 24 &&
        /\d/.test(t) &&
        /[A-Z]|^\d{8,}$/.test(t) &&
        !NOT_A_NUMBER.test(t) &&
        !/^[A-Z]{4}\d{7}$/.test(t)
      );
    });
    if (!hit) return null;
    const fixed =
      hit.t.slice(0, 4).replace(/[0-9]/g, (d) => LETTERS[d] ?? d) +
      hit.t.slice(4);
    return {
      value:
        pattern && !pattern.test(hit.t) && pattern.test(fixed) ? fixed : hit.t,
      words: hit.ws,
    };
  }
  if (key === 'voyageNo') {
    const w = all.find(
      (x) =>
        /^[A-Z0-9]{2,8}$/i.test(x.text.replace(/[^A-Z0-9]/gi, '')) &&
        /\d/.test(x.text),
    );
    return w
      ? { value: w.text.replace(/[^A-Z0-9]/gi, '').toUpperCase(), words: [w] }
      : null;
  }
  const first = rows.find((r) => /[A-Z]{2}/i.test(r.text));
  if (!first) return null;
  if (key === 'loadingPort' || key === 'dischargePort') {
    let value = first.text
      .split(/[,(/]/)[0]
      .replace(/[^A-Za-z .-]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    // the same name twice (the port and the place of delivery run together)
    const half = value.split(' ');
    for (let n = 1; n <= half.length / 2; n++)
      if (half.slice(0, n).join(' ') === half.slice(n, 2 * n).join(' '))
        value = half.slice(0, n).join(' ');
    value = value.replace(/[-\s]+$/, '');
    return value.length >= 3
      ? { value: value.toUpperCase(), words: first.words }
      : null;
  }
  if (key === 'vesselName') {
    // «SEA STAR-012W1AB», «A /0XY12E1AB»: a dash or slash also ends the name
    const words = first.words
      .flatMap((w) =>
        w.text
          .split(/[-/]+/)
          .filter(Boolean)
          .map((t) => ({ ...w, text: t })),
      )
      .filter((w) => /[A-Z]/i.test(w.text) || /\d/.test(w.text));
    const name: Word[] = [];
    let voyage: Word | null = null;
    for (const w of words) {
      const t = w.text.replace(/[^A-Z0-9-]/gi, '');
      if (!t) continue;
      if (/\d/.test(t)) {
        // «SEA STAR 0012W», «SEA STAR / XY12S01»: the first token with a digit is the voyage
        if (name.length) voyage = w;
        if (name.length) break;
        continue;
      }
      if (/^(M\/?V|V|VOY|VSL)$/i.test(t)) continue;
      name.push(w);
    }
    if (!name.length) return null;
    const value = name
      .map((w) => w.text.replace(/[^A-Z0-9&'.-]/gi, ''))
      .join(' ')
      .toUpperCase()
      .trim();
    return {
      value: voyage
        ? `${value} ${voyage.text.replace(/[^A-Z0-9]/gi, '').toUpperCase()}`
        : value,
      words: voyage ? [...name, voyage] : name,
    };
  }
  if (key === 'shipper' || key === 'consignee') {
    // the name: its first line, and the next when the name runs on (… FOR GARMENTS / AND TEXTILES)
    const named = rows
      .map((r) => {
        // «(NON-NEGOTIABLE ACME FOR …»: a broken bracket of the label before the name
        if (/^\(?[A-Z-]*NEGOTIABLE\)?\s+/i.test(r.text)) {
          const rest = r.words.slice(1);
          r = { text: rest.map((w) => w.text).join(' '), words: rest };
        }
        const to = /^\s*TO\s+(?:THE\s+)?ORDER\s+OF\s+(.+)$/i.exec(r.text);
        if (!to) return r;
        const words = r.words.slice(r.words.length - to[1].split(/\s+/).length);
        return { text: to[1], words };
      })
      .filter(
        (r) =>
          /[A-Z]{3}/i.test(r.text) &&
          !/\b(LOAD|STOW|COUNT|ON BOARD|ACCOUNT|REFERENCE|WAYBIL|TO ORDER|SAME AS|NOTIFY|CONTACT|TEL|FAX|E-?MAIL|PHONE)\b/i.test(
            r.text,
          ) &&
          !/^\W*(ADDRESS|OR|AND|I)\W*$/i.test(r.text),
      );
    if (!named.length) return null;
    let value = named[0].text;
    let words = named[0].words;
    const next = named[1];
    if (
      next &&
      !/\d/.test(next.text) &&
      (/(\bFOR|\bAND|&|\bOF|-|,)$/i.test(value.trim()) ||
        !/(LTD|LIMITED|CO\b|CORP|S\.?A\.?E?|LLC|GMBH|A\.?S\b|SRL|INC|B\.?V)\.?$/i.test(
          value.trim(),
        )) &&
      next.text.length < 40
    ) {
      value = `${value} ${next.text}`;
      words = [...words, ...next.words];
    }
    return {
      value: value
        .replace(/\s+/g, ' ')
        .trim()
        .toUpperCase()
        .replace(/^[^A-Z0-9(]+/, '')
        .replace(/[\s.,;:*-]+$/, ''),
      words,
    };
  }
  // the goods: the first line that is words, not a count or a container
  const goods = rows.find(
    (r) =>
      /[A-Z]{4}/i.test(r.text) &&
      !isLabelRow(r.text) &&
      !/\b(FIELD|GROSS|WEIGHT|MEASUREMENT|SUBJECT|CARRIAGE|SHIPPED ON BOARD|SAI[DT] TO WEIGHT|TOTAL|VALUE|FREIGHT|PKGS)\b/i.test(
        r.text,
      ) &&
      !/\b[A-Z]{4}\s?\d{6,7}\b/.test(r.text) &&
      !/^\s*\d[\d,.]*\s*(PACKAGES?|PKGS?|CARTONS?|ROLLS?|PALLETS?|BAGS?|BALES?)\b/i.test(
        r.text,
      ) &&
      !/SAID TO CONTAIN|SHIPPER'?S? LOAD|STC/i.test(r.text),
  );
  return goods
    ? {
        value: goods.text.replace(/\s+/g, ' ').trim().toUpperCase(),
        words: goods.words,
      }
    : null;
}

const LETTERS: Record<string, string> = {
  '0': 'O',
  '1': 'I',
  '5': 'S',
  '8': 'B',
  '2': 'Z',
  '6': 'G',
};
const DIGITS: Record<string, string> = {
  O: '0',
  I: '1',
  L: '1',
  S: '5',
  B: '8',
  Z: '2',
  G: '6',
  D: '0',
  Q: '0',
};

/** The container's size on the bill (ISO 22G1 / 45G1, or 20GP / 40'HC …), as the system's types. */
function containerType(text: string): string | null {
  const t = text.toUpperCase();
  const iso = /\b(22|25|42|45|L5)[GRUPTH][0-9]\b/.exec(t);
  if (iso) return iso[1].startsWith('2') ? 'HQ20' : 'HQ40';
  const m =
    /\b(20|40|45)\s*'?\s*(?:FT|FEET)?\s*(?:GP|DV|DC|HC|HQ|ST|STD|SD|RF|RH|OT|FR|DRY|HIGH\s?CUBE|G[0-9]|HCRF|TK)\b/.exec(
      t,
    ) ?? /\b\d\s?X\s?(20|40|45)\s*'?\b/.exec(t);
  if (!m) return null;
  return m[1] === '20' ? 'HQ20' : 'HQ40';
}

/** A field from lines read apart (a part of a scan enlarged): its value, and a voyage beside a vessel. */
export function cleanField(
  key: FieldKey,
  rows: { text: string; words: Word[] }[],
  pattern?: RegExp,
): { value: string; voyage: string | null; conf: number } | null {
  const got = clean(key, rows, pattern);
  if (!got) return null;
  const conf = got.words.length
    ? got.words.reduce((n, w) => n + w.conf, 0) / got.words.length
    : 0;
  if (key !== 'vesselName') return { value: got.value, voyage: null, conf };
  const parts = got.value.split(' ');
  const last = parts[parts.length - 1];
  return parts.length > 1 && /\d/.test(last)
    ? { value: parts.slice(0, -1).join(' '), voyage: last, conf }
    : { value: got.value, voyage: null, conf };
}

/** A number as bills print it: 68,192.85 · 15.350,000 · 6286.000 (the last mark is the decimal one). */
export function parseNumber(raw: string): number {
  let s = raw.replace(/\s/g, '');
  if (s.includes(',') && s.includes('.')) {
    s =
      s.lastIndexOf(',') > s.lastIndexOf('.')
        ? s.replace(/\./g, '').replace(',', '.')
        : s.replace(/,/g, '');
  } else if (s.includes(',')) {
    s =
      /,\d{3}$/.test(s) && !/,\d{3},\d{1,2}$/.test(s)
        ? s.replace(/,/g, '')
        : s.replace(/,(?=\d{1,2}$)/, '.').replace(/,/g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}
const KG =
  /(?<![A-Z0-9-])(\d[\d.,]*(?:\s?[.,]\s?\d+)*)\s*[-:(]?\s*(?:KGS?|KGM|KILOS?)\b/;
/** «KGS 14,168.520»: the unit printed before the figure */
const KG_BEFORE = /\b(?:KGS?|KGM)\s*[:\n ]\s*(\d[\d.,]*\d)\b/;

/**
 * A container's weight printed bare under the «GROSS WEIGHT» column (the unit only in the
 * column's heading): the figure on its line, or the two below it, nearest that column.
 */
function weightUnderHeader(lines: Line[], n: number): number | null {
  const line = lines[n];
  let head: { x: number } | null = null;
  for (let i = n - 1; i >= 0 && lines[i].page === line.page; i--) {
    const ws = lines[i].words;
    const g = ws.findIndex(
      (w, j) =>
        /^GROSS/i.test(w.text) &&
        /^(WEIGHT|WT|WGT|MASS)/i.test(ws[j + 1]?.text ?? ''),
    );
    if (g >= 0) {
      head = { x: (ws[g].x0 + ws[g + 1].x1) / 2 };
      break;
    }
  }
  if (!head) return null;
  const rows = [line, lines[n + 1], lines[n + 2]].filter(
    (l) => l && l.page === line.page,
  );
  let best: { d: number; v: number } | null = null;
  for (const l of rows)
    for (const w of l.words) {
      if (!/^\d[\d.,]*\d$/.test(w.text)) continue;
      const v = parseNumber(w.text);
      const d = Math.abs((w.x0 + w.x1) / 2 - head.x);
      // a container holds from a few hundred kilos to some thirty tonnes
      if (!(v >= 100 && v <= 40000) || d > 0.06) continue;
      if (!best || d < best.d) best = { d, v };
    }
  return best?.v ?? null;
}

/**
 * The packages in one container: the count and kind on its own line, or on the line
 * below when that line is not another container's.
 */
function packagesOn(
  lines: Line[],
  n: number,
  container: RegExp,
): { n: number; unit: string } | null {
  const count = new RegExp(`\\b(\\d[\\d,]*)\\s*(${UNITS})\\b`);
  for (const line of [lines[n], lines[n + 1]]) {
    if (!line || line.page !== lines[n].page) break;
    const text = line.text.toUpperCase();
    if (line !== lines[n] && new RegExp(container.source).test(text)) break;
    const m = count.exec(text);
    if (m) {
      const value = Number(m[1].replace(/,/g, ''));
      if (value > 0 && value < 1_000_000) return { n: value, unit: m[2] };
    }
  }
  return null;
}

/** Containers anywhere on the bill: a number that passes its check digit, with what follows it. */
function findContainers(lines: Line[]): FoundContainer[] {
  const out = new Map<string, FoundContainer>();
  const re =
    /\b([A-Z0-9]{3}[UJZ])\s?-?\s?([0-9A-Z]{6,7})\s?-?\s?([0-9OILSBZGDQ])\b/g;
  for (const [n, line] of lines.entries()) {
    const text = line.text.toUpperCase();
    for (const m of text.matchAll(re)) {
      const prefix = m[1].replace(/[0-9]/g, (d) => LETTERS[d] ?? d);
      const toDigits = (x: string) =>
        x.replace(/[A-Z]/g, (c) => DIGITS[c] ?? c);
      // six digits as read; or seven, one of them a stray mark the check digit tells
      // as read (six digits and the check digit); else one stray mark left out, the check digit telling
      const tries =
        m[2].length === 6
          ? [{ no: prefix + toDigits(m[2] + m[3]), repaired: false }]
          : [
              { no: prefix + toDigits(m[2]), repaired: false },
              // only a stray letter among the digits (TSTUS1234568): an extra digit is a B/L number
              ...[...m[2]]
                .map((c, i) => ({ c, i }))
                .filter(({ c }) => /[A-Z]/.test(c))
                .map(({ i }) => ({
                  no:
                    prefix +
                    toDigits(m[2].slice(0, i) + m[2].slice(i + 1) + m[3]),
                  repaired: true,
                })),
            ];
      const hit = tries.find(
        (t) => /^[A-Z]{4}\d{7}$/.test(t.no) && isValidContainerNumber(t.no),
      );
      if (!hit || out.has(hit.no)) continue;
      const near = [
        line.text,
        lines[n + 1]?.text ?? '',
        lines[n + 2]?.text ?? '',
      ]
        .join(' ')
        .toUpperCase();
      const after = text.slice((m.index ?? 0) + m[0].length);
      // the seal: «SEAL K0012345» / «Seal 1:ABCD0012345» near it, or «/ CN00123AB» after it
      const seal =
        /SEAL\s*(?:NO\.?|NUMBER|#|1)?\s*[:.#]?\s*([A-Z]{0,4}\d{5,10}[A-Z]{0,3})\b/.exec(
          near,
        ) ?? /^\s*\/\s*([A-Z]{0,4}\d{5,10}[A-Z]{0,3})\b/.exec(after);
      const kg = KG.exec(near);
      const weight = kg
        ? parseNumber(kg[1]) || null
        : weightUnderHeader(lines, n);
      out.set(hit.no, {
        containerNo: hit.no,
        repaired: hit.repaired,
        type: containerType(near),
        seal: seal && seal[1] !== hit.no ? seal[1] : null,
        weight,
        packages: packagesOn(lines, n, re),
        page: line.page,
        box: line.box,
      });
    }
  }
  return [...out.values()];
}

const UNITS =
  'PACKAGES?|PKGS?|PCKGS?|CARTONS?|CTNS?|ROLLS?|PALLETS?|PLTS?|BAGS?|BALES?|BOXES|CASES|DRUMS|PCS|PIECES|COILS|BUNDLES?|REELS?|SACKS?|UNITS?|CRATES?';

/**
 * Reads the fields of a bill from its lines: the template's rules where it has them, the
 * usual labels elsewhere, and patterns that hold on any bill (ACID, containers, weights).
 */
export function extract(
  pages: Word[][],
  templates: BlTemplate[],
  fromText: boolean,
  /** the carrier chosen by hand when its bill was not known */
  forced: BlTemplate | null = null,
): Extraction {
  const lines = toLines(pages);
  const firstPage = norm(
    lines
      .filter((l) => l.page === 0)
      .map((l) => l.text)
      .join(' '),
  );
  // the carrier: its words on the first page; the one printed first (the header) wins
  const template =
    forced ??
    templates
      .map((t) => {
        const at = t.detect
          .map((d) => firstPage.indexOf(norm(d)))
          .filter((i) => i >= 0);
        return { t, first: at.length ? Math.min(...at) : -1 };
      })
      .filter((x) => x.first >= 0)
      .sort((a, b) => a.first - b.first)[0]?.t ??
    null;

  const fields: Partial<Record<FieldKey, Found>> = {};
  const put = (
    key: FieldKey,
    value: string | null | undefined,
    words: Word[] | Line[] | null,
    page: number,
    sure = fromText,
  ) => {
    if (!value) return;
    const ws = (words ?? []).flatMap((w) => ('words' in w ? w.words : [w]));
    fields[key] = {
      value,
      page,
      box: ws.length ? union(ws) : [0, 0, 0, 0],
      sure,
      conf: ws.length ? ws.reduce((n, w) => n + w.conf, 0) / ws.length : 0,
    };
  };

  for (const key of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) {
    const rule = { ...DEFAULTS[key], ...(template?.fields?.[key] ?? {}) };
    const pattern = rule.pattern ? new RegExp(rule.pattern) : undefined;
    if (rule.box) {
      const rows = area(lines, rule.page ?? 0, rule.box);
      const got = clean(key, rows, pattern);
      if (got) put(key, got.value, got.words, rule.page ?? 0);
      continue;
    }
    for (const hit of findLabels(lines, rule.labels ?? [])) {
      const [lx0, ly0, lx1, ly1] = hit.box;
      const dx = rule.dx ?? 0;
      const dy = rule.dy ?? 0;
      // the column: halfway to the labels printed before and after it on the same line
      // (labels are often centred over their column, the values start at its edge)
      const next = hit.line.words
        .slice(hit.end)
        .find((w) => w.x0 > lx1 + 0.008 && labelish(w.text));
      const prev = [...hit.line.words.slice(0, hit.start)]
        .reverse()
        .find((w) => w.x1 < lx0 - 0.008 && labelish(w.text));
      const own = DEFAULTS[key].w === rule.w ? undefined : rule.w;
      const left =
        own !== undefined
          ? lx0 - 0.012 + dx
          : prev
            ? (prev.x1 + lx0) / 2
            : Math.max(0, lx0 - 0.1);
      const right =
        own !== undefined
          ? lx0 + dx + own
          : next
            ? (lx1 + next.x0) / 2
            : lx0 + (rule.w ?? 0.3);
      const box: Box =
        rule.dir === 'right'
          ? [
              lx1 + dx,
              ly0 - 0.006 + dy,
              lx1 + dx + (rule.w ?? 0.3),
              ly1 + 0.006 + dy,
            ]
          : [left, ly1 - 0.002 + dy, right, ly1 + dy + (rule.h ?? 0.04)];
      // the rest of the label's line too, for «B/L No.: MEDU…» written on one line
      const sameLine = hit.line.words
        .slice(hit.end)
        .filter((w) => w.x0 >= lx1 - 0.002 && (!next || w.x0 < next.x0));
      const rows = [
        ...(rule.dir === 'right' || !sameLine.length
          ? []
          : [{ text: sameLine.map((w) => w.text).join(' '), words: sameLine }]),
        ...area(lines, hit.line.page, box, hit.box),
      ];
      const got = clean(key, rows, pattern);
      if (got) {
        put(key, got.value, got.words, hit.line.page);
        break;
      }
    }
    // a carrier's B/L number has its own shape (MEDU…, ONEY…): anywhere on the first page
    if (!fields[key] && pattern) {
      for (const line of lines.filter((l) => l.page === 0)) {
        const w = line.words.find((x) => pattern.test(norm(x.text)));
        if (w) {
          put(key, norm(w.text), [w], 0);
          break;
        }
      }
    }
  }

  // consigned «TO ORDER»: the party to tell is the importer
  if (!fields.consignee) {
    for (const hit of findLabels(lines, [
      'NOTIFY PARTY',
      'NOTIFY ADDRESS',
      'NOTIFY',
    ])) {
      const [lx0, , , ly1] = hit.box;
      const got = clean(
        'consignee',
        area(
          lines,
          hit.line.page,
          [Math.max(0, lx0 - 0.05), ly1 - 0.002, lx0 + 0.45, ly1 + 0.07],
          hit.box,
        ),
      );
      if (got) {
        put('consignee', got.value, got.words, hit.line.page);
        break;
      }
    }
  }

  // the vessel's line often carries the voyage too: «SEA STAR 012W»
  const vessel = fields.vesselName;
  if (vessel) {
    const parts = vessel.value.split(' ');
    const last = parts[parts.length - 1];
    if (parts.length > 1 && /\d/.test(last) && /^[A-Z0-9-]{2,12}$/.test(last)) {
      // «SEA STAR 517» with the voyage W012 beside it: the number is the ship's
      if (!fields.voyageNo)
        fields.voyageNo = { ...vessel, value: last.replace(/-/g, '') };
      if (fields.voyageNo.value === last.replace(/-/g, ''))
        vessel.value = parts.slice(0, -1).join(' ');
    }
    vessel.value = vessel.value
      .replace(/\b(V\.?|VOY\.?|M\/?V)$/i, '')
      .replace(/^(M\/?V\.?)\s+/i, '')
      .trim();
  }

  // patterns that hold on any bill
  const byPage = new Map<number, Line[]>();
  for (const l of lines) {
    const list = byPage.get(l.page);
    if (list) list.push(l);
    else byPage.set(l.page, [l]);
  }
  for (const [page, ls] of byPage) {
    const text = ls
      .map((l) => l.text)
      .join('\n')
      .toUpperCase();
    if (!fields.referenceNumber) {
      const acid = /ACID[^0-9\n]{0,60}((?:\d\s?){19})/.exec(
        text.replace(/\n/g, ' '),
      );
      if (acid) {
        const value = acid[1].replace(/\s/g, '');
        const line = ls.find((l) =>
          l.text.replace(/\s/g, '').includes(value.slice(0, 10)),
        );
        put('referenceNumber', value, line ? [line] : null, page, true);
      }
    }
    if (!fields.taxNumber) {
      const tax =
        /(?:TAX\s*(?:ID|NO|NUMBER|CARD|REG)?|IMPORTER\s*ID|T\.?I\.?N|VAT\s*(?:NO)?)[^0-9\n]{0,12}(\d{3}[- ]?\d{3}[- ]?\d{3})\b/.exec(
          // the consignee's: the first after the word CONSIGNEE, else any
          text.slice(Math.max(0, text.indexOf('CONSIGNEE'))),
        );
      if (tax) put('taxNumber', tax[1].replace(/\D/g, ''), null, page, false);
    }
  }

  const containers = findContainers(lines);
  const all = lines
    .map((l) => l.text)
    .join('\n')
    .toUpperCase();

  // the gross weight: the largest weight in kilos (the total is never less than a part)
  const kgs = [
    ...all.matchAll(new RegExp(KG.source, 'g')),
    ...all.matchAll(new RegExp(KG_BEFORE.source, 'g')),
  ]
    .map((m) => parseNumber(m[1]))
    .filter((n) => n > 0 && n < 1_000_000);
  if (kgs.length) put('totalWeight', String(Math.max(...kgs)), null, 0, false);

  // the packages: the count said most often (a total is repeated), else the largest
  const counts = [
    ...all.matchAll(new RegExp(`\\b(\\d[\\d,]*)\\s*(${UNITS})\\b`, 'g')),
  ]
    .map((m) => ({ n: Number(m[1].replace(/,/g, '')), unit: m[2] }))
    .filter((c) => c.n > 0 && c.n < 1_000_000);
  let packagesUnit: string | null = null;
  // several containers, each with its packages: the shipment's are their sum (a count
  // printed on every container's line is one container's, not the whole)
  const each = containers.map((c) => c.packages);
  if (containers.length > 1 && each.every((p) => p)) {
    const sum = each.reduce((t, p) => t + p!.n, 0);
    packagesUnit = each[0]!.unit;
    put('packagesCount', String(sum), null, 0, false);
  } else if (counts.length) {
    const freq = new Map<number, number>();
    for (const c of counts) freq.set(c.n, (freq.get(c.n) ?? 0) + 1);
    const best = [...freq.entries()].sort(
      (a, b) => b[1] - a[1] || b[0] - a[0],
    )[0][0];
    packagesUnit = counts.find((c) => c.n === best)!.unit;
    put('packagesCount', String(best), null, 0, false);
  }

  if (/\bLCL\b/.test(all)) put('loadType', 'LCL', null, 0, false);
  else if (/\bFCL\b/.test(all) || containers.length)
    put('loadType', 'FCL', null, 0, false);

  // a template's box for a field otherwise found by its shape (the weight, the count …)
  for (const [key, rule] of Object.entries(template?.fields ?? {}) as [
    FieldKey,
    FieldRule,
  ][]) {
    if (!SHAPED[key] || !rule?.box) continue;
    const got = clean(key, area(lines, rule.page ?? 0, rule.box));
    if (got) put(key, got.value, got.words, rule.page ?? 0);
  }

  // the goods: after «said to contain» when the bill says it
  const stc = lines.findIndex((l) =>
    /SAID\s+TO\s+CONTAIN|S\.?T\.?C\b/i.test(l.text),
  );
  if (stc >= 0 && !fields.commodity) {
    const after = lines[stc].text
      .replace(/.*?(SAID\s+TO\s+CONTAINS?|S\.?T\.?C\.?)[:\s]*/i, '')
      .trim();
    const row =
      after.length > 3
        ? lines[stc]
        : lines.slice(stc + 1, stc + 4).find((l) => /[A-Z]{4}/i.test(l.text));
    if (row)
      put(
        'commodity',
        (after.length > 3 ? after : row.text)
          .replace(/\s+/g, ' ')
          .trim()
          .toUpperCase(),
        [row],
        row.page,
      );
  }

  // the containers' own weights add up to the gross weight: a total read apart from them that
  // disagrees is a misread one; one container without its weight carries the whole
  const parts = containers.map((c) => c.weight ?? 0);
  if (containers.length && parts.every((w) => w > 0)) {
    const sum = Math.round(parts.reduce((a, b) => a + b, 0) * 1000) / 1000;
    const total = Number(fields.totalWeight?.value);
    if (!total || Math.abs(total - sum) > sum * 0.02)
      put('totalWeight', String(sum), null, 0, false);
  } else if (containers.length === 1 && fields.totalWeight)
    containers[0].weight = Number(fields.totalWeight.value) || null;

  if (fields.commodity) {
    const goods = tidyGoods(fields.commodity.value);
    if (goods) fields.commodity.value = goods;
    else delete fields.commodity;
  }

  return {
    carrier: template?.carrier ?? null,
    fields,
    containers,
    packagesUnit,
  };
}

/**
 * The goods as read, without what sits beside them on the bill (their weight, an HS code, a
 * leading «NAME:»); none when what was read is the bill's small print, not goods.
 */
export function tidyGoods(raw: string): string | null {
  const v = raw
    .replace(/^\s*(?:NAME|GOODS|COMMODITY|DESCRIPTION)\s*:\s*/i, '')
    .replace(/^\s*OF\s+/i, '')
    .replace(/\s*\b(?:HS|HTS|H\.S\.?)\s*CODE\b.*$/i, '')
    .replace(/\s*\d[\d.,]*\s*(?:KGS?|CBM)\b.*$/i, '')
    .replace(/\s+KGS?$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const junk =
    /\b(?:STATED|SAID|STOW|COUNT|LASH|GROSS|WEIGHT|MEASUREMENT|FREE\s+DAYS|ATTACHED|TAX|SHIPPER|CONTAINER)\b|\b[A-Z]{4}\s?\d{6,7}\b|\d'|\|/i;
  if (v.length < 3 || /^\W/.test(v) || junk.test(v)) return null;
  if (new RegExp(`^\\d[\\d,]*\\s*(?:${UNITS})$`, 'i').test(v)) return null;
  return v;
}
