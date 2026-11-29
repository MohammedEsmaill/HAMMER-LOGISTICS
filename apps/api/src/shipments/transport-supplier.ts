import { Direction, LoadType, ShipmentMode } from '@prisma/client';
import type { PrismaService, Tx } from '../prisma/prisma.service';

/**
 * Who trucks a shipment: the supplier picked on it by hand, else the first rule (in its
 * order) that matches its direction, mode, load and port group (an empty condition matches
 * anything). Import: the discharge port's group; export: the loading port's.
 */
export async function transportSupplierOf(
  db: Tx | PrismaService,
  shipment: {
    direction: Direction;
    mode: ShipmentMode;
    loadType: LoadType | null;
    transportSupplierId: number | null;
    dischargePortId: number | null;
    loadingPortId: number | null;
  },
) {
  if (shipment.transportSupplierId) {
    const picked = await db.transportSupplier.findUnique({
      where: { id: shipment.transportSupplierId },
      select: { id: true, name: true },
    });
    if (picked) return { ...picked, byRule: false };
  }
  const portId =
    shipment.direction === 'IMPORT'
      ? shipment.dischargePortId
      : shipment.loadingPortId;
  const port = portId
    ? await db.port.findUnique({
        where: { id: portId },
        select: { transportGroup: true },
      })
    : null;
  const rules = await db.transportRule.findMany({
    orderBy: { sortOrder: 'asc' },
    include: { supplier: { select: { id: true, name: true, isActive: true } } },
  });
  const rule = rules.find(
    (r) =>
      r.supplier.isActive &&
      (!r.direction || r.direction === shipment.direction) &&
      (!r.mode || r.mode === shipment.mode) &&
      (!r.loadType || r.loadType === shipment.loadType) &&
      (!r.portGroup || r.portGroup === port?.transportGroup),
  );
  return rule
    ? { id: rule.supplier.id, name: rule.supplier.name, byRule: true }
    : null;
}
