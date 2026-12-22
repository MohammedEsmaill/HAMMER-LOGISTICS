import { missingDocumentsWhere, missingSections } from './document-sections';
import { MatchMode } from '../common/arabic-search';
import { shipmentSearch } from './shipment-search';
import { transportSupplierOf } from './transport-supplier';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../auth/auth-user';
import { Page, pageArgs } from '../common/dto/list-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { shipmentScope } from './access-scope';
import { DOCUMENT_SELECT } from './shipment-documents.service';
import { ShipmentsQueryDto } from './dto/shipments-query.dto';
import { STAGE_FLOWS, shipmentKind, stageLabel } from './stages';
import { deliveryMissing } from './export-containers';

const NAME = { select: { id: true, name: true } } as const;
const FULL_NAME = { select: { id: true, fullName: true } } as const;
const PORT = {
  select: { id: true, name: true, code: true, kind: true },
} as const;

const LIST_SELECT = {
  id: true,
  fileNo: true,
  direction: true,
  mode: true,
  currentStage: true,
  hblNumber: true,
  mblNumber: true,
  referenceNumber: true,
  commodity: true,
  containersCount: true,
  eta: true,
  notificationDate: true,
  createdAt: true,
  client: { select: { id: true, name: true, specialCase: true } },
  operationEmployee: FULL_NAME,
  clearer: FULL_NAME,
  // the parts that have a file: «المستندات» complete or not
  documents: {
    where: { deletedAt: null },
    select: { section: true },
    distinct: ['section'],
  },
} satisfies Prisma.ShipmentSelect;

/** The most rows one shipments report holds. */
const REPORT_MAX = 5000;

const REPORT_SELECT = {
  ...LIST_SELECT,
  packagesCount: true,
  totalWeight: true,
  vesselName: true,
  certificateNo: true,
  arrivalDate: true,
  // the customs dates: examination, inspection, approval, release
  examinationDate: true,
  inspectionDate: true,
  approvalDate: true,
  releaseDate: true,
  factory: NAME,
  carrier: NAME,
  declarant: NAME,
  dischargePort: NAME,
  loadingPort: NAME,
  freeZone: NAME,
  containers: { select: { type: true }, orderBy: { seq: 'asc' } },
} satisfies Prisma.ShipmentSelect;

const DETAIL_INCLUDE = {
  client: { select: { id: true, name: true, specialCase: true } },
  factory: NAME,
  clearer: FULL_NAME,
  operationEmployee: FULL_NAME,
  country: { select: { id: true, code: true, nameAr: true } },
  carrier: {
    select: { id: true, name: true, trackingUrl: true, isForwarder: true },
  },
  // the line that carries a forwarder's shipment, and who named it
  trackingCarrier: { select: { id: true, name: true, trackingUrl: true } },
  trackingCarrierBy: {
    select: {
      id: true,
      displayName: true,
      employee: { select: { fullName: true } },
      clearer: { select: { fullName: true } },
    },
  },
  // who wrote the ETA last
  etaUpdatedBy: {
    select: {
      id: true,
      displayName: true,
      employee: { select: { fullName: true } },
      clearer: { select: { fullName: true } },
    },
  },
  contractTerm: NAME,
  loadingPort: PORT,
  dischargePort: PORT,
  freeZone: NAME,
  storageYard: NAME,
  declarant: NAME,
  containers: { orderBy: { seq: 'asc' } },
  extraBills: {
    orderBy: { seq: 'asc' },
    select: { kind: true, number: true },
  },
  documents: {
    where: { deletedAt: null },
    select: DOCUMENT_SELECT,
    orderBy: { createdAt: 'desc' },
  },
  createdBy: { select: { id: true, email: true } },
} satisfies Prisma.ShipmentInclude;

