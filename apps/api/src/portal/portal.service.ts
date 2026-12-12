import { Injectable, NotFoundException } from '@nestjs/common';
import { DocumentSection, Prisma } from '@prisma/client';
import { ClientLedgerService } from '../finance/client-ledger.service';
import { ShipmentAccountService } from '../finance/shipment-account.service';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { shipmentKind, STAGE_FLOWS } from '../shipments/stages';

/** The parts of a shipment's documents its client sees: the shipping agency's and the scans. */
export const PORTAL_SECTIONS: DocumentSection[] = ['SHIPPING_AGENCY', 'SCANS'];

const SHIPMENT = {
  id: true,
  fileNo: true,
  direction: true,
  mode: true,
  commodity: true,
  hblNumber: true,
  mblNumber: true,
  loadType: true,
  containersCount: true,
  packagesCount: true,
  totalWeight: true,
  vesselName: true,
  eta: true,
  arrivalDate: true,
  releaseDate: true,
  deliveredToPortDate: true,
  shippedDate: true,
  currentStage: true,
  createdAt: true,
  factory: { select: { id: true, name: true } },
  loadingPort: { select: { name: true } },
  dischargePort: { select: { name: true } },
  containers: {
    select: { containerNo: true, type: true },
    orderBy: { seq: 'asc' },
  },
} satisfies Prisma.ShipmentSelect;

const INVOICE = {
  id: true,
  type: true,
  invoiceNo: true,
  invoiceDate: true,
  currency: true,
  total: true,
  taxSerial: true,
  etaStatus: true,
  supplement: true,
  shipment: { select: { id: true, fileNo: true } },
} satisfies Prisma.InvoiceSelect;

/** What of an invoice its print needs: never who worked on it inside, nor its approval notes. */
const PRINTED = [
  'id',
  'shipmentId',
  'type',
  'invoiceNo',
  'invoiceDate',
  'valueDate',
  'currency',
  'customerRef',
  'lines',
  'notes',
  'subtotal',
  'vatRate',
  'vatAmount',
  'wht',
  'total',
  'taxSerial',
  'etaUuid',
  'etaQr',
  'issuingCompany',
  'signers',
  'shipment',
  'approvalStatus',
  'voidedAt',
  'supplement',
] as const;

/**
 * The client portal: a client's own shipments (all its factories), their stages and the
 * documents it may see, its invoices once through their whole approval, and its account
 * statement. Every query is bound to the client of the account asking.
 */
@Injectable()
export class PortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: ShipmentAccountService,
    private readonly ledger: ClientLedgerService,
    private readonly settings: SettingsService,
  ) {}

  async me(clientId: number) {
    const client = await this.prisma.client.findUniqueOrThrow({
      where: { id: clientId },
      select: {
        id: true,
        name: true,
        factories: {
          where: { deletedAt: null },
          select: { id: true, name: true },
          orderBy: { name: 'asc' },
        },
      },
    });
    return client;
  }

  /** The company's own details, for the printed invoices and statement. */
  company() {
    return this.settings.company();
  }

  async shipments(clientId: number) {
    const rows = await this.prisma.shipment.findMany({
      where: { clientId },
      select: SHIPMENT,
      orderBy: { id: 'desc' },
    });
    return rows.map((s) => this.withStages(s));
  }

  async shipment(clientId: number, id: number) {
    const s = await this.prisma.shipment.findFirst({
      where: { id, clientId },
      select: {
        ...SHIPMENT,
        documents: {
          where: { deletedAt: null, section: { in: PORTAL_SECTIONS } },
          select: {
            id: true,
            name: true,
            section: true,
            url: true,
            mimeType: true,
            size: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!s) throw new NotFoundException('الشحنة غير موجودة');
    const invoices = await this.prisma.invoice.findMany({
      where: { shipmentId: id, ...this.approved() },
      select: INVOICE,
      orderBy: [{ invoiceDate: 'asc' }, { id: 'asc' }],
    });
    return { ...this.withStages(s), invoices };
  }

  invoices(clientId: number) {
    return this.prisma.invoice.findMany({
      where: { shipment: { clientId }, ...this.approved() },
      select: INVOICE,
      orderBy: [{ invoiceDate: 'desc' }, { id: 'desc' }],
    });
  }

  /** One of its approved invoices, as it prints (and nothing of how it was worked on). */
  async invoice(clientId: number, id: number) {
    const own = await this.prisma.invoice.findFirst({
      where: { id, shipment: { clientId }, ...this.approved() },
      select: { id: true },
    });
    if (!own) throw new NotFoundException('الفاتورة غير موجودة');
    const full = (await this.accounts.invoice(id)) as Record<string, unknown>;
    return Object.fromEntries(
      PRINTED.filter((k) => k in full).map((k) => [k, full[k]]),
    );
  }

  /** Its account statement: what counts (approved invoices, deposited collections) only. */
  async statement(clientId: number, from?: Date, to?: Date) {
    const ledger = await this.ledger.ledger(clientId, { from, to });
    return {
      ...ledger,
      client: { id: ledger.client.id, name: ledger.client.name },
      // nothing waiting for approval or deposit: what counts only
      currencies: ledger.currencies.map((c) => ({
        ...c,
        summary: {
          ...c.summary,
          pending: { count: 0, billed: '0', collected: '0' },
        },
        pending: [],
      })),
    };
  }

  private approved() {
    return {
      approvalStatus: 'APPROVED' as const,
      voidedAt: null,
    };
  }

  /** The shipment's stages in order, and where it is. */
  private withStages<
    T extends {
      direction: Parameters<typeof shipmentKind>[0];
      mode: Parameters<typeof shipmentKind>[1];
      currentStage: string;
    },
  >(s: T) {
    const kind = shipmentKind(s.direction, s.mode);
    const stages = STAGE_FLOWS[kind].map((x) => x.stage);
    return {
      ...s,
      kind,
      stages,
      stageIndex: stages.indexOf(s.currentStage as never),
    };
  }
}
