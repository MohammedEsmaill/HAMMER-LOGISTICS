import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';
import type { Approval, ApprovalStatus, BankPaymentMethod } from '../finance/api';

export interface Trip {
  seq: number;
  containerNo: string | null;
  type: 'HQ40' | 'HQ20' | 'LCL';
  /** left the port for the factory */
  portLeftAt: string | null;
  arrivedAt: string | null;
  leftAt: string | null;
  notes: string | null;
  atFactory: boolean;
}

/** The transport supplier's invoice for a shipment (مطالبة). */
export interface TransportClaim extends Approval {
  id: number;
  invoiceNo: string;
  invoiceDate: string;
  amount: string;
  demurrage: string;
  notes: string | null;
  supplier: { id: number; name: string };
  shipment?: { id: number; fileNo: string; certificateNo: string | null; client: { id: number; name: string } };
  freightVatIncluded: boolean;
  freightVat: string;
  taxInvoiceNo: string | null;
  demurrageCount: number | null;
  demurrageBilled: string | null;
  itemsTotal: string;
  tipsTotal: string;
  items: { id: number; quantity: number; unitPrice: string; amount: string; receiptNo: string | null; receiptHeld?: boolean; notBillable: boolean; item: { id: number; name: string } }[];
}

/** A receipt name on the transport suppliers' invoices (its price changes each time). */
export interface ReceiptItem {
  id: number;
  name: string;
  notBillable: boolean;
  isActive: boolean;
  /** a fixed price suggested on the supplier's invoice (× the containers when perContainer) */
  price: string | null;
  perContainer: boolean;
}

export const useReceiptItems = (enabled = true) =>
  useQuery({
    queryKey: ['transport', 'receipt-items'],
    queryFn: () => api.get<ReceiptItem[]>('/finance/transport-receipt-items'),
    enabled,
  });

export interface TransportPayment extends Approval {
  id: number;
  amount: string;
  bankCharges: string;
  paymentDate: string;
  paymentMethod: BankPaymentMethod | null;
  reference: string | null;
  notes: string | null;
  supplier: { id: number; name: string };
  account: { id: number; name: string; type: 'CASH' | 'BANK' | 'CARD'; currency: string };
}

export interface ShipmentTransport {
  supplier: { id: number; name: string; byRule: boolean } | null;
  factory: { name: string; contactName: string | null; contactMobile: string | null };
  /** the arrival port to the factory's address */
  route: { port: string | null; address: string | null; zone: string | null };
  trips: Trip[];
  /** its invoices are issued: no trip dates, no supplier change, no supplier invoice until reopened */
  billed: boolean;
  finance: {
    cost: string;
    supplierDemurrage: string;
    suggested: string;
    claims: TransportClaim[];
    invoice: { id: number; invoiceNo: string; subtotal: string; total: string; approvalStatus: ApprovalStatus } | null;
  } | null;
}

export interface SupplierBalance {
  id: number;
  name: string;
  isActive: boolean;
  openingBalance: string;
  openingDate: string | null;
  billed: string;
  paid: string;
  balance: string;
  lastPayment: string | null;
}

export interface SupplierStatement {
  supplier: { id: number; name: string; openingBalance: string; openingDate: string | null };
  opening: string;
  lines: {
    kind: 'OPENING' | 'CLAIM' | 'PAYMENT';
    id: number;
    date: string;
    fileNo: string | null;
    shipmentId: number | null;
    description: string;
    /** an invoice's numbers (its own, the tax invoice's, the receipts'), for the search */
    refs?: string[];
    owed: string;
    paid: string;
    balance: string;
    approvalStatus: ApprovalStatus;
  }[];
  totals: { owed: string; paid: string; closing: string };
}

export const transportKeys = {
  all: ['transport'] as const,
  shipment: (id: number) => ['transport', 'shipment', id] as const,
  suppliers: ['transport', 'suppliers'] as const,
  statement: (id: number, from?: string, to?: string) => ['transport', 'statement', id, from ?? '', to ?? ''] as const,
};

export const useShipmentTransport = (id: number) =>
  useQuery({ queryKey: transportKeys.shipment(id), queryFn: () => api.get<ShipmentTransport>(`/shipments/${id}/transport`) });

