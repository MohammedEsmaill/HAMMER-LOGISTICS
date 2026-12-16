import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Approval } from './api';

/** A shipment receipt paid with the visa card (أرضيات ...). */
export interface CardPayment extends Approval {
  id: number;
  amount: string;
  commission: string;
  paymentDate: string;
  reference: string | null;
  receiptHeld?: boolean;
  notes: string | null;
  account: { id: number; name: string };
  shipment: { id: number; fileNo: string; certificateNo: string | null; client: { id: number; name: string } };
  clearer: { id: number; fullName: string };
  expenseType: { id: number; name: string };
}

export interface CardPaymentInput {
  accountId: number;
  shipmentId: number;
  clearerId?: number;
  expenseTypeId: number;
  amount: number;
  commission?: number;
  reference?: string;
  receiptHeld?: boolean;
  paymentDate?: string;
  notes?: string;
  /** a number already on another shipment: the user confirmed it is another receipt */
  confirmReceiptElsewhere?: boolean;
}

export const cardKeys = { items: ['finance', 'card-items'] as const };

/** The items paid with the card. */
export const useCardItems = (enabled = true) =>
  useQuery({
    queryKey: cardKeys.items,
    queryFn: () => api.get<{ id: number; name: string }[]>('/finance/card-payments/items'),
    enabled,
    staleTime: 60_000,
  });

export const cardApi = {
  create: (input: CardPaymentInput) => api.post<CardPayment>('/finance/card-payments', input),
  update: (id: number, input: Partial<Omit<CardPaymentInput, 'notes'>> & { version: number; notes?: string | null }) =>
    api.patch<CardPayment>(`/finance/card-payments/${id}`, input),
  addItem: (name: string) => api.post<{ id: number; name: string }>('/finance/card-payments/items', { name }),
};
