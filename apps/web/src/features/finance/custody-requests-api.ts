import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

export type CustodyRequestStatus = 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED' | 'CANCELLED';

export interface OpenCustody {
  id: number;
  custodyNo: string;
  amount: string;
  issueDate: string;
}

export interface CustodyRequest {
  id: number;
  version: number;
  status: CustodyRequestStatus;
  statusLabel: string;
  shipment: { id: number; fileNo: string; certificateNo: string | null; client: { id: number; name: string } };
  clearer: { id: number; fullName: string };
  amount: string;
  reason: string;
  approvedAmount: string | null;
  sourceAccount: { id: number; name: string; type: 'CASH' | 'BANK' } | null;
  beneficiary: { id: number; name: string; bankName: string | null; accountNumber: string | null } | null;
  reviewNote: string | null;
  rejectionReason: string | null;
  custody: { id: number; custodyNo: string } | null;
  requestedBy: { id: number; name: string };
  reviewedBy: { id: number; name: string } | null;
  paidBy: { id: number; name: string } | null;
  createdAt: string;
  reviewedAt: string | null;
  paidAt: string | null;
}

/** In «طلبات العهد»: what this user may do, and for the auditor and the treasury the clearer's position. */
export interface WaitingCustodyRequest extends CustodyRequest {
  canReview: boolean;
  canPay: boolean;
  canCancel: boolean;
  clearerPosition?: { openCount: number; openTotal: string; balance: string; net: string };
  openCustodies?: OpenCustody[];
  clearerAccounts?: { id: number; name: string; bankName: string | null; accountNumber: string | null; debitCard?: boolean }[];
}

export interface ShipmentCustodyRequests {
  shipment: { id: number; fileNo: string; certificateNo: string | null; client: { id: number; name: string }; clearer: { id: number; fullName: string } | null };
  requests: CustodyRequest[];
  openCustodies: OpenCustody[];
}

/** under ['finance']: every finance save refreshes them */
export const custodyRequestsKey = ['finance', 'custody-requests'] as const;

export const useShipmentCustodyRequests = (shipmentId: number, enabled = true) =>
  useQuery({
    queryKey: [...custodyRequestsKey, 'shipment', shipmentId],
    queryFn: () => api.get<ShipmentCustodyRequests>(`/custody-requests/shipment/${shipmentId}`),
    enabled,
  });

export const useWaitingCustodyRequests = (enabled = true) =>
  useQuery({ queryKey: [...custodyRequestsKey, 'waiting'], queryFn: () => api.get<WaitingCustodyRequest[]>('/custody-requests'), enabled });

/** the asker's own requests, every status (the operation's «طلبات العهد» page) */
export const useMyCustodyRequests = () =>
  useQuery({ queryKey: [...custodyRequestsKey, 'mine'], queryFn: () => api.get<(CustodyRequest & { canCancel: boolean })[]>('/custody-requests/mine') });

export const useCustodyPayAccounts = (enabled = true) =>
  useQuery({
    queryKey: [...custodyRequestsKey, 'accounts'],
    queryFn: () => api.get<{ id: number; name: string; type: 'CASH' | 'BANK'; balance: string }[]>('/custody-requests/accounts'),
    enabled,
  });

export const custodyRequestsApi = {
  create: (input: { shipmentId: number; amount: number; reason: string }) => api.post<CustodyRequest>('/custody-requests', input),
  cancel: (id: number, version: number) => api.post<CustodyRequest>(`/custody-requests/${id}/cancel`, { version }),
  reject: (id: number, version: number, reason: string) => api.post<CustodyRequest>(`/custody-requests/${id}/reject`, { version, reason }),
  forward: (id: number, input: { version: number; amount: number; sourceAccountId: number; beneficiaryId?: number; note?: string }) =>
    api.post<CustodyRequest>(`/custody-requests/${id}/forward`, input),
  pay: (id: number, input: { version: number; amount?: number; sourceAccountId?: number; beneficiaryId?: number; note?: string }) =>
    api.post<CustodyRequest>(`/custody-requests/${id}/pay`, input),
};

export const REQUEST_TONE: Record<CustodyRequestStatus, 'warning' | 'info' | 'success' | 'danger' | 'muted'> = {
  PENDING: 'warning',
  APPROVED: 'info',
  PAID: 'success',
  REJECTED: 'danger',
  CANCELLED: 'muted',
};
