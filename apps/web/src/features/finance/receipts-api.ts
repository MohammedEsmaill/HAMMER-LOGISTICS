import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

export type PendingKind = 'CUSTODY_ITEM' | 'EXPENSE' | 'CARD_PAYMENT' | 'PERMIT_COPY' | 'TRANSPORT_ITEM';

export interface PendingReceipt {
  kind: PendingKind;
  id: number;
  what: string;
  ref: string | null;
  shipment: { id: number; fileNo: string } | null;
  party: string | null;
  amount: string;
  receiptNo: string;
  since: string;
  recordedBy: { id: number; name: string };
  canReceive: boolean;
}

/** under financeKeys.all: every finance save refreshes it */
export const pendingReceiptsKey = ['finance', 'receipts', 'pending'] as const;

export const usePendingReceipts = (enabled = true) =>
  useQuery({ queryKey: pendingReceiptsKey, queryFn: () => api.get<PendingReceipt[]>('/finance/receipts/pending'), enabled });

export const receiptsApi = {
  received: (kind: PendingKind, id: number) => api.post<{ ok: true }>(`/finance/receipts/${kind}/${id}/received`, {}),
};
