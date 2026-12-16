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

/** The diacritics and the tatweel, dropped when comparing. */
const MARKS = /[\u064B-\u0652\u0670\u0640]/g;

/** As the database's hl_norm(): Arabic letter forms folded, no diacritics, lower case. */
export const normText = (text: string) =>
  foldArabic(text).replace(MARKS, '').toLowerCase();

/** As the database's hl_code(): only the letters and digits, upper case (HL26 0001 = HL26-0001). */
export const normCode = (text: string) =>
  westernDigits(text)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

/** Whether the near-spelling search (pg_trgm) is installed: asked once. */
let trigrams: Promise<boolean> | null = null;
export const nearSearchReady = (db: PrismaService | Tx) =>
  (trigrams ??= db.$queryRaw<{ ok: boolean }[]>`
      SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') AS ok`
    .then((r) => !!r[0]?.ok)
    .catch(() => false));

/**
 * How a search matches: «exact» finds the typed text inside the field (the letter forms
 * and the dashes aside); «near» finds a near spelling of it (a letter or two off), used
 * when the exact search found nothing.
 */
export type MatchMode = 'exact' | 'near';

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
  mode: MatchMode = 'exact',
): Promise<number[]> {
  const term = normText(text.trim());
  if (!term) return [];
  if (mode === 'near' && (term.length < 3 || !(await nearSearchReady(db))))
    return [];
  const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const match = Prisma.join(
    columns.map((c) => {
      const col = Prisma.sql`hl_norm(${Prisma.raw(`"${c}"`)})`;
      // a near spelling of the typed words inside the name («مخمد» finds «محمد السيد»)
      return mode === 'near'
        ? Prisma.sql`${term} <% ${col}`
        : Prisma.sql`${col} LIKE ${like}`;
    }),
    ' OR ',
  );
  const query = (tx: PrismaService | Tx) =>
    tx.$queryRaw<{ id: number }[]>`
      SELECT "id" FROM ${Prisma.raw(`"${table}"`)} WHERE ${match} LIMIT 5000`;
  if (mode === 'exact') return (await query(db)).map((r) => r.id);
  // a name with two letters off still found (the default asks 0.6 alike)
  const near = async (tx: Tx) => {
    await tx.$executeRaw`SELECT set_config('pg_trgm.word_similarity_threshold', '0.45', true)`;
    return query(tx);
  };
  const rows =
    '$transaction' in db
      ? await (db as PrismaService).$transaction((tx) => near(tx))
      : await near(db as Tx);
  return rows.map((r) => r.id);
}

/** How alike two codes are (0-1), by their shared three-letter pieces, as pg_trgm. */
export function codeLikeness(a: string, b: string) {
  const grams = (s: string) => {
    const t = `  ${s.toLowerCase()} `;
    const out = new Set<string>();
    for (let i = 0; i < t.length - 2; i++) out.add(t.slice(i, i + 3));
    return out;
  };
  const x = grams(a);
  const y = grams(b);
  let shared = 0;
  for (const g of x) if (y.has(g)) shared++;
  return shared / (x.size + y.size - shared || 1);
}

/**
 * The ids (`idColumn`) of a table's rows whose codes hold the typed code, only letters
 * and digits compared, the case ignored: HL26 0001 finds HL26-0001, MEDU123456 finds
 * MEDU1234-56. A near code (a digit or two off) is found by «near», from 6 characters.
 */
export async function idsLikeCode(
  db: PrismaService | Tx,
  table: string,
  columns: string[],
  text: string,
  idColumn = 'id',
  mode: MatchMode = 'exact',
): Promise<number[]> {
  const code = normCode(text);
  if (!code) return [];
  if (mode === 'near' && (code.length < 6 || !(await nearSearchReady(db))))
    return [];
  const match = Prisma.join(
    columns.map((c) => {
      const col = Prisma.sql`hl_code(${Prisma.raw(`"${c}"`)})`;
      return mode === 'near'
        ? Prisma.sql`(${col} % ${code} AND similarity(${col}, ${code}) >= 0.45)`
        : Prisma.sql`${col} LIKE ${`%${code}%`}`;
    }),
    ' OR ',
  );
  const rows = await db.$queryRaw<{ id: number }[]>`
    SELECT ${Prisma.raw(`"${idColumn}"`)} AS "id" FROM ${Prisma.raw(`"${table}"`)} WHERE ${match} LIMIT 5000`;
  return rows.map((r) => r.id);
}
