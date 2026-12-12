import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Currency } from '@/features/finance/api';

export type EtaStatus = 'SUBMITTED' | 'VALID' | 'INVALID' | 'REJECTED' | 'CANCELLED';

/** An invoice of the shipment through its whole approval. */
export interface ApprovedInvoice {
  id: number;
  type: string;
  invoiceNo: string;
  invoiceDate: string;
  currency: Currency;
  total: string;
  vatRate: string;
  taxSerial: string | null;
  etaStatus: EtaStatus | null;
  supplement: number | null;
}

export const shipmentInvoicesKey = (shipmentId: number) => ['shipments', 'approved-invoices', shipmentId];

export const useApprovedInvoices = (shipmentId: number) =>
  useQuery({
    queryKey: shipmentInvoicesKey(shipmentId),
    queryFn: () => api.get<ApprovedInvoice[]>(`/finance/invoices/shipment/${shipmentId}`),
  });
