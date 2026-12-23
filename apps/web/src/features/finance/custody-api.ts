import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';
import type { Approval, ApprovalStatus, BankPaid, BankPaymentMethod, Currency } from './api';

export type HolderType = 'AGENT' | 'WAY_OUT' | 'CLEARER' | 'BANK_TRANSFER' | 'CUSTOMS_DUTY';

/** رسوم مدفوعة: the customs duties paid on the single window, once per shipment. */
export const DUTY_LABEL = 'رسوم مدفوعة';
/** Where a purpose of «أغراض التحويل» is offered (one list for the three). */
export type PurposeFlag = 'forShippingLine' | 'forUsd' | 'forAgent';

/** «أغراض التحويل» (the fixed lists): its name is the line's name on the client's statement. */
export interface TransferPurpose {
  id: number;
  name: string;
  forShippingLine: boolean;
  forUsd: boolean;
  forAgent: boolean;
  isActive: boolean;
  sortOrder: number;
  /** custodies and transfers recorded with it */
  used: number;
}

export const transferPurposesKey = ['finance', 'transfer-purposes'] as const;
export const useTransferPurposes = () =>
  useQuery({ queryKey: transferPurposesKey, queryFn: () => api.get<TransferPurpose[]>('/finance/transfer-purposes') });

/** The purposes offered for one kind (active), and the one a record already has even if stopped since. */
export function purposeOptions(list: TransferPurpose[] | undefined, flag: PurposeFlag, current?: number | string) {
  return (list ?? []).filter((p) => (p.isActive && p[flag]) || String(p.id) === String(current ?? ''));
}

/** Mirror of the API rules (custodies.service.ts HOLDERS). */
export const HOLDERS: Record<HolderType, { label: string; purposes: PurposeFlag | null; overspend: boolean; source: string }> = {
  AGENT: { label: 'مندوب توكيلات', purposes: 'forAgent', overspend: false, source: 'خزنة الجنيه' },
  WAY_OUT: { label: 'معاملة دولاري', purposes: 'forUsd', overspend: false, source: 'خزنة الدولار' },
  CLEARER: { label: 'مستخلص الشحنة', purposes: null, overspend: true, source: 'خزنة الجنيه' },
  BANK_TRANSFER: { label: 'تحويل بنكي', purposes: null, overspend: false, source: 'حساب بنكي' },
  CUSTOMS_DUTY: { label: DUTY_LABEL, purposes: null, overspend: false, source: 'خزنة الجنيه أو حساب بنكي' },
};

/** What a payment closed when recorded is called (a transfer to a shipping line, a USD spend, the duties). */
export const directLabel = (holderType: HolderType) =>
  holderType === 'WAY_OUT' ? 'معاملة دولاري' : holderType === 'CUSTOMS_DUTY' ? DUTY_LABEL : 'تحويل لخط ملاحي';

export interface CustodyItem {
  id: number;
  lineNo: number;
  expenseType: { id: number; name: string };
  /** a fixed-price item of the price list (clearer custodies), with its quantity */
  settlementItemId: number | null;
  quantity: number;
  amount: string;
  receiptNo: string | null;
  receiptHeld?: boolean;
  receiptKind: ReceiptKind | null;
  description: string | null;
  /** off the client's statement (the company bears it) */
  notBillable?: boolean;
}

export type ReceiptKind = 'PAYMENT_RECEIPT' | 'PAYMENT' | 'VAT';
/** How each receipt kind prints on the statement (same as the API). */
export const RECEIPT_KINDS: Record<ReceiptKind, { label: string; line: (no: string) => string }> = {
  PAYMENT_RECEIPT: { label: 'PAYMENT RECEIPT', line: (no) => `PAYMENT RECEIPT NO-${no}` },
  PAYMENT: { label: 'PAYMENT', line: (no) => `PAYMENT NO ${no}` },
  VAT: { label: 'VAT', line: (no) => `VAT NO-${no}` },
};

