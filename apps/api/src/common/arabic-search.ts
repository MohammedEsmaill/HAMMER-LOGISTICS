import { Prisma } from '@prisma/client';
import type { PrismaService, Tx } from '../prisma/prisma.service';

/** The Arabic letter forms people type either way: أ إ آ ٱ → ا, ى → ي, ة → ه. */
export const foldArabic = (text: string) =>
  text
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');

const fold = (expr: Prisma.Sql) =>
  Prisma.sql`translate(${expr}, 'أإآٱىة', 'اااايه')`;

/**
 * The ids of a table's rows whose columns hold the text, the Arabic letter forms matched
 * loosely (احمد finds أحمد, شركه finds شركة) and the case ignored. The table and the
 * columns are the code's own names, never what a user typed.
 */
export async function idsLike(
  db: PrismaService | Tx,
  table: string,
  columns: string[],
  text: string,
): Promise<number[]> {
  const term = text.trim().replace(/[\\%_]/g, (c) => `\\${c}`);
  if (!term) return [];
  const like = `%${foldArabic(term)}%`;
  const match = Prisma.join(
    columns.map(
      (c) =>
        Prisma.sql`${fold(Prisma.sql`coalesce(${Prisma.raw(`"${c}"`)}, '')`)} ILIKE ${like}`,
    ),
    ' OR ',
  );
  const rows = await db.$queryRaw<{ id: number }[]>`
    SELECT "id" FROM ${Prisma.raw(`"${table}"`)} WHERE ${match} LIMIT 5000`;
  return rows.map((r) => r.id);
}
