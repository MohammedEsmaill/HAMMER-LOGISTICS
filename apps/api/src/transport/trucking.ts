import { Prisma } from '@prisma/client';
import type { PrismaService, Tx } from '../prisma/prisma.service';

const ZERO = new Prisma.Decimal(0);
/** The trucking price suggested to the client: what the suppliers bill, plus 15%. */
export const TRUCKING_MARKUP = new Prisma.Decimal('1.15');
export const TRUCKING_VAT_RATE = new Prisma.Decimal(14);

/**
 * A shipment's trucking: each container's trip to the factory (when it arrived and left),
 * the route (the port to the factory's address), and what its transport suppliers billed
 * (the claims not rejected), with the price suggested for the TRUCKING invoice. The
 * بياتات are on the suppliers' invoices: no nights are counted here (Dec 2026).
 */
export async function truckingDraft(
  db: Tx | PrismaService,
  shipmentId: number,
) {
  const shipment = await db.shipment.findUniqueOrThrow({
    where: { id: shipmentId },
    select: {
      factory: {
        select: {
          name: true,
          address: true,
          zone: { select: { name: true } },
        },
      },
      dischargePort: { select: { name: true } },
      loadingPort: { select: { name: true } },
      direction: true,
      containers: {
        select: { seq: true, containerNo: true, type: true },
        orderBy: { seq: 'asc' },
      },
      trips: true,
      transportClaims: {
        where: { approvalStatus: { notIn: ['REJECTED', 'CANCELLED'] } },
        select: { amount: true, demurrage: true, freightVat: true },
      },
    },
  });
  const trips = shipment.containers.map((c) => {
    const trip = shipment.trips.find((t) => t.seq === c.seq);
    const portLeftAt = trip?.portLeftAt ?? null;
    const arrivedAt = trip?.arrivedAt ?? null;
    const leftAt = trip?.leftAt ?? null;
    return {
      seq: c.seq,
      containerNo: c.containerNo,
      type: c.type,
      portLeftAt,
      arrivedAt,
      leftAt,
      notes: trip?.notes ?? null,
      atFactory: !!arrivedAt && !leftAt,
    };
  });
  // the freight without its VAT: what the trucking costs us
  const cost = shipment.transportClaims.reduce(
    (t, c) => t.plus(c.amount).minus(c.freightVat),
    ZERO,
  );
  const supplierDemurrage = shipment.transportClaims.reduce(
    (t, c) => t.plus(c.demurrage),
    ZERO,
  );
  const port =
    shipment.direction === 'IMPORT'
      ? shipment.dischargePort
      : shipment.loadingPort;
  return {
    route: {
      port: port?.name ?? null,
      address: shipment.factory.address ?? null,
      zone: shipment.factory.zone?.name ?? null,
    },
    trips,
    cost,
    supplierDemurrage,
    claims: shipment.transportClaims.length,
    suggested: cost.times(TRUCKING_MARKUP).toDecimalPlaces(2),
  };
}

/**
 * The containers of an import by sea whose trip is not complete yet (left the port,
 * reached the factory, left it): what the issuing warns about, since the dates close
 * with the invoices.
 */
export async function tripsMissingDates(
  db: Tx | PrismaService,
  shipmentId: number,
): Promise<string[]> {
  const shipment = await db.shipment.findUniqueOrThrow({
    where: { id: shipmentId },
    select: {
      direction: true,
      mode: true,
      containers: {
        select: { seq: true, containerNo: true },
        orderBy: { seq: 'asc' },
      },
      trips: {
        select: { seq: true, portLeftAt: true, arrivedAt: true, leftAt: true },
      },
    },
  });
  if (shipment.direction !== 'IMPORT' || shipment.mode !== 'SEA') return [];
  return shipment.containers
    .filter((c) => {
      const t = shipment.trips.find((x) => x.seq === c.seq);
      return !t?.portLeftAt || !t.arrivedAt || !t.leftAt;
    })
    .map((c) => c.containerNo ?? `#${c.seq}`);
}