export interface Custody extends Approval, BankPaid {
  id: number;
  /** a shipping-line transfer: its bank charges billed to the client (true) or the company's */
  chargesOnClient?: boolean;
  /** The shipment's factory price for each settlement item. */
  itemPrices?: { settlementItemId: number; price: string }[];
  /** What a clearer kept of it: taken off his fees. */
  keptAmount?: string;
  extraAccountId?: number | null;
  extraPaymentMethod?: BankPaymentMethod | null;
  extraReference?: string | null;
  custodyNo: string;
  shipment: { id: number; fileNo: string; clearerId: number; client: { id: number; name: string } };
  holderType: HolderType;
  agent: { id: number; fullName: string; code: string } | null;
  clearer: { id: number; fullName: string } | null;
  purposeId: number | null;
  purpose: { id: number; name: string } | null;
  sourceAccount: { id: number; name: string; type: 'CASH' | 'BANK' | 'CARD'; currency: Currency };
  beneficiary: { id: number; name: string; kind: string; bankName: string; accountNumber: string } | null;
  transferRef: string | null;
  /** a transfer to a shipping line (TL…): an ordinary bank transfer billed to the client, not a custody */
  directTransfer?: boolean;
  /** paid through the agencies' representative's visa */
  rep?: { id: number; name: string } | null;
  currency: Currency;
  amount: string;
  extraAmount: string;
  spentAmount: string;
  returnedAmount: string;
  status: 'OPEN' | 'SETTLED';
  /** cancelled while open: the whole amount went back to where it came from */
  cancelledAt?: string | null;
  cancelReason?: string | null;
  /** a clearer's custody from before the system: no money moved */
  prior?: boolean;
  settlementId?: number | null;
  issueDate: string;
  settlementDate: string | null;
  settledBy: { id: number; email: string } | null;
  notes: string | null;
  computedFee: { id: number; amount: string } | null;
  items?: CustodyItem[];
  /** the shipment's containers: a per-container item is price × this */
  shipmentContainers?: number;
  /** price-list items already on the shipment's other custodies (once per shipment) */
  usedSettlementItemIds?: number[];
  duplicateReceipts?: { receiptNo: string; custodyNo: string; fileNo: string }[];
}

export interface Fee {
  id: number;
  clearer: { id: number; fullName: string };
  shipment: { id: number; fileNo: string };
  custody: { id: number; custodyNo: string };
  base: string;
  extraRate: string;
  containersCount: number;
  amount: string;
  original: string;
  total: string;
  paid: string;
  /** What the clearer kept of his custodies, taken off this fee. */
  offset: string;
  offsets: { id: number; amount: string; custody: { id: number; custodyNo: string; shipment: { fileNo: string } } }[];
  remaining: string;
  /** Paid once, in full: PAID from the moment the payment is recorded. */
  status: 'PAID' | 'UNPAID';
  adjustments: (Approval & { id: number; amount: string; reason: 'CONTAINERS_CHANGED' | 'CEO_OVERRIDE'; containersFrom: number | null; containersTo: number | null; notes: string | null; adjustmentDate: string })[];
  payments: (Approval & { id: number; amount: string; paymentDate: string; notes: string | null })[];
}

export interface FeePayment extends Approval, BankPaid {
  id: number;
  /** سداد للمستخلص: a lump sum off his balance */
  clearer: { id: number; fullName: string };
  /** CUSTODY: a permit-copy clearer's custody */
  kind?: 'PAYMENT' | 'CUSTODY';
  /** old payments only (before the Dec 2026 sheet) */
  fee: { id: number; clearer: { id: number; fullName: string }; shipment: { id: number; fileNo: string } } | null;
  amount: string;
  paymentDate: string;
  notes: string | null;
  account: { id: number; name: string; type: 'CASH' | 'BANK' | 'CARD'; currency: Currency };
  beneficiary: { id: number; name: string; bankName: string; accountNumber: string } | null;
  transferRef: string | null;
}

