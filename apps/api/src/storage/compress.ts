import { BadRequestException, Logger } from '@nestjs/common';
import * as napi from '@napi-rs/canvas';
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  type PDFObject,
} from 'pdf-lib';
import * as jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import { inflateSync } from 'node:zlib';
import { runCompressJob } from './compress-pool';

/** The largest file taken (before it is compressed). */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const MB = 1024 * 1024;

/** A picture's long side at most: an A4 page at 200 dots per inch, as a print needs. */
const MAX_SIDE = 2339;
/** JPEG quality: no difference to see on a paper document. */
const QUALITY = 80;
/** A picture is replaced only when this much smaller (else kept as it was). */
const WORTH = 0.9;

const logger = new Logger('Compress');

export type FileKind = 'pdf' | 'jpg' | 'png';

const isJpeg = (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
const isPng = (b: Buffer) =>
  b
    .subarray(0, 8)
    .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

/** The size in words: «12.4 ميجابايت». */
export const sizeText = (bytes: number) =>
  `${(bytes / MB).toFixed(1)} ميجابايت`;

/** A file chosen, and not over the limit; refused in Arabic otherwise. */
export function assertUpload(
  file: { size: number } | undefined,
  empty = 'اختر ملف PDF أو صورة',
): asserts file is { size: number } {
  if (!file || file.size === 0) throw new BadRequestException(empty);
  if (file.size > MAX_UPLOAD_BYTES)
    throw new BadRequestException(
      `حجم الملف ${sizeText(file.size)}، والحد الأقصى ${MAX_UPLOAD_BYTES / MB} ميجابايت`,
    );
}

/**
 * What the file is, by its content (not its name). A PDF may carry a few bytes before
 * its header (some scanners and programs write them): it starts at the header then.
 */
export function kindOf(buffer: Buffer): { kind: FileKind; data: Buffer } {
  if (isJpeg(buffer)) return { kind: 'jpg', data: buffer };
  if (isPng(buffer)) return { kind: 'png', data: buffer };
  const at = buffer.subarray(0, 1024).indexOf('%PDF-', 0, 'latin1');
  if (at >= 0) return { kind: 'pdf', data: at ? buffer.subarray(at) : buffer };
  throw new BadRequestException('يجب أن يكون الملف PDF أو صورة (JPG / PNG)');
}

/**
 * A picture from outside (a phone's photo, a scan's JPEG) read into a canvas. Read by a
 * JavaScript decoder, not the native one: a broken or cut-off file is then an error to
 * show, never a crash of the whole server. Its size is bounded (a picture bomb refused).
 */
export function imageCanvas(buffer: Buffer): napi.Canvas {
  let width: number;
  let height: number;
  let rgba: Uint8Array;
  if (isPng(buffer)) {
    const png = PNG.sync.read(buffer);
    ({ width, height } = png);
    rgba = png.data;
  } else {
    const img = jpeg.decode(buffer, {
      useTArray: true,
      formatAsRGBA: true,
      maxResolutionInMP: 120,
      maxMemoryUsageInMB: 1024,
    });
    ({ width, height } = img);
    rgba = img.data;
  }
  if (!(width > 0 && height > 0)) throw new Error('empty picture');
  const canvas = napi.createCanvas(width, height);
  const pixels = new napi.ImageData(
    new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, width * height * 4),
    width,
    height,
  );
  canvas.getContext('2d').putImageData(pixels as unknown as ImageData, 0, 0);
  return canvas;
}

/** A picture no larger than a print needs, as a JPEG on white (a PNG's clear parts too). */
async function shrink(
  source: napi.Canvas,
  width: number,
  height: number,
): Promise<{ jpeg: Buffer; width: number; height: number }> {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = napi.createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);
  return { jpeg: await canvas.encode('jpeg', QUALITY), width: w, height: h };
}

export interface SmallPhoto {
  data: Buffer;
  kind: 'jpg' | 'png';
  width: number;
  height: number;
}

const BAD_PHOTO = 'هذه الصورة غير سليمة، صوّرها مرة أخرى';

/**
 * A photo (a phone's JPG or PNG) made small with no difference to see: its long side at
 * most what an A4 print needs, as a JPEG. The original stays when that saves little.
 */
export async function compressImageNow(buffer: Buffer): Promise<SmallPhoto> {
  let image: napi.Canvas;
  try {
    image = imageCanvas(buffer);
  } catch {
    throw new BadRequestException(BAD_PHOTO);
  }
  const small = await shrink(image, image.width, image.height);
  // a photo the browser already made print-sized is not encoded twice
  if (small.jpeg.length < buffer.length * WORTH)
    return {
      data: small.jpeg,
      kind: 'jpg',
      width: small.width,
      height: small.height,
    };
  return {
    data: buffer,
    kind: isPng(buffer) ? 'png' : 'jpg',
    width: image.width,
    height: image.height,
  };
}

