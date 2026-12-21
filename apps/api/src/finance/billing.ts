import { PrismaService, Tx } from '../prisma/prisma.service';

/**
 * Each shipment line keeps whether its item was billed to the client when it was entered
 * (إكراميات are not): the flag on the item may change later, the line stays as it was.
 */
export async function markNotBillable<T extends { expenseTypeId: number }>(
  db: Tx | PrismaService,
  items: T[],
): Promise<(T & { notBillable: boolean })[]> {
  const ids = [...new Set(items.map((i) => i.expenseTypeId))];
  const off = ids.length
    ? await db.expenseType.findMany({
        where: { id: { in: ids }, notBillable: true },
        select: { id: true },
      })
    : [];
  return items.map((i) => ({
    ...i,
    // a line may be kept off the statement on its own (the company bears it)
    notBillable:
      (i as { notBillable?: boolean }).notBillable === true ||
      off.some((o) => o.id === i.expenseTypeId),
  }));
}