@Injectable()
export class ShipmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    actor: AuthUser,
    query: ShipmentsQueryDto,
  ): Promise<Page<unknown> & { approximate?: boolean }> {
    let where = await this.listWhere(actor, query);
    // nothing found as typed: the near spellings (a letter or a digit off), marked so
    let approximate = false;
    // (only when the typed text itself matches no shipment, whatever the other filters)
    if (
      query.search?.trim() &&
      !(await this.prisma.shipment.count({
        where: {
          AND: [
            shipmentScope(actor),
            await shipmentSearch(this.prisma, query.search, 'exact'),
          ],
        },
      }))
    ) {
      where = await this.listWhere(actor, query, 'near');
      approximate = true;
    }
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.shipment.findMany({
        where,
        select: LIST_SELECT,
        orderBy: { createdAt: 'desc' },
        ...pageArgs(query),
      }),
      this.prisma.shipment.count({ where }),
    ]);
    const items = rows.map(({ documents, ...s }) => ({
      ...s,
      documentsMissing: missingSections(
        s,
        documents.map((d) => d.section),
      ),
      stageLabel: stageLabel(shipmentKind(s.direction, s.mode), s.currentStage),
      // an empty HB/L shows and prints as the MB/L (spec section 17)
      hblDisplay: s.hblNumber ?? s.mblNumber,
    }));
    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      ...(approximate && total ? { approximate } : {}),
    };
  }

  /** The list's filters and the user's scope, shared by the list and its report. */
  private async listWhere(
    actor: AuthUser,
    query: ShipmentsQueryDto,
    mode: MatchMode = 'exact',
  ): Promise<Prisma.ShipmentWhereInput> {
    const search = query.search?.trim() || undefined;
    return {
      AND: [
        shipmentScope(actor),
        {
          direction: query.direction,
          mode: query.mode,
          currentStage: query.stage,
          clientId: query.clientId,
          declarantId: query.declarantId,
        },
        query.documents === 'missing'
          ? missingDocumentsWhere()
          : query.documents === 'complete'
            ? { NOT: missingDocumentsWhere() }
            : {},
        search ? await shipmentSearch(this.prisma, search, mode) : {},
      ],
    };
  }

  /**
   * Every shipment the filters match (not one page), with a summary: the shipments
   * report, printed or as Excel. Refused past REPORT_MAX rows: narrow the filters.
   */
  async report(actor: AuthUser, query: ShipmentsQueryDto) {
    const where = await this.listWhere(actor, query);
    const total = await this.prisma.shipment.count({ where });
    if (total > REPORT_MAX) {
      throw new BadRequestException(
        `نتيجة الفلتر ${total} شحنة، والتقرير يتسع حتى ${REPORT_MAX} فقط: ضيّق الفلتر`,
      );
    }
    const rows = await this.prisma.shipment.findMany({
      where,
      select: REPORT_SELECT,
      orderBy: { createdAt: 'desc' },
    });
    const containers: Record<string, number> = {};
    let packages = 0;
    let weight = new Prisma.Decimal(0);
    const items = rows.map((s) => {
      for (const c of s.containers)
        containers[c.type] = (containers[c.type] ?? 0) + 1;
      packages += s.packagesCount ?? 0;
      weight = weight.plus(s.totalWeight);
      const { containers: boxes, ...rest } = s;
      return {
        ...rest,
        containers: boxes.map((c) => c.type),
        stageLabel: stageLabel(
          shipmentKind(s.direction, s.mode),
          s.currentStage,
        ),
        hblDisplay: s.hblNumber ?? s.mblNumber,
        place: s.dischargePort ?? s.loadingPort ?? s.freeZone,
      };
    });
    return {
      items,
      summary: {
        count: items.length,
        containers,
        packages,
        weight: weight.toFixed(3),
      },
    };
  }

  async get(actor: AuthUser, id: number) {
    const shipment = await this.prisma.shipment.findFirst({
      where: { AND: [{ id }, shipmentScope(actor)] },
      include: DETAIL_INCLUDE,
    });
    if (!shipment) throw new NotFoundException('الشحنة غير موجودة');

    const kind = shipmentKind(shipment.direction, shipment.mode);
    const flow = STAGE_FLOWS[kind];
    const position = flow.findIndex((s) => s.stage === shipment.currentStage);
    return {
      ...shipment,
      kind,
      // the transport supplier: picked by hand, or by the rules
      transportSupplier: await transportSupplierOf(this.prisma, shipment),
      hblDisplay: shipment.hblNumber ?? shipment.mblNumber,
      // a sea export's containers still lacking (written later): the page warns
      deliveryMissing: await deliveryMissing(this.prisma, shipment),
      stageLabel: stageLabel(kind, shipment.currentStage),
      stages: flow.map((s, i) => ({
        stage: s.stage,
        label: stageLabel(kind, s.stage),
        group: s.group,
        done: i <= position,
      })),
    };
  }
}