export interface FeeAdjustment extends Approval {
  id: number;
  fee: { id: number; clearer: { id: number; fullName: string }; shipment: { id: number; fileNo: string } };
  amount: string;
  reason: 'CONTAINERS_CHANGED' | 'CEO_OVERRIDE';
  containersFrom: number | null;
  containersTo: number | null;
  notes: string | null;
  adjustmentDate: string;
}

export interface StatementLine {
  date: string;
  kind: string;
  description: string;
  reference: string;
  fileNo: string;
  debit: string;
  credit: string;
  balance: string;
  approvalStatus: ApprovalStatus | null;
}

export interface Statement {
  holder: { type: 'CLEARER' | 'AGENT' | 'WAY_OUT'; id: number | null; name: string };
  currency: Currency;
  lines: StatementLine[];
  totals: { debit: string; credit: string; balance: string };
}

/** A holder's totals: مدين = what they received, دائن = what they accounted for or earned. */
export interface HolderTotals {
  debit: string;
  credit: string;
  /** > 0: owes the office (مدين); < 0: the office owes them (مستحقات). */
  balance: string;
  movements: number;
  lastDate: string | null;
  openCustodies: number;
}

/** As the office's sheet: containers, the fee, cash (the fee in it), visa, all settled, paid. */
export interface ClearerTotals {
  containers: number;
  fee: string;
  cash: string;
  card: string;
  settled: string;
  paid: string;
  lastPaid: string | null;
  settledDues: string;
  /** a permit-copy clearer: the custodies given, and his copies (with their tips) */
  custodies?: string;
  copies?: string;
  copiesCount?: number;
}

export interface Holders {
  /** balance: + owed to him (له), − he owes (عليه); net: open custodies − balance */
  clearers: ({ id: number; name: string; openTotal?: string; net?: string; operations?: { total: number; settled: number }; totals?: ClearerTotals } & HolderTotals)[];
  agents: ({ id: number; name: string } & HolderTotals)[];
  wayOut: HolderTotals | null;
}

export interface CustodiesQuery {
  search?: string;
  shipmentId?: number;
  status?: 'OPEN' | 'SETTLED' | '';
  holderType?: HolderType | '';
  page: number;
  /** Rows per page (the user's choice). */
  pageSize?: number;
}

export const custodyKeys = {
  list: (q: object) => ['finance', 'custodies', q] as const,
  one: (id: number) => ['finance', 'custody', id] as const,
  types: ['finance', 'shipment-expense-types'] as const,
  fees: (q: object) => ['finance', 'fees', q] as const,
  holders: ['finance', 'holders'] as const,
  statement: (kind: string, id: number | null) => ['finance', 'statement', kind, id] as const,
};

export const useCustodies = (q: CustodiesQuery) =>
  useQuery({
    queryKey: custodyKeys.list(q),
    queryFn: () => api.get<Page<Custody>>('/finance/custodies', { pageSize: 25, ...q }),
    placeholderData: keepPreviousData,
  });

export const useCustody = (id: number | null) =>
  useQuery({ queryKey: custodyKeys.one(id ?? 0), queryFn: () => api.get<Custody>(`/finance/custodies/${id}`), enabled: !!id });

/** A shipment item: its uses, whether stopped, and the list that names it (renamed there). */
export interface ShipmentExpenseType {
  id: number;
  name: string;
  notBillable: boolean;
  isActive?: boolean;
  uses?: number;
  namedBy?: string | null;
}

export const useShipmentExpenseTypes = () =>
  useQuery({ queryKey: custodyKeys.types, queryFn: () => api.get<ShipmentExpenseType[]>('/finance/custodies/expense-types') });

export const useFees = (q: { clearerId?: number; shipmentId?: number; unpaid?: boolean }, enabled = true) =>
  useQuery({
    queryKey: custodyKeys.fees(q),
    queryFn: () => api.get<Page<Fee>>('/finance/clearer-fees', { ...q, pageSize: 100 }),
    enabled,
  });

export const useHolders = (enabled: boolean) =>
  useQuery({ queryKey: custodyKeys.holders, queryFn: () => api.get<Holders>('/finance/ledgers'), enabled });

