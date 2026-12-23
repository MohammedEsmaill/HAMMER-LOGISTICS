import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';

export type Currency = 'EGP' | 'USD';
export type ApprovalStatus = 'PENDING' | 'REVIEWED' | 'MANAGER_APPROVED' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type OtherKind = 'FUNDING' | 'BANK_CHARGES' | 'ADJUSTMENT' | 'INTEREST' | 'CARD_CLAIM' | 'CARD_LOSS';
export type Direction = 'IN' | 'OUT';
export type DocType = 'TRANSFER' | 'OTHER' | 'SALARY' | 'ADVANCE' | 'EXPENSE' | 'CUSTODY' | 'FEE_ADJUSTMENT' | 'FEE_PAYMENT' | 'INVOICE' | 'COLLECTION' | 'PARTY' | 'ASSET' | 'CARD' | 'TRANSPORT_CLAIM' | 'TRANSPORT' | 'SETTLEMENT' | 'PERMIT_COPY' | 'PARTY_BOX';

export type BankPaymentMethod = 'TRANSFER' | 'CHEQUE';

export const BANK_METHODS: Record<BankPaymentMethod, string> = {
  TRANSFER: 'تحويل بنكي',
  CHEQUE: 'شيك',
};

export type ExpenseCategory = 'GENERAL_EXPENSES' | 'TRANSPORT' | 'TIPS_DONATIONS' | 'PETTY' | 'PURCHASES' | 'COMMISSIONS' | 'BILLS_UTILITIES';

/** The main items of the general expenses. */
export const EXPENSE_CATEGORIES: Record<ExpenseCategory, string> = {
  GENERAL_EXPENSES: 'مصاريف عمومية',
  TRANSPORT: 'انتقالات',
  TIPS_DONATIONS: 'إكراميات وتبرعات',
  PETTY: 'نثريات',
  PURCHASES: 'مشتريات',
  COMMISSIONS: 'عمولات',
  BILLS_UTILITIES: 'فواتير ومرافق',
};

/** The fields a payment out of a bank account carries. */
export interface BankPaid {
  paymentMethod?: BankPaymentMethod | null;
  bankCharges?: string;
}

export const CURRENCIES: Record<Currency, { label: string; symbol: string }> = {
  EGP: { label: 'جنيه', symbol: 'ج' },
  USD: { label: 'دولار', symbol: '$' },
};

export const STATUS: Record<ApprovalStatus, { label: string; tone: 'muted' | 'gold' | 'success' | 'danger' }> = {
  PENDING: { label: 'قيد المراجعة', tone: 'muted' },
  REVIEWED: { label: 'تمت المراجعة', tone: 'gold' },
  MANAGER_APPROVED: { label: 'وافق مدير الحسابات', tone: 'gold' },
  APPROVED: { label: 'معتمدة', tone: 'success' },
  REJECTED: { label: 'مرفوضة', tone: 'danger' },
  CANCELLED: { label: 'ملغاة', tone: 'danger' },
};

export const OTHER_KINDS: Record<OtherKind, string> = {
  FUNDING: 'تمويل من الإدارة',
  BANK_CHARGES: 'مصاريف بنكية',
  ADJUSTMENT: 'تسوية',
  INTEREST: 'عائد دائن',
  CARD_CLAIM: 'مطالبة على البنك (فيزا)',
  CARD_LOSS: 'خسارة فيزا',
};

export interface MoneyAccount {
  id: number;
  name: string;
  type: 'CASH' | 'BANK' | 'CARD';
  currency: Currency;
  bankName: string | null;
  accountNumber: string | null;
  /** null for who only sets the accounts up (the moderator): no figures. */
  openingBalance: string | null;
  balance: string | null;
  isActive: boolean;
  createdAt: string;
  /** PERSONAL: an owner's own account, a payment channel with no balance of its own. */
  ownership: 'COMPANY' | 'PERSONAL';
  ownerParty: { id: number; name: string } | null;
  /** فيزا أشخاص: the clearer who carries the card */
  holderClearer?: { id: number; fullName: string } | null;
  /** or an employee */
  holderEmployee?: { id: number; fullName: string } | null;
  /** a card: its balance at or under this tells the accounts staff */
  lowBalanceAlert?: string;
  lowBalanceAlerted?: boolean;
  /** a card: funding it above this is refused (the CEO may confirm) */
  maxBalance?: string | null;
  /** a card reported lost: when the bank was told, the report number, the last use known */
  lostAt?: string | null;
  lostReportNo?: string | null;
  lostLastUse?: string | null;
  lostNotes?: string | null;
  /** the card that took its balance */
  replacedById?: number | null;
}

