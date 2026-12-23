import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';
import type { Approval, ApprovalStatus, Currency } from './api';

export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';
export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: 'muted' | 'gold' | 'success' }> = {
  UNPAID: { label: 'غير مدفوعة', tone: 'muted' },
  PARTIAL: { label: 'مدفوعة جزئيًا', tone: 'gold' },
  PAID: { label: 'متسددة', tone: 'success' },
};

export interface InvoiceLine {
  id: number;
  lineNo: number;
  description: string;
  quantity: string;
  unitPrice: string;
  total: string;
  custodyItemId: number | null;
}

/** A client's invoice still owed, with what is left on it. */
export interface OpenInvoice {
  id: number;
  type: InvoiceType;
  invoiceNo: string;
  currency: Currency;
  invoiceDate: string;
  total: string;
  remaining: string;
  shipment: { id: number; fileNo: string };
}

/** One shipment's invoices and every collection that reached it. */
export interface ShipmentCollections {
  shipment: { id: number; fileNo: string; client: { id: number; name: string }; account: { status: AccountStatus; paymentStatus: PaymentStatus } | null };
  invoices: {
    id: number;
    type: InvoiceType;
    invoiceNo: string;
    supplement: number | null;
    currency: Currency;
    invoiceDate: string;
    approvalStatus: ApprovalStatus;
    issued: string;
    adjustment: string;
    total: string;
    collected: string;
    remaining: string | null;
  }[];
  collections: {
    id: number;
    currency: Currency;
    amount: string;
    applied: string;
    method: CollectionMethod;
    chequeNo: string | null;
    reference: string | null;
    collectionDate: string;
    depositDate: string | null;
    depositStatus: DepositStatus;
    account: string;
    via: 'INVOICE' | 'SHIPMENT' | 'ACCOUNT';
    invoices: string[];
    by: string;
  }[];
}

/** A line's price changed on an approved invoice: applied, or asked for and decided. */
export interface InvoiceAdjustment {
  id: number;
  invoiceId: number;
  lineId: number;
  description: string;
  quantity: string;
  oldUnitPrice: string;
  newUnitPrice: string;
  deltaSubtotal: string;
  deltaVat: string;
  reason: string;
  oldTaxSerial: string | null;
  newTaxSerial: string | null;
  status: 'PENDING' | 'APPLIED' | 'REJECTED';
  adjustmentDate: string | null;
  decidedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  invoice: { id: number; invoiceNo: string; type: InvoiceType };
  requestedBy: { email: string; employee: { fullName: string } | null };
  decidedBy: { email: string; employee: { fullName: string } | null } | null;
}

export const personName = (u: { email: string; employee: { fullName: string } | null } | null | undefined) => u?.employee?.fullName ?? u?.email.split('@')[0] ?? '';

export interface Invoice extends Approval {
  /** on the tax portal (e-invoice): its serial comes from there, not typed */
  etaStatus?: string | null;
  id: number;
  shipmentId: number;
  type: InvoiceType;
  currency: Currency;
  invoiceNo: string;
  cycle: number;
  /** a supplementary STATEMENT (2, 3 …), billed after the invoices */
  supplement: number | null;
  invoiceDate: string;
  valueDate: string | null;
  customerRef: string | null;
  /** the e-invoice serial (VAT invoices) */
  taxSerial: string | null;
  subtotal: string;
  vatRate: string;
  vatAmount: string;
  wht: string;
  total: string;
  notes: string | null;
  voidedAt: string | null;
  voidedBy: { id: number; email: string } | null;
  lines: InvoiceLine[];
}

