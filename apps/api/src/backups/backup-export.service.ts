import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import archiver from 'archiver';
import ExcelJS from 'exceljs';
import { randomBytes, randomUUID } from 'node:crypto';
import { createWriteStream, existsSync } from 'node:fs';
import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, isAbsolute, join, resolve } from 'node:path';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { AppConfig } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { SECTION_LABELS } from '../shipments/document-sections';
import { shipmentKind, stageLabel } from '../shipments/stages';
import { CloudinaryStorage } from '../storage/cloudinary.storage';
import { isLocal } from '../storage/file-storage';
import { LocalDiskStorage } from '../storage/local-disk.storage';
import { shownInvoiceNo } from '../finance/invoice-number';
import { viewerHtml, type ViewerData } from './export-viewer';
import { dump, pgTarget } from './pg-tools';

// the AES-256 zip format (a CommonJS module without types), registered once
type ZipFormat = Parameters<typeof archiver.registerFormat>[1];
// eslint-disable-next-line @typescript-eslint/no-require-imports
const zipEncrypted = require('archiver-zip-encrypted') as ZipFormat;
archiver.registerFormat('zip-encrypted', zipEncrypted);

/** hammer-export_2026-12-13_10-20-00.zip */
const EXPORT_NAME = /^hammer-export_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.zip$/;
/** An export holds the data in the open (behind its password): gone after this. */
const KEEP_MS = 3 * 86_400_000;
const TICKET_MS = 60_000;

export interface ExportInfo {
  name: string;
  createdAt: string;
  by: string;
  period: string;
  size: number;
  missingFiles: number;
}

const KIND_AR: Record<string, string> = {
  IMPORT_SEA: 'وارد بحري',
  IMPORT_AIR: 'وارد جوي',
  IMPORT_FREE_ZONE: 'وارد منطقة حرة',
  EXPORT_SEA: 'صادر بحري',
  EXPORT_AIR: 'صادر جوي',
  EXPORT_FREE_ZONE: 'صادر منطقة حرة',
};
const INVOICE_TYPE: Record<string, string> = {
  STATEMENT: 'كشف حساب',
  CLEARANCE: 'تخليص',
  TRUCKING: 'نقل',
  PRICE_STATEMENT: 'بيان أسعار',
};
const APPROVAL: Record<string, string> = {
  PENDING: 'بانتظار المراجعة',
  REVIEWED: 'تمت المراجعة',
  MANAGER_APPROVED: 'اعتماد المدير',
  APPROVED: 'معتمدة',
  REJECTED: 'مرفوضة',
};
const METHOD: Record<string, string> = {
  CASH: 'نقدي',
  TRANSFER: 'تحويل',
  CHEQUE: 'شيك',
};
const DEPOSIT: Record<string, string> = {
  DEPOSITED: 'مودَع',
  AWAITING: 'بانتظار الإيداع',
  BOUNCED: 'مرتد',
};

const absolute = (dir: string) =>
  isAbsolute(dir) ? dir : resolve(process.cwd(), dir);
const day = (d: Date | null | undefined) =>
  d ? d.toISOString().slice(0, 10) : '';
