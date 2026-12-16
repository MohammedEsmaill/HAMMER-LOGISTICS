import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Currency, DocType } from './api';

/** The money documents that may be cancelled. */
export const CANCELABLE = ['EXPENSE', 'CARD', 'FEE_PAYMENT', 'TRANSPORT', 'SALARY', 'ADVANCE', 'TRANSFER', 'OTHER', 'PARTY', 'PARTY_BOX'] as const;
export type CancelableType = (typeof CANCELABLE)[number];
export const isCancelable = (t: DocType | string | undefined): t is CancelableType => !!t && (CANCELABLE as readonly string[]).includes(t);

export type CancellationStatus = 'REQUESTED' | 'CANCELLED' | 'DECLINED';
interface Person {
  id: number;
  email: string;
}

export interface Cancellation {
  id: number;
  docType: CancelableType;
  docId: number;
  status: CancellationStatus;
  reason: string;
  previousStatus: string | null;
  requestedBy: Person;
  requestedAt: string;
  decidedBy: Person | null;
  decidedAt: string | null;
  declineReason: string | null;
  cancelDate: string | null;
  /** on the list */
  label?: string;
  amount?: string | null;
  currency?: Currency | null;
}

export interface CancelState {
  cancellation: Cancellation | null;
  canCancel: boolean;
  canRequest: boolean;
  canDecide: boolean;
}

export const cancelKeys = {
  all: ['finance', 'cancellations'] as const,
  state: (type: string, id: number) => ['finance', 'cancellations', type, id] as const,
  list: (status?: string) => ['finance', 'cancellations', 'list', status ?? ''] as const,
};

export const useCancelState = (type: CancelableType | undefined, id: number | undefined) =>
  useQuery({
    queryKey: cancelKeys.state(type ?? '', id ?? 0),
    queryFn: () => api.get<CancelState>(`/finance/cancellations/${type}/${id}`),
    enabled: !!type && !!id,
  });

export const useCancellations = (status?: CancellationStatus, enabled = true) =>
  useQuery({
    queryKey: cancelKeys.list(status),
    queryFn: () => api.get<Cancellation[]>('/finance/cancellations', status ? { status } : {}),
    enabled,
  });

export const cancelApi = {
  cancel: (type: CancelableType, id: number, input: { reason: string; version: number }) =>
    api.post<{ status: CancellationStatus }>(`/finance/cancellations/${type}/${id}`, input),
  approve: (id: number) => api.post(`/finance/cancellations/requests/${id}/approve`),
  decline: (id: number, reason: string) => api.post(`/finance/cancellations/requests/${id}/decline`, { reason }),
};

/** An advance a salary deducted from: the salaries to change first (the refusal carries them). */
export interface DeductingSalary {
  id: number;
  month: string;
  deduction: string;
}
