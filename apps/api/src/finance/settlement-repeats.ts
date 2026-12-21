import { BadRequestException } from '@nestjs/common';

/**
 * A price-list receipt may be on a settlement more than once, one receipt per container
 * (أرضيات on each container, each with its own number: the numbers are checked apart).
 * More of them than the shipment's containers is asked first. A customs offer has no
 * number to tell one from another, so it stays once on the shipment.
 * Returns the items repeated on this document: a per-container one counts one container
 * on each line then.
 */
export function checkItemRepeats(
  listed: { id: number; name: string; kind: string }[],
  ids: number[],
  containers: number,
  confirmed?: boolean,
  /** the times each item is already on the shipment's other documents */
  earlier: Map<number, number> = new Map(),
): Set<number> {
  const counts = new Map<number, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  const repeated = new Set<number>();
  for (const [id, n] of counts) {
    const item = listed.find((l) => l.id === id);
    if (!item) continue;
    const total = n + (earlier.get(id) ?? 0);
    if (item.kind === 'OFFER' && total > 1)
      throw new BadRequestException(
        `«${item.name}» عرض رقابي ويُسجّل مرة واحدة على الشحنة`,
      );
    if (total > containers && !confirmed)
      throw new BadRequestException(
        `«${item.name}» مسجّل ${total} مرات والشحنة ${containers} حاوية فقط: أكّد إن كان صحيحاً`,
      );
    if (total > 1) repeated.add(id);
  }
  return repeated;
}
