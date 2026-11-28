import { Tx } from '../prisma/prisma.service';

/**
 * The price of each item for a factory: its own when one was set for it, otherwise the
 * item's default (base) price, so a change to the base reaches every factory without
 * its own price.
 */
export async function factoryItemPrices(
  db: Pick<Tx, 'settlementItem'>,
  factoryId: number,
  ids?: number[],
) {
  const items = await db.settlementItem.findMany({
    where: ids ? { id: { in: ids } } : undefined,
    include: { factoryPrices: { where: { factoryId } } },
  });
  return new Map(
    items.map((i) => [i.id, i.factoryPrices[0]?.price ?? i.price] as const),
  );
}
