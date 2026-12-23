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
  /** null: paid from a clearer's own debit card */
  account: { id: number; name: string } | null;
  debitCard?: { id: number; name: string; clearer: { id: number; fullName: string } | null } | null;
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
  receiptHeld?: boolean;
  description: string | null;
}

export interface CashLineInput {
  settlementItemId?: number;
  expenseType?: string;
  amount?: number;
  receiptNo?: string;
  receiptHeld?: boolean;
  description?: string;
}

export interface CardLineInput {
  id?: number;
  accountId: number;
  expenseType: string;
  amount: number;
  commission?: number;
  receiptNo?: string;
  receiptHeld?: boolean;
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
    /** a receipt (its number required) or a customs offer (none) */
    kind: 'RECEIPT' | 'OFFER';
    price: string;
    perContainer: boolean;
  }[];
  cards: { id: number; name: string; balance: string; holder: string | null; own: boolean }[];
  position: ClearerPosition;
}

export const settlementKeys = {
  form: (shipmentId: number) => [...financeKeys.all, 'settlement', shipmentId] as const,
};

export const useSettlementForm = (shipmentId: number | null) =>
  useQuery({
    queryKey: settlementKeys.form(shipmentId ?? 0),
    queryFn: () => api.get<SettlementForm>(`/finance/settlements/shipment/${shipmentId}`),
    enabled: !!shipmentId,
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
    /** a number already on another shipment: the user confirmed it is another receipt */
    confirmReceiptElsewhere?: boolean;
    shipmentId: number;
    version?: number;
    settlementDate?: string;
    fee: number;
    items: CashLineInput[];
    /** left out: the visa receipts stay as they are (recorded from the shipment's page) */
    cards?: CardLineInput[];
    confirmNoReceipt?: boolean;
    /** an item on more receipts than the shipment's containers: the accountant confirmed it */
    confirmOverContainers?: boolean;
    notes?: string;
  }) => api.post<Settlement>('/finance/settlements', body),
  clearerCheck: (shipmentId: number) => api.get<ClearerCheck>(`/finance/custodies/clearer-check/${shipmentId}`),
};

/** + owed to him («له»), − he owes («عليه»). */
export const sideOf = (v: string | number) => (Number(v) >= 0 ? 'دائن' : 'مدين');
/** His dues: green while owed to him, red when he owes. */
export const dueTone = (v: string | number) => (Number(v) >= 0 ? 'text-success' : 'text-danger');
