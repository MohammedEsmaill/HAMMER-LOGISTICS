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
