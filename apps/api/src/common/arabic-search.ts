import { Prisma } from '@prisma/client';
import type { PrismaService, Tx } from '../prisma/prisma.service';

/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits as 0-9: an Arabic keyboard types them. */
export const westernDigits = (text: string) =>
  text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

/** The Arabic letter forms people type either way: أ إ آ ٱ → ا, ى ی → ي, ة → ه, ک → ك; Arabic digits as 0-9. */
export const foldArabic = (text: string) =>
  westernDigits(text)
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىی]/g, 'ي')
    .replace(/ک/g, 'ك')
    .replace(/ة/g, 'ه');

/** An SQL text with the Arabic letter forms folded, to compare with foldArabic(typed). */
export const foldSql = (expr: Prisma.Sql) =>
  Prisma.sql`translate(${expr}, 'أإآٱىیةک', 'ااااييهك')`;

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
        Prisma.sql`${foldSql(Prisma.sql`coalesce(${Prisma.raw(`"${c}"`)}, '')`)} ILIKE ${like}`,
    ),
    ' OR ',
  );
  const rows = await db.$queryRaw<{ id: number }[]>`
    SELECT "id" FROM ${Prisma.raw(`"${table}"`)} WHERE ${match} LIMIT 5000`;
  return rows.map((r) => r.id);
}

/**
 * The ids (`idColumn`) of a table's rows whose codes hold the typed code, spaces and dashes
 * dropped on both sides and the case ignored: HL26 0001 finds HL26-0001, MEDU123456 finds
 * MEDU1234-56. The table and the columns are the code's own names.
 */
export async function idsLikeCode(
  db: PrismaService | Tx,
  table: string,
  columns: string[],
  text: string,
  idColumn = 'id',
): Promise<number[]> {
  const code = westernDigits(text)
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/[\\%_]/g, (c) => `\\${c}`);
  if (!code) return [];
  const like = `%${code}%`;
  const match = Prisma.join(
    columns.map(
      (c) =>
        Prisma.sql`translate(upper(coalesce(${Prisma.raw(`"${c}"`)}, '')), ' -', '') LIKE ${like}`,
    ),
    ' OR ',
  );
  const rows = await db.$queryRaw<{ id: number }[]>`
    SELECT ${Prisma.raw(`"${idColumn}"`)} AS "id" FROM ${Prisma.raw(`"${table}"`)} WHERE ${match} LIMIT 5000`;
  return rows.map((r) => r.id);
}
