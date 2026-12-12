import { Direction, ShipmentMode } from '@prisma/client';
import { PrismaService, Tx } from '../prisma/prisma.service';
import { STAGE_FLOWS, shipmentKind } from './stages';
import type { ShipmentStage } from '@prisma/client';

/**
 * A sea export is registered before its containers are assigned: they are written later
 * (in the shipment's edit), and must be complete before «تم تسليم الحاويات للميناء» and
 * before its invoices are issued.
 */
export const containersLater = (direction: Direction, mode: ShipmentMode) =>
  direction === 'EXPORT' && mode === 'SEA';

/** The stage from which a sea export's containers must be complete. */
const CONTAINERS_BY: ShipmentStage = 'DELIVERED_TO_PORT';

/** Whether moving to this stage needs the containers complete. */
export function needsContainers(
  direction: Direction,
  mode: ShipmentMode,
  stage: ShipmentStage,
) {
  if (!containersLater(direction, mode)) return false;
  const flow = STAGE_FLOWS[shipmentKind(direction, mode)];
  const at = flow.findIndex((s) => s.stage === stage);
  const by = flow.findIndex((s) => s.stage === CONTAINERS_BY);
  return at >= by && by >= 0;
}

/** What a sea export's containers still lack, in words (none for other shipments). */
export async function containersMissing(
  db: Tx | PrismaService,
  shipment: {
    id: number;
    direction: Direction;
    mode: ShipmentMode;
    loadType: string | null;
  },
): Promise<string[]> {
  if (!containersLater(shipment.direction, shipment.mode)) return [];
  const containers = await db.shipmentContainer.findMany({
    where: { shipmentId: shipment.id },
    orderBy: { seq: 'asc' },
  });
  if (!containers.length) return ['لم تُسجَّل حاويات'];
  return containers.flatMap((c) => {
    const lacks = [
      ...(shipment.loadType === 'FCL' && !c.containerNo ? ['الرقم'] : []),
      ...(c.weight.lte(0) ? ['الوزن'] : []),
    ];
    return lacks.length ? [`الحاوية ${c.seq}: ${lacks.join(' و')}`] : [];
  });
}
