import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';
import { financeKeys, today, type ApprovalStatus, type Currency } from './api';

export type JournalType = 'TRANSFER' | 'OTHER' | 'SALARY' | 'ADVANCE' | 'EXPENSE' | 'CUSTODY' | 'FEE_PAYMENT' | 'COLLECTION' | 'PARTY' | 'ASSET' | 'CARD' | 'TRANSPORT';
export type Flow = 'IN' | 'OUT' | 'MOVE';

export const JOURNAL_TYPES: Record<JournalType, { label: string; restricted?: boolean }> = {
  TRANSFER: { label: 'تحويل' },
  OTHER: { label: 'معاملة أخرى' },
  EXPENSE: { label: 'مصروف عمومي' },
  CUSTODY: { label: 'عهدة' },
  FEE_PAYMENT: { label: 'سداد للمستخلص' },
  COLLECTION: { label: 'تحصيل من عميل' },
  PARTY: { label: 'حساب داخلي' },
  ASSET: { label: 'أصل ثابت' },
  CARD: { label: 'إيصال فيزا' },
  TRANSPORT: { label: 'صرف لمورد النقل' },
  SALARY: { label: 'مرتب', restricted: true },
  ADVANCE: { label: 'سلفة', restricted: true },
};

export const FLOWS: Record<Flow, { label: string; tone: 'success' | 'danger' | 'gold' }> = {
  IN: { label: 'وارد', tone: 'success' },
  OUT: { label: 'منصرف', tone: 'danger' },
  MOVE: { label: 'تحويل', tone: 'gold' },
};

interface Named {
  id: number;
  name: string;
}

export interface JournalRow {
  type: JournalType;
  id: number;
  ref: string;
  operationDate: string;
  currency: Currency;
  amount: string;
  /** the bank's charges on it: in the amount, but a transfer's are on top of what it moved */
  bankCharges?: string | null;
  /** a shipping-line transfer's or USD spend's charges: the client's, or the company's */
  chargesOnClient?: boolean | null;
  flow: Flow;
  fromAccount: Named | null;
  toAccount: Named | null;
  counterparty: string | null;
  fileNo: string | null;
  description: string;
  approvalStatus: ApprovalStatus;
  /** a cancellation's return on its day (the operation itself stays on its own day) */
  cancelRow?: boolean;
  createdBy: { id: number; email: string };
  createdAt: string;
  /** a collection by transfer or cheque: whether it reached the account */
  deposit?: { status: 'DEPOSITED' | 'AWAITING' | 'BOUNCED'; date: string | null; byId: number | null; version: number } | null;
}

export interface JournalTotals {
  currency: Currency;
  in: string;
  out: string;
  count: number;
}

export interface JournalQuery {
  page: number;
  /** Rows per page (the user's choice). */
  pageSize?: number;
  from?: string;
  to?: string;
  types?: JournalType[];
  accountId?: number | '';
  currency?: Currency | '';
  status?: ApprovalStatus | '';
  flow?: Flow | '';
  createdBy?: number | '';
  search?: string;
}

export const JOURNAL_PAGE_SIZE = 50;

/** The query string the API takes: empty filters left out, types comma separated. */
export function journalParams(q: Omit<JournalQuery, 'page'> & { page?: number; pageSize?: number }) {
  const params: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(q)) {
    if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) continue;
    params[key] = Array.isArray(value) ? value.join(',') : (value as string | number);
  }
  return params;
}

export const journalKeys = {
  list: (q: JournalQuery) => [...financeKeys.all, 'journal', q] as const,
  authors: [...financeKeys.all, 'journal', 'authors'] as const,
};

export const useJournal = (q: JournalQuery) =>
  useQuery({
    queryKey: journalKeys.list(q),
    queryFn: () =>
      api.get<Page<JournalRow> & { totals: JournalTotals[] }>('/finance/journal', journalParams({ pageSize: JOURNAL_PAGE_SIZE, ...q })),
    placeholderData: keepPreviousData,
  });

export const useJournalAuthors = () =>
  useQuery({
    queryKey: journalKeys.authors,
    queryFn: () => api.get<{ id: number; email: string }[]>('/finance/journal/authors'),
    staleTime: 60_000,
  });