/** compressImageNow, on one of the compress workers (the server goes on meanwhile). */
export async function compressImage(buffer: Buffer): Promise<SmallPhoto> {
  let out: CompressResult;
  try {
    out = await runCompressJob({ kind: 'photo', bytes: buffer });
  } catch (e) {
    // refused on the worker: the same refusal here
    if ((e as { status?: number }).status === 400)
      throw new BadRequestException((e as Error).message);
    throw e;
  }
  if (out.kind !== 'photo') throw new BadRequestException(BAD_PHOTO);
  return out.photo;
}

/** One filter name, or none when there are several (left as they are). */
const oneFilter = (o: PDFObject | undefined) =>
  (o instanceof PDFArray
    ? o.size() === 1
      ? o.get(0)
      : undefined
    : o
  )?.toString();

/** Undoes a PNG predictor (rows each led by their filter byte). */
function unpredict(data: Buffer, width: number, channels: number): Buffer {
  const stride = width * channels;
  const rows = Math.floor(data.length / (stride + 1));
  const out = Buffer.alloc(rows * stride);
  for (let y = 0; y < rows; y++) {
    const type = data[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? out[dst + x - channels] : 0;
      const b = y ? out[dst - stride + x] : 0;
      const c = x >= channels && y ? out[dst - stride + x - channels] : 0;
      let p = data[src + x];
      if (type === 1) p += a;
      else if (type === 2) p += b;
      else if (type === 3) p += (a + b) >> 1;
      else if (type === 4) {
        const q = a + b - c;
        const pa = Math.abs(q - a);
        const pb = Math.abs(q - b);
        const pc = Math.abs(q - c);
        p += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[dst + x] = p & 255;
    }
  }
  return out;
}

/** An image stream's colours: RGB or grey (3 or 1 channels), else none we handle. */
function channelsOf(dict: PDFDict): number {
  const cs = dict.lookup(PDFName.of('ColorSpace'));
  const name = cs?.toString();
  if (name === '/DeviceRGB') return 3;
  if (name === '/DeviceGray') return 1;
  if (cs instanceof PDFArray && cs.get(0)?.toString() === '/ICCBased') {
    const profile = cs.lookup(1);
    const n =
      profile instanceof PDFRawStream
        ? profile.dict.get(PDFName.of('N'))?.toString()
        : undefined;
    return n === '3' ? 3 : n === '1' ? 1 : 0;
  }
  return 0;
}

/** One picture of a PDF to make small: its bytes as stored, and how to read them. */
export type PdfImageJob =
  | { kind: 'dct'; bytes: Buffer; width: number; height: number }
  | {
      kind: 'flate';
      bytes: Buffer;
      width: number;
      height: number;
      channels: number;
      predictor: number;
    };

/** What a compress worker is given: a photo, or one picture of a PDF. */
export type CompressJob = { kind: 'photo'; bytes: Buffer } | PdfImageJob;

/** What it gives back: the photo made small, or the picture (null: left as it is). */
export type CompressResult =
  | { kind: 'photo'; photo: SmallPhoto }
  | {
      kind: 'image';
      small: { jpeg: Buffer; width: number; height: number } | null;
    };

/** One picture of a PDF as a job, or null when it is one left as it is. */
function imageJob(stream: PDFRawStream): PdfImageJob | null {
  const d = stream.dict;
  // a mask, a cut-out or a palette: left as it is
  if (
    d.get(PDFName.of('SMask')) ||
    d.get(PDFName.of('Mask')) ||
    d.get(PDFName.of('ImageMask')) ||
    d.get(PDFName.of('Decode'))
  )
    return null;
  const channels = channelsOf(d);
  if (!channels || d.lookup(PDFName.of('BitsPerComponent'))?.toString() !== '8')
    return null;
  // a size may be given by reference (Height 10 0 R)
  const size = (key: string) => {
    const v = d.lookup(PDFName.of(key));
    return v instanceof PDFNumber ? v.asNumber() : NaN;
  };
  const width = size('Width');
  const height = size('Height');
  if (!(width > 0 && height > 0)) return null;
  const bytes = Buffer.from(stream.contents);
  const filter = oneFilter(d.get(PDFName.of('Filter')));
  if (filter === '/DCTDecode') return { kind: 'dct', bytes, width, height };
  if (filter !== '/FlateDecode') return null;
  let predictor = 1;
  const parms = d.lookup(PDFName.of('DecodeParms'));
  if (parms instanceof PDFDict) {
    predictor = Number(parms.get(PDFName.of('Predictor'))?.toString() ?? 1);
    if (predictor < 10 && predictor !== 1) return null;
  }
  return { kind: 'flate', bytes, width, height, channels, predictor };
}

/** One picture of a PDF made small, or null to leave it as it is. */
async function recode(job: PdfImageJob) {
  const { bytes, width, height } = job;
  let source: napi.Canvas;
  if (job.kind === 'dct') {
    source = imageCanvas(bytes);
  } else {
    const { channels } = job;
    let raw: Buffer = inflateSync(bytes);
    if (job.predictor >= 10) raw = unpredict(raw, width, channels);
    if (raw.length < width * height * channels) return null;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0, j = 0; i < width * height; i++, j += channels) {
      rgba[i * 4] = raw[j];
      rgba[i * 4 + 1] = raw[j + (channels === 3 ? 1 : 0)];
      rgba[i * 4 + 2] = raw[j + (channels === 3 ? 2 : 0)];
      rgba[i * 4 + 3] = 255;
    }
    const canvas = napi.createCanvas(width, height);
    const pixels = new napi.ImageData(rgba, width, height);
    canvas.getContext('2d').putImageData(pixels as unknown as ImageData, 0, 0);
    source = canvas;
  }
  const small = await shrink(source, width, height);
  return small.jpeg.length < bytes.length * WORTH ? small : null;
}