export interface PrintHeader {
  id: number;
  fileNo: string;
  direction: 'IMPORT' | 'EXPORT';
  /** specialCase: حالة خاصة (pays its own costs; the CLEARANCE invoice alone) */
  client: { id: number; name: string; specialCase?: boolean };
  /** The invoice is issued in the factory's name; the account is the client's. */
  factory: { id: number; name: string; taxNumber: string; address: string };
  hblNumber: string | null;
  mblNumber: string | null;
  pod: string | null;
  pol: string | null;
  containerNumbers: string[];
  containers: { HQ40: number; HQ20: number; LCL: number };
  vessel: string | null;
  commodity: string;
  consignee: string;
  certificateNo: string | null;
  releaseDate: string | null;
  weight: string;
}

export type InvoiceType = 'STATEMENT' | 'CLEARANCE' | 'TRUCKING' | 'PRICE_STATEMENT' | 'EXTRA';
export type BillingSystem = 'NON_TAX' | 'TAX' | 'TAX_SPECIAL';

export const INVOICE_TYPES: Record<InvoiceType, { label: string; vat: number }> = {
  STATEMENT: { label: 'STATEMENT', vat: 0 },
  CLEARANCE: { label: 'CLEARANCE', vat: 10 },
  TRUCKING: { label: 'TRUCKING', vat: 14 },
  PRICE_STATEMENT: { label: 'بيان سعر', vat: 0 },
  // فاتورة إضافية: its own VAT (0 or 14), chosen when made
  EXTRA: { label: 'فاتورة إضافية', vat: 0 },
};

export const BILLING_SYSTEM_LABEL: Record<BillingSystem, string> = {
  NON_TAX: 'غير ضريبي',
  TAX: 'ضريبي',
  TAX_SPECIAL: 'ضريبي خاص',
};

export interface DraftLine {
  /** CARD: a receipt paid with the visa card; CARD_FEE: its commission */
  source: 'ITEM' | 'EXTRA' | 'CARD' | 'CARD_FEE' | 'PERMIT' | 'T_DEMURRAGE' | 'T_ITEM';
  id: number;
  description: string;
  defaultDescription?: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  actualAmount?: string;
  excluded: boolean;
  overridden: boolean;
  custodyNo?: string;
  /** the charges inside the amount: a transfer's bank charges (on the client), a visa commission */
  charges?: string;
  chargesKind?: 'BANK' | 'VISA';
  expenseType?: string;
  /** a customs offer from the clearer's list */
  offer?: boolean;
  /** UNIT: the price per unit; BOTH: the count and the price */
  priceEditable: 'UNIT' | 'BOTH' | null;
  target: InvoiceType;
  defaultTarget: InvoiceType;
  targets: InvoiceType[];
}

/** Our own price lines on the statement: CLEARANCE (first container, the others), TRUCKING. */
export interface PricingLine {
  key: 'CLEARANCE_BASE' | 'CLEARANCE_EXTRA' | 'TRUCKING';
  description: string;
  note: string;
  quantity: number;
  unitPrice: string;
  amount: string;
  overridden: boolean;
  suggested: { quantity: number; unitPrice: string };
  target: InvoiceType;
  needsPrice?: boolean;
}

export interface InvoicePreview {
  type: InvoiceType;
  lines: number;
  subtotal: string;
  vatRate: string;
  vat: string;
  total: string;
}

export type StatementSource = DraftLine['source'];

export type CollectionMethod = 'CASH' | 'TRANSFER' | 'CHEQUE';
export type DepositStatus = 'DEPOSITED' | 'AWAITING' | 'BOUNCED';

export interface Collection extends Approval {
  id: number;
  currency: Currency;
  amount: string;
  method: CollectionMethod;
  collectionDate: string;
  reference: string | null;
  notes: string | null;
  chequeNo: string | null;
  chequeDueDate: string | null;
  /** a transfer or a cheque: in the balances once it reached the account */
  depositStatus: DepositStatus;
  depositDate: string | null;
  depositedById: number | null;
  bounceReason: string | null;
  accountId: number;
  account: { id: number; name: string; type: 'CASH' | 'BANK' | 'CARD' };
  client?: { id: number; name: string };
  clientId?: number;
  shipment?: { id: number; fileNo: string } | null;
  /** the invoices chosen for it (paid first) */
  targets?: { invoiceId: number; amount: string; invoice: { invoiceNo: string; taxSerial: string | null }; shipment: { id: number; fileNo: string } }[];
}

