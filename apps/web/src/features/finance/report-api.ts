import type { Permission } from '@/auth/permissions';
import { personName } from '@/lib/format';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { financeKeys, STATUS, type ApprovalStatus, type Currency, type ExpenseCategory, type MoneyAccount } from './api';
import { FLOWS, JOURNAL_TYPES, journalParams, type Flow, type JournalRow, type JournalTotals, type JournalType } from './journal-api';

export type ReportKind = 'journal' | 'accounts' | 'expenses' | 'clients';

export const REPORT_KINDS: Record<ReportKind, { title: string; hint: string }> = {
  journal: { title: 'تقرير اليوميات', hint: 'كل المعاملات في الفترة، وملخصها بالنوع والعملة' },
  accounts: { title: 'تقرير الخزن والحسابات البنكية', hint: 'رصيد أول المدة والوارد والمنصرف ورصيد آخر المدة لكل حساب، وحركته' },
  expenses: { title: 'تقرير المصاريف العمومية', hint: 'إجمالي كل بند مصروف في الفترة، وكل مصروف بالتفصيل' },
  clients: { title: 'أرباح وخسائر العملاء', hint: 'الإيرادات والتكاليف ومجمل الربح لكل عميل، وصافي الربح' },
};

/** What a report is asked for: the period and the journal filters. */
export interface ReportQuery {
  from: string;
  to: string;
  types?: JournalType[];
  accountId?: number | '';
  currency?: Currency | '';
  status?: ApprovalStatus | '';
  flow?: Flow | '';
  createdBy?: number | '';
  search?: string;
  /** the journal report's cash and bank balances: the whole period, or day by day */
  balances?: 'period' | 'day' | '';
  /** the clients' profit: one client, or all of them */
  clientId?: number | '';
}

interface ReportHead {
  kind: ReportKind;
  from: string;
  to: string;
  generatedAt: string;
  truncated: boolean;
}

export interface TypeTotal {
  type: JournalType;
  currency: Currency;
  in: string;
  out: string;
  moved: string;
  count: number;
}

/** One cash box, bank or card: its opening, in, out and closing over a period (or a day). */
export interface BalanceRow {
  accountId: number;
  name: string;
  type: 'CASH' | 'BANK' | 'CARD';
  currency: Currency;
  opening: string;
  in: string;
  out: string;
  closing: string;
}

export interface JournalReport extends ReportHead {
  kind: 'journal';
  balances: { by: 'period' | 'day'; periods: { from: string; to: string; accounts: BalanceRow[] }[] };
  summary: { totals: JournalTotals[]; byType: TypeTotal[] };
  rows: JournalRow[];
}

export interface ExpensesReport extends ReportHead {
  kind: 'expenses';
  summary: {
    totals: JournalTotals[];
    byCategory: { category: ExpenseCategory; label: string; currency: Currency; total: string; count: number }[];
    byItem: { category: ExpenseCategory; name: string; currency: Currency; total: string; count: number }[];
    bankCharges: string;
  };
  /** «المصاريف البنكية»: every bank charge the company bore in the period, from any operation */
  bankCharges: {
    lines: BankChargeLine[];
    totals: { currency: Currency; total: string }[];
  };
  rows: JournalRow[];
}

export interface BankChargeLine {
  date: string;
  currency: Currency;
  type: string;
  id: number;
  ref: string | null;
  description: string | null;
  fileNo: string | null;
  account: string | null;
  amount: string;
}

/** The operation a bank charge was paid on, in words: «عهدة TL26-0002». */
export const chargeOperation = (l: BankChargeLine) =>
  [JOURNAL_TYPES[l.type as JournalType]?.label, l.ref].filter(Boolean).join(' ');

/**
 * The charges the company bore beyond the general expenses' own (theirs are in their
 * amounts already), per currency: what the report's total adds.
 */
export const otherCharges = (r: ExpensesReport, currency: Currency) => {
  const all = Number(r.bankCharges?.totals.find((t) => t.currency === currency)?.total ?? 0);
  return currency === 'EGP' ? all - Number(r.summary.bankCharges) : all;
};

export interface AccountLine {
  id: string;
  date: string;
  direction: 'IN' | 'OUT';
  amount: string;
  source: JournalType;
  reversal: boolean;
  /** the bank's charges in the amount (a payment with its charges), or null */
  bankCharges?: string | null;
  /** a bank's charges line on its own */
  bankCharge?: boolean;
  ref: string | null;
  description: string | null;
  counterparty: string | null;
  fileNo: string | null;
  balance: string;
}

