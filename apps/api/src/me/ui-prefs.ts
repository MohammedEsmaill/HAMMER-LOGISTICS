/** One table's columns as the user set them: hidden ones, and their order (by header). */
export interface TableColumns {
  hidden: string[];
  order: string[];
}

export interface Favorite {
  path: string;
  label: string;
}

/** «إعداداتي»: the user's own screens, kept on the server so every device has them. */
export interface UiPrefs {
  columns: Record<string, TableColumns>;
  /** the last filters of each list page (its address's query) */
  filters: Record<string, string>;
  favorites: Favorite[];
  /** the page opened after logging in */
  startPage: string;
  density: 'comfortable' | 'compact';
  rememberFilters: boolean;
}

export const DEFAULT_UI: UiPrefs = {
  columns: {},
  filters: {},
  favorites: [],
  startPage: '/',
  density: 'comfortable',
  rememberFilters: true,
};

const str = (v: unknown, max: number) =>
  typeof v === 'string' ? v.slice(0, max) : '';
const path = (v: unknown) => {
  const p = str(v, 300);
  return p.startsWith('/') && !p.startsWith('//') ? p : '';
};
const strings = (v: unknown, max: number) =>
  Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === 'string')
        .map((x) => x.slice(0, 80))
        .slice(0, max)
    : [];
const entries = (v: unknown, max: number) =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.entries(v as Record<string, unknown>).slice(0, max)
    : [];

/** What is kept: only these keys, each bounded, so a client cannot store anything else. */
export function cleanPrefs(raw: unknown): UiPrefs {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const columns: Record<string, TableColumns> = {};
  for (const [k, v] of entries(p.columns, 120)) {
    const c = (v ?? {}) as Record<string, unknown>;
    columns[k.slice(0, 200)] = {
      hidden: strings(c.hidden, 60),
      order: strings(c.order, 60),
    };
  }
  const filters: Record<string, string> = {};
  for (const [k, v] of entries(p.filters, 80)) {
    const key = path(k);
    if (key && typeof v === 'string') filters[key] = v.slice(0, 1000);
  }
  const favorites = (Array.isArray(p.favorites) ? p.favorites : [])
    .map((f) => ({
      path: path((f as Favorite)?.path),
      label: str((f as Favorite)?.label, 80).trim(),
    }))
    .filter((f) => f.path && f.label)
    .slice(0, 30);
  return {
    columns,
    filters,
    favorites,
    startPage: path(p.startPage) || DEFAULT_UI.startPage,
    density: p.density === 'compact' ? 'compact' : 'comfortable',
    rememberFilters:
      typeof p.rememberFilters === 'boolean'
        ? p.rememberFilters
        : DEFAULT_UI.rememberFilters,
  };
}