/** kind: 'clearers' | 'agents' | 'way-out' | 'me' */
export const useStatement = (kind: string | null, id: number | null) =>
  useQuery({
    queryKey: custodyKeys.statement(kind ?? '', id),
    queryFn: () => api.get<Statement>(kind === 'way-out' || kind === 'me' ? `/finance/ledgers/${kind}` : `/finance/ledgers/${kind}/${id}`),
    enabled: !!kind,
  });

/** Shipments to pick from, searched on the server by file / bill / client. */
export const useShipmentSearch = (search: string) =>
  useQuery({
    queryKey: ['shipments', 'pick', search],
    queryFn: () =>
      api.get<Page<{ id: number; fileNo: string; client: { name: string }; commodity: string; clearer: { id: number; fullName: string } | null }>>(
        '/shipments',
        { search, pageSize: 20 },
      ),
    placeholderData: keepPreviousData,
  });

/**
 * The chosen shipment from a search list. The list is searched again once the picker
 * clears its search, and may then lack the chosen one (an old shipment found by its
 * bill): keep the last one found, so its clearer and name stay.
 */
export function usePickedShipment<T extends { id: number }>(items: T[] | undefined, id: number | ''): T | undefined {
  const [kept, setKept] = useState<T>();
  const found = id === '' ? undefined : items?.find((s) => s.id === id);
  if (found && found !== kept) setKept(found);
  return found ?? (kept && kept.id === id ? kept : undefined);
}

/** A settlement line: a price-list item (by id), or a manual one (type and amount). */
export type ItemInput = ({ settlementItemId: number } | { expenseType: string; amount: number }) & {
  receiptNo?: string;
  receiptHeld?: boolean;
  receiptKind?: ReceiptKind;
  description?: string;
};

export const custodyApi = {
  issue: (input: {
    shipmentId: number;
    holderType: HolderType;
    agentEmployeeId?: number;
    purposeId?: number;
    bankAccountId?: number;
    beneficiaryId?: number;
    transferRef?: string;
    /** a transfer to a shipping line: the agency's receipt it pays */
    receiptNo?: string;
    receiptHeld?: boolean;
    repId?: number;
    paymentMethod?: BankPaymentMethod;
    bankCharges?: number;
    /** a shipping-line transfer: its bank charges on the client (default) or the company */
    chargesOnClient?: boolean;
    /** the customs duties: on the client's statement (default) or the company bears them */
    onStatement?: boolean;
    amount: number;
    issueDate?: string;
    notes?: string;
    /** a clearer's: another custody on the shipment / many open, confirmed */
    confirmed?: boolean;
    /** a transfer to a shipping line on a billed shipment: on a supplementary STATEMENT */
    confirmBilled?: boolean;
    /** a clearer's custody from before the system: no money moves */
    prior?: boolean;
  }) => api.post<Custody>('/finance/custodies', input),
  updateIssue: (
    id: number,
    input: {
      version: number;
      shipmentId?: number;
      bankAccountId?: number | null;
      beneficiaryId?: number;
      repId?: number | null;
      receiptNo?: string;
      receiptHeld?: boolean;
      amount?: number;
      purposeId?: number;
      issueDate?: string;
      notes?: string | null;
      paymentMethod?: BankPaymentMethod;
      transferRef?: string;
      bankCharges?: number;
      chargesOnClient?: boolean;
      onStatement?: boolean;
    },
  ) =>
    api.patch<Custody>(`/finance/custodies/${id}`, input),
  cancel: (id: number, input: { version: number; reason: string }) => api.post<Custody>(`/finance/custodies/${id}/cancel`, input),
  settle: (
    id: number,
    input: {
      version: number;
      items: ItemInput[];
      settlementDate?: string;
      extraAccountId?: number;
      extraPaymentMethod?: BankPaymentMethod;
      extraReference?: string;
    },
  ) =>
    api.post<Custody>(`/finance/custodies/${id}/settlement`, input),
  payFee: (input: {
    feeId: number;
    amount: number;
    accountId?: number;
    beneficiaryId?: number;
    transferRef?: string;
    paymentMethod?: BankPaymentMethod;
    bankCharges?: number;
    paymentDate?: string;
    notes?: string;
  }) => api.post<FeePayment>('/finance/clearer-fees/payments', input),
  /** سداد للمستخلص: a lump sum off his balance */
  payClearer: (input: {
    /** CUSTODY: a permit-copy clearer's custody, his copies come off it */
    kind?: 'PAYMENT' | 'CUSTODY';
    clearerId: number;
    amount: number;
    accountId: number;
    beneficiaryId?: number;
    transferRef?: string;
    paymentMethod?: BankPaymentMethod;
    bankCharges?: number;
    paymentDate?: string;
    notes?: string;
  }) => api.post<FeePayment>('/finance/clearer-fees/payments', input),
  updateFeePayment: (
    id: number,
    input: {
      version: number;
      accountId?: number;
      beneficiaryId?: number;
      amount?: number;
      paymentDate?: string;
      notes?: string | null;
      paymentMethod?: BankPaymentMethod;
      transferRef?: string;
      bankCharges?: number;
    },
  ) =>
    api.patch<FeePayment>(`/finance/clearer-fees/payments/${id}`, input),
  adjustFee: (input: { feeId: number; amount: number; notes: string }) => api.post<Fee>('/finance/clearer-fees/adjustments', input),
  updateAdjustment: (id: number, input: { version: number; amount?: number; notes?: string }) =>
    api.patch<FeeAdjustment>(`/finance/clearer-fees/adjustments/${id}`, input),
};