export interface AccountSection {
  account: Pick<MoneyAccount, 'id' | 'name' | 'type' | 'currency' | 'bankName' | 'accountNumber'>;
  opening: string;
  in: string;
  out: string;
  closing: string;
  lines: AccountLine[];
}

export interface AccountsReport extends ReportHead {
  kind: 'accounts';
  summary: { accounts: Omit<AccountSection, 'lines'>[] };
  accounts: AccountSection[];
}

/** One client's (or all the clients') figures in one currency. */
export interface ProfitFigures {
  shipments: number;
  revenue: string;
  cost: string;
  net: string;
  margin: number | null;
}

export interface ClientsReport extends ReportHead {
  kind: 'clients';
  client: { id: number; name: string } | null;
  /** the client's (or all the clients') shipments left out: their account not finished */
  open: number;
  currencies: {
    currency: Currency;
    totals: ProfitFigures;
    clients: (ProfitFigures & { clientId: number; name: string; open: number; share: number | null })[];
    shipments: {
      shipmentId: number;
      fileNo: string;
      bl: string | null;
      finishedAt: string;
      containers: number;
      revenue: string;
      cost: string;
      net: string;
      margin: number | null;
    }[];
    /** all the clients: the company's own expenses of the period, and what is left */
    general: { lines: { code: string; name: string; amount: string }[]; total: string } | null;
    companyNet: string | null;
  }[];
}

export type Report = JournalReport | ExpensesReport | AccountsReport | ClientsReport;

/** Who may ask for a report: the clients' profit is for the profit's holders only. */
export const reportAllowed = (kind: ReportKind, can: (p: Permission) => boolean) =>
  can(kind === 'clients' ? 'finance.profit.view' : 'finance.journal.view');

export const useReport = (kind: ReportKind, q: ReportQuery | null) =>
  useQuery({
    queryKey: [...financeKeys.all, 'report', kind, q] as const,
    queryFn: () =>
      kind === 'clients'
        ? api.get<Report>('/finance/clients/profit', { from: q!.from, to: q!.to, ...(q!.clientId ? { clientId: q!.clientId } : {}) })
        : api.get<Report>(`/finance/journal/reports/${kind}`, journalParams(q!)),
    enabled: !!q,
  });

/** The query as URL search params (the print page reads them back). */
export function reportSearch(q: ReportQuery): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(journalParams(q))) params.set(k, String(v));
  return params.toString();
}

export function readReportSearch(params: URLSearchParams): ReportQuery | null {
  const from = params.get('from');
  const to = params.get('to');
  if (!from || !to) return null;
  const types = params.get('types');
  return {
    from,
    to,
    types: types ? (types.split(',') as JournalType[]) : [],
    accountId: params.get('accountId') ? Number(params.get('accountId')) : '',
    currency: (params.get('currency') as Currency | null) ?? '',
    status: (params.get('status') as ApprovalStatus | null) ?? '',
    flow: (params.get('flow') as Flow | null) ?? '',
    createdBy: params.get('createdBy') ? Number(params.get('createdBy')) : '',
    search: params.get('search') ?? '',
    balances: (params.get('balances') as 'period' | 'day' | null) ?? '',
    clientId: params.get('clientId') ? Number(params.get('clientId')) : '',
  };
}

/** The filters in words, for the report's head. */
export function describeFilters(q: ReportQuery, accounts: MoneyAccount[], authors: { id: number; email: string }[] = []): string[] {
  const out: string[] = [];
  if (q.types?.length) out.push(`النوع: ${q.types.map((t) => JOURNAL_TYPES[t].label).join('، ')}`);
  if (q.accountId) out.push(`الحساب: ${accounts.find((a) => a.id === q.accountId)?.name ?? q.accountId}`);
  if (q.currency) out.push(`العملة: ${q.currency === 'EGP' ? 'جنيه' : 'دولار'}`);
  if (q.status) out.push(`الحالة: ${STATUS[q.status].label}`);
  if (q.flow) out.push(`الحركة: ${FLOWS[q.flow].label}`);
  if (q.createdBy) out.push(`سجّلها: ${personName(authors.find((a) => a.id === q.createdBy)) || q.createdBy}`);
  if (q.search) out.push(`بحث: «${q.search}»`);
  return out;
}
