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

/** The bank's charges in a statement line's words: «… (2,100.00 + BANK CHARGES 15.00)». */
export function withChargesNote(
  description: string,
  total: Prisma.Decimal,
  charges: Prisma.Decimal | null | undefined,
): string {
  if (!charges || charges.lte(0)) return description;
  const fmt = (v: Prisma.Decimal) =>
    Number(v).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  return `${description} (${fmt(total.minus(charges))} + BANK CHARGES ${fmt(charges)})`;
}