interface AccountRef {
  id: number;
  name: string;
  type: 'CASH' | 'BANK' | 'CARD';
  currency: Currency;
}
interface UserRef {
  id: number;
  email: string;
  /** the employee's (or clearer's) name, where the server sends it */
  name?: string | null;
  employee?: { fullName: string } | null;
  clearer?: { fullName: string } | null;
}

export interface Approval {
  approvalStatus: ApprovalStatus;
  version: number;
  createdAt: string;
  createdBy: UserRef;
  reviewedBy?: UserRef | null;
  reviewedAt?: string | null;
  managerBy?: UserRef | null;
  managerAt?: string | null;
  approvedBy?: UserRef | null;
  approvedAt?: string | null;
  rejectedBy?: UserRef | null;
  rejectedAt?: string | null;
  rejectionReason: string | null;
}

export interface Transfer extends Approval, BankPaid {
  id: number;
  fromAccount: AccountRef;
  toAccount: AccountRef;
  currency: Currency;
  amount: string;
  chequeNo: string | null;
  transferDate: string;
  notes: string | null;
}

export interface OtherMovement extends Approval {
  id: number;
  account: AccountRef;
  kind: OtherKind;
  direction: Direction;
  amount: string;
  reason: string;
  movementDate: string;
  /** INTEREST to an owner: his bank account */
  beneficiary?: { id: number; name: string; bankName: string | null; accountNumber: string | null; party: { id: number; name: string } | null } | null;
}

export interface LedgerLine {
  id: string;
  direction: Direction;
  amount: string;
  balanceAfter: string;
  movementDate: string;
  createdAt: string;
  source: DocType | 'CARD_PAYMENT' | 'TRANSPORT_PAYMENT';
  sourceLabel: string;
  reversalOfId: string | null;
  createdBy: UserRef;
  transfer: { id: number; chequeNo: string | null; notes: string | null; fromAccount: { id: number; name: string }; toAccount: { id: number; name: string } } | null;
  otherMovement: { id: number; kind: OtherKind; reason: string } | null;
  salary: { id: number; salaryMonth: string; employee: { id: number; fullName: string } } | null;
  advance: { id: number; employee: { id: number; fullName: string } } | null;
  expense: { id: number; payee: string; receiptNo: string | null; expenseType: { name: string } } | null;
  custody: { id: number; custodyNo: string; holderType: string; chargesOnClient?: boolean; shipment: { fileNo: string } } | null;
  feePayment: { id: number; kind?: 'PAYMENT' | 'CUSTODY'; clearer?: { fullName: string } | null; fee: { clearer: { fullName: string }; shipment: { fileNo: string } } | null } | null;
  collection: { id: number; client: { name: string }; shipment: { fileNo: string } | null } | null;
  cardPayment?: { id: number; reference: string | null; shipment: { fileNo: string }; expenseType: { name: string } } | null;
  transportPayment?: { id: number; reference: string | null; supplier: { id: number; name: string } } | null;
  assetTransaction?: { id: number; kind: 'PURCHASE' | 'SALE' | 'SCRAP'; party: string | null; asset: { assetNo: string; name: string } } | null;
  partyMovement: { id: number; kind: 'FUNDING' | 'PAYMENT' | 'SHARED_DEBT'; payee: string | null; party: { id: number; name: string } } | null;
  /** the bank's charges shown on this payment's line (its amount counts them), or null */
  bankCharges?: string | null;
  /** a bank's charges line on its own (on a payment that came in): its payment's line */
  chargeOfId?: string | null;
}

/** «عهدة #29 · …» with its bank's charges: a line of the statement's words. */
export const chargesWords = (l: Pick<LedgerLine, 'bankCharges' | 'chargeOfId'>) =>
  l.chargeOfId ? 'عمولة البنك' : Number(l.bankCharges) > 0 ? `منها عمولة البنك ${money(l.bankCharges)}` : '';

