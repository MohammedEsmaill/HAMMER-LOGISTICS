import { BadRequestException, Injectable } from '@nestjs/common';
import * as napi from '@napi-rs/canvas';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  cleanField,
  extract,
  FIELD_KEYS,
  toLines,
  type BlTemplate,
  type Box,
  type FieldKey,
  type FieldRule,
  type Found,
} from './extract';
import { OcrService } from './ocr';
import { readDocument, type Page } from './pages';
import { DEFAULT_TEMPLATES } from './templates';

const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const MAX_BL_BYTES = 15 * 1024 * 1024;

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

interface Choice {
  id: number;
  name: string;
}

/**
 * Reads a bill of lading (PDF, scan or photo) into the new-shipment form: the fields found
 * with where they sit on the page, matched to the system's carriers, ports, factory and client.
 * Nothing is saved: the operations employee checks the form and registers the shipment.
 */
@Injectable()
export class BlReaderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ocr: OcrService,
    private readonly audit: AuditService,
  ) {}

  /**
   * The carriers' templates: the built-in ones, each field taught from the settings screen in
   * place of the built-in one, and the carriers taught there alone.
   */
  async templates(): Promise<(BlTemplate & { taught: FieldKey[] })[]> {
    const rows = await this.prisma.blTemplate.findMany();
    const taught = new Map(rows.map((r) => [r.carrier, r]));
    const out = DEFAULT_TEMPLATES.map((t) => {
      const row = taught.get(t.carrier);
      const own = (row?.fields ?? {}) as BlTemplate['fields'];
      return {
        carrier: t.carrier,
        detect: row?.detect.length ? row.detect : t.detect,
        fields: { ...t.fields, ...own },
        taught: Object.keys(own ?? {}) as FieldKey[],
      };
    });
    for (const row of rows)
      if (!DEFAULT_TEMPLATES.some((t) => t.carrier === row.carrier)) {
        const own = row.fields as BlTemplate['fields'];
        out.push({
          carrier: row.carrier,
          detect: row.detect,
          fields: own ?? {},
          taught: Object.keys(own ?? {}) as FieldKey[],
        });
      }
    return out;
  }

  /** A carrier's template taught from the settings screen (its words, its fields' places). */
  async saveTemplate(
    actor: { id: number },
    carrier: string,
    input: { detect: string[]; fields: Record<string, FieldRule> },
  ) {
    const fields: Record<string, FieldRule> = {};
    for (const [key, rule] of Object.entries(input.fields ?? {})) {
      if (!(FIELD_KEYS as readonly string[]).includes(key))
        throw new BadRequestException(`خانة غير معروفة: ${key}`);
      const box = rule?.box;
      if (
        !Array.isArray(box) ||
        box.length !== 4 ||
        box.some((v) => typeof v !== 'number' || v < 0 || v > 1) ||
        box[0] >= box[2] ||
        box[1] >= box[3]
      )
        throw new BadRequestException('حدّد مكان الخانة على البوليصة');
      const page =
        Number.isInteger(rule.page) && (rule.page ?? 0) >= 0 ? rule.page : 0;
      fields[key] = {
        box: box.map((v) => Math.round(v * 10000) / 10000) as Box,
        ...(page ? { page } : {}),
        ...(typeof rule.pattern === 'string' && rule.pattern.length <= 60
          ? { pattern: rule.pattern }
          : {}),
      };
    }
    const detect = (input.detect ?? [])
      .map((d) => d.trim())
      .filter((d) => d.length >= 3)
      .slice(0, 10);
    const name = carrier.trim().toUpperCase();
    if (name.length < 2) throw new BadRequestException('اكتب اسم التوكيل');
    const json = fields as unknown as Prisma.InputJsonObject;
    const before = await this.prisma.blTemplate.findUnique({
      where: { carrier: name },
    });
    await this.prisma.$transaction(async (tx) => {
      await tx.blTemplate.upsert({
        where: { carrier: name },
        create: { carrier: name, detect, fields: json, updatedById: actor.id },
        update: { detect, fields: json, updatedById: actor.id },
      });
      await this.audit.log(
        {
          userId: actor.id,
          action: before ? 'UPDATE' : 'CREATE',
          entity: 'bl-template',
          entityId: name,
          before: before
            ? { detect: before.detect, fields: before.fields }
            : null,
          after: { detect, fields },
        },
        tx,
      );
    });
    return (await this.templates()).find((t) => t.carrier === name);
  }

  async read(
    file: { buffer: Buffer; mimetype: string; size: number },
    carrier?: string,
  ) {
    if (!TYPES.includes(file.mimetype))
      throw new BadRequestException('ارفع البوليصة PDF أو صورة (JPG / PNG)');
    if (file.size > MAX_BL_BYTES)
      throw new BadRequestException('حجم الملف أكبر من 15 ميجابايت');
    let pages: Page[];
    try {
      pages = await readDocument(file.buffer, file.mimetype, (png, w, h) =>
        this.ocr.read(png, w, h),
      );
    } catch {
      throw new BadRequestException(
        'تعذّرت قراءة الملف، تأكد أنه PDF أو صورة سليمة',
      );
    }
    const fromText = pages[0]?.source === 'text';
    const templates = await this.templates();
    const forced = carrier
      ? (templates.find((t) => t.carrier === carrier) ?? null)
      : null;
    const result = extract(
      pages.map((p) => p.words),
      templates,
      fromText,
      forced,
    );
    const template =
      templates.find((t) => t.carrier === result.carrier) ?? null;
    if (!fromText && template)
      await this.refine(pages, template, result.fields);

    // a scan read poorly: few words the OCR was sure of
    const words = pages.flatMap((p) => p.words);
    const sure = words.length
      ? words.filter((w) => w.conf >= 70).length / words.length
      : 0;

    return {
      carrier: result.carrier,
      source: fromText ? 'text' : 'ocr',
      quality: fromText
        ? 'good'
        : sure >= 0.75
          ? 'good'
          : sure >= 0.55
            ? 'fair'
            : 'poor',
      fields: result.fields,
      containers: result.containers,
      packagesUnit: result.packagesUnit,
      carriers: templates.map((t) => t.carrier),
      matches: await this.match(result.carrier, result.fields),
      pages: await Promise.all(pages.map((p) => this.preview(p))),
    };
  }

  /** A scan's field at a fixed place: that part cut out, enlarged and read again on its own. */
  private async refine(
    pages: Page[],
    template: BlTemplate,
    fields: Partial<Record<FieldKey, Found>>,
  ) {
    for (const [key, rule] of Object.entries(template.fields ?? {}) as [
      FieldKey,
      FieldRule,
    ][]) {
      if (!rule?.box) continue;
      const page = pages[rule.page ?? 0];
      if (!page) continue;
      const [x0, y0, x1, y1] = rule.box;
      const pad = 0.004;
      const sx = Math.max(0, Math.floor((x0 - pad) * page.width));
      const sy = Math.max(0, Math.floor((y0 - pad) * page.height));
      const sw = Math.min(
        page.width - sx,
        Math.ceil((x1 - x0 + 2 * pad) * page.width),
      );
      const sh = Math.min(
        page.height - sy,
        Math.ceil((y1 - y0 + 2 * pad) * page.height),
      );
      if (sw < 4 || sh < 4) continue;
      const scale = 2;
      const img = await napi.loadImage(page.image);
      const canvas = napi.createCanvas(sw * scale, sh * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      // the marks around the value (a ruled line, a stamp) read as low-confidence noise
      const words = (
        await this.ocr.read(
          await canvas.encode('png'),
          canvas.width,
          canvas.height,
        )
      ).filter((w) => w.conf >= 50);
      const rows = toLines([words]).map((l) => ({
        text: l.text,
        words: l.words,
      }));
      const got = cleanField(
        key,
        rows,
        rule.pattern ? new RegExp(rule.pattern) : undefined,
      );
      if (!got) continue;
      // the reading the OCR was surer of: the whole page's, or the part's alone
      const had = fields[key];
      if (had && had.conf >= got.conf) continue;
      const box: Box = [x0, y0, x1, y1];
      const at = { page: rule.page ?? 0, box, sure: false, conf: got.conf };
      fields[key] = { value: got.value, ...at };
      if (
        key === 'vesselName' &&
        got.voyage &&
        (!fields.voyageNo || fields.voyageNo.conf < got.conf)
      )
        fields.voyageNo = { value: got.voyage, ...at };
    }
  }

  /** The page as a small picture for the screen, beside the form. */
  private async preview(p: Page) {
    const img = await napi.loadImage(p.image);
    const w = Math.min(1100, p.width);
    const h = Math.round((p.height * w) / p.width);
    const canvas = napi.createCanvas(w, h);
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    return `data:image/jpeg;base64,${(await canvas.encode('jpeg', 72)).toString('base64')}`;
  }

  /** The read names, as the system's own records (the employee confirms each). */
  private async match(
    carrier: string | null,
    fields: Partial<Record<FieldKey, Found>>,
  ) {
    const [carriers, ports] = await Promise.all([
      this.prisma.carrier.findMany({
        where: { kind: 'SEA' },
        select: { id: true, name: true },
      }),
      this.prisma.port.findMany({
        where: { kind: 'SEA' },
        select: { id: true, name: true, code: true, countryId: true },
      }),
    ]);
    const best = <T extends Choice>(list: T[], text?: string | null) => {
      if (!text) return null;
      const t = norm(text);
      if (t.length < 2) return null;
      // the record's name in what was read (SHANGHAI in «SHANGHAI, CHINA»), the longest first
      return (
        [...list]
          .sort((a, b) => b.name.length - a.name.length)
          .find((r) => {
            const n = norm(r.name.replace(/\(.*\)/, ''));
            return n.length >= 3 && (t.includes(n) || n.includes(t));
          }) ?? null
      );
    };
    const carrierRow = best(carriers, carrier);
    const loading = best(ports, fields.loadingPort?.value);
    const discharge = best(ports, fields.dischargePort?.value);
    const tax = fields.taxNumber?.value;
    const factory = tax
      ? await this.prisma.factory.findFirst({
          where: {
            taxNumber: {
              in: [tax, tax.replace(/(\d{3})(\d{3})(\d{3})/, '$1-$2-$3')],
            },
          },
          select: {
            id: true,
            name: true,
            clientId: true,
            client: { select: { name: true } },
          },
        })
      : null;
    return {
      carrierId: carrierRow?.id ?? null,
      loadingPortId: loading?.id ?? null,
      dischargePortId: discharge?.id ?? null,
      // the goods' origin: the country of the port they were loaded at
      countryId: loading?.countryId ?? null,
      factoryId: factory?.id ?? null,
      factoryName: factory?.name ?? null,
      clientId: factory?.clientId ?? null,
      clientName: factory?.client.name ?? null,
    };
  }
}
