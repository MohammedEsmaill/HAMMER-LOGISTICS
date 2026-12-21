import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { financeKeys, type Approval } from './api';

/** نسخة السماح: the copy (billed to the client) and its tip (ours), paid by the clearer. */
export interface PermitCopy extends Approval {
  id: number;
  /** COPY: a copy (its price billed). TIPS: إكراميات الصرف, by item, ours, on any shipment */
  kind: 'COPY' | 'TIPS';
  tipLines: { id: number; amount: string; item: { id: number; name: string } }[];
  copyDate: string;
  reference: string | null;
  receiptHeld?: boolean;
  amount: string;
  tip: string;
  notes: string | null;
  clearer: { id: number; fullName: string };
  shipment: { id: number; fileNo: string; certificateNo: string | null; client: { id: number; name: string } };
}

export interface PermitCopyInput {
  shipmentId: number;
  clearerId: number;
  amount: number;
  tip?: number;
  reference?: string;
  receiptHeld?: boolean;
  copyDate?: string;
  notes?: string;
  /** a number already on another shipment: the user confirmed it is another receipt */
  confirmReceiptElsewhere?: boolean;
}

/** The usual copy price and tip: the accountant may change them. */
export const PERMIT_COPY_PRICE = 260;
export const PERMIT_COPY_TIP = 110;

export const usePermitCopies = (shipmentId: number) =>
  useQuery({
    queryKey: [...financeKeys.all, 'permit-copies', shipmentId],
    queryFn: () => api.get<{ items: PermitCopy[]; lastClearerId: number | null }>(`/finance/permit-copies/shipment/${shipmentId}`),
  });

/** An item of «بنود إكراميات الصرف». */
export interface ReleaseTipItem {
  id: number;
  name: string;
  isActive: boolean;
  sortOrder: number;
  /** lines that used it */
  used: number;
}

export interface ReleaseTipsInput {
  shipmentId: number;
  clearerId: number;
  lines: { itemId: number; amount: number }[];
  copyDate?: string;
  notes?: string;
}

export const tipItemsKey = [...financeKeys.all, 'release-tip-items'] as const;
export const useReleaseTipItems = () => useQuery({ queryKey: tipItemsKey, queryFn: () => api.get<ReleaseTipItem[]>('/finance/permit-copies/tip-items') });

export const releaseTipsApi = {
  create: (input: ReleaseTipsInput) => api.post<PermitCopy>('/finance/permit-copies/tips', input),
  update: (id: number, input: Partial<Omit<ReleaseTipsInput, 'notes'>> & { version: number; notes?: string | null }) => api.patch<PermitCopy>(`/finance/permit-copies/${id}/tips`, input),
  createItem: (name: string) => api.post<ReleaseTipItem>('/finance/permit-copies/tip-items', { name }),
  updateItem: (id: number, input: { name?: string; isActive?: boolean }) => api.patch<ReleaseTipItem>(`/finance/permit-copies/tip-items/${id}`, input),
  removeItem: (id: number) => api.delete(`/finance/permit-copies/tip-items/${id}`),
};

export const permitApi = {
  create: (input: PermitCopyInput) => api.post<PermitCopy>('/finance/permit-copies', input),
  update: (id: number, input: Partial<Omit<PermitCopyInput, 'reference' | 'notes'>> & { version: number; reference?: string | null; notes?: string | null }) =>
    api.patch<PermitCopy>(`/finance/permit-copies/${id}`, input),
  remove: (id: number, version: number) => api.delete(`/finance/permit-copies/${id}`, { version }),
};