export interface Ledger extends Page<LedgerLine> {
  account: MoneyAccount;
  /** The period's totals, both directions. */
  totals: { in: string; out: string; count: number; bankCharges?: string };
}

export interface Operation {
  type: DocType;
  typeLabel: string;
  /** a visa spent outside its use (allowed, told to the reviewers) */
  warning?: string | null;
  id: number;
  /** who it is with (client, supplier, clearer, employee ...) and its file */
  party: string | null;
  fileNo: string | null;
  currency: Currency;
  amount: string;
  /** the bank's charges, on top of the amount, or null */
  bankCharges?: string | null;
  date: string;
  approvalStatus: ApprovalStatus;
  createdBy: UserRef;
  createdAt: string;
  version: number;
  rejectionReason: string | null;
  /** TWO_LEVELS: reviewed by the general auditor, then approved by the accounts manager. */
  flow: 'TWO_LEVELS' | 'THREE_LEVELS' | 'FINAL_ONLY';
  canAct: boolean;
  /** The step that acted last is yours: undo it so the document goes back a step. */
  canUnapprove?: boolean;
}

export interface DateRange {
  from?: string;
  to?: string;
}

export const financeKeys = {
  all: ['finance'] as const,
  accounts: ['finance', 'accounts'] as const,
  ledger: (id: number, q: DateRange & { page: number }) => ['finance', 'ledger', id, q] as const,
  transfers: (q: object) => ['finance', 'transfers', q] as const,
  others: (q: object) => ['finance', 'others', q] as const,
  approvals: (q: object) => ['finance', 'approvals', q] as const,
  doc: (type: DocType, id: number) => ['finance', 'doc', type, id] as const,
};

/** The cash boxes and bank accounts; `enabled` false until a form needs them. */
export const useAccounts = (enabled = true) =>
  useQuery({ queryKey: financeKeys.accounts, queryFn: () => api.get<MoneyAccount[]>('/finance/accounts'), enabled });

export const useLedger = (id: number | null, q: DateRange & { page: number; direction?: 'IN' | 'OUT'; pageSize?: number }) =>
  useQuery({
    queryKey: financeKeys.ledger(id ?? 0, q),
    queryFn: () => api.get<Ledger>(`/finance/accounts/${id}/movements`, { pageSize: 30, ...q }),
    enabled: !!id,
    placeholderData: keepPreviousData,
  });

export interface MovementsQuery extends DateRange {
  status?: ApprovalStatus | '';
  accountId?: number | '';
  page: number;
}

export const useTransfers = (q: MovementsQuery) =>
  useQuery({
    queryKey: financeKeys.transfers(q),
    queryFn: () => api.get<Page<Transfer>>('/finance/transfers', { ...q, pageSize: 20 }),
    placeholderData: keepPreviousData,
  });

export const useOtherMovements = (q: MovementsQuery) =>
  useQuery({
    queryKey: financeKeys.others(q),
    queryFn: () => api.get<Page<OtherMovement>>('/finance/other-movements', { ...q, pageSize: 20 }),
    placeholderData: keepPreviousData,
  });

export interface ApprovalsQuery extends DateRange {
  status?: ApprovalStatus | '';
  type?: DocType | '';
  mine?: boolean;
  /** Only what waits for this user's own step. */
  waiting?: boolean;
  /** «معتمدة»: what went past this user's step (the auditor: reviewed or approved). */
  passed?: boolean;
  /** The operation, the party, the file number, the amount, who recorded it, or a document's number. */
  search?: string;
  page: number;
  /** Rows per page (the user's choice). */
  pageSize?: number;
}

export const useApprovals = (q: ApprovalsQuery) =>
  useQuery({
    queryKey: financeKeys.approvals(q),
    queryFn: () => api.get<Page<Operation>>('/finance/approvals', { pageSize: 25, ...q, search: q.search || undefined, mine: q.mine || undefined, waiting: q.waiting || undefined, passed: q.passed || undefined }),
    placeholderData: keepPreviousData,
  });