const num = (v: unknown) => (v == null ? null : Number(v));
/** A name safe in a folder or a file name (Windows too). */
const safe = (s: string) =>
  s
    .replace(/[\\/:*?"<>|\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'بدون اسم';

function cairoStamp(now = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}_${p.hour}-${p.minute}-${p.second}`;
}

/** One sheet of a workbook: Arabic headers, right to left, bold header row. */
function sheet(
  book: ExcelJS.Workbook,
  name: string,
  columns: { header: string; width?: number }[],
  rows: unknown[][],
) {
  const ws = book.addWorksheet(name, { views: [{ rightToLeft: true }] });
  ws.columns = columns.map((c) => ({ header: c.header, width: c.width ?? 18 }));
  ws.getRow(1).font = { bold: true };
  for (const r of rows) ws.addRow(r);
}

/**
 * A full copy to keep on the CEO's own computer: one ZIP with a password (AES-256),
 * holding the database (to restore), Excel files, every paper in folders by shipment,
 * and «افتح.html» to browse it all with no system and no internet.
 */
@Injectable()
export class BackupExportService {
  private readonly logger = new Logger(BackupExportService.name);
  private readonly dir: string;
  private readonly tickets = new Map<
    string,
    { file: string; name: string; expires: number }
  >();
  progress: string | null = null;
  lastError: string | null = null;

  constructor(
    private readonly config: ConfigService<AppConfig, true>,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly disk: LocalDiskStorage,
    private readonly cloud: CloudinaryStorage,
  ) {
    this.dir = join(
      absolute(config.get('BACKUP_DIR', { infer: true }) || 'backups'),
      'exports',
    );
  }

  async list(): Promise<ExportInfo[]> {
    if (!existsSync(this.dir)) return [];
    const out: ExportInfo[] = [];
    for (const name of await readdir(this.dir)) {
      if (!EXPORT_NAME.test(name)) continue;
      const meta = await readFile(join(this.dir, `${name}.json`), 'utf8')
        .then((t) => JSON.parse(t) as ExportInfo)
        .catch(() => null);
      const s = await stat(join(this.dir, name));
      out.push({
        name,
        createdAt: meta?.createdAt ?? s.mtime.toISOString(),
        by: meta?.by ?? '',
        period: meta?.period ?? '',
        size: s.size,
        missingFiles: meta?.missingFiles ?? 0,
      });
    }
    return out.sort((a, b) => b.name.localeCompare(a.name));
  }

  /** Drops the exports past their three days (they hold the data in the open). */
  async prune() {
    for (const e of await this.list())
      if (Date.now() - new Date(e.createdAt).getTime() > KEEP_MS)
        await this.remove(null, e.name).catch(() => undefined);
  }

  private file(name: string) {
    if (!EXPORT_NAME.test(name) || basename(name) !== name)
      throw new NotFoundException('الملف غير موجود');
    const f = join(this.dir, name);
    if (!existsSync(f)) throw new NotFoundException('الملف غير موجود');
    return f;
  }

  async remove(actor: AuthUser | null, name: string) {
    const f = this.file(name);
    await rm(f, { force: true });
    await rm(`${f}.json`, { force: true });
    if (actor)
      await this.audit.log({
        userId: actor.id,
        action: 'DELETE',
        entity: 'backup_export',
        entityId: name,
      });
  }

  /** A one-time link (a minute) the browser saves straight to disk, however large. */
  ticket(name: string) {
    const file = this.file(name);
    const id = randomBytes(24).toString('hex');
    this.tickets.set(id, { file, name, expires: Date.now() + TICKET_MS });
    return { url: `/api/backup-downloads/${id}` };
  }

  redeem(id: string) {
    const t = this.tickets.get(id);
    this.tickets.delete(id);
    if (!t || t.expires < Date.now() || !existsSync(t.file))
      throw new NotFoundException('انتهت صلاحية رابط التنزيل، اطلبه مرة أخرى');
    return t;
  }

  /** Starts building the export; the page follows its progress. */
  start(
    actor: AuthUser,
    input: { password: string; from?: string; to?: string },
  ) {
    if (this.progress)
      throw new ConflictException(
        `توجد نسخة كاملة قيد التجهيز (${this.progress})`,
      );
    if (!input.password || input.password.length < 8)
      throw new BadRequestException('كلمة سر الملف ثمانية أحرف على الأقل');
    if (input.from && input.to && input.from > input.to)
      throw new BadRequestException('تاريخ البداية بعد تاريخ النهاية');
    this.progress = 'جارٍ البدء';
    this.lastError = null;
    void this.build(actor, input)
      .catch((e: unknown) => {
        this.lastError = String((e as Error).message ?? e);
        this.logger.error(`Export failed: ${this.lastError}`);
      })
      .finally(() => {
        this.progress = null;
      });
    return { started: true };
  }

  private async build(
    actor: AuthUser,
    input: { password: string; from?: string; to?: string },
  ) {
    await mkdir(this.dir, { recursive: true });
    const name = `hammer-export_${cairoStamp()}.zip`;
    const target = join(this.dir, name);
    const part = `${target}.part`;
    const from = input.from ? new Date(`${input.from}T00:00:00Z`) : undefined;
    const to = input.to ? new Date(`${input.to}T23:59:59Z`) : undefined;
    const range = from || to ? { gte: from, lte: to } : undefined;
    const period =
      from || to
        ? `من ${input.from ?? 'البداية'} إلى ${input.to ?? 'اليوم'}`
        : 'كل البيانات';
    const dumpFile = join(tmpdir(), `hammer-${randomUUID()}.dump`);
    let missing: string[] = [];
    try {
      // the database, whole (a part of it could not be restored)
      this.progress = 'نسخ قاعدة البيانات';
      await dump(
        await pgTarget(
          this.config.get('DATABASE_URL', { infer: true }),
          this.config.get('BACKUP_PG', { infer: true }) || 'auto',
          this.config.get('BACKUP_COMPOSE_FILE', { infer: true }),
        ),
        dumpFile,
      );

      this.progress = 'تجهيز البيانات';
      const data = await this.read(range);

      const zip = archiver.create('zip-encrypted', {
        zlib: { level: 6 },
        encryptionMethod: 'aes256',
        password: input.password,
      } as archiver.ArchiverOptions);
      const out = createWriteStream(part);
      const done = new Promise<void>((ok, fail) => {
        out.on('close', ok);
        zip.on('error', fail);
        out.on('error', fail);
      });
      zip.pipe(out);

      zip.file(dumpFile, { name: 'قاعدة البيانات/hammer.dump' });
      for (const [file, book] of this.workbooks(data))
        zip.append(Buffer.from(await book.xlsx.writeBuffer()), {
          name: `جداول إكسل/${file}`,
        });

      // the papers, each read from this server's disk or brought from Cloudinary
      const files = this.paperFiles(data);
      const paths = new Map<string, string>();
      missing = [];
      let n = 0;
      for (const f of files) {
        this.progress = `المستندات ${++n} من ${files.length}`;
        const bytes = await this.bytes(f.localKey, f.publicId);
        if (!bytes) {
          missing.push(f.path);
          continue;
        }
        zip.append(bytes, { name: f.path });
        paths.set(f.ref, f.path);
      }

      zip.append(viewerHtml(this.viewer(data, paths, period)), {
        name: 'افتح.html',
      });
      zip.append(this.readme(period, missing), { name: 'اقرأني.txt' });
      this.progress = 'ضغط الملف';
      await zip.finalize();
      await done;
      await rename(part, target);
      const info: ExportInfo = {
        name,
        createdAt: new Date().toISOString(),
        by: actor.email,
        period,
        size: (await stat(target)).size,
        missingFiles: missing.length,
      };
      await writeFile(`${target}.json`, JSON.stringify(info));
      await this.audit.log({
        userId: actor.id,
        action: 'CREATE',
        entity: 'backup_export',
        entityId: name,
        after: { period, size: info.size, missingFiles: missing.length },
      });
      this.logger.log(`Export ${name} (${info.size} bytes)`);
    } finally {
      await rm(dumpFile, { force: true });
      await rm(part, { force: true });
    }
  }

  private async bytes(localKey: string | null, publicId: string) {
    const fromDisk = localKey ? await this.disk.read(localKey) : null;
    if (fromDisk) return fromDisk;
    if (isLocal(publicId) || !this.cloud.configured) return null;
    return this.cloud.read(publicId).catch(() => null);
  }

  private async read(range?: { gte?: Date; lte?: Date }) {
    const p = this.prisma;
    const [clients, shipments, invoices, collections, movements, papers] =
      await Promise.all([
        p.client.findMany({
          where: { deletedAt: null },
          orderBy: { name: 'asc' },
          include: { factories: { where: { deletedAt: null } } },
        }),
        p.shipment.findMany({
          where: range ? { createdAt: range } : {},
          orderBy: { id: 'asc' },
          include: {
            client: { select: { name: true } },
            factory: { select: { name: true } },
            documents: { where: { deletedAt: null }, orderBy: { id: 'asc' } },
          },
        }),
        p.invoice.findMany({
          where: range ? { invoiceDate: range } : {},
          orderBy: { id: 'asc' },
          include: {
            lines: { orderBy: { lineNo: 'asc' } },
            shipment: {
              select: { fileNo: true, client: { select: { name: true } } },
            },
          },
        }),
        p.collection.findMany({
          where: range ? { collectionDate: range } : {},
          orderBy: { id: 'asc' },
          include: {
            client: { select: { name: true } },
            shipment: { select: { fileNo: true } },
            account: { select: { name: true } },
          },
        }),
        p.moneyMovement.findMany({
          where: range ? { movementDate: range } : {},
          orderBy: { id: 'asc' },
          include: { account: { select: { name: true, currency: true } } },
        }),
        p.partyDocument.findMany({
          orderBy: { id: 'asc' },
          include: {
            client: { select: { name: true } },
            factory: { select: { name: true } },
            type: { select: { name: true } },
          },
        }),
      ]);
    const attachments = await p.financeAttachment.findMany({
      where: { deletedAt: null, ...(range ? { createdAt: range } : {}) },
      orderBy: { id: 'asc' },
    });
    return {
      clients,
      shipments,
      invoices,
      collections,
      movements,
      papers,
      attachments,
    };
  }

  private workbooks(d: Awaited<ReturnType<BackupExportService['read']>>) {
    const out: [string, ExcelJS.Workbook][] = [];
    const book = () => {
      const b = new ExcelJS.Workbook();
      b.creator = 'HAMMER LINE';
      return b;
    };

    const c = book();
    sheet(
      c,
      'العملاء',
      [
        { header: 'العميل', width: 30 },
        { header: 'الموبايل' },
        { header: 'البريد', width: 26 },
        { header: 'رصيد افتتاحي ج.م' },
        { header: 'رصيد افتتاحي $' },
        { header: 'تاريخ الإضافة' },
      ],
      d.clients.map((x) => [
        x.name,
        x.mobile,
        x.email,
        num(x.openingEgp),
        num(x.openingUsd),
        day(x.createdAt),
      ]),
    );
    sheet(
      c,
      'المصانع',
      [
        { header: 'العميل', width: 30 },
        { header: 'المصنع', width: 30 },
        { header: 'الرقم الضريبي' },
        { header: 'السجل التجاري' },
        { header: 'العنوان', width: 40 },
      ],
      d.clients.flatMap((x) =>
        x.factories.map((f) => [
          x.name,
          f.name,
          f.taxNumber,
          f.commercialRegister,
          f.address,
        ]),
      ),
    );
    out.push(['العملاء.xlsx', c]);

    const s = book();
    sheet(
      s,
      'الشحنات',
      [
        { header: 'رقم الملف' },
        { header: 'النوع' },
        { header: 'العميل', width: 30 },
        { header: 'المصنع', width: 30 },
        { header: 'المرحلة', width: 24 },
        { header: 'البوليصة' },
        { header: 'الحاويات' },
        { header: 'الوصول المتوقع' },
        { header: 'تاريخ الوصول' },
        { header: 'رقم الشهادة' },
        { header: 'تاريخ التسجيل' },
      ],
      d.shipments.map((x) => {
        const kind = shipmentKind(x.direction, x.mode);
        return [
          x.fileNo,
          KIND_AR[kind] ?? kind,
          x.client.name,
          x.factory.name,
          stageLabel(kind, x.currentStage),
          x.hblNumber ?? x.mblNumber ?? '',
          x.containersCount,
          day(x.eta),
          day(x.arrivalDate),
          x.certificateNo ?? '',
          day(x.createdAt),
        ];
      }),
    );
    out.push(['الشحنات.xlsx', s]);

    const i = book();
    sheet(
      i,
      'الفواتير',
      [
        { header: 'رقم الفاتورة' },
        { header: 'النوع' },
        { header: 'الشحنة' },
        { header: 'العميل', width: 30 },
        { header: 'التاريخ' },
        { header: 'العملة' },
        { header: 'قبل الضريبة' },
        { header: 'الضريبة' },
        { header: 'خصم المنبع' },
        { header: 'الإجمالي' },
        { header: 'سيريال الضرائب' },
        { header: 'الاعتماد' },
        { header: 'ملغاة' },
      ],
      d.invoices.map((x) => [
        shownInvoiceNo(x),
        INVOICE_TYPE[x.type] ?? x.type,
        x.shipment.fileNo,
        x.shipment.client.name,
        day(x.invoiceDate),
        x.currency,
        num(x.subtotal),
        num(x.vatAmount),
        num(x.wht),
        num(x.total),
        x.taxSerial ?? '',
        APPROVAL[x.approvalStatus] ?? x.approvalStatus,
        x.voidedAt ? 'نعم' : '',
      ]),
    );
    sheet(
      i,
      'بنود الفواتير',
      [
        { header: 'رقم الفاتورة' },
        { header: 'البند' },
        { header: 'البيان', width: 40 },
        { header: 'الكمية' },
        { header: 'السعر' },
        { header: 'الإجمالي' },
      ],
      d.invoices.flatMap((x) =>
        x.lines.map((l) => [
          shownInvoiceNo(x),
          l.lineNo,
          l.description,
          num(l.quantity),
          num(l.unitPrice),
          num(l.total),
        ]),
      ),
    );
    out.push(['الفواتير.xlsx', i]);

    const k = book();
    sheet(
      k,
      'التحصيلات',
      [
        { header: 'التاريخ' },
        { header: 'العميل', width: 30 },
        { header: 'الشحنة' },
        { header: 'العملة' },
        { header: 'المبلغ' },
        { header: 'الطريقة' },
        { header: 'الحساب', width: 24 },
        { header: 'المرجع' },
        { header: 'الإيداع' },
        { header: 'الاعتماد' },
      ],
      d.collections.map((x) => [
        day(x.collectionDate),
        x.client.name,
        x.shipment?.fileNo ?? '',
        x.currency,
        num(x.amount),
        METHOD[x.method] ?? x.method,
        x.account.name,
        x.reference ?? x.chequeNo ?? '',
        DEPOSIT[x.depositStatus] ?? x.depositStatus,
        APPROVAL[x.approvalStatus] ?? x.approvalStatus,
      ]),
    );
    out.push(['التحصيلات.xlsx', k]);

    const m = book();
    sheet(
      m,
      'الحركات',
      [
        { header: 'التاريخ' },
        { header: 'الحساب', width: 26 },
        { header: 'العملة' },
        { header: 'وارد' },
        { header: 'منصرف' },
        { header: 'الرصيد بعدها' },
        { header: 'المصدر' },
      ],
      d.movements.map((x) => [
        day(x.movementDate),
        x.account.name,
        x.account.currency,
        x.direction === 'IN' ? num(x.amount) : null,
        x.direction === 'OUT' ? num(x.amount) : null,
        num(x.balanceAfter),
        x.source,
      ]),
    );
    out.push(['حركات الخزن والبنوك.xlsx', m]);
    return out;
  }

  /** Every paper's place in the ZIP: by shipment and section, by client, by finance document. */
  private paperFiles(d: Awaited<ReturnType<BackupExportService['read']>>) {
    const ext = (mime: string, fileName: string) =>
      mime === 'image/png'
        ? 'png'
        : mime === 'image/jpeg'
          ? 'jpg'
          : /\.(jpe?g|png)$/i.test(fileName)
            ? fileName.split('.').pop()!.toLowerCase()
            : 'pdf';
    const out: {
      ref: string;
      path: string;
      localKey: string | null;
      publicId: string;
    }[] = [];
    for (const s of d.shipments)
      for (const doc of s.documents)
        out.push({
          ref: `S${doc.id}`,
          path: `المستندات/${safe(s.fileNo)}/${SECTION_LABELS[doc.section]}/${doc.id}-${safe(doc.name)}.${ext(doc.mimeType, doc.fileName)}`,
          localKey: doc.localKey,
          publicId: doc.publicId,
        });
    for (const p of d.papers)
      out.push({
        ref: `P${p.id}`,
        path: `مستندات العملاء/${safe(p.client.name)}/${p.factory ? `${safe(p.factory.name)}/` : ''}${p.id}-${safe(p.title || p.type.name)}.${ext(p.mimeType, p.fileName)}`,
        localKey: p.localKey,
        publicId: p.publicId,
      });
    for (const a of d.attachments)
      out.push({
        ref: `F${a.id}`,
        path: `مرفقات المالية/${safe(`${a.docType}-${a.docId}`)}/${a.id}-${safe(a.name)}.${ext(a.mimeType, a.fileName)}`,
        localKey: a.localKey,
        publicId: a.publicId,
      });
    return out;
  }

  private viewer(
    d: Awaited<ReturnType<BackupExportService['read']>>,
    paths: Map<string, string>,
    period: string,
  ): ViewerData {
    const byShipment = new Map<number, typeof d.invoices>();
    for (const inv of d.invoices)
      byShipment.set(inv.shipmentId, [
        ...(byShipment.get(inv.shipmentId) ?? []),
        inv,
      ]);
    return {
      createdAt: day(new Date()),
      period,
      shipments: d.shipments.map((s) => {
        const kind = shipmentKind(s.direction, s.mode);
        return {
          fileNo: s.fileNo,
          kind: KIND_AR[kind] ?? kind,
          client: s.client.name,
          factory: s.factory.name,
          stage: stageLabel(kind, s.currentStage),
          bl: s.hblNumber ?? s.mblNumber ?? '',
          eta: day(s.eta),
          arrival: day(s.arrivalDate),
          docs: s.documents.map((doc) => ({
            name: doc.name,
            section: SECTION_LABELS[doc.section],
            path: paths.get(`S${doc.id}`) ?? null,
          })),
          invoices: (byShipment.get(s.id) ?? []).map((inv) => ({
            no: shownInvoiceNo(inv),
            date: day(inv.invoiceDate),
            total: `${Number(inv.total).toFixed(2)} ${inv.currency}`,
            status: inv.voidedAt
              ? 'ملغاة'
              : (APPROVAL[inv.approvalStatus] ?? inv.approvalStatus),
          })),
        };
      }),
      clients: d.clients.map((c) => ({
        name: c.name,
        factories: c.factories.map((f) => f.name),
        papers: d.papers
          .filter((p) => p.clientId === c.id)
          .map((p) => ({
            name: `${p.title || p.type.name}${p.factory ? ` — ${p.factory.name}` : ''}`,
            expiry: day(p.expiryDate),
            path: paths.get(`P${p.id}`) ?? null,
          })),
      })),
    };
  }

  private readme(period: string, missing: string[]) {
    return [
      'HAMMER LINE — نسخة كاملة من البيانات',
      `الفترة: ${period}`,
      `تاريخ الإنشاء: ${new Date().toISOString()}`,
      '',
      'المحتويات:',
      '- افتح.html: افتحه بأي متصفح لتصفح الشحنات ومستنداتها وفواتيرها والعملاء، بدون النظام وبدون إنترنت.',
      '- جداول إكسل: العملاء والمصانع، والشحنات، والفواتير وبنودها، والتحصيلات، وحركات الخزن والبنوك.',
      '- المستندات: مستندات كل شحنة في مجلد باسم رقم ملفها، مقسّمة بالخانة.',
      '- مستندات العملاء ومرفقات المالية.',
      '- قاعدة البيانات/hammer.dump: نسخة كاملة تُسترجع من صفحة النسخ الاحتياطي («رفع نسخة» ثم «استرجاع»).',
      '',
      'ملاحظات:',
      '- الملف محمي بكلمة سر وتشفير قوي: يُفتح ببرنامج فك ضغط يدعم كلمات السر مثل 7-Zip أو WinRAR.',
      '- قاعدة البيانات كاملة دائماً، والفترة تحدد الشحنات والفواتير والحركات والمستندات فقط.',
      '- الرقم القومي ورقم الهاتف في قاعدة البيانات مشفّران بمفتاح تشفير البيانات المحفوظ في ملف إعدادات النظام: احتفظ بنسخة منه بعيداً عن الخادم.',
      ...(missing.length
        ? ['', `ملفات تعذّر إحضارها (${missing.length}):`, ...missing]
        : []),
      '',
    ].join('\r\n');
  }
}