export const useSupplierBalances = () =>
  useQuery({ queryKey: transportKeys.suppliers, queryFn: () => api.get<SupplierBalance[]>('/finance/transport-suppliers') });

export const useSupplierStatement = (id: number, from?: string, to?: string) =>
  useQuery({
    queryKey: transportKeys.statement(id, from, to),
    queryFn: () =>
      api.get<SupplierStatement>(`/finance/transport-suppliers/${id}/statement`, { from: from || undefined, to: to || undefined }),
  });

export interface ClaimInput {
  shipmentId: number;
  supplierId?: number;
  invoiceNo: string;
  invoiceDate?: string;
  amount: number;
  demurrage?: number;
  notes?: string;
  freightVatIncluded?: boolean;
  taxInvoiceNo?: string | null;
  demurrageCount?: number | null;
  items?: { itemId?: number; name?: string; quantity: number; unitPrice: number; receiptNo?: string; receiptHeld?: boolean }[];
  /** the invoice's total: the parts must add up to it */
  total?: number;
  /** a number already on another shipment: the user confirmed it is another receipt */
  confirmReceiptElsewhere?: boolean;
}

export interface TransportPaymentInput {
  supplierId: number;
  accountId: number;
  amount: number;
  bankCharges?: number;
  paymentDate?: string;
  paymentMethod?: BankPaymentMethod;
  reference?: string;
  notes?: string;
}

export const transportApi = {
  /** the CEO / accounts manager: transport suppliers are kept on their page */
  addSupplier: (name: string) => api.post<{ id: number; name: string }>('/finance/transport-suppliers', { name }),
  renameSupplier: (id: number, name: string) => api.patch<{ id: number; name: string }>(`/finance/transport-suppliers/${id}`, { name }),
  removeSupplier: (id: number) => api.delete(`/finance/transport-suppliers/${id}`),
  /** the accountant: the shipment's supplier by hand; null: back to the zone's rule */
  setShipmentSupplier: (shipmentId: number, supplierId: number | null) =>
    api.put<ShipmentTransport>(`/shipments/${shipmentId}/transport-supplier`, { supplierId }),
  setTrip: (shipmentId: number, seq: number, input: { portLeftAt?: string | null; arrivedAt?: string | null; leftAt?: string | null; notes?: string | null }) =>
    api.put<ShipmentTransport>(`/shipments/${shipmentId}/trips/${seq}`, input),
  createClaim: (input: ClaimInput) => api.post<TransportClaim>('/finance/transport-claims', input),
  updateClaim: (id: number, input: Partial<Omit<ClaimInput, 'shipmentId' | 'notes'>> & { version: number; notes?: string | null }) =>
    api.patch<TransportClaim>(`/finance/transport-claims/${id}`, input),
  setDemurrageBilled: (id: number, amount: number | null) => api.patch(`/finance/transport-claims/${id}/demurrage-billed`, { amount }),
  saveReceiptItem: (id: number | null, input: { name: string; notBillable?: boolean; isActive?: boolean; price?: number | null; perContainer?: boolean }) =>
    id ? api.patch<ReceiptItem>(`/finance/transport-receipt-items/${id}`, input) : api.post<ReceiptItem>('/finance/transport-receipt-items', input),
  removeReceiptItem: (id: number) => api.delete(`/finance/transport-receipt-items/${id}`),
  createPayment: (input: TransportPaymentInput) => api.post<TransportPayment>('/finance/transport-payments', input),
  updatePayment: (
    id: number,
    input: Partial<Omit<TransportPaymentInput, 'supplierId' | 'accountId' | 'notes' | 'reference'>> & { version: number; notes?: string | null; reference?: string | null },
  ) => api.patch<TransportPayment>(`/finance/transport-payments/${id}`, input),
  setOpening: (supplierId: number, input: { openingBalance: number; openingDate?: string }) =>
    api.put<SupplierStatement>(`/finance/transport-suppliers/${supplierId}/opening`, input),
  claims: (q: { shipmentId?: number; supplierId?: number; page?: number }) => api.get<Page<TransportClaim>>('/finance/transport-claims', q),
};