/** OPEN: being prepared · ISSUED: invoices wait for the auditor, then the accounts manager · FINISHED */
export type AccountStatus = 'OPEN' | 'ISSUED' | 'FINISHED';

export const ACCOUNT_STATUS: Record<AccountStatus, { label: string; tone: 'gold' | 'warning' | 'success' }> = {
  OPEN: { label: 'مفتوح', tone: 'gold' },
  ISSUED: { label: 'قيد الاعتماد', tone: 'warning' },
  FINISHED: { label: 'منتهي', tone: 'success' },
};

/** The statement lines the client accountant may take off besides the settlement items. */
export type ExcludableSource = 'CARD' | 'CARD_FEE' | 'PERMIT' | 'T_ITEM' | 'T_DEMURRAGE';

export interface ShipmentAccountView {
  shipment: PrintHeader & { mode: string; customsRegime: 'FINAL' | 'TEMPORARY' | null };
  account: { status: AccountStatus; paymentStatus: PaymentStatus; version: number; reopenCount: number; finishedAt: string | null; noSettlement?: boolean };
  custodies: {
    id: number;
    custodyNo: string;
    status: 'OPEN' | 'SETTLED';
    currency: Currency;
    amount: string;
    spentAmount: string;
    holderType: string;
    approvalStatus: ApprovalStatus;
    issueDate: string;
    cancelledAt: string | null;
    sourceAccount: { name: string };
    items: { receiptNo: string | null; notBillable: boolean }[];
    /** what it was for, to whom, and how it went («مصاريف أخرى على الشحنة») */
    purpose: { name: string } | null;
    beneficiary: { name: string } | null;
    rep: { name: string } | null;
    agent: { fullName: string } | null;
    transferRef: string | null;
    paymentMethod: 'TRANSFER' | 'CHEQUE' | null;
    bankCharges: string;
    chargesOnClient: boolean;
    notes: string | null;
  }[];
  openCustodies: string[];
  draft: Record<Currency, { lines: DraftLine[]; pricing: PricingLine[]; total: string; pricingTotal: string; actualTotal: string; tips: string; invoices: InvoicePreview[] }>;
  clearanceQuote: { base: string; extra: string; containers: number; amount: string };
  /** the invoices carry tax (10% CLEARANCE, 14% TRUCKING) or not: none on an export shipment */
  withVat: boolean;
  billingSystem: BillingSystem;
  /** the company the invoices go out in the name of: the factory's (chosen again when issuing) */
  issuingCompanyId: number | null;
  /** the containers whose trip dates are missing (they close with the invoices) */
  tripsMissingDates: string[];
  /** the original receipts not received yet: the issuing stops (the CEO alone may confirm) */
  pendingReceipts?: { what: string; receiptNo: string | null }[];
  /** the CLEARANCE priced from the quote (true), or typed at issuing (false) */
  quoteClearance: boolean;
  /** what the TRUCKING invoice (HT) will carry: the suppliers' invoices + 15%, and the demurrage */
  /** the shipment's stage: invoices before it is released ask to confirm */
  release: { stage: string; finalStage: string; released: boolean };
  /** تصفية العهدة: open by itself from the permit (import) or registration (export) */
  opening: { open: boolean; since: string | null; clearer: { id: number; fullName: string } | null };
  trucking: { cost: string; claims: number; suggested: string; atFactory: number };
  invoices: Invoice[];
  /** the changes asked for and made on its invoices, newest first */
  adjustments: InvoiceAdjustment[];
  collections: Collection[];
  /** the clearer's settlement (one per shipment) */
  settlement: {
    id: number;
    settlementNo: string;
    status: 'DRAFT' | 'SAVED';
    fee: string;
    cashTotal: string;
    cardTotal: string;
    custodyTotal: string;
    difference: string;
    approvalStatus: ApprovalStatus;
    clearer: { fullName: string };
  } | null;
  /** false: the shipment's data and costs only (the general auditor, the treasury manager) */
  billing?: boolean;
  totals: { currency: Currency; actual: string; statement: string; billed: string; collected: string; outstanding: string }[];
}

