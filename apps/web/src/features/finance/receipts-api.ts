import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

export type PendingKind = 'CUSTODY_ITEM' | 'EXPENSE' | 'CARD_PAYMENT' | 'PERMIT_COPY' | 'TRANSPORT_ITEM';

export interface PendingReceipt {
  kind: PendingKind;
  id: number;
  what: string;
  ref: string | null;
  shipment: { id: number; fileNo: string; hblNumber?: string | null; mblNumber?: string | null; certificateNo?: string | null } | null;
  party: string | null;
  amount: string;
  /** a transfer's bank charges: in the amount when the client's, else the company's */
  bankCharges?: string | null;
  chargesOnClient?: boolean | null;
  currency: 'EGP' | 'USD';
  /** the operation it belongs to, for its history */
  doc: { kind: 'CUSTODY' | 'SETTLEMENT' | 'EXPENSE' | 'CARD' | 'PERMIT_COPY' | 'TRANSPORT_CLAIM'; id: number };
  /** null: recorded without it; written when the original is received */
  receiptNo: string | null;
  since: string;
  recordedBy: { id: number; name: string };
  canReceive: boolean;
}

/** under financeKeys.all: every finance save refreshes it */
export const pendingReceiptsKey = ['finance', 'receipts', 'pending'] as const;

export const usePendingReceipts = (enabled = true) =>
  useQuery({ queryKey: pendingReceiptsKey, queryFn: () => api.get<PendingReceipt[]>('/finance/receipts/pending'), enabled });

/** «الحركات المعلقة»: how many deposits and receipts wait (the sidebar's number); under financeKeys.all. */
export const usePendingCounts = () =>
  useQuery({
    queryKey: ['finance', 'pending', 'counts'] as const,
    queryFn: () => api.get<{ deposits: number; receipts: number; requests?: number }>('/finance/pending/counts'),
    refetchInterval: 60_000,
  });

export const receiptsApi = {
  /** the original came: its number is written with it */
  received: (kind: PendingKind, id: number, receiptNo: string, confirmReceiptElsewhere?: boolean) =>
    api.post<{ ok: true }>(`/finance/receipts/${kind}/${id}/received`, { receiptNo, confirmReceiptElsewhere }),
};

/** The receipt number's label: optional while the original is awaited (written when it comes). */
export const receiptLabel = (held: boolean, base = 'رقم الإيصال') => (held ? base : `${base} (اختياري، يُكتب عند الاستلام)`);
