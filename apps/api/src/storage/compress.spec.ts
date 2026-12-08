import * as napi from '@napi-rs/canvas';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  assertUpload,
  compressFile,
  compressPdf,
  kindOf,
  MAX_UPLOAD_BYTES,
  toPdf,
} from './compress';

/** A photo like a phone's: large, with detail (noise) a JPEG keeps. */
async function photo(width: number, height: number, type: 'png' | 'jpeg') {
  const canvas = napi.createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(width, height);
  // a gradient with grain, as a camera or a scanner gives
  let seed = 7;
  const grain = () =>
    ((seed = (seed * 1103515245 + 12345) % 2147483648) % 24) - 12;
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i += 4) {
      const v = 90 + Math.round((120 * (x + y)) / (width + height)) + grain();
      pixels.data[i] = v;
      pixels.data[i + 1] = v + 10;
      pixels.data[i + 2] = v - 10;
      pixels.data[i + 3] = 255;
    }
  ctx.putImageData(pixels, 0, 0);
  return type === 'png' ? canvas.encode('png') : canvas.encode('jpeg', 98);
}

describe('compressing the uploaded papers', () => {
  it('a PDF with a few bytes before its header is still a PDF', () => {
    const pdf = Buffer.from('%PDF-1.7\n%%EOF\n');
    const got = kindOf(Buffer.concat([Buffer.from('\r\n\xef\xbb\xbf'), pdf]));
    expect(got.kind).toBe('pdf');
    expect(got.data.subarray(0, 5).toString()).toBe('%PDF-');
    expect(() => kindOf(Buffer.from('hello'))).toThrow(
      'يجب أن يكون الملف PDF أو صورة',
    );
  });

  it('refuses a file over the limit, in Arabic with its size', () => {
    expect(() => assertUpload({ size: MAX_UPLOAD_BYTES + 1 })).toThrow(
      /حجم الملف .* والحد الأقصى 50 ميجابايت/,
    );
    expect(() => assertUpload({ size: 0 })).toThrow('اختر ملف PDF أو صورة');
  });

  it('a large photo: no larger than an A4 print needs, as a JPEG, much smaller', async () => {
    const png = await photo(4000, 3000, 'png');
    const small = await compressFile(png);
    expect(small.kind).toBe('jpg');
    expect(small.data.length).toBeLessThan(png.length / 3);
    const image = await napi.loadImage(small.data);
    expect(Math.max(image.width, image.height)).toBe(2339);
  }, 60_000);

  it('a photo becomes a one-page PDF', async () => {
    const pdf = await toPdf(await photo(1200, 1600, 'jpeg'));
    const doc = await PDFDocument.load(pdf);
    expect(doc.getPageCount()).toBe(1);
  });

  it('a scanned PDF: its picture made small, its text kept', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    const image = await doc.embedPng(await photo(3000, 4000, 'png'));
    page.drawImage(image, { x: 0, y: 0, width: 595, height: 842 });
    const font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText('BILL OF LADING 12345', { x: 40, y: 800, size: 12, font });
    const original = Buffer.from(await doc.save());

    const small = await compressPdf(original);
    expect(small.length).toBeLessThan(original.length / 3);
    const back = await PDFDocument.load(small);
    expect(back.getPageCount()).toBe(1);
    expect(small.toString('latin1')).toContain('/DCTDecode');
  }, 60_000);

  it('a PDF with nothing to make smaller, or one that cannot be read, stays as it was', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText('TEXT ONLY', { x: 40, y: 700, size: 12, font });
    const text = Buffer.from(await doc.save());
    expect((await compressPdf(text)).length).toBeLessThanOrEqual(text.length);
    const broken = Buffer.from('%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n');
    expect(await compressPdf(broken)).toBe(broken);
  });
});
