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

/**
 * An export (sea or air) may be registered without its packages count (and an air one
 * without its weight and MAWB): they are completed before its delivery to the port or
 * airport, and before its invoices.
 */
export const deliveryLater = (direction: Direction) => direction === 'EXPORT';

/** The stage from which an export's delivery data must be complete. */
const DELIVERY_BY: ShipmentStage = 'DELIVERED_TO_PORT';

/** Whether moving to this stage needs the export's delivery data complete. */
export function needsDeliveryData(
  direction: Direction,
  mode: ShipmentMode,
  stage: ShipmentStage,
) {
  if (!deliveryLater(direction)) return false;
  const flow = STAGE_FLOWS[shipmentKind(direction, mode)];
  const at = flow.findIndex((s) => s.stage === stage);
  const by = flow.findIndex((s) => s.stage === DELIVERY_BY);
  return at >= by && by >= 0;
}

/** What an export still lacks before its delivery, in words (none for an import). */
export async function deliveryMissing(
  db: Tx | PrismaService,
  shipment: {
    id: number;
    direction: Direction;
    mode: ShipmentMode;
    loadType: string | null;
  },
): Promise<string[]> {
  if (!deliveryLater(shipment.direction)) return [];
  const data = await db.shipment.findUniqueOrThrow({
    where: { id: shipment.id },
    select: { packagesCount: true, totalWeight: true, mblNumber: true },
  });
  const missing: string[] = [];
  if (!data.packagesCount) missing.push('عدد الطرود');
  if (shipment.mode === 'AIR') {
    if (data.totalWeight.lte(0)) missing.push('الوزن الإجمالي');
    if (!data.mblNumber) missing.push('رقم MAWB');
  }
  if (containersLater(shipment.direction, shipment.mode))
    missing.push(...(await containersMissing(db, shipment)));
  return missing;
}

/** What a sea export's containers still lack, in words (none for other shipments). */
async function containersMissing(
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
