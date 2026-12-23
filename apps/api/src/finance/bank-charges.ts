import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** The documents that carry a bank's charges, by their type in the journal and approvals. */
const CHARGED: Record<string, Prisma.Sql> = {
  TRANSFER: Prisma.sql`"transfers"`,
  EXPENSE: Prisma.sql`"general_expenses"`,
  CUSTODY: Prisma.sql`"custodies"`,
  FEE_PAYMENT: Prisma.sql`"clearer_fee_payments"`,
  TRANSPORT: Prisma.sql`"transport_payments"`,
};

/** Each operation's bank's charges (only those with some), keyed `TYPE:id`. */
export async function bankChargesOf(
  prisma: PrismaService,
  rows: { type: string; id: number }[],
): Promise<Map<string, Prisma.Decimal>> {
  const parts: Prisma.Sql[] = [];
  for (const [type, table] of Object.entries(CHARGED)) {
    const ids = rows.filter((r) => r.type === type).map((r) => r.id);
    if (ids.length)
      parts.push(
        Prisma.sql`SELECT ${type} AS "type", "id", "bank_charges" FROM ${table} WHERE "bank_charges" > 0 AND "id" IN (${Prisma.join(ids)})`,
      );
  }
  if (!parts.length) return new Map();
  const found = await prisma.$queryRaw<
    { type: string; id: number; bank_charges: Prisma.Decimal }[]
  >`${Prisma.join(parts, ' UNION ALL ')}`;
  return new Map(
    found.map((r) => [`${r.type}:${r.id}`, new Prisma.Decimal(r.bank_charges)]),
  );
}

/** The journal's words for the charges («مصاريف بنكية 15.00»): shown apart now, so left out. */
export function withoutChargesWords(description: string | null): string {
  if (!description) return description ?? '';
  return description
    .split(' · ')
    .filter((part) => !/^مصاريف بنكية [\d.]+$/.test(part))
    .join(' · ');
}

/**
 * A shipping-line transfer's (or USD spend's) charges: on the client (billed with its
 * receipt) or the company's; keyed by the custody's id, for those with charges only.
 */
export async function chargesOnClientOf(
  prisma: PrismaService,
  custodyIds: number[],
): Promise<Map<number, boolean>> {
  if (!custodyIds.length) return new Map();
  const rows = await prisma.custody.findMany({
    where: { id: { in: custodyIds }, bankCharges: { gt: 0 } },
    select: { id: true, chargesOnClient: true },
  });
  return new Map(rows.map((r) => [r.id, r.chargesOnClient]));
}

/** A statement line's charges in its words, already there or not. */
const CHARGES_NOTE = / \([\d,.]+ \+ (BANK CHARGES|VISA COMMISSION) [\d,.]+\)$/;

/**
 * The charges in a statement line's words: «… (2,100.00 + BANK CHARGES 15.00)», or a
 * visa receipt's «… (1,500.00 + VISA COMMISSION 25.00)».
 */
export function withChargesNote(
  description: string,
  total: Prisma.Decimal,
  charges: Prisma.Decimal | null | undefined,
  label: 'BANK CHARGES' | 'VISA COMMISSION' = 'BANK CHARGES',
): string {
  if (!charges || charges.lte(0) || CHARGES_NOTE.test(description))
    return description;
  const fmt = (v: Prisma.Decimal) =>
    Number(v).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  return `${description} (${fmt(total.minus(charges))} + ${label} ${fmt(charges)})`;
}

/**
 * An invoice's lines with the client's bank charges named in them, those issued before
 * the words were written in too: a line from a shipping-line transfer (or a USD spend)
 * whose charges were the client's, at its amount as issued.
 */
export async function namedCharges<
  L extends {
    description: string;
    total: Prisma.Decimal;
    custodyItemId: number | null;
  },
>(prisma: PrismaService, lines: L[]): Promise<L[]> {
  const ids = lines
    .filter(
      (l) => l.custodyItemId !== null && !CHARGES_NOTE.test(l.description),
    )
    .map((l) => l.custodyItemId!);
  if (!ids.length) return lines;
  const items = await prisma.custodyItem.findMany({
    where: {
      id: { in: ids },
      custody: {
        holderType: { in: ['BANK_TRANSFER', 'WAY_OUT', 'CUSTOMS_DUTY'] },
        chargesOnClient: true,
        bankCharges: { gt: 0 },
      },
    },
    select: {
      id: true,
      amount: true,
      custody: { select: { bankCharges: true } },
    },
  });
  return lines.map((l) => {
    const item = items.find((i) => i.id === l.custodyItemId);
    // the line as the item was (not re-priced): its charges are in it
    return item && item.custody && item.amount.equals(l.total)
      ? {
          ...l,
          description: withChargesNote(
            l.description,
            l.total,
            item.custody.bankCharges,
          ),
        }
      : l;
  });
}
