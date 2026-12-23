import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type Db = PrismaService | Prisma.TransactionClient;

/** The lists that can be stopped instead of deleted. */
export type StoppableLookup =
  | 'ports'
  | 'carriers'
  | 'storage-yards'
  | 'free-zones'
  | 'inspection-authorities'
  | 'document-types'
  | 'zones'
  | 'declarants';

/** What each list is used on, in the words of the refusal. */
const UNITS: Record<StoppableLookup, string> = {
  ports: 'شحنة',
  carriers: 'شحنة',
  'storage-yards': 'شحنة',
  'free-zones': 'شحنة',
  'inspection-authorities': 'شحنة',
  'document-types': 'ورقة مرفوعة',
  zones: 'مصنع',
  declarants: 'شحنة',
};

const add = (map: Map<number, number>, id: number | null, n: number) => {
  if (id !== null) map.set(id, (map.get(id) ?? 0) + n);
};

/**
 * How many records use each row of a list (all of them, or the ids given): shipments,
 * and for a port its ACIDs, yards and clearers too; a zone its factories.
 */
export async function lookupUses(
  db: Db,
  lookup: StoppableLookup,
  ids?: number[],
): Promise<Map<number, number>> {
  const uses = new Map<number, number>();
  const only = ids ? { in: ids } : { not: null };
  switch (lookup) {
    case 'carriers': {
      const [main, tracking] = await Promise.all([
        db.shipment.groupBy({
          by: ['carrierId'],
          where: { carrierId: only },
          _count: { _all: true },
        }),
        db.shipment.groupBy({
          by: ['trackingCarrierId'],
          where: { trackingCarrierId: only, carrierId: { not: null } },
          _count: { _all: true },
        }),
      ]);
      for (const r of main) add(uses, r.carrierId, r._count._all);
      for (const r of tracking) add(uses, r.trackingCarrierId, r._count._all);
      return uses;
    }
    case 'ports': {
      const [loading, discharge, acids, yards, clearers] = await Promise.all([
        db.shipment.groupBy({
          by: ['loadingPortId'],
          where: { loadingPortId: only },
          _count: { _all: true },
        }),
        db.shipment.groupBy({
          by: ['dischargePortId'],
          where: { dischargePortId: only },
          _count: { _all: true },
        }),
        db.acidReservation.groupBy({
          by: ['dischargePortId'],
          where: { dischargePortId: only },
          _count: { _all: true },
        }),
        db.storageYard.groupBy({
          by: ['portId'],
          where: { portId: only },
          _count: { _all: true },
        }),
        db.clearerPort.groupBy({
          by: ['portId'],
          where: ids ? { portId: { in: ids } } : {},
          _count: { _all: true },
        }),
      ]);
      for (const r of loading) add(uses, r.loadingPortId, r._count._all);
      for (const r of discharge) add(uses, r.dischargePortId, r._count._all);
      for (const r of acids) add(uses, r.dischargePortId, r._count._all);
      for (const r of yards) add(uses, r.portId, r._count._all);
      for (const r of clearers) add(uses, r.portId, r._count._all);
      return uses;
    }
    case 'storage-yards': {
      const rows = await db.shipment.groupBy({
        by: ['storageYardId'],
        where: { storageYardId: only },
        _count: { _all: true },
      });
      for (const r of rows) add(uses, r.storageYardId, r._count._all);
      return uses;
    }
    case 'free-zones': {
      const [shipments, clearers] = await Promise.all([
        db.shipment.groupBy({
          by: ['freeZoneId'],
          where: { freeZoneId: only },
          _count: { _all: true },
        }),
        db.clearerFreeZone.groupBy({
          by: ['freeZoneId'],
          where: ids ? { freeZoneId: { in: ids } } : {},
          _count: { _all: true },
        }),
      ]);
      for (const r of shipments) add(uses, r.freeZoneId, r._count._all);
      for (const r of clearers) add(uses, r.freeZoneId, r._count._all);
      return uses;
    }
    case 'declarants': {
      const rows = await db.shipment.groupBy({
        by: ['declarantId'],
        where: { declarantId: only },
        _count: { _all: true },
      });
      for (const r of rows) add(uses, r.declarantId, r._count._all);
      return uses;
    }
    case 'zones': {
      const rows = await db.factory.groupBy({
        by: ['zoneId'],
        where: { zoneId: only },
        _count: { _all: true },
      });
      for (const r of rows) add(uses, r.zoneId, r._count._all);
      return uses;
    }
    case 'document-types': {
      const rows = await db.partyDocument.groupBy({
        by: ['typeId'],
        where: ids ? { typeId: { in: ids } } : {},
        _count: { _all: true },
      });
      for (const r of rows) add(uses, r.typeId, r._count._all);
      return uses;
    }
    case 'inspection-authorities': {
      // the inspections are kept on the shipment, each with its authority's id
      const rows = await db.$queryRaw<{ id: number; n: bigint }[]>`
        SELECT (e->>'authorityId')::int AS "id", count(DISTINCT s."id") AS "n"
          FROM "shipments" s, jsonb_array_elements(s."inspections") e
         WHERE e ? 'authorityId'
         GROUP BY 1`;
      for (const r of rows)
        if (!ids || ids.includes(r.id)) add(uses, r.id, Number(r.n));
      return uses;
    }
  }
}

/** A few of the shipments that use a row: their file numbers, for the refusal. */
async function someShipments(
  db: Db,
  lookup: StoppableLookup,
  id: number,
): Promise<string[]> {
  const where: Prisma.ShipmentWhereInput | null =
    lookup === 'carriers'
      ? { OR: [{ carrierId: id }, { trackingCarrierId: id }] }
      : lookup === 'ports'
        ? { OR: [{ loadingPortId: id }, { dischargePortId: id }] }
        : lookup === 'storage-yards'
          ? { storageYardId: id }
          : lookup === 'free-zones'
            ? { freeZoneId: id }
            : lookup === 'declarants'
              ? { declarantId: id }
              : null;
  if (where) {
    const rows = await db.shipment.findMany({
      where,
      select: { fileNo: true },
      orderBy: { id: 'desc' },
      take: 3,
    });
    return rows.map((r) => r.fileNo);
  }
  if (lookup === 'inspection-authorities') {
    const rows = await db.$queryRaw<{ file_no: string }[]>`
      SELECT DISTINCT s."file_no", s."id" FROM "shipments" s, jsonb_array_elements(s."inspections") e
       WHERE e->>'authorityId' = ${String(id)} ORDER BY s."id" DESC LIMIT 3`;
    return rows.map((r) => r.file_no);
  }
  return [];
}

/**
 * Refuses deleting a row in use: says where («"ZIM" مستخدم في 2 شحنة (HL26-0004، …)»)
 * and that it can be stopped instead (code IN_USE: the screen offers «إيقاف»).
 */
export async function assertUnused(
  db: Db,
  lookup: StoppableLookup,
  id: number,
  name: string,
): Promise<void> {
  const count = (await lookupUses(db, lookup, [id])).get(id) ?? 0;
  if (!count) return;
  const refs = await someShipments(db, lookup, id);
  const where = `${count} ${UNITS[lookup]}${refs.length ? ` (${refs.join('، ')}${count > refs.length ? '، …' : ''})` : ''}`;
  throw new ConflictException({
    code: 'IN_USE',
    uses: count,
    message: `«${name}» مستخدم في ${where}، فلا يُحذف حتى لا يضيع من البيانات القديمة: أوقفه بدلاً من الحذف`,
  });
}