/* ---------- periods (journal filter and reports) ---------- */

export type PeriodKind = 'day' | 'month' | 'year' | 'range';

export const PERIOD_KINDS: Record<PeriodKind, string> = {
  day: 'يومي',
  month: 'شهري',
  year: 'سنوي',
  range: 'فترة',
};

const pad = (n: number) => String(n).padStart(2, '0');

/** The first and last day of a day, a month (YYYY-MM) or a year (YYYY). */
export function periodRange(kind: PeriodKind, value: string, to?: string): { from: string; to: string } | null {
  if (!value) return null;
  if (kind === 'day') return { from: value, to: value };
  if (kind === 'month') {
    const [y, m] = value.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    return { from: `${y}-${pad(m)}-01`, to: `${y}-${pad(m)}-${pad(last)}` };
  }
  if (kind === 'year') return { from: `${value}-01-01`, to: `${value}-12-31` };
  return to ? { from: value, to } : null;
}

/** Where each kind of period starts: today, this month, this year. */
export function defaultPeriodValue(kind: PeriodKind): string {
  const t = today();
  if (kind === 'month') return t.slice(0, 7);
  if (kind === 'year') return t.slice(0, 4);
  return t;
}

/* ---------- daily journals ---------- */

export type DayStatus = 'OPEN' | 'CLOSED' | 'REOPENED';

export const DAY_STATUS: Record<DayStatus, { label: string; tone: 'success' | 'muted' | 'gold' }> = {
  OPEN: { label: 'مفتوحة', tone: 'success' },
  CLOSED: { label: 'مغلقة', tone: 'muted' },
  REOPENED: { label: 'مفتوحة بإذن المدير', tone: 'gold' },
};

export interface JournalDayRow {
  date: string;
  status: DayStatus;
  closedAt: string | null;
  reopenedUntil: string | null;
  operations: number;
  totals: Record<Currency, { in: string; out: string }>;
}

export interface JournalDay {
  date: string;
  status: DayStatus;
  closedAt: string | null;
  reopenedUntil: string | null;
  reopenedBy: { id: number; email: string } | null;
  reopenCount: number;
  accounts: { account: { id: number; name: string; type: 'CASH' | 'BANK' | 'CARD'; currency: Currency }; opening: string; in: string; out: string; closing: string }[];
}

export interface JournalDaysQuery {
  page: number;
  from?: string;
  to?: string;
  search?: string;
}

export const useJournalDays = (q: JournalDaysQuery) =>
  useQuery({
    queryKey: [...financeKeys.all, 'journal-days', q] as const,
    queryFn: () => api.get<Page<JournalDayRow>>('/finance/journal/days', journalParams({ ...q, pageSize: 31 })),
    placeholderData: keepPreviousData,
  });

export const useJournalDay = (date: string | null) =>
  useQuery({
    queryKey: [...financeKeys.all, 'journal-day', date] as const,
    queryFn: () => api.get<JournalDay>(`/finance/journal/days/${date}`),
    enabled: !!date,
  });

export const journalDaysApi = {
  reopen: (date: string) => api.post<JournalDay>(`/finance/journal/days/${date}/reopen`),
};

/** A report of the journal for a period, in its own tab (print / PDF / Excel). */
/** The journal report for a period, with the journal's filters (search too). */
export const openJournalReport = (from: string, to: string, filters: Partial<JournalQuery> = {}) =>
  window.open(`/print/reports/journal?${new URLSearchParams(Object.entries(journalParams({ ...filters, page: undefined, pageSize: undefined, from, to })).map(([k, v]) => [k, String(v)]))}`, '_blank', 'noopener');

/** "الأحد 14/11/2026" */
export const dayTitle = (date: string) =>
  new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

/** A row's bank's charges in words: a transfer's are on top of what it moved, the others' in the amount. */
export const journalChargesWords = (r: Pick<JournalRow, 'type' | 'bankCharges'>) =>
  Number(r.bankCharges) > 0 ? `${r.type === 'TRANSFER' ? '+' : 'منها'} عمولة البنك ${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2 }).format(Number(r.bankCharges))}` : '';
