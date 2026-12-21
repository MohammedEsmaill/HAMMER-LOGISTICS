import { Prisma } from '@prisma/client';
import { AuthUser } from '../auth/auth-user';
import { PrismaService } from '../prisma/prisma.service';
import { shipmentScope } from './access-scope';
import { StageHistoryEntry } from './stage-history';
import { shipmentKind, stageLabel } from './stages';

const DAY = 86_400_000;
/** The status of a certificate with no examination date yet. */
export const WAITING_EXAM = 'انتظار تأكيد ميعاد كشف';
const day = (d: Date) => new Date(d.toISOString().slice(0, 10)).getTime();

/** A shipment under work: certificate in, not released (imports) or shipped (exports). */
const UNDER_WORK: Prisma.ShipmentWhereInput = {
  certificateNo: { not: null },
  OR: [
    {
      direction: 'IMPORT',
      releaseDate: null,
      currentStage: { not: 'CLEARED' },
    },
    {
      direction: 'EXPORT',
      shippedDate: null,
      currentStage: { not: 'SHIPPED' },
    },
  ],
};

/**
 * «شحنات تحت التشغيل»: the operations' sheet (CERT STATUS) from the shipments themselves:
 * the factory, the certificate, the port and yard, the certificate (form 46) and examination dates,
 * the status (an open hold with its note, else the stage) and the supplier and goods;
 * and the shipments released today.
 */
export async function underWork(prisma: PrismaService, actor: AuthUser) {
  const today = new Date(new Date().toISOString().slice(0, 10));
  const rows = await prisma.shipment.findMany({
    where: {
      AND: [
        shipmentScope(actor),
        {
          OR: [
            UNDER_WORK,
            { certificateNo: { not: null }, releaseDate: today },
            { certificateNo: { not: null }, shippedDate: today },
          ],
        },
      ],
    },
    orderBy: [{ certificateDate: 'desc' }, { id: 'desc' }],
    select: {
      id: true,
      fileNo: true,
      direction: true,
      mode: true,
      certificateNo: true,
      certificateDate: true,
      examinationDate: true,
      inspectionDate: true,
      currentStage: true,
      stageHistory: true,
      releaseDate: true,
      shippedDate: true,
      foreignPartyName: true,
      commodity: true,
      packagesCount: true,
      eta: true,
      etaPrevious: true,
      arrivalDate: true,
      carrier: { select: { name: true } },
      trackingCarrier: { select: { name: true } },
      client: { select: { name: true } },
      factory: { select: { name: true } },
      dischargePort: { select: { name: true } },
      loadingPort: { select: { name: true } },
      storageYard: { select: { name: true } },
      operationEmployee: { select: { fullName: true } },
      holds: {
        where: { resolvedAt: null },
        orderBy: { openedAt: 'desc' },
        select: {
          note: true,
          openedAt: true,
          type: { select: { name: true } },
        },
      },
    },
  });
  const now = day(new Date());
  return rows.map((s) => {
    const kind = shipmentKind(s.direction, s.mode);
    const released =
      s.direction === 'IMPORT'
        ? !!s.releaseDate || s.currentStage === 'CLEARED'
        : !!s.shippedDate || s.currentStage === 'SHIPPED';
    const hold = s.holds[0];
    // an import with its certificate and no examination date yet: waiting for the
    // customs to confirm the examination's appointment (counted from the certificate)
    const waitingExam =
      !hold &&
      !released &&
      s.direction === 'IMPORT' &&
      !s.examinationDate &&
      !s.inspectionDate;
    // when it came to where it stands: the hold's opening, else the stage's entry
    const history = (Array.isArray(s.stageHistory)
      ? s.stageHistory
      : []) as unknown as StageHistoryEntry[];
    const entered = [...history].reverse().find((h) => h.to === s.currentStage);
    const since = hold
      ? hold.openedAt
      : waitingExam
        ? s.certificateDate
        : entered
          ? new Date(entered.at)
          : (s.certificateDate ?? null);
    const days = since
      ? Math.max(0, Math.round((now - day(since)) / DAY))
      : null;
    return {
      id: s.id,
      fileNo: s.fileNo,
      direction: s.direction,
      client: s.client.name,
      factory: s.factory.name,
      certificateNo: s.certificateNo,
      certificateDate: s.certificateDate,
      /** DEC. DATE: the examination, else the inspection */
      examinationDate: s.examinationDate ?? s.inspectionDate,
      port:
        (s.direction === 'IMPORT' ? s.dischargePort : s.loadingPort)?.name ??
        null,
      yard: s.storageYard?.name ?? null,
      stage: s.currentStage,
      stageLabel: stageLabel(kind, s.currentStage),
      status: hold
        ? hold.type.name
        : waitingExam
          ? WAITING_EXAM
          : stageLabel(kind, s.currentStage),
      statusNote: hold
        ? hold.note
        : waitingExam
          ? 'WAITING FOR CONFIRMATION'
          : null,
      waitingExam,
      hold: !!hold,
      holds: s.holds.length,
      days,
      late: !released && days !== null && days > 3,
      released,
      // the vessel: arrived, or due (with the ETA it replaced)
      carrier: s.trackingCarrier?.name ?? s.carrier?.name ?? null,
      eta: s.eta,
      etaPrevious: s.etaPrevious,
      arrivalDate: s.arrivalDate,
      supplier: s.foreignPartyName,
      commodity: s.commodity,
      packages: s.packagesCount,
      operation: s.operationEmployee.fullName,
    };
  });
}