/** A job done here (by a compress worker, or on the main thread without workers). */
export async function doCompressJob(job: CompressJob): Promise<CompressResult> {
  if (job.kind === 'photo')
    return { kind: 'photo', photo: await compressImageNow(job.bytes) };
  let small;
  try {
    small = await recode(job);
  } catch {
    small = null;
  }
  return { kind: 'image', small };
}

/**
 * A PDF made small with no difference to see: each picture in it no larger than an A4
 * print needs, as a JPEG; its text, lines and tables left as they are. The original
 * stays when that saves nothing, or the file cannot be read.
 */
export async function compressPdf(buffer: Buffer): Promise<Buffer> {
  try {
    const doc = await PDFDocument.load(buffer, {
      ignoreEncryption: true,
      updateMetadata: false,
    });
    // a locked PDF: left as it is
    if (doc.isEncrypted) return buffer;
    // every picture at once, on the compress workers (a scan's pages side by side)
    const jobs: { ref: PDFRef; dict: PDFDict; job: PdfImageJob }[] = [];
    for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
      if (
        !(obj instanceof PDFRawStream) ||
        obj.dict.get(PDFName.of('Subtype'))?.toString() !== '/Image'
      )
        continue;
      const job = imageJob(obj);
      if (job) jobs.push({ ref, dict: obj.dict, job });
    }
    const results = await Promise.all(
      jobs.map(({ job }) =>
        runCompressJob(job).then(
          (r) => (r.kind === 'image' ? r.small : null),
          () => null,
        ),
      ),
    );
    let changed = 0;
    results.forEach((small, i) => {
      if (!small) return;
      const { ref, dict: d } = jobs[i];
      d.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
      d.set(PDFName.of('Width'), PDFNumber.of(small.width));
      d.set(PDFName.of('Height'), PDFNumber.of(small.height));
      d.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
      d.set(PDFName.of('BitsPerComponent'), PDFNumber.of(8));
      d.delete(PDFName.of('DecodeParms'));
      d.set(PDFName.of('Length'), PDFNumber.of(small.jpeg.length));
      doc.context.assign(ref, PDFRawStream.of(d, small.jpeg));
      changed++;
    });
    const out = Buffer.from(await doc.save({ useObjectStreams: true }));
    return out.length < buffer.length &&
      (changed || out.length < buffer.length * WORTH)
      ? out
      : buffer;
  } catch (error) {
    logger.warn(`A PDF kept as it was: ${String(error)}`);
    return buffer;
  }
}

/** A4 in points, and the margin kept around a photo. */
const A4 = { w: 595.28, h: 841.89 };
const MARGIN = 24;

/**
 * Every paper is kept as a PDF, as small as it can be with no difference to see: a PDF
 * compressed, a photo on an A4 page (turned to fit). Checked by content, not by name.
 */
export async function toPdf(buffer: Buffer): Promise<Buffer> {
  const { kind, data } = kindOf(buffer);
  if (kind === 'pdf') return compressPdf(data);
  const photo = await compressImage(data);
  const doc = await PDFDocument.create();
  const image =
    photo.kind === 'jpg'
      ? await doc.embedJpg(photo.data)
      : await doc.embedPng(photo.data);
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

/** A paper kept as it came (a PDF or a photo), each made as small as it can be. */
export async function compressFile(
  buffer: Buffer,
): Promise<{ data: Buffer; kind: FileKind }> {
  const { kind, data } = kindOf(buffer);
  if (kind === 'pdf') return { data: await compressPdf(data), kind };
  const photo = await compressImage(data);
  return { data: photo.data, kind: photo.kind };
}
