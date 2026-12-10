import { BadRequestException, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { defaultIssuerId } from '../settings/issuing-companies';
import { EtaClient } from './eta-client';
import { etaDocument, EtaDocument, etaProblems } from './eta-document';

/** The invoices that go to the tax portal: our own CLEARANCE and TRUCKING. */
const SENT_TYPES = ['CLEARANCE', 'TRUCKING'] as const;

const INVOICE = {
  id: true,
  type: true,
  invoiceNo: true,
  invoiceDate: true,
  vatRate: true,
  total: true,
  approvalStatus: true,
  voidedAt: true,
  issuingCompanyId: true,
  etaStatus: true,
  etaUuid: true,
  etaLongId: true,
  etaSubmittedAt: true,
  etaError: true,
  lines: {
    select: { description: true, quantity: true, unitPrice: true, total: true },
    orderBy: { lineNo: 'asc' as const },
  },
  shipment: {
    select: {
      id: true,
      fileNo: true,
      certificateNo: true,
      client: { select: { name: true } },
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
  },
};

export interface SendResult {
  id: number;
  invoiceNo: string;
  ok: boolean;
  message?: string;
}

/**
 * The approved CLEARANCE and TRUCKING invoices sent to the tax portal (e-invoice), each
 * in the name of the company it was issued in, and their state read back.
 */
@Injectable()
export class EinvoiceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly eta: EtaClient,
  ) {}

  private async issuers() {
    const companies = await this.prisma.issuingCompany.findMany();
    const first = await defaultIssuerId(this.prisma);
    return (id: number | null) =>
      companies.find((c) => c.id === (id ?? first)) ?? null;
  }

  private receiver(f: {
    name: string;
    taxNumber: string;
    etaGovernorate: string | null;
    etaCity: string | null;
    etaStreet: string | null;
    etaBuildingNumber: string | null;
  }) {
    return {
      name: f.name,
      taxNumber: f.taxNumber.replace(/\D/g, ''),
      governorate: f.etaGovernorate,
      city: f.etaCity,
      street: f.etaStreet,
      buildingNumber: f.etaBuildingNumber,
    };
  }

  /**
   * The approved invoices and where each stands on the portal: not sent yet, waiting
   * for the portal's check, valid, or refused with the portal's reason; with what keeps
   * an unsent one from going.
   */
  async overview() {
    const [invoices, issuerOf] = await Promise.all([
      this.prisma.invoice.findMany({
        where: {
          type: { in: [...SENT_TYPES] },
          voidedAt: null,
          approvalStatus: 'APPROVED',
        },
        select: INVOICE,
        orderBy: [{ invoiceDate: 'desc' }, { id: 'desc' }],
        take: 500,
      }),
      this.issuers(),
    ]);
    const rows = invoices.map((i) => {
      const issuer = issuerOf(i.issuingCompanyId);
      const problems = i.etaStatus
        ? []
        : etaProblems(issuer, this.receiver(i.shipment.factory), i.type);
      const unavailable = issuer
        ? this.eta.unavailable(issuer.taxNumber)
        : null;
      return {
        id: i.id,
        type: i.type,
        invoiceNo: i.invoiceNo,
        invoiceDate: i.invoiceDate,
        total: i.total,
        shipment: { id: i.shipment.id, fileNo: i.shipment.fileNo },
        client: i.shipment.client.name,
        factory: i.shipment.factory.name,
        issuer: issuer?.name ?? null,
        etaStatus: i.etaStatus,
        etaUuid: i.etaUuid,
        etaSubmittedAt: i.etaSubmittedAt,
        etaError: i.etaError,
        url:
          i.etaStatus === 'VALID' && i.etaUuid && i.etaLongId
            ? this.eta.publicUrl(i.etaUuid, i.etaLongId)
            : null,
        problems,
        // ready: not sent (or refused, to send again), nothing missing, keys in place
        ready:
          (!i.etaStatus ||
            i.etaStatus === 'REJECTED' ||
            i.etaStatus === 'INVALID') &&
          !problems.length &&
          !unavailable,
        unavailable,
      };
    });
    const count = (f: (r: (typeof rows)[number]) => boolean) =>
      rows.filter(f).length;
    return {
      env: this.eta.env,
      version: this.eta.version,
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
   * Sends the chosen invoices (each company's together, with its keys). An invoice not
   * approved, not ours to send, already on the portal or with data missing is left out
   * with its reason; the portal's refusal is kept on the invoice to fix and send again.
   */
  async submit(actor: AuthUser, ids: number[]): Promise<SendResult[]> {
    if (!ids.length)
      throw new BadRequestException('اختر فاتورة واحدة على الأقل');
    const [invoices, issuerOf] = await Promise.all([
      this.prisma.invoice.findMany({
        where: { id: { in: ids } },
        select: INVOICE,
      }),
      this.issuers(),
    ]);
    const results: SendResult[] = [];
    const batches = new Map<
      string,
      { docs: EtaDocument[]; invoices: typeof invoices }
    >();
    for (const i of invoices) {
      const refuse = (message: string) =>
        results.push({ id: i.id, invoiceNo: i.invoiceNo, ok: false, message });
      if (i.voidedAt) {
        refuse('الفاتورة ملغاة');
        continue;
      }
      if (i.approvalStatus !== 'APPROVED') {
        refuse('تُرسَل الفاتورة بعد اعتمادها النهائي');
        continue;
      }
      if (i.etaStatus === 'SUBMITTED' || i.etaStatus === 'VALID') {
        refuse('أُرسلت الفاتورة إلى المنظومة من قبل');
        continue;
      }
      if (i.etaStatus === 'CANCELLED') {
        refuse('أُلغيت الفاتورة على المنظومة');
        continue;
      }
      const issuer = issuerOf(i.issuingCompanyId);
      const receiver = this.receiver(i.shipment.factory);
      const problems = etaProblems(issuer, receiver, i.type);
      if (problems.length || !issuer) {
        refuse(problems.join('، '));
        continue;
      }
      const unavailable = this.eta.unavailable(issuer.taxNumber);
      if (unavailable) {
        refuse(unavailable);
        continue;
      }
      const doc = etaDocument(
        {
          type: i.type as (typeof SENT_TYPES)[number],
          invoiceNo: i.invoiceNo,
          invoiceDate: i.invoiceDate,
          vatRate: i.vatRate,
          lines: i.lines,
          fileNo: i.shipment.fileNo,
          certificateNo: i.shipment.certificateNo,
        },
        issuer,
        receiver,
        this.eta.version,
      );
      const batch = batches.get(issuer.taxNumber) ?? { docs: [], invoices: [] };
      batch.docs.push(doc);
      batch.invoices.push(i);
      batches.set(issuer.taxNumber, batch);
    }

    for (const [taxNumber, batch] of batches) {
      let answer: Awaited<ReturnType<EtaClient['submit']>>;
      try {
        answer = await this.eta.submit(taxNumber, batch.docs);
      } catch (e) {
        for (const i of batch.invoices)
          results.push({
            id: i.id,
            invoiceNo: i.invoiceNo,
            ok: false,
            message: e instanceof Error ? e.message : String(e),
          });
        continue;
      }
      const now = new Date();
      for (const i of batch.invoices) {
        const accepted = answer.accepted.find(
          (a) => a.internalId === i.invoiceNo,
        );
        const rejected = answer.rejected.find(
          (r) => r.internalId === i.invoiceNo,
        );
        const data = accepted
          ? {
              etaStatus: 'SUBMITTED' as const,
              etaUuid: accepted.uuid,
              etaLongId: accepted.longId,
              etaSubmissionId: answer.submissionId,
              etaSubmittedAt: now,
              etaError: null,
            }
          : {
              etaStatus: 'REJECTED' as const,
              etaSubmissionId: answer.submissionId,
              etaSubmittedAt: now,
              etaError:
                rejected?.error || 'لم تُرجع المنظومة الفاتورة ضمن المقبول',
            };
        await this.prisma.$transaction(async (tx) => {
          await tx.invoice.update({ where: { id: i.id }, data });
          await this.audit.log(
            {
              userId: actor.id,
              action: 'UPDATE',
              entity: 'invoice',
              entityId: i.id,
              before: { etaStatus: i.etaStatus },
              after: data,
            },
            tx,
          );
        });
        results.push({
          id: i.id,
          invoiceNo: i.invoiceNo,
          ok: !!accepted,
          message: accepted ? undefined : (data.etaError ?? undefined),
        });
      }
    }
    return results;
  }

  /**
   * Reads back the state of the invoices waiting for the portal's check (the chosen
   * ones, or all of them): valid, or invalid with the steps' errors.
   */
  async refresh(ids?: number[]) {
    const [waiting, issuerOf] = await Promise.all([
      this.prisma.invoice.findMany({
        where: {
          etaStatus: 'SUBMITTED',
          etaUuid: { not: null },
          ...(ids?.length ? { id: { in: ids } } : {}),
        },
        select: { id: true, etaUuid: true, issuingCompanyId: true },
      }),
      this.issuers(),
    ]);
    let changed = 0;
    for (const i of waiting) {
      const issuer = issuerOf(i.issuingCompanyId);
      if (!issuer || this.eta.unavailable(issuer.taxNumber)) continue;
      const d = await this.eta.details(issuer.taxNumber, i.etaUuid!);
      const status =
        d.status === 'Valid'
          ? 'VALID'
          : d.status === 'Invalid'
            ? 'INVALID'
            : d.status === 'Rejected'
              ? 'REJECTED'
              : d.status === 'Cancelled'
                ? 'CANCELLED'
                : null;
      if (!status) continue;
      await this.prisma.invoice.update({
        where: { id: i.id },
        data: {
          etaStatus: status,
          ...(d.longId ? { etaLongId: d.longId } : {}),
          etaError: d.errors.length ? d.errors.join(' | ') : null,
        },
      });
      changed++;
    }
    return { checked: waiting.length, changed };
  }
}