export type BeneficiaryKind = 'SHIPPING_AGENCY' | 'AGENCY_REP' | 'CLEARER' | 'OTHER' | 'PARTY' | 'EMPLOYEE';
export const BENEFICIARY_KINDS: Record<BeneficiaryKind, string> = {
  SHIPPING_AGENCY: 'توكيل ملاحي',
  AGENCY_REP: 'مندوب التوكيلات',
  CLEARER: 'مستخلص',
  OTHER: 'جهة أخرى',
  PARTY: 'حساب داخلي',
  EMPLOYEE: 'موظف',
};

export interface Beneficiary {
  id: number;
  name: string;
  kind: BeneficiaryKind;
  clearer: { id: number; fullName: string } | null;
  party?: { id: number; name: string; kind?: 'SISTER_COMPANY' | 'OWNER' } | null;
  employee?: { id: number; fullName: string } | null;
  /** kind PARTY: the account's currency */
  currency?: Currency | null;
  /** a shipping agency may be kept by its name alone */
  bankName: string | null;
  accountNumber: string | null;
  /** kind CLEARER / EMPLOYEE: his debit visa (else his bank account) */
  debitCard?: boolean;
  isActive: boolean;
  notes: string | null;
}

/** A clearer's own account at a glance: 💳 his debit visa, 🏦 his bank account. */
export const accountIcon = (b: { debitCard?: boolean }) => (b.debitCard ? '💳' : '🏦');

export const useBeneficiaries = (q: { clearerId?: number; partyId?: number; employeeId?: number; kind?: BeneficiaryKind; activeOnly?: boolean }, enabled = true) =>
  useQuery({
    queryKey: ['finance', 'beneficiaries', q],
    queryFn: () => api.get<Beneficiary[]>('/finance/beneficiaries', { ...q, pageSize: 200 }),
    enabled,
  });

export const beneficiariesApi = {
  create: (input: { name: string; kind: BeneficiaryKind; clearerId?: number; partyId?: number; employeeId?: number; currency?: Currency; bankName?: string; accountNumber?: string; notes?: string; debitCard?: boolean }) =>
    api.post<Beneficiary>('/finance/beneficiaries', input),
  update: (id: number, input: { name?: string; bankName?: string; accountNumber?: string; isActive?: boolean; debitCard?: boolean }) =>
    api.patch<Beneficiary>(`/finance/beneficiaries/${id}`, input),
};
