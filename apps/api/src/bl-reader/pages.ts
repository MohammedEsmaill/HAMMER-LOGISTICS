import * as path from 'node:path';
import * as napi from '@napi-rs/canvas';
import { imageCanvas } from '../storage/compress';

/** One word on a page, its box as a fraction of the page (0..1, from the top-left). */
export interface Word {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** 0..100; a PDF's own text is 100 */
  conf: number;
}

export interface Page {
  index: number;
  words: Word[];
  /** how it was read: the PDF's own text, or OCR on its picture */
  source: 'text' | 'ocr';
  /** the page as a picture, for the screen beside the form */
  image: Buffer;
  width: number;
  height: number;
}

// pdf.js draws with these on Node; @napi-rs/canvas has them (prebuilt for Windows too)
const g = globalThis as Record<string, unknown>;
g.DOMMatrix ??= napi.DOMMatrix;
g.Path2D ??= napi.Path2D;
g.ImageData ??= napi.ImageData;
// the legacy build runs on Node as CommonJS; the typings are the package's own
const pdfjs =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('pdfjs-dist/legacy/build/pdf.js') as typeof import('pdfjs-dist');

class CanvasFactory {
  create(width: number, height: number) {
    const canvas = napi.createCanvas(Math.max(1, width), Math.max(1, height));
    return { canvas, context: canvas.getContext('2d') };
  }
  reset(c: { canvas: napi.Canvas }, width: number, height: number) {
    c.canvas.width = width;
    c.canvas.height = height;
  }
  destroy(c: { canvas: napi.Canvas }) {
    c.canvas.width = 0;
    c.canvas.height = 0;
  }
}

const DPI = 200;
const MAX_PAGES = 8;
/** a photo is shrunk to this long side before OCR: bigger is slower, not better */
const MAX_SIDE = 2400;

type Ocr = (png: Buffer, width: number, height: number) => Promise<Word[]>;

/** A PDF's own text, when it has the bill's data (not only the printed labels). */
const CONTAINER = /\b[A-Z]{3}U\s?\d{6}\s?-?\s?\d\b/;
const ACID = /\b\d{19}\b/;
const carriesData = (words: Word[]) => {
  const text = words.map((w) => w.text).join(' ');
  return CONTAINER.test(text) || ACID.test(text.replace(/(\d)\s(?=\d)/g, '$1'));
};

/**
 * The bill as pages of words with their places. A PDF whose own text carries the data is
 * read as it is (exact); a scanned one, or a photo, goes through OCR.
 */
export async function readDocument(
  buffer: Buffer,
  mime: string,
  ocr: Ocr,
): Promise<Page[]> {
  if (mime === 'application/pdf') return readPdf(buffer, ocr);
  // read safely (a broken photo is an error, not a crash)
  const img = imageCanvas(buffer);
  const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const canvas = napi.createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const png = await canvas.encode('png');
  return [
    {
      index: 0,
      words: await ocr(png, w, h),
      source: 'ocr',
      image: png,
      width: w,
      height: h,
    },
  ];
}

async function readPdf(buffer: Buffer, ocr: Ocr): Promise<Page[]> {
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    // pdf.js would reach for the `canvas` package; ours draws instead
    canvasFactory: new CanvasFactory(),
    isEvalSupported: false,
    disableFontFace: true,
    verbosity: 0,
    standardFontDataUrl: path.join(
      path.dirname(require.resolve('pdfjs-dist/package.json')),
      'standard_fonts/',
    ),
  }).promise;
  try {
    const count = Math.min(doc.numPages, MAX_PAGES);
    const rendered: {
      image: Buffer;
      width: number;
      height: number;
      text: Word[];
    }[] = [];
    for (let i = 1; i <= count; i++) {
      const page = await doc.getPage(i);
      const vp = page.getViewport({ scale: DPI / 72 });
      const factory = new CanvasFactory();
      const c = factory.create(Math.ceil(vp.width), Math.ceil(vp.height));
      c.context.fillStyle = '#fff';
      c.context.fillRect(0, 0, vp.width, vp.height);
      await page.render({
        canvasContext: c.context as unknown as CanvasRenderingContext2D,
        viewport: vp,
        canvasFactory: factory,
      } as Parameters<typeof page.render>[0]).promise;
      const base = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      rendered.push({
        image: await c.canvas.encode('png'),
        width: c.canvas.width,
        height: c.canvas.height,
        text: textWords(content.items, base.width, base.height),
      });
      page.cleanup();
    }
    // one way for the whole bill: its own text when that has the data, else OCR
    const useText = rendered.some((r) => carriesData(r.text));
    const pages: Page[] = [];
    for (const [index, r] of rendered.entries()) {
      pages.push({
        index,
        words: useText ? r.text : await ocr(r.image, r.width, r.height),
        source: useText ? 'text' : 'ocr',
        image: r.image,
        width: r.width,
        height: r.height,
      });
    }
    return pages;
  } finally {
    await doc.destroy();
  }
}

/** pdf.js text runs split into words, each placed by its share of the run's width. */
function textWords(items: unknown[], pw: number, ph: number): Word[] {
  const out: Word[] = [];
  for (const it of items as {
    str?: string;
    transform?: number[];
    width?: number;
    height?: number;
  }[]) {
    if (!it.str || !it.transform || !it.str.trim()) continue;
    const [a, b, , d, e, f] = it.transform;
    const size = Math.hypot(b, d) || Math.abs(a) || 8;
    const height = it.height || size;
    const width = it.width ?? size * it.str.length * 0.5;
    const top = ph - f - height;
    const per = width / Math.max(1, it.str.length);
    let pos = 0;
    for (const part of it.str.split(/(\s+)/)) {
      if (part.trim()) {
        out.push({
          text: part,
          x0: (e + pos * per) / pw,
          y0: top / ph,
          x1: (e + (pos + part.length) * per) / pw,
          y1: (top + height) / ph,
          conf: 100,
        });
      }
      pos += part.length;
    }
  }
  return out;
}