/** تصفية العهدة on a shipment: not opened yet, open, closed, or not needed. */
export type SettlementState = 'NOT_YET' | 'OPEN' | 'DRAFT' | 'CLOSED' | 'NONE_NEEDED';
export const SETTLEMENT_STATE: Record<SettlementState, { label: string; tone: 'muted' | 'gold' | 'success' | 'danger' }> = {
  NOT_YET: { label: 'لم تُفتح بعد', tone: 'muted' },
  OPEN: { label: 'مفتوحة', tone: 'gold' },
  DRAFT: { label: 'مفتوحة', tone: 'gold' },
  CLOSED: { label: 'مغلقة', tone: 'success' },
  NONE_NEEDED: { label: 'بدون تصفية', tone: 'muted' },
};

export interface AccountRow {
  id: number;
  fileNo: string;
  direction: 'IMPORT' | 'EXPORT';
  mode: 'SEA' | 'AIR' | 'FREE_ZONE';
  certificateNo: string | null;
  mblNumber: string | null;
  hblNumber: string | null;
  createdAt: string;
  /** the stage's name, and whether it is the last one */
  stage: string;
  released: boolean;
  clearer: { id: number; fullName: string } | null;
  settlement: SettlementState;
  client: { id: number; name: string; accountantEmployee: { id: number; fullName: string } | null };
  status: AccountStatus;
  paymentStatus: PaymentStatus;
  openCustodies: number;
  invoices: { type: string; currency: Currency; total: string; invoiceNo: string; approvalStatus: ApprovalStatus }[];
  totals: { currency: Currency; actual: string; billed: string; collected: string }[];
}

/** A company the invoices are issued in the name of: its print and e-invoice data. */
export interface IssuingCompany {
  id: number;
  name: string;
  address: string;
  crNumber: string;
  taxNumber: string;
  etaName: string;
  activityCode: string;
  governorate: string;
  city: string;
  street: string;
  buildingNumber: string;
  branchId: string;
  clearanceItemCode: string;
  truckingItemCode: string;
}

export interface CompanySettings {
  name: string;
  address: string;
  taxNumber: string;
  crNumber: string;
  emails: string[];
  /** the CLEARANCE invoice from the factory's quote (on), or typed with the quote as a suggestion (off) */
  quoteClearance: boolean;
  /** a clearer's custody given straight by finance (on), or asked for from the shipment only (off) */
  directClearerCustody: boolean;
  /** the morning card checks: days without a reconciliation, days after a funding */
  cardReconcileDays?: number;
  cardReceiptDays?: number;
}

export type LedgerLineKind = 'CLEARANCE' | 'STATEMENT' | 'TRUCKING' | 'PRICE_STATEMENT' | 'EXTRA' | 'CASH' | 'TRANSFER' | 'CHEQUE' | 'OPENING' | 'ADJUSTMENT';

/** The file of a statement line: the balance from before the system, or a collection on the account. */
export const lineFile = (l: { fileNo: string | null; kind: LedgerLineKind }) => l.fileNo ?? (l.kind === 'OPENING' ? 'رصيد سابق' : 'على الحساب');

export interface LedgerLine {
  date: string;
  kind: LedgerLineKind;
  label: string;
  ref: string | null;
  shipmentId: number | null;
  fileNo: string | null;
  invoiceId: number | null;
  collectionId: number | null;
  debit: string;
  credit: string;
  balance: string | null;
  approvalStatus: ApprovalStatus;
}

