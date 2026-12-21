import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { EtaStatus, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { defaultIssuerId } from '../settings/issuing-companies';
import { createHash } from 'node:crypto';
import { EtaClient, EtaDetails } from './eta-client';
import {
  etaCanonical,
  etaDocument,
  EtaDocument,
  EtaInvoice,
  etaProblems,
} from './eta-document';

/** The invoices that go to the tax portal: our own CLEARANCE and TRUCKING. */
// a فاتورة إضافية with VAT goes as they do
const SENT_TYPES = ['CLEARANCE', 'TRUCKING', 'EXTRA'] as const;
type SentType = (typeof SENT_TYPES)[number];

const SHIPMENT = {
  select: {
    id: true,
    fileNo: true,
    certificateNo: true,
    client: { select: { id: true, name: true } },
    factory: {
      select: {
        name: true,
        taxNumber: true,
        etaGovernorate: true,
        etaCity: true,
        etaStreet: true,
        etaBuildingNumber: true,
      },
    },
  },
} as const;

const INVOICE = {
  id: true,
  createdAt: true,
  type: true,
  invoiceNo: true,
  invoiceDate: true,
  vatRate: true,
  total: true,
  approvalStatus: true,
  voidedAt: true,
  issuingCompanyId: true,
  taxSerial: true,
  etaStatus: true,
  etaUuid: true,
  etaLongId: true,
  etaSubmittedAt: true,
  etaError: true,
  lines: {
    select: { description: true, quantity: true, unitPrice: true, total: true },
    orderBy: { lineNo: 'asc' as const },
  },
  // the adjustments: after the sending, they go by a resend or by notes
  adjustments: {
    where: { status: 'APPLIED' },
    select: {
      deltaSubtotal: true,
      deltaVat: true,
      decidedAt: true,
      etaStatus: true,
    },
  },
  shipment: SHIPMENT,
} satisfies Prisma.InvoiceSelect;

/** An adjustment of an invoice already on the portal: a credit or a debit note. */
const NOTE = {
  id: true,
  description: true,
  quantity: true,
  oldUnitPrice: true,
  newUnitPrice: true,
  deltaSubtotal: true,
  deltaVat: true,
  adjustmentDate: true,
  decidedAt: true,
  etaNo: true,
  etaStatus: true,
  etaUuid: true,
  etaLongId: true,
  etaSubmittedAt: true,
  etaError: true,
  invoice: {
    select: {
      id: true,
      type: true,
      invoiceNo: true,
      vatRate: true,
      issuingCompanyId: true,
      invoiceDate: true,
      etaStatus: true,
      etaUuid: true,
      etaSubmittedAt: true,
      adjustments: INVOICE.adjustments,
      shipment: SHIPMENT,
    },
  },
} satisfies Prisma.InvoiceAdjustmentSelect;

type InvoiceRow = Prisma.InvoiceGetPayload<{ select: typeof INVOICE }>;
type NoteRow = Prisma.InvoiceAdjustmentGetPayload<{ select: typeof NOTE }>;

/** What the list and the sending deal with: an invoice, or a note on one. */
type Kind = 'INVOICE' | 'NOTE';

export interface SendResult {
  kind: Kind;
  id: number;
  invoiceNo: string;
  ok: boolean;
  message?: string;
  /** the sending it went in, to download as JSON (request and answer) */
  exchangeId?: string;
}

/** A document signed in the browser, by the signing program on the user's computer. */
export interface BrowserSignature {
  kind: Kind;
  id: number;
  /** the hash of the text that was signed: the document must not have changed since */
  hash: string;
  signature: string;
}

/** A document to sign: the text the portal checks the signature against. */
export interface ToSign {
  kind: Kind;
  id: number;
  invoiceNo: string;
  taxNumber: string;
  data: string;
  hash: string;
}

/** One document ready to go, in the name of its company. */
interface Queued {
  kind: Kind;
  id: number;
  no: string;
  /** its number on the portal (the tax serial, or its own number) */
  internalId: string;
  before: EtaStatus | null;
  taxNumber: string;
  doc: EtaDocument;
}

const textHash = (text: string) =>
  createHash('sha256').update(text, 'utf8').digest('hex');

const FROM_PORTAL: Record<EtaDetails['status'], EtaStatus | null> = {
  Submitted: null,
  Valid: 'VALID',
  Invalid: 'INVALID',
  Rejected: 'REJECTED',
  Cancelled: 'CANCELLED',
};

/** The portal takes an issuer's cancel this many days after the document was sent; then a note. */
export const ETA_CANCEL_DAYS = 7;
/** The oldest invoice date the portal takes on a document sent today. */
export const ETA_MAX_AGE_DAYS = 7;
/** An unsent invoice this many days from that limit is flagged: send it today. */
const AGE_WARN_DAYS = 3;
const DAY_MS = 86_400_000;

/** Whole days from one date to another (dates only, Cairo). */
const daysBetween = (from: Date, to: Date) =>
  Math.floor(
    (Date.parse(to.toISOString().slice(0, 10)) -
      Date.parse(from.toISOString().slice(0, 10))) /
      DAY_MS,
  );

/** Not on the portal yet, or refused: may be sent (again). */
const sendable = (s: EtaStatus | null) =>
  !s || s === 'REJECTED' || s === 'INVALID';

/**
 * The approved CLEARANCE and TRUCKING invoices sent to the tax portal (e-invoice), each
 * in the name of the company it was issued in, with the credit and debit notes of the
 * adjustments made after they were sent; their state read back, and a cancelling.
 */
@Injectable()
export class EinvoiceService implements OnModuleInit {
  private readonly logger = new Logger(EinvoiceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly eta: EtaClient,
  ) {}

  async onModuleInit() {
    await this.forgetTrials();
  }

  /**
   * On the real portal, what was sent to the test one is forgotten: those invoices are
   * not sent yet, and their notes start their numbers again. Never the other way: the
   * real sendings stay whatever ETA_ENV says.
   */
  async forgetTrials() {
    if (this.eta.env !== 'prod') return 0;
    const cleared = {
      etaStatus: null,
      etaUuid: null,
      etaLongId: null,
      etaSubmissionId: null,
      etaSubmittedAt: null,
      etaError: null,
      etaEnv: null,
    };
    // the e-invoice serials the test portal gave go with them
    await this.prisma
      .$executeRaw`UPDATE "invoices" SET "tax_serial" = NULL WHERE "eta_env" = 'preprod' AND "tax_serial" = "eta_uuid"`;
    const [notes, invoices] = await this.prisma.$transaction([
      this.prisma.invoiceAdjustment.updateMany({
        where: { etaEnv: 'preprod' },
        data: { ...cleared, etaNo: null },
      }),
      this.prisma.invoice.updateMany({
        where: { etaEnv: 'preprod' },
        data: cleared,
      }),
    ]);
    const n = notes.count + invoices.count;
    if (n)
      this.logger.log(
        `forgot ${invoices.count} invoice(s) and ${notes.count} note(s) sent to the test portal`,
      );
    return n;
  }

  /**
   * The portal's PDF of a valid invoice or note: kept here the first time (when it turned
   * valid, or when first asked), then served from here.
   */
  async pdf(kind: 'INVOICE' | 'NOTE', id: number) {
    const doc =
      kind === 'INVOICE'
        ? await this.prisma.invoice.findUnique({
            where: { id },
            select: {
              etaUuid: true,
              etaStatus: true,
              issuingCompanyId: true,
              invoiceNo: true,
              taxSerial: true,
            },
          })
        : await this.prisma.invoiceAdjustment
            .findUnique({
              where: { id },
              select: {
                etaUuid: true,
                etaStatus: true,
                etaNo: true,
                invoice: { select: { issuingCompanyId: true } },
              },
            })
            .then((n) =>
              n
                ? {
                    etaUuid: n.etaUuid,
                    etaStatus: n.etaStatus,
                    issuingCompanyId: n.invoice.issuingCompanyId,
                    invoiceNo: n.etaNo ?? `NOTE-${id}`,
                    taxSerial: null,
                  }
                : null,
            );
    if (!doc) throw new NotFoundException('الفاتورة غير موجودة');
    if (doc.etaStatus !== 'VALID' || !doc.etaUuid)
      throw new BadRequestException(
        'نسخة الضرائب للفاتورة الصحيحة على المنظومة فقط',
      );
    const kept = await this.prisma.etaPdf.findUnique({
      where: { etaUuid: doc.etaUuid },
    });
    const name = `${doc.taxSerial && doc.taxSerial !== doc.etaUuid ? doc.taxSerial : doc.invoiceNo}-ETA.pdf`;
    if (kept) return { bytes: Buffer.from(kept.bytes), name };
    const issuer = (await this.issuers())(doc.issuingCompanyId);
    if (!issuer) throw new BadRequestException('لا توجد شركة مُصدِرة');
    return { bytes: await this.keepPdf(issuer.taxNumber, doc.etaUuid), name };
  }

  private async keepPdf(taxNumber: string, uuid: string) {
    const bytes = await this.eta.pdf(taxNumber, uuid);
    const kept = new Uint8Array(bytes);
    await this.prisma.etaPdf.upsert({
      where: { etaUuid: uuid },
      update: { bytes: kept, fetchedAt: new Date() },
      create: { etaUuid: uuid, bytes: kept },
    });
    return bytes;
  }

  private async issuers() {
    const companies = await this.prisma.issuingCompany.findMany();
    const first = await defaultIssuerId(this.prisma);
    return (id: number | null) =>
      companies.find((c) => c.id === (id ?? first)) ?? null;
  }

  private receiver(f: InvoiceRow['shipment']['factory']) {
    return {
      name: f.name,
      taxNumber: f.taxNumber.replace(/\D/g, ''),
      governorate: f.etaGovernorate,
      city: f.etaCity,
      street: f.etaStreet,
      buildingNumber: f.etaBuildingNumber,
    };
  }

  /** The adjustments made after their invoice was sent, on an invoice valid there. */
  private notesWhere(ids?: number[]): Prisma.InvoiceAdjustmentWhereInput {
    return {
      ...(ids ? { id: { in: ids } } : {}),
      status: 'APPLIED',
      invoice: {
        type: { in: [...SENT_TYPES] },
        voidedAt: null,
        etaStatus: { in: ['VALID', 'CANCELLED'] },
      },
    };
  }

  /** An adjustment after its invoice was sent that goes as a note: the invoice may not be resent. */
  private isNote(n: NoteRow) {
    return (
      !!n.invoice.etaSubmittedAt &&
      !!n.decidedAt &&
      n.decidedAt > n.invoice.etaSubmittedAt &&
      !n.deltaSubtotal.isZero() &&
      (!!n.etaStatus || !this.resendState(n.invoice)?.canResend)
    );
  }

  /**
   * A valid invoice changed after it was sent: by how much, and until when it may be
   * cancelled and sent again as it is now (within the portal's cancel days, its date
   * still taken, no note sent on it); after that its changes go as notes.
   */
  resendState(
    i: {
      invoiceDate: Date;
      etaStatus: EtaStatus | null;
      etaUuid: string | null;
      etaSubmittedAt: Date | null;
      adjustments: {
        deltaSubtotal: Prisma.Decimal;
        deltaVat: Prisma.Decimal;
        decidedAt: Date | null;
        etaStatus: EtaStatus | null;
      }[];
    },
    now = new Date(),
  ) {
    if (i.etaStatus !== 'VALID' || !i.etaUuid || !i.etaSubmittedAt) return null;
    const after = i.adjustments.filter(
      (a) => a.decidedAt && a.decidedAt > i.etaSubmittedAt!,
    );
    if (!after.length) return null;
    const change = after.reduce(
      (t, a) => t.plus(a.deltaSubtotal).plus(a.deltaVat),
      new Prisma.Decimal(0),
    );
    const until = new Date(
      i.etaSubmittedAt.getTime() + ETA_CANCEL_DAYS * DAY_MS,
    );
    const why =
      until < now
        ? 'مضت مهلة الإلغاء على البوابة: تُرسَل التعديلات إشعاراتٍ'
        : daysBetween(i.invoiceDate, now) > ETA_MAX_AGE_DAYS
          ? 'تاريخ الفاتورة أقدم مما تقبله البوابة: تُرسَل التعديلات إشعاراتٍ'
          : after.some((a) => a.etaStatus)
            ? 'أُرسل إشعار على الفاتورة: تُرسَل باقي التعديلات إشعاراتٍ'
            : null;
    return { change, until, canResend: !why, why };
  }

  /** The note's number: the invoice's -C1, -C2 … (credit) or -D1 … (debit). */
  private async noteNo(n: NoteRow) {
    if (n.etaNo) return n.etaNo;
    const letter = n.deltaSubtotal.lt(0) ? 'C' : 'D';
    const taken = await this.prisma.invoiceAdjustment.count({
      where: {
        invoiceId: n.invoice.id,
        etaNo: { startsWith: `${n.invoice.invoiceNo}-${letter}` },
      },
    });
    return `${n.invoice.invoiceNo}-${letter}${taken + 1}`;
  }

  private noteDocument(n: NoteRow, no: string): EtaInvoice {
    const amount = n.deltaSubtotal.abs();
    return {
      type: n.invoice.type as SentType,
      documentType: n.deltaSubtotal.lt(0) ? 'C' : 'D',
      references: [n.invoice.etaUuid!],
      invoiceNo: no,
      invoiceDate: n.adjustmentDate ?? n.decidedAt!,
      issuedOn: n.decidedAt ?? undefined,
      vatRate: n.invoice.vatRate,
      lines: [
        {
          description: n.description,
          quantity: n.quantity,
          unitPrice: n.newUnitPrice.minus(n.oldUnitPrice).abs(),
          total: amount,
        },
      ],
      fileNo: n.invoice.shipment.fileNo,
      certificateNo: n.invoice.shipment.certificateNo,
    };
  }

  private url(
    status: EtaStatus | null,
    uuid: string | null,
    longId: string | null,
  ) {
    return status === 'VALID' && uuid && longId
      ? this.eta.publicUrl(uuid, longId)
      : null;
  }

  /**
   * The approved invoices (and the notes on the sent ones) and where each stands on the
   * portal: not sent yet, waiting for the portal's check, valid, or refused with the
   * portal's reason; with what keeps an unsent one from going.
   */
  /** hideSpecial: the special-case clients' (حالة خاصة) invoices left out. */
  async overview(hideSpecial = false) {
    const [invoices, notes, issuerOf] = await Promise.all([
      this.prisma.invoice.findMany({
        where: {
          type: { in: [...SENT_TYPES] },
          // a فاتورة إضافية goes to the portal only with VAT
          NOT: { type: 'EXTRA', vatRate: 0 },
          voidedAt: null,
          approvalStatus: 'APPROVED',
          ...(hideSpecial
            ? { shipment: { client: { specialCase: false } } }
            : {}),
        },
        select: INVOICE,
        orderBy: [{ invoiceDate: 'desc' }, { id: 'desc' }],
        take: 500,
      }),
      this.prisma.invoiceAdjustment.findMany({
        where: this.notesWhere(),
        select: NOTE,
        orderBy: { id: 'desc' },
        take: 500,
      }),
      this.issuers(),
    ]);
    const row = (
      kind: Kind,
      i: {
        id: number;
        type: string;
        no: string;
        date: Date;
        total: Prisma.Decimal;
        issuingCompanyId: number | null;
        etaStatus: EtaStatus | null;
        etaUuid: string | null;
        etaLongId: string | null;
        etaSubmittedAt: Date | null;
        etaError: string | null;
        shipment: InvoiceRow['shipment'];
        /** the invoice itself, or a note's invoice: what a click opens */
        invoiceId: number;
        of?: string;
        credit?: boolean;
        taxSerial?: string | null;
        resend?: ReturnType<EinvoiceService['resendState']>;
      },
    ) => {
      const issuer = issuerOf(i.issuingCompanyId);
      const problems = i.etaStatus
        ? []
        : etaProblems(issuer, this.receiver(i.shipment.factory), i.type);
      const unavailable = issuer
        ? this.eta.unavailable(issuer.taxNumber)
        : null;
      // not on the portal yet: the days left before its date is too old for it
      const daysLeft = ETA_MAX_AGE_DAYS - daysBetween(i.date, new Date());
      return {
        kind,
        id: i.id,
        type: i.type,
        invoiceNo: i.no,
        /** a note's invoice */
        of: i.of ?? null,
        invoiceId: i.invoiceId,
        credit: i.credit ?? null,
        invoiceDate: i.date,
        total: i.total,
        shipment: { id: i.shipment.id, fileNo: i.shipment.fileNo },
        client: i.shipment.client.name,
        clientId: i.shipment.client.id,
        factory: i.shipment.factory.name,
        issuer: issuer?.name ?? null,
        etaStatus: i.etaStatus,
        etaUuid: i.etaUuid,
        etaSubmittedAt: i.etaSubmittedAt,
        etaError: i.etaError,
        url: this.url(i.etaStatus, i.etaUuid, i.etaLongId),
        taxSerial: i.taxSerial ?? null,
        /** a valid invoice changed after it was sent: resent within the cancel days, or notes */
        changedAfterSending: i.resend
          ? {
              change: i.resend.change.toFixed(2),
              resendUntil: i.resend.until,
              canResend: i.resend.canResend,
              why: i.resend.why,
            }
          : null,
        ageWarning:
          sendable(i.etaStatus) && daysLeft <= AGE_WARN_DAYS
            ? daysLeft < 0
              ? 'تاريخها أقدم مما تقبله البوابة: قد تُرفَض'
              : 'تاريخها يقترب من حد البوابة: أرسلها اليوم'
            : null,
        problems,
        // ready: not sent (or refused, to send again), nothing missing, keys in place
        ready: sendable(i.etaStatus) && !problems.length && !unavailable,
        unavailable,
      };
    };
    const rows = [
      ...notes
        .filter((n) => this.isNote(n))
        .map((n) => {
          const credit = n.deltaSubtotal.lt(0);
          return row('NOTE', {
            id: n.id,
            invoiceId: n.invoice.id,
            type: n.invoice.type,
            no: n.etaNo ?? `${n.invoice.invoiceNo}-${credit ? 'C' : 'D'}`,
            date: n.adjustmentDate ?? n.decidedAt!,
            total: n.deltaSubtotal.plus(n.deltaVat).abs(),
            issuingCompanyId: n.invoice.issuingCompanyId,
            etaStatus: n.etaStatus,
            etaUuid: n.etaUuid,
            etaLongId: n.etaLongId,
            etaSubmittedAt: n.etaSubmittedAt,
            etaError: n.etaError,
            shipment: n.invoice.shipment,
            of: n.invoice.invoiceNo,
            credit,
          });
        }),
      ...invoices.map((i) =>
        row('INVOICE', {
          ...i,
          invoiceId: i.id,
          no: i.invoiceNo,
          date: i.invoiceDate,
          resend: this.resendState(i),
        }),
      ),
    ];
    const count = (f: (r: (typeof rows)[number]) => boolean) =>
      rows.filter(f).length;
    return {
      env: this.eta.env,
      version: this.eta.version,
      /** who signs: the signing service by the server, or the program on the user's computer */
      signing: this.eta.serverSigns
        ? ('server' as const)
        : ('browser' as const),
      signer: await this.eta.signerStatus(),
      counts: {
        notSent: count((r) => !r.etaStatus),
        ready: count((r) => r.ready),
        submitted: count((r) => r.etaStatus === 'SUBMITTED'),
        refused: count(
          (r) => r.etaStatus === 'REJECTED' || r.etaStatus === 'INVALID',
        ),
        valid: count((r) => r.etaStatus === 'VALID'),
      },
      invoices: rows,
    };
  }

  /**
   * Sends the chosen invoices and notes (each company's together, with its keys). One
   * not approved, not ours to send, already on the portal or with data missing is left
   * out with its reason; the portal's refusal is kept on it to fix and send again.
   */
  async submit(
    actor: AuthUser,
    invoiceIds: number[],
    noteIds: number[] = [],
    signatures?: BrowserSignature[],
  ): Promise<SendResult[]> {
    const inBrowser = !!signatures;
    const version = inBrowser || this.eta.serverSigns ? '1.0' : '0.9';
    const { results, queued } = await this.collect(
      invoiceIds,
      noteIds,
      version,
    );
    const batches = new Map<string, { docs: EtaDocument[]; items: Queued[] }>();
    for (const q of queued) {
      const refuse = (message: string) =>
        results.push({
          kind: q.kind,
          id: q.id,
          invoiceNo: q.no,
          ok: false,
          message,
        });
      let signature: string | undefined;
      if (inBrowser) {
        const s = signatures.find((x) => x.kind === q.kind && x.id === q.id);
        if (!s) {
          refuse('لم يوقّعها برنامج التوقيع: أرسلها مرة أخرى');
          continue;
        }
        if (s.hash !== textHash(etaCanonical(q.doc))) {
          refuse('تغيّرت الفاتورة بعد تجهيزها للتوقيع: أرسلها مرة أخرى');
          continue;
        }
        signature = s.signature;
      } else if (this.eta.env === 'prod' && !this.eta.serverSigns) {
        refuse(
          'لا تُرسَل إلى المنظومة الحقيقية بدون توقيع: أرسلها من صفحة الفاتورة الإلكترونية وبرنامج التوقيع يعمل على جهازك والتوكن مركَّب',
        );
        continue;
      }
      const batch = batches.get(q.taxNumber) ?? { docs: [], items: [] };
      batch.docs.push(
        signature
          ? Object.assign({}, q.doc, {
              signatures: [{ signatureType: 'I', value: signature }],
            })
          : q.doc,
      );
      batch.items.push(q);
      batches.set(q.taxNumber, batch);
    }
    return this.send(actor, batches, results, inBrowser);
  }

  /**
   * The chosen invoices and notes as the portal will check them (version 1.0), for the
   * signing program on the user's computer to sign; those that cannot go, with why.
   * `resend`: a valid invoice changed after it was sent, signed before it is cancelled.
   */
  async prepare(
    invoiceIds: number[],
    noteIds: number[] = [],
    resend = false,
  ): Promise<{ documents: ToSign[]; refused: SendResult[] }> {
    const { results, queued } = await this.collect(
      invoiceIds,
      noteIds,
      '1.0',
      resend,
    );
    return {
      refused: results,
      documents: queued.map((q) => {
        const data = etaCanonical(q.doc);
        return {
          kind: q.kind,
          id: q.id,
          invoiceNo: q.no,
          taxNumber: q.taxNumber,
          data,
          hash: textHash(data),
        };
      }),
    };
  }

  /** The documents that may go, each built for its company, and those that may not. */
  private async collect(
    invoiceIds: number[],
    noteIds: number[],
    version: '1.0' | '0.9',
    resend = false,
  ): Promise<{ results: SendResult[]; queued: Queued[] }> {
    if (!invoiceIds.length && !noteIds.length)
      throw new BadRequestException('اختر فاتورة واحدة على الأقل');
    const [invoices, notes, issuerOf] = await Promise.all([
      invoiceIds.length
        ? this.prisma.invoice.findMany({
            where: { id: { in: invoiceIds } },
            select: INVOICE,
          })
        : [],
      noteIds.length
        ? this.prisma.invoiceAdjustment.findMany({
            where: { id: { in: noteIds } },
            select: NOTE,
          })
        : [],
      this.issuers(),
    ]);
    const results: SendResult[] = [];
    const queued: Queued[] = [];
    const queue = (
      kind: Kind,
      id: number,
      no: string,
      before: EtaStatus | null,
      issuingCompanyId: number | null,
      receiver: ReturnType<EinvoiceService['receiver']>,
      type: string,
      doc: () => EtaInvoice,
    ) => {
      const refuse = (message: string) =>
        results.push({ kind, id, invoiceNo: no, ok: false, message });
      const issuer = issuerOf(issuingCompanyId);
      const problems = etaProblems(issuer, receiver, type);
      if (problems.length || !issuer) return refuse(problems.join('، '));
      const unavailable = this.eta.unavailable(issuer.taxNumber);
      if (unavailable) return refuse(unavailable);
      const built = etaDocument(doc(), issuer, receiver, version);
      queued.push({
        kind,
        id,
        no,
        internalId: built.internalID,
        before,
        taxNumber: issuer.taxNumber,
        doc: built,
      });
    };

    for (const i of invoices) {
      const refuse = (message: string) =>
        results.push({
          kind: 'INVOICE',
          id: i.id,
          invoiceNo: i.invoiceNo,
          ok: false,
          message,
        });
      if (i.voidedAt) refuse('الفاتورة ملغاة');
      else if (i.approvalStatus !== 'APPROVED')
        refuse('تُرسَل الفاتورة بعد اعتمادها النهائي');
      else if (
        resend &&
        i.etaStatus === 'VALID' &&
        this.resendState(i)?.canResend
      )
        queue(
          'INVOICE',
          i.id,
          i.invoiceNo,
          null,
          i.issuingCompanyId,
          this.receiver(i.shipment.factory),
          i.type,
          () => this.invoiceDocument(i),
        );
      else if (i.etaStatus === 'SUBMITTED' || i.etaStatus === 'VALID')
        refuse('أُرسلت الفاتورة إلى المنظومة من قبل');
      else if (i.etaStatus === 'CANCELLED')
        refuse('أُلغيت الفاتورة على المنظومة');
      else
        queue(
          'INVOICE',
          i.id,
          i.invoiceNo,
          i.etaStatus,
          i.issuingCompanyId,
          this.receiver(i.shipment.factory),
          i.type,
          () => this.invoiceDocument(i),
        );
    }
    for (const n of notes) {
      const no = await this.noteNo(n);
      const refuse = (message: string) =>
        results.push({
          kind: 'NOTE',
          id: n.id,
          invoiceNo: no,
          ok: false,
          message,
        });
      if (!this.isNote(n) || n.invoice.etaStatus !== 'VALID')
        refuse(
          'يُرسَل الإشعار على فاتورة صحيحة على المنظومة، عُدِّلت بعد إرسالها',
        );
      else if (!sendable(n.etaStatus))
        refuse('أُرسل الإشعار إلى المنظومة من قبل');
      else
        queue(
          'NOTE',
          n.id,
          no,
          n.etaStatus,
          n.invoice.issuingCompanyId,
          this.receiver(n.invoice.shipment.factory),
          n.invoice.type,
          () => this.noteDocument(n, no),
        );
    }
    return { results, queued };
  }

  private invoiceDocument(i: InvoiceRow): EtaInvoice {
    return {
      type: i.type as SentType,
      invoiceNo: i.invoiceNo,
      // the tax serial typed for it (as the old system sent it); never the portal's uuid
      internalId:
        i.taxSerial && i.taxSerial !== i.etaUuid ? i.taxSerial : i.invoiceNo,
      invoiceDate: i.invoiceDate,
      issuedOn: i.createdAt,
      vatRate: i.vatRate,
      lines: i.lines,
      fileNo: i.shipment.fileNo,
      certificateNo: i.shipment.certificateNo,
    };
  }

  /** A sending to the portal as it went (request and answer), to download as JSON. */
  exchange(id: string) {
    const x = this.eta.exchange(id);
    if (!x)
      throw new NotFoundException(
        'لم يعد هذا الإرسال محفوظًا (تُحفظ آخر 20 عملية إرسال حتى يُعاد تشغيل النظام)',
      );
    return x;
  }

  /** Sends each company's documents together and keeps what the portal said of each. */
  private async send(
    actor: AuthUser,
    batches: Map<string, { docs: EtaDocument[]; items: Queued[] }>,
    results: SendResult[],
    signedAlready: boolean,
  ): Promise<SendResult[]> {
    for (const [taxNumber, batch] of batches) {
      let answer: Awaited<ReturnType<EtaClient['submit']>>;
      try {
        answer = await this.eta.submit(taxNumber, batch.docs, signedAlready);
      } catch (e) {
        for (const it of batch.items)
          results.push({
            kind: it.kind,
            id: it.id,
            invoiceNo: it.no,
            ok: false,
            message: e instanceof Error ? e.message : String(e),
            exchangeId: (e as { exchangeId?: string }).exchangeId,
          });
        continue;
      }
      const now = new Date();
      for (const it of batch.items) {
        const accepted = answer.accepted.find(
          (a) => a.internalId === it.internalId,
        );
        const rejected = answer.rejected.find(
          (r) => r.internalId === it.internalId,
        );
        const data = accepted
          ? {
              etaStatus: 'SUBMITTED' as const,
              etaUuid: accepted.uuid,
              etaLongId: accepted.longId,
              etaSubmissionId: answer.submissionId,
              etaSubmittedAt: now,
              etaError: null,
              etaEnv: this.eta.env,
            }
          : {
              etaStatus: 'REJECTED' as const,
              etaSubmissionId: answer.submissionId,
              etaSubmittedAt: now,
              etaEnv: this.eta.env,
              etaError:
                rejected?.error || 'لم تُرجع المنظومة المستند ضمن المقبول',
            };
        await this.prisma.$transaction(async (tx) => {
          if (it.kind === 'INVOICE')
            await tx.invoice.update({ where: { id: it.id }, data });
          else
            await tx.invoiceAdjustment.update({
              where: { id: it.id },
              data: { ...data, etaNo: it.no },
            });
          await this.audit.log(
            {
              userId: actor.id,
              action: 'UPDATE',
              entity: it.kind === 'INVOICE' ? 'invoice' : 'invoice_adjustment',
              entityId: it.id,
              before: { etaStatus: it.before },
              after: data,
            },
            tx,
          );
        });
        results.push({
          kind: it.kind,
          id: it.id,
          invoiceNo: it.no,
          ok: !!accepted,
          message: accepted ? undefined : (data.etaError ?? undefined),
          exchangeId: answer.exchangeId,
        });
      }
    }
    return results;
  }

  /**
   * Reads back the state of the invoices and notes waiting for the portal's check (the
   * chosen ones, or all of them): valid, or invalid with the steps' errors.
   */
  async refresh(invoiceIds?: number[], noteIds?: number[]) {
    const chosen = !!(invoiceIds?.length || noteIds?.length);
    const [invoices, notes, issuerOf] = await Promise.all([
      this.prisma.invoice.findMany({
        where: {
          etaStatus: 'SUBMITTED',
          etaUuid: { not: null },
          ...(chosen ? { id: { in: invoiceIds ?? [] } } : {}),
        },
        select: { id: true, etaUuid: true, issuingCompanyId: true },
      }),
      this.prisma.invoiceAdjustment.findMany({
        where: {
          etaStatus: 'SUBMITTED',
          etaUuid: { not: null },
          ...(chosen ? { id: { in: noteIds ?? [] } } : {}),
        },
        select: {
          id: true,
          etaUuid: true,
          invoice: { select: { issuingCompanyId: true } },
        },
      }),
      this.issuers(),
    ]);
    const waiting = [
      ...invoices.map((i) => ({ kind: 'INVOICE' as const, ...i })),
      ...notes.map((n) => ({
        kind: 'NOTE' as const,
        id: n.id,
        etaUuid: n.etaUuid,
        issuingCompanyId: n.invoice.issuingCompanyId,
      })),
    ];
    let changed = 0;
    for (const w of waiting) {
      const issuer = issuerOf(w.issuingCompanyId);
      if (!issuer || this.eta.unavailable(issuer.taxNumber)) continue;
      const d = await this.eta.details(issuer.taxNumber, w.etaUuid!);
      const status = FROM_PORTAL[d.status];
      if (!status) continue;
      const data = {
        etaStatus: status,
        ...(d.longId ? { etaLongId: d.longId } : {}),
        etaError: d.errors.length ? d.errors.join(' | ') : null,
      };
      // valid: the portal's own PDF is kept at once (tried again when first asked)
      if (status === 'VALID')
        await this.keepPdf(issuer.taxNumber, w.etaUuid!).catch(() => undefined);
      if (w.kind === 'INVOICE') {
        await this.prisma.invoice.update({ where: { id: w.id }, data });
        // valid without a tax serial typed for it: the portal's uuid is its serial
        if (status === 'VALID')
          await this.prisma.invoice.updateMany({
            where: { id: w.id, taxSerial: null },
            data: { taxSerial: w.etaUuid },
          });
      } else
        await this.prisma.invoiceAdjustment.update({
          where: { id: w.id },
          data,
        });
      changed++;
    }
    return { checked: waiting.length, changed };
  }

  /**
   * A valid invoice changed after it was sent, within the portal's cancel days: cancelled
   * there with the reason, then sent again as it is now, with its own number and date.
   * Its notes are not needed; the portal gives it a new uuid (its e-invoice serial).
   */
  async resend(
    actor: AuthUser,
    id: number,
    reason: string,
    signatures?: BrowserSignature[],
  ) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      select: INVOICE,
    });
    if (!invoice) throw new NotFoundException('الفاتورة غير موجودة');
    const state = this.resendState(invoice);
    if (!state)
      throw new BadRequestException(
        'تُعاد إلى المنظومة فاتورةٌ صحيحة عليها عُدِّلت بعد إرسالها',
      );
    if (!state.canResend) throw new BadRequestException(state.why);
    // what would stop it going again stops the cancel too
    const issuer = (await this.issuers())(invoice.issuingCompanyId);
    const problems = etaProblems(
      issuer,
      this.receiver(invoice.shipment.factory),
      invoice.type,
    );
    if (problems.length || !issuer)
      throw new BadRequestException(problems.join('، '));
    const unavailable = this.eta.unavailable(issuer.taxNumber);
    if (unavailable) throw new BadRequestException(unavailable);
    // signed before the cancel: it must be able to go again right after
    if (signatures) {
      const { queued } = await this.collect([id], [], '1.0', true);
      const s = signatures.find((x) => x.kind === 'INVOICE' && x.id === id);
      if (!queued[0] || !s || s.hash !== textHash(etaCanonical(queued[0].doc)))
        throw new BadRequestException(
          'تغيّرت الفاتورة بعد تجهيزها للتوقيع: أعد المحاولة',
        );
    } else if (this.eta.env === 'prod' && !this.eta.serverSigns)
      throw new BadRequestException(
        'لا تُرسَل إلى المنظومة الحقيقية بدون توقيع: برنامج التوقيع على جهازك يوقّعها',
      );
    await this.eta.cancel(issuer.taxNumber, invoice.etaUuid!, reason);
    const cleared = {
      etaStatus: null,
      etaUuid: null,
      etaLongId: null,
      etaSubmissionId: null,
      etaSubmittedAt: null,
      etaError: null,
      etaEnv: null,
      // the serial typed for it stays (it goes again under it); the portal's uuid goes
      ...(invoice.taxSerial === invoice.etaUuid ? { taxSerial: null } : {}),
    };
    await this.prisma.$transaction(async (tx) => {
      await tx.invoice.update({ where: { id }, data: cleared });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: 'invoice',
          entityId: id,
          before: {
            etaStatus: invoice.etaStatus,
            etaUuid: invoice.etaUuid,
            taxSerial: invoice.taxSerial,
          },
          after: { ...cleared, cancelledOnPortal: true, reason },
        },
        tx,
      );
    });
    const [result] = await this.submit(actor, [id], [], signatures);
    return result;
  }

  /**
   * Cancels a valid invoice or note on the portal, with the reason (the portal allows it
   * only for a few days after it was issued, and says so when it is too late).
   */
  async cancel(actor: AuthUser, kind: Kind, id: number, reason: string) {
    const issuerOf = await this.issuers();
    const doc =
      kind === 'INVOICE'
        ? await this.prisma.invoice.findUnique({
            where: { id },
            select: {
              etaStatus: true,
              etaUuid: true,
              issuingCompanyId: true,
            },
          })
        : await this.prisma.invoiceAdjustment
            .findUnique({
              where: { id },
              select: {
                etaStatus: true,
                etaUuid: true,
                invoice: { select: { issuingCompanyId: true } },
              },
            })
            .then((n) =>
              n
                ? {
                    etaStatus: n.etaStatus,
                    etaUuid: n.etaUuid,
                    issuingCompanyId: n.invoice.issuingCompanyId,
                  }
                : null,
            );
    if (!doc) throw new NotFoundException('المستند غير موجود');
    if (doc.etaStatus !== 'VALID' || !doc.etaUuid)
      throw new BadRequestException(
        'يُلغى على المنظومة ما كان صحيحًا عليها فقط',
      );
    const issuer = issuerOf(doc.issuingCompanyId);
    const unavailable = issuer
      ? this.eta.unavailable(issuer.taxNumber)
      : 'لا توجد شركة مُصدِرة';
    if (unavailable || !issuer) throw new BadRequestException(unavailable);
    await this.eta.cancel(issuer.taxNumber, doc.etaUuid, reason);
    const data = { etaStatus: 'CANCELLED' as const, etaError: null };
    await this.prisma.$transaction(async (tx) => {
      if (kind === 'INVOICE') await tx.invoice.update({ where: { id }, data });
      else await tx.invoiceAdjustment.update({ where: { id }, data });
      await this.audit.log(
        {
          userId: actor.id,
          action: 'UPDATE',
          entity: kind === 'INVOICE' ? 'invoice' : 'invoice_adjustment',
          entityId: id,
          before: { etaStatus: 'VALID' },
          after: { ...data, reason },
        },
        tx,
      );
    });
    return { ok: true };
  }
}
