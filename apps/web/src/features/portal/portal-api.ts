import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { ClientLedger, CompanySettings, Invoice, PrintHeader } from '@/features/finance/account-api';

/** The client portal's API: the signed-in client's own records only. */

export interface PortalInvoice {
  id: number;
  type: string;
  invoiceNo: string;
  invoiceDate: string;
  currency: 'EGP' | 'USD';
  total: string;
  taxSerial: string | null;
  etaStatus: string | null;
  supplement: number | null;
  shipment: { id: number; fileNo: string };
}

export interface PortalShipment {
  id: number;
  fileNo: string;
  kind: string;
  direction: 'IMPORT' | 'EXPORT';
  mode: string;
  commodity: string;
  hblNumber: string | null;
  mblNumber: string | null;
  loadType: string | null;
  containersCount: number | null;
  packagesCount: number | null;
  totalWeight: string | null;
  vesselName: string | null;
  eta: string | null;
  arrivalDate: string | null;
  releaseDate: string | null;
  deliveredToPortDate: string | null;
  shippedDate: string | null;
  currentStage: string;
  createdAt: string;
  stages: string[];
  stageIndex: number;
  factory: { id: number; name: string };
  loadingPort: { name: string } | null;
  dischargePort: { name: string } | null;
  containers: { containerNo: string | null; type: string }[];
}

export interface PortalDocument {
  id: number;
  name: string;
  section: 'SHIPPING_AGENCY' | 'SCANS';
  url: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

export type PortalShipmentDetail = PortalShipment & { documents: PortalDocument[]; invoices: PortalInvoice[] };

const KEY = ['portal'];

export const usePortalMe = () =>
  useQuery({ queryKey: [...KEY, 'me'], queryFn: () => api.get<{ id: number; name: string; factories: { id: number; name: string }[] }>('/portal/me') });

export const usePortalCompany = () =>
  useQuery({ queryKey: [...KEY, 'company'], queryFn: () => api.get<CompanySettings>('/portal/company'), staleTime: 10 * 60_000 });

export const usePortalShipments = () => useQuery({ queryKey: [...KEY, 'shipments'], queryFn: () => api.get<PortalShipment[]>('/portal/shipments') });

export const usePortalShipment = (id: number | null) =>
  useQuery({
    queryKey: [...KEY, 'shipment', id],
    queryFn: () => api.get<PortalShipmentDetail>(`/portal/shipments/${id}`),
    enabled: !!id,
  });

export const usePortalInvoices = () => useQuery({ queryKey: [...KEY, 'invoices'], queryFn: () => api.get<PortalInvoice[]>('/portal/invoices') });

export const usePortalInvoice = (id: number | null) =>
  useQuery({
    queryKey: [...KEY, 'invoice', id],
    queryFn: () => api.get<Invoice & { shipment: PrintHeader }>(`/portal/invoices/${id}`),
    enabled: !!id,
  });

export const usePortalStatement = (period: { from?: string; to?: string }) =>
  useQuery({
    queryKey: [...KEY, 'statement', period],
    queryFn: () => api.get<ClientLedger>('/portal/statement', { from: period.from, to: period.to }),
  });