export interface ClientAccount {
  currency: Currency;
  active: boolean;
  summary: {
    billed: string;
    collected: string;
    balance: string;
    /** paid ahead, nothing owed has used it yet */
    advance: string;
    /** the balance from before the system (+ owed, - paid ahead) */
    opening: string;
    oldestDays: number | null;
    lastCollection: string | null;
    pending: { count: number; billed: string; collected: string };
  };
  aging: { upTo30: string; from31To60: string; from61To90: string; over90: string };
  statement: { opening: string; lines: LedgerLine[]; debit: string; credit: string; closing: string };
  shipments: {
    /** null: the balance from before the system */
    shipmentId: number | null;
    fileNo: string | null;
    opening: boolean;
    accountStatus: AccountStatus | null;
    billed: string;
    collected: string;
    remaining: string;
    oldestUnpaidDate: string | null;
    ageDays: number | null;
  }[];
  pending: LedgerLine[];
}

export interface ClientLedger {
  client: { id: number; name: string; mobile: string; email: string };
  from: string | null;
  to: string | null;
  generatedAt: string;
  currencies: ClientAccount[];
}

export interface ClientBalance {
  client: { id: number; name: string };
  currencies: Partial<
    Record<
      Currency,
      { billed: string; collected: string; balance: string; pending: number; oldestDays: number | null; lastCollection: string | null }
    >
  >;
}

export interface LedgerPeriod {
  from?: string;
  to?: string;
}

/** The box on the issue screen that lets a problem through. */
export type PrecheckConfirm = 'confirmPendingReceipts' | 'noSettlement' | 'confirmNoCertificate' | 'confirmEarlyStage' | 'confirmOpenRequests' | 'confirmNafeza';

/** «مراجعة قبل الإصدار»: what stops the invoices or asks to be confirmed, and who can solve it. */
export interface Precheck {
  problems: {
    key: string;
    level: 'BLOCK' | 'WARN';
    title: string;
    lines: string[];
    ownerLabel: string;
    owners: { id: number; name: string }[];
    link: string;
    confirm: PrecheckConfirm | null;
    ceoOnly: boolean;
    notifiedAt: string | null;
  }[];
  passed: string[];
}

export const accountKeys = {
  list: (q: object) => ['finance', 'shipment-accounts', q] as const,
  one: (id: number) => ['finance', 'shipment-account', id] as const,
  invoice: (id: number) => ['finance', 'invoice', id] as const,
  company: ['settings', 'company'] as const,
  balances: ['finance', 'client-balances'] as const,
  ledger: (id: number, period: LedgerPeriod = {}) => ['finance', 'client-ledger', id, period] as const,
  precheck: (id: number) => ['finance', 'shipment-account', id, 'precheck'] as const,
};

export const usePrecheck = (shipmentId: number, enabled: boolean) =>
  useQuery({ queryKey: accountKeys.precheck(shipmentId), queryFn: () => api.get<Precheck>(`/finance/shipment-accounts/${shipmentId}/precheck`), enabled });

export interface AccountsQuery {
  search?: string;
  phase?: string;
  kind?: string;
  clientId?: number | string;
  clearerId?: number | string;
  settlement?: string;
  /** MISSING: a VAT invoice without its tax serial */
  taxSerial?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize?: number;
}

/** The list's query as the API reads it: a type is split into direction and mode. */
export const accountsParams = ({ kind, ...q }: AccountsQuery) => {
  const [direction, ...mode] = (kind ?? '').split('_');
  return { ...q, direction: direction || undefined, mode: mode.join('_') || undefined };
};

export const useShipmentAccounts = (q: AccountsQuery) =>
  useQuery({
    queryKey: accountKeys.list(q),
    queryFn: () => api.get<Page<AccountRow> & { approximate?: boolean }>('/finance/shipment-accounts', { pageSize: 25, ...accountsParams(q) }),
    placeholderData: keepPreviousData,
  });

