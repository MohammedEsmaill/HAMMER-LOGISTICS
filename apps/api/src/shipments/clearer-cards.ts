import { ShipmentStage } from '@prisma/client';
import { asNafeza } from '../nafeza/nafeza-state';
import { PrismaService } from '../prisma/prisma.service';
import { STAGE_FLOWS, shipmentKind, stageLabel } from './stages';

const DAY = 86_400_000;
const day = (d: Date) => new Date(d.toISOString().slice(0, 10)).getTime();
const today = () => day(new Date());

/** The stages before the customs work (the clearer's steps start at the certificate). */
const BEFORE: ReadonlySet<ShipmentStage> = new Set([
  'REGISTERED',
  'IN_TRANSIT',
  'ARRIVED',
  'UNLOADING',
  'UNLOADED',
  'RECEIVED_AT_WAREHOUSE',
  'DO_COLLECTED',
]);

/**
 * «شحناتي»: the clearer's shipments as cards: where each stands from its certificate to
 * its release (or shipping), his custody and settlement, and what the Nafeza team
 * records (holds, the daily follow-up, the inspection offers, the papers, the agreement).
 * His scope already keeps out the special-case clients and the shipments with no
 * certificate (unless he holds a custody on one).
 */
export async function clearerCards(prisma: PrismaService, clearerId: number) {
  const rows = await prisma.shipment.findMany({
    where: {
      clearerId,
      client: { specialCase: false },
      OR: [
        { certificateNo: { not: null } },
        {
          custodies: {
            some: { clearerId, holderType: 'CLEARER', cancelledAt: null },
          },
        },
      ],
    },
    orderBy: { id: 'desc' },
    select: {
      id: true,
      fileNo: true,
      direction: true,
      mode: true,
      customsRegime: true,
      certificateNo: true,
      certificateDate: true,
      currentStage: true,
      releaseDate: true,
      shippedDate: true,
      arrivalDate: true,
      storageFreeDays: true,
      demurrageFreeDays: true,
      examinationDate: true,
      inspectionDate: true,
      noInspection: true,
      inspectionNote: true,
      containersCount: true,
      loadType: true,
      inspections: true,
      nafeza: true,
      agreementApplies: true,
      originCertificate: true,
      agreement: { select: { name: true } },
      client: { select: { name: true } },
      factory: { select: { name: true } },
      dischargePort: { select: { name: true } },
      loadingPort: { select: { name: true } },
      storageYard: { select: { name: true } },
      operationEmployee: { select: { fullName: true } },
      containers: { select: { type: true } },
      custodies: {
        where: { clearerId, holderType: 'CLEARER', cancelledAt: null },
        select: { amount: true, status: true },
      },
      clearerSettlement: {
        select: { status: true, approvalStatus: true, difference: true },
      },
      holds: {
        where: { resolvedAt: null },
        select: { expectedOn: true, type: { select: { name: true } } },
      },
      followUps: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          text: true,
          createdAt: true,
          createdBy: {
            select: { email: true, employee: { select: { fullName: true } } },
          },
        },
      },
    },
  });
  // the names behind the ids kept in the JSON columns
  const authorityIds = new Set<number>();
  const itemIds = new Set<number>();
  for (const s of rows) {
    for (const i of offersOf(s.inspections)) authorityIds.add(i.authorityId);
    for (const d of asNafeza(s.nafeza).docs ?? []) itemIds.add(d.itemId);
  }
  const [authorities, items] = await Promise.all([
    prisma.inspectionAuthority.findMany({
      where: { id: { in: [...authorityIds] } },
    }),
    prisma.nafezaListItem.findMany({
      where: { id: { in: [...itemIds] } },
      select: { id: true, name: true },
    }),
  ]);
  const authority = new Map(authorities.map((a) => [a.id, a.name]));
  const item = new Map(items.map((i) => [i.id, i.name]));

  return rows.map((s) => {
    const kind = shipmentKind(s.direction, s.mode);
    const flow = STAGE_FLOWS[kind]
      .map((x) => x.stage)
      .filter((x) => !BEFORE.has(x) && x !== 'SUBMITTED');
    const released =
      s.direction === 'IMPORT'
        ? !!s.releaseDate || s.currentStage === 'CLEARED'
        : !!s.shippedDate || s.currentStage === 'SHIPPED';
    const open = s.custodies.filter((c) => c.status === 'OPEN');
    const t = s.clearerSettlement;
    const settlement =
      t?.status === 'SAVED'
        ? t.approvalStatus === 'APPROVED'
          ? { state: 'CLOSED' as const, difference: t.difference.toFixed(2) }
          : { state: 'REVIEW' as const, difference: null }
        : open.length
          ? { state: 'OPEN' as const, difference: null }
          : { state: 'NOT_YET' as const, difference: null };
    // the free days at the port: from the arrival, that day the first
    const freeEnd = (days: number | null) =>
      s.arrivalDate && days && !released
        ? (() => {
            const last = day(s.arrivalDate) + (days - 1) * DAY;
            return {
              date: new Date(last).toISOString().slice(0, 10),
              daysLeft: Math.round((last - today()) / DAY),
            };
          })()
        : null;
    const types = new Map<string, number>();
    for (const c of s.containers)
      types.set(c.type, (types.get(c.type) ?? 0) + 1);
    const f = s.followUps[0];
    return {
      id: s.id,
      fileNo: s.fileNo,
      direction: s.direction,
      mode: s.mode,
      client: s.client.name,
      factory: s.factory.name,
      customsRegime: s.customsRegime,
      certificateNo: s.certificateNo,
      certificateDate: s.certificateDate,
      daysSinceCertificate: s.certificateDate
        ? Math.max(0, Math.round((today() - day(s.certificateDate)) / DAY))
        : null,
      stage: s.currentStage,
      stageLabel: stageLabel(kind, s.currentStage),
      steps: flow.map((x) => ({ stage: x, label: stageLabel(kind, x) })),
      /** how far along the steps: -1 before the first */
      stepIndex: flow.indexOf(s.currentStage),
      released,
      releaseDate: s.direction === 'IMPORT' ? s.releaseDate : s.shippedDate,
      port:
        (s.direction === 'IMPORT' ? s.dischargePort : s.loadingPort)?.name ??
        null,
      yard: s.storageYard?.name ?? null,
      containers: [...types].map(([type, count]) => ({ type, count })),
      containersCount: s.containersCount,
      loadType: s.loadType,
      examinationDate: s.examinationDate,
      inspectionDate: s.inspectionDate,
      noInspection: s.noInspection,
      inspectionNote: s.inspectionNote,
      storageEnds: freeEnd(s.storageFreeDays),
      demurrageEnds: freeEnd(s.demurrageFreeDays),
      custody: {
        open: open.reduce((x, c) => x + Number(c.amount), 0).toFixed(2),
        total: s.custodies.reduce((x, c) => x + Number(c.amount), 0).toFixed(2),
      },
      settlement,
      holds: s.holds.map((h) => ({
        name: h.type.name,
        overdue: !!h.expectedOn && day(h.expectedOn) < today(),
      })),
      followUp: f
        ? {
            text: f.text,
            at: f.createdAt,
            by: f.createdBy.employee?.fullName ?? f.createdBy.email,
          }
        : null,
      offers: offersOf(s.inspections).map((i) => ({
        authority: authority.get(i.authorityId) ?? '—',
        requestedAt: i.requestedAt ?? null,
        result: i.result ?? null,
        resultDate: i.resultDate ?? null,
      })),
      docs: (asNafeza(s.nafeza).docs ?? []).map((d) => ({
        name: item.get(d.itemId) ?? '—',
        received: !!d.received,
        uploaded: !!d.uploaded,
      })),
      agreement: s.agreementApplies
        ? {
            name: s.agreement?.name ?? null,
            originCertificate: s.originCertificate,
          }
        : null,
      operation: s.operationEmployee.fullName,
    };
  });
}

interface Offer {
  authorityId: number;
  requestedAt?: string | null;
  result?: string | null;
  resultDate?: string | null;
}
const offersOf = (v: unknown): Offer[] =>
  Array.isArray(v)
    ? (v as Offer[]).filter((o) => o && typeof o.authorityId === 'number')
    : [];
