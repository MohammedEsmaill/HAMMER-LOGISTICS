import { BadRequestException } from '@nestjs/common';
import { PDFDocument } from 'pdf-lib';

/** A4 in points, and the margin kept around a photo. */
const A4 = { w: 595.28, h: 841.89 };
const MARGIN = 24;

const isPdf = (b: Buffer) => b.subarray(0, 5).toString('latin1') === '%PDF-';
const isJpeg = (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
const isPng = (b: Buffer) =>
  b
    .subarray(0, 8)
    .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

/**
 * Every paper is kept as a PDF: a PDF as it is, a photo (a phone's JPG or PNG) on an A4
 * page, turned to fit, scaled down to the page. Checked by content, not by extension.
 */
export async function toPdf(buffer: Buffer): Promise<Buffer> {
  if (isPdf(buffer)) return buffer;
  if (!isJpeg(buffer) && !isPng(buffer)) {
    throw new BadRequestException('يجب أن يكون الملف PDF أو صورة (JPG / PNG)');
  }
  const doc = await PDFDocument.create();
  let image;
  try {
    image = isJpeg(buffer)
      ? await doc.embedJpg(buffer)
      : await doc.embedPng(buffer);
  } catch {
    throw new BadRequestException('هذه الصورة غير سليمة، صوّرها مرة أخرى');
  }
  // a wide photo goes on a landscape page
  const landscape = image.width > image.height;
  const page = doc.addPage(landscape ? [A4.h, A4.w] : [A4.w, A4.h]);
  const { width, height } = page.getSize();
  const scale = Math.min(
    (width - 2 * MARGIN) / image.width,
    (height - 2 * MARGIN) / image.height,
    1,
  );
  const w = image.width * scale;
  const h = image.height * scale;
  page.drawImage(image, {
    x: (width - w) / 2,
    y: (height - h) / 2,
    width: w,
    height: h,
  });
  return Buffer.from(await doc.save());
}