export const useShipmentAccount = (id: number) =>
  useQuery({ queryKey: accountKeys.one(id), queryFn: () => api.get<ShipmentAccountView>(`/finance/shipment-accounts/${id}`) });

export const useInvoice = (id: number | null) =>
  useQuery({
    queryKey: accountKeys.invoice(id ?? 0),
    queryFn: () => api.get<Invoice & { shipment: PrintHeader }>(`/finance/invoices/${id}`),
    enabled: !!id,
  });

export const useIssuingCompanies = () =>
  useQuery({ queryKey: ['issuing-companies'], queryFn: () => api.get<IssuingCompany[]>('/settings/issuing-companies'), staleTime: 10 * 60_000 });

export const useCompany = () =>
  useQuery({ queryKey: accountKeys.company, queryFn: () => api.get<CompanySettings>('/settings/company'), staleTime: 10 * 60_000 });

/** Whether finance gives a clearer's custody straight (else it is asked for, «طلب عهدة»). */
export const useDirectClearerCustody = () => useCompany().data?.directClearerCustody === true;

export const useClientBalances = () =>
  useQuery({ queryKey: accountKeys.balances, queryFn: () => api.get<ClientBalance[]>('/finance/clients/balances') });

export const useClientLedger = (id: number | null, period: LedgerPeriod = {}) =>
  useQuery({
    queryKey: accountKeys.ledger(id ?? 0, period),
    queryFn: () => api.get<ClientLedger>(`/finance/clients/${id}/ledger`, { ...period }),
    enabled: !!id,
    placeholderData: keepPreviousData,
  });

