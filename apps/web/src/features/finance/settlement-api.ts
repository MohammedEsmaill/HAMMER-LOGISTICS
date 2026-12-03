import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { financeKeys, type Approval } from './api';

/** The clearer's two numbers: the custodies not settled yet, and his balance (+ owed to him). */
export interface ClearerPosition {
  openCount: number;
  openTotal: string;
  balance: string;
  /** as the sheet's «الرصيد النهائي المرحل»: open custodies − his balance */
  net: string;
}

export interface SettlementCustody {
  id: number;
  custodyNo: string;
  amount: string;
  issueDate: string;
  prior: boolean;
  status: 'OPEN' | 'SETTLED';
  settlementId: number | null;
}

export interface SettlementCard {
  id: number;
  account: { id: number; name: string };
  expenseType: { id: number; name: string };
  amount: string;
  commission: string;
  reference: string | null;
  paymentDate: string;
  /** entered with this settlement (editable there); null: a visa receipt recorded before */
  settlementId: number | null;
}

export interface SettlementLine {
  id: number;
  lineNo: number;
  expenseType: { id: number; name: string };
  settlementItemId: number | null;
  quantity: number;
  amount: string;
  receiptNo: string | null;
  description: string | null;
}

export interface CashLineInput {
  settlementItemId?: number;
  expenseType?: string;
  amount?: number;
  receiptNo?: string;
  description?: string;
}

export interface CardLineInput {
  id?: number;
  accountId: number;
  expenseType: string;
  amount: number;
  commission?: number;
  receiptNo?: string;
}

export interface Settlement extends Approval {
  id: number;
  settlementNo: string;
  shipmentId: number;
  clearerId: number;
  status: 'DRAFT' | 'SAVED';
  settlementDate: string;
  fee: string;
  cashTotal: string;
  cardTotal: string;
  custodyTotal: string;
  difference: string;
  draft: {
    items: CashLineInput[];
    cards: CardLineInput[];
    notes: string | null;
  } | null;
  notes: string | null;
  items: SettlementLine[];
  submittedBy: { id: number; email: string } | null;
}

export interface SettlementForm {
  shipment: {
    id: number;
    fileNo: string;
    certificateNo: string | null;
    customsRegime: 'FINAL' | 'TEMPORARY' | null;
    containers: number;
    client: { id: number; name: string };
    clearer: { id: number; fullName: string };
    account: { status: string; noSettlement: boolean } | null;
  };
  settlement: Settlement | null;
  custodies: SettlementCustody[];
  cardPayments: SettlementCard[];
  defaultFee: {
    amount: string;
    base: string;
    extraRate: string;
    containers: number;
  };
  settlementItems: {
    id: number;
    name: string;
    price: string;
    perContainer: boolean;
  }[];
  cards: { id: number; name: string; balance: string }[];
  position: ClearerPosition;
}

export const settlementKeys = {
  form: (shipmentId: number) => [...financeKeys.all, 'settlement', shipmentId] as const,
  drafts: [...financeKeys.all, 'settlement-drafts'] as const,
};

export const useSettlementForm = (shipmentId: number | null) =>
  useQuery({
    queryKey: settlementKeys.form(shipmentId ?? 0),
    queryFn: () => api.get<SettlementForm>(`/finance/settlements/shipment/${shipmentId}`),
    enabled: !!shipmentId,
  });

export interface SettlementDraftRow extends Settlement {
  shipment: { id: number; fileNo: string; client: { name: string } };
  clearer: { id: number; fullName: string };
}

export const useSettlementDrafts = (enabled = true) =>
  useQuery({
    queryKey: settlementKeys.drafts,
    queryFn: () => api.get<SettlementDraftRow[]>('/finance/settlements/drafts'),
    enabled,
  });

export interface ClearerCheck {
  onShipment: {
    id: number;
    custodyNo: string;
    amount: string;
    issueDate: string;
    prior: boolean;
  }[];
  settled: boolean;
  max: number;
  manyOpen: number;
  position: ClearerPosition;
}

export const settlementApi = {
  save: (body: {
    shipmentId: number;
    version?: number;
    settlementDate?: string;
    fee: number;
    items: CashLineInput[];
    cards: CardLineInput[];
    confirmNoReceipt?: boolean;
    notes?: string;
  }) => api.post<Settlement>('/finance/settlements', body),
  draft: (body: { shipmentId: number; items: CashLineInput[]; cards: CardLineInput[]; notes?: string }) => api.post<SettlementForm>('/finance/settlements/draft', body),
  clearerCheck: (shipmentId: number) => api.get<ClearerCheck>(`/finance/custodies/clearer-check/${shipmentId}`),
};

/** + owed to him («له»), − he owes («عليه»). */
export const sideOf = (v: string | number) => (Number(v) >= 0 ? 'له' : 'عليه');