const DOC_PATH: Record<DocType, string> = {
  TRANSFER: '/finance/transfers',
  OTHER: '/finance/other-movements',
  SALARY: '/finance/salaries',
  ADVANCE: '/finance/advances',
  EXPENSE: '/finance/expenses',
  CUSTODY: '/finance/custodies',
  FEE_ADJUSTMENT: '/finance/clearer-fees/adjustments',
  FEE_PAYMENT: '/finance/clearer-fees/payments',
  SETTLEMENT: '/finance/settlements',
  INVOICE: '/finance/invoices',
  COLLECTION: '/finance/collections',
  PARTY: '/finance/party-movements',
  PARTY_BOX: '/finance/party-box-entries',
  ASSET: '/finance/asset-transactions',
  CARD: '/finance/card-payments',
  PERMIT_COPY: '/finance/permit-copies',
  TRANSPORT_CLAIM: '/finance/transport-claims',
  TRANSPORT: '/finance/transport-payments',
};

/** One financial document in full (with its approval trail), for its drawer. */
export const useDocument = <T = Transfer | OtherMovement>(type: DocType, id: number | null) =>
  useQuery({
    queryKey: financeKeys.doc(type, id ?? 0),
    queryFn: () => api.get<T>(`${DOC_PATH[type]}/${id}`),
    enabled: !!id,
  });

export interface TransferInput {
  fromAccountId: number;
  toAccountId: number;
  amount: number;
  chequeNo?: string | null;
  transferDate?: string;
  notes?: string | null;
  paymentMethod?: BankPaymentMethod;
  bankCharges?: number;
}

export interface OtherInput {
  accountId: number;
  kind: OtherKind;
  direction?: Direction;
  amount: number;
  reason?: string;
  /** INTEREST OUT: the owner's bank account */
  beneficiaryId?: number;
  movementDate?: string;
}

export type ApprovalAction = 'review' | 'manager-approve' | 'approve' | 'reject' | 'unapprove';

export const financeApi = {
  createBank: (input: {
    name: string;
    bankName: string;
    accountNumber: string;
    currency: Currency;
    openingBalance: number;
    ownership?: 'COMPANY' | 'PERSONAL';
    ownerPartyId?: number;
    /** a visa card (EGP) */
    card?: boolean;
    holderClearerId?: number;
    holderEmployeeId?: number;
    lowBalanceAlert?: number;
    maxBalance?: number;
  }) =>
    api.post<MoneyAccount>('/finance/accounts', input),
  updateAccount: (id: number, input: Partial<{ name: string; bankName: string; accountNumber: string; openingBalance: number; isActive: boolean; holderClearerId: number | null; holderEmployeeId: number | null; lowBalanceAlert: number; maxBalance: number | null }>) =>
    api.patch<MoneyAccount>(`/finance/accounts/${id}`, input),
  /** the CEO / moderator: a bank account or a visa card with a zero balance */
  deleteAccount: (id: number) => api.delete<{ deleted: boolean; hidden: boolean }>(`/finance/accounts/${id}`),
  createTransfer: (input: TransferInput) => api.post<Transfer>('/finance/transfers', input),
  updateTransfer: (id: number, input: Partial<TransferInput> & { version: number }) =>
    api.patch<Transfer>(`/finance/transfers/${id}`, input),
  createOther: (input: OtherInput) => api.post<OtherMovement>('/finance/other-movements', input),
  updateOther: (id: number, input: { version: number; accountId?: number; direction?: 'IN' | 'OUT'; amount?: number; reason?: string; movementDate?: string; beneficiaryId?: number }) =>
    api.patch<OtherMovement>(`/finance/other-movements/${id}`, input),
  act: (type: DocType, id: number, action: ApprovalAction, version: number, reason?: string) =>
    api.post<{ approvalStatus: ApprovalStatus; version: number }>(`/finance/approvals/${type}/${id}/${action}`, { version, reason }),
};

/** "12500.5" → "12,500.50 ج" */
export function money(value: string | number | null | undefined, currency?: Currency): string {
  if (value === null || value === undefined || value === '') return '—';
  const text = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value));
  return currency ? `${text} ${CURRENCIES[currency].symbol}` : text;
}

export const today = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};
