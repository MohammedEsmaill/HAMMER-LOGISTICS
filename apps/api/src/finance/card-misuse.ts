import { PrismaService } from '../prisma/prisma.service';

/**
 * A clearer's visa is for receipts on shipments; an employee's for shipments and general
 * expenses. Spent elsewhere it is allowed, and its word is shown to the reviewers.
 */
export const CLEARER_CARD_ELSEWHERE = 'فيزا مستخلص في غير مكانها';

/** The general expenses paid with a clearer's visa, keyed `EXPENSE:id`, with their warning. */
export async function misplacedCards(
  prisma: PrismaService,
  rows: { type: string; id: number }[],
): Promise<Map<string, string>> {
  const ids = rows.filter((r) => r.type === 'EXPENSE').map((r) => r.id);
  if (!ids.length) return new Map();
  const found = await prisma.generalExpense.findMany({
    where: {
      id: { in: ids },
      account: { type: 'CARD', holderClearerId: { not: null } },
    },
    select: { id: true },
  });
  return new Map(found.map((e) => [`EXPENSE:${e.id}`, CLEARER_CARD_ELSEWHERE]));
}
