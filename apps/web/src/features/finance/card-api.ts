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
  /** the company's card (null: paid from a clearer's own debit card) */
  account: { id: number; name: string } | null;
  debitCard: DebitCardRef | null;
  shipment: { id: number; fileNo: string; certificateNo: string | null; client: { id: number; name: string } };
  clearer: { id: number; fullName: string };
  expenseType: { id: number; name: string };
}

/** A clearer's own debit card, kept with his accounts. */
export interface DebitCardRef {
  id: number;
  name: string;
  accountNumber?: string | null;
  clearer: { id: number; fullName: string; permitCopiesOnly?: boolean } | null;
}

/** A debit card on the receipt's list, with its owner's position (net: what he holds of ours). */
export interface DebitCard extends DebitCardRef {
  position: { openCount: number; openTotal: string; balance: string; net: string };
}

/** The card's name on a line: the company's one, or «debit · the clearer». */
export const cardName = (p: Pick<CardPayment, 'account' | 'debitCard'>) =>
  p.account?.name ?? `debit · ${p.debitCard?.clearer?.fullName ?? p.debitCard?.name ?? ''}`;

export interface CardPaymentInput {
  accountId?: number;
  /** paid from a clearer's own debit card */
  debitCardId?: number;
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

/** The clearers' debit cards a receipt may be paid from. */
export const useDebitCards = (enabled = true) =>
  useQuery({
    queryKey: ['finance', 'debit-cards'],
    queryFn: () => api.get<DebitCard[]>('/finance/card-payments/debit-cards'),
    enabled,
  });

export const cardApi = {
  create: (input: CardPaymentInput) => api.post<CardPayment>('/finance/card-payments', input),
  update: (id: number, input: Partial<Omit<CardPaymentInput, 'notes'>> & { version: number; notes?: string | null }) =>
    api.patch<CardPayment>(`/finance/card-payments/${id}`, input),
  addItem: (name: string) => api.post<{ id: number; name: string }>('/finance/card-payments/items', { name }),
};