export const accountApi = {
  adjust: (invoiceId: number, input: { lineId: number; unitPrice: number; reason: string; taxSerial?: string }) =>
    api.post<ShipmentAccountView>(`/finance/invoices/${invoiceId}/adjustments`, input),
  approveAdjustment: (id: number) => api.post<ShipmentAccountView>(`/finance/invoice-adjustments/${id}/approve`, {}),
  rejectAdjustment: (id: number, reason: string) => api.post<ShipmentAccountView>(`/finance/invoice-adjustments/${id}/reject`, { reason }),
  removeSupplementary: (invoiceId: number) => api.delete<ShipmentAccountView>(`/finance/invoices/${invoiceId}`),
  setTaxSerial: (invoiceId: number, serial: string | null) => api.patch<Invoice>(`/finance/invoices/${invoiceId}/tax-serial`, { serial }),
  /** A visa receipt, a permit copy or a transport line taken off the client's account (or put back). */
  exclude: (shipmentId: number, input: { source: ExcludableSource; id: number; excluded: boolean }) =>
    api.patch<ShipmentAccountView>(`/finance/shipment-accounts/${shipmentId}/lines`, input),
  override: (itemId: number, input: { excluded?: boolean; description?: string | null; amount?: number | null }) =>
    api.patch<ShipmentAccountView>(`/finance/shipment-accounts/items/${itemId}`, input),
  setLine: (shipmentId: number, input: { source: StatementSource; id: number; target?: InvoiceType | null; quantity?: number | null; unitPrice?: number | null }) =>
    api.patch<ShipmentAccountView>(`/finance/shipment-accounts/${shipmentId}/line`, input),
  setPricing: (
    shipmentId: number,
    input: Partial<Record<'clearanceBasePrice' | 'clearanceExtraCount' | 'clearanceExtraPrice' | 'truckingCount' | 'truckingPrice', number | null>>,
  ) => api.patch<ShipmentAccountView>(`/finance/shipment-accounts/${shipmentId}/pricing`, input),
  addExtra: (shipmentId: number, input: { currency: Currency; description: string; quantity?: number; unitPrice?: number; amount?: number; target?: InvoiceType }) =>
    api.post<ShipmentAccountView>(`/finance/shipment-accounts/${shipmentId}/extra-lines`, input),
  removeExtra: (id: number) => api.delete<ShipmentAccountView>(`/finance/shipment-accounts/extra-lines/${id}`),
  finish: (
    shipmentId: number,
    input: {
      version: number;
      clearanceLines?: { description: string; quantity: number; unitPrice: number }[];
      clearanceAmount?: number;
      clearanceDescription?: string;
      truckingAmount?: number;
      truckingWht?: number;
      issuingCompanyId?: number;
      invoiceDate?: string;
      valueDate?: string;
      customerRef?: string;
      confirmNoCertificate?: boolean;
      confirmEarlyStage?: boolean;
      /** original receipts still awaited: the CEO alone issues anyway */
      confirmPendingReceipts?: boolean;
      noSettlement?: boolean;
      confirmOpenRequests?: boolean;
      confirmNafeza?: boolean;
    },
  ) => api.post<ShipmentAccountView>(`/finance/shipment-accounts/${shipmentId}/finish`, input),
  /** «نبّه»: tells each one who can solve a problem what is theirs (all problems when no keys) */
  notifyPrecheck: (shipmentId: number, keys?: string[]) => api.post<Precheck>(`/finance/shipment-accounts/${shipmentId}/precheck/notify`, { keys }),
  reopen: (shipmentId: number, input: { version: number; reason: string }) =>
    api.post<ShipmentAccountView>(`/finance/shipment-accounts/${shipmentId}/reopen`, input),
  collect: (input: {
    /** on a shipment; without one, on the client's account (oldest first) */
    shipmentId?: number;
    clientId?: number;
    currency: Currency;
    amount: number;
    method: CollectionMethod;
    bankAccountId?: number;
    collectionDate?: string;
    reference?: string;
    notes?: string;
    deposited?: boolean;
    chequeNo?: string;
    chequeDueDate?: string;
    /** chosen invoices: paid first; the rest on the account */
    targets?: { invoiceId: number; amount: number }[];
  }) => api.post<Collection>('/finance/collections', input),
  openInvoices: (clientId: number) => api.get<OpenInvoice[]>(`/finance/clients/${clientId}/open-invoices`),
  shipmentCollections: (shipmentId: number) => api.get<ShipmentCollections>(`/finance/collections/shipment/${shipmentId}`),
  /** «تأكيد الإيداع» and its undoing, «ارتد / لم يُودَع»: the accounts manager and financial relations */
  deposit: (id: number, version: number, depositDate: string) => api.post<Collection>(`/finance/collections/${id}/deposit`, { version, depositDate }),
  undeposit: (id: number, version: number) => api.post<Collection>(`/finance/collections/${id}/undeposit`, { version }),
  bounce: (id: number, version: number, reason: string) => api.post<Collection>(`/finance/collections/${id}/bounce`, { version, reason }),
  unbounce: (id: number, version: number) => api.post<Collection>(`/finance/collections/${id}/unbounce`, { version }),
  updateCollection: (
    id: number,
    input: { version: number; clientId?: number; method?: CollectionMethod; bankAccountId?: number; targets?: { invoiceId: number; amount: number }[]; amount?: number; collectionDate?: string; reference?: string | null; notes?: string | null; chequeNo?: string | null; chequeDueDate?: string | null },
  ) =>
    api.patch<Collection>(`/finance/collections/${id}`, input),
  updateCompany: (input: Partial<CompanySettings>) => api.patch<CompanySettings>('/settings/company', input),
  createIssuingCompany: (input: Omit<IssuingCompany, 'id'>) => api.post<IssuingCompany>('/settings/issuing-companies', input),
  updateIssuingCompany: (id: number, input: Partial<Omit<IssuingCompany, 'id'>>) =>
    api.patch<IssuingCompany>(`/settings/issuing-companies/${id}`, input),
};
