import type { Page } from '@/lib/mutations';

/** A column of a page's report: money and numbers line up to the left, dates print as days. */
export interface ReportColumn {
  header: string;
  /** Excel width in characters (the PDF shares the page by it too) */
  width?: number;
  kind?: 'text' | 'money' | 'number' | 'date';
}

/** A cell: text, a number, a date as YYYY-MM-DD (date columns), or empty. */
export type ReportCell = string | number | null | undefined;

export interface ReportSection {
  title?: string;
  columns: ReportColumn[];
  rows: ReportCell[][];
  /** total rows under the table, same columns */
  totals?: ReportCell[][];
  /** shown when there are no rows */
  empty?: string;
}

/**
 * A report pulled from a page: what the page shows, with its filters and search, on the
 * company letterhead, as PDF (printed) or Excel.
 */
export interface TableReport {
  title: string;
  /** the filters in words: «العميل: X», «بحث: …» */
  filters: string[];
  /** a few figures above the tables */
  summary?: { label: string; value: string }[];
  sections: ReportSection[];
  /** signature boxes at the end (finance reports) */
  signatures?: boolean;
  /** some rows were left out: too many */
  truncated?: boolean;
}

export const REPORT_ROW_LIMIT = 5000;

/** Every page of a list, the way the page asks for it (its filters), up to the limit. */
export async function allPages<T>(get: (page: number, pageSize: number) => Promise<Page<T>>) {
  const items: T[] = [];
  let total = 0;
  for (let page = 1; ; page++) {
    const res = await get(page, 200);
    items.push(...res.items);
    total = res.total;
    if (items.length >= total || !res.items.length || items.length >= REPORT_ROW_LIMIT) break;
  }
  return { items: items.slice(0, REPORT_ROW_LIMIT), truncated: total > REPORT_ROW_LIMIT };
}

/** «label: value» for the filters that are set. */
export function filterWords(pairs: [string, string | number | null | undefined | false][]) {
  return pairs.filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== false).map(([k, v]) => `${k}: ${v}`);
}

/** A sum of a column of numbers (strings from the API). */
export const sumOf = <T,>(rows: T[], pick: (r: T) => string | number | null | undefined) =>
  rows.reduce((t, r) => t + (Number(pick(r)) || 0), 0);
