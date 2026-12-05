import { Prisma } from '@prisma/client';
import type { PrismaService, Tx } from '../prisma/prisma.service';
import { DEFAULT_HOURS, demurrageNights } from './demurrage';

const ZERO = new Prisma.Decimal(0);
/** The trucking price suggested to the client: what the suppliers bill, plus 15%. */
export const TRUCKING_MARKUP = new Prisma.Decimal('1.15');
export const TRUCKING_VAT_RATE = new Prisma.Decimal(14);

/**
 * A shipment's trucking: each container's trip and the nights it waited at the factory,
 * the client's demurrage on them, and what its transport suppliers billed (the claims
 * not rejected), with the price suggested for the TRUCKING invoice.
 */
export async function truckingDraft(
  db: Tx | PrismaService,
  shipmentId: number,
) {
  const shipment = await db.shipment.findUniqueOrThrow({
    where: { id: shipmentId },
    select: {
      client: { select: { demurrageRate: true } },
      factory: {
        select: {
          name: true,
          unloadingFrom: true,
          unloadingTo: true,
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
        where: { approvalStatus: { not: 'REJECTED' } },
        select: { amount: true, demurrage: true, freightVat: true },
      },
    },
  });
  const hours =
    shipment.factory.unloadingFrom && shipment.factory.unloadingTo
      ? {
          from: shipment.factory.unloadingFrom,
          to: shipment.factory.unloadingTo,
          own: true,
        }
      : { ...DEFAULT_HOURS, own: false };
  const now = new Date();
  const trips = shipment.containers.map((c) => {
    const trip = shipment.trips.find((t) => t.seq === c.seq);
    const arrivedAt = trip?.arrivedAt ?? null;
    const leftAt = trip?.leftAt ?? null;
    return {
      seq: c.seq,
      containerNo: c.containerNo,
      type: c.type,
      arrivedAt,
      leftAt,
      notes: trip?.notes ?? null,
      // still at the factory: the nights so far
      nights: arrivedAt
        ? demurrageNights(arrivedAt, leftAt ?? now, hours.from, hours.to)
        : 0,
      atFactory: !!arrivedAt && !leftAt,
    };
  });
  const rate = shipment.client.demurrageRate;
  const nights = trips
    .filter((t) => t.leftAt)
    .reduce((n, t) => n + t.nights, 0);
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
    hours,
    route: {
      port: port?.name ?? null,
      zone: shipment.factory.zone?.name ?? null,
    },
    trips,
    rate,
    nights,
    demurrage: rate.times(nights),
    cost,
    supplierDemurrage,
    claims: shipment.transportClaims.length,
    suggested: cost.times(TRUCKING_MARKUP).toDecimalPlaces(2),
  };
}
