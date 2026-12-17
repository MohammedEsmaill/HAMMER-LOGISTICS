import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';

export const QUOTE_FIELDS = [
  { key: 'quoteFinalBase', label: 'أساس الوارد النهائي' },
  { key: 'quoteTemporaryBase', label: 'أساس الوارد سماح مؤقت' },
  { key: 'quoteImportExtraContainer', label: 'الحاوية الإضافية (وارد)' },
  { key: 'quoteExportBase', label: 'أساس الصادر' },
  { key: 'quoteExportExtraContainer', label: 'الحاوية الإضافية (صادر)' },
] as const;
export type QuoteKey = (typeof QUOTE_FIELDS)[number]['key'];

/** The quotation (CLEARANCE prices) is the factory's own; seen by who manages clients. */
/** How a factory is billed: which invoices it gets, and where the statement lines go. */
export type BillingSystem = 'NON_TAX' | 'TAX' | 'TAX_SPECIAL';
export const BILLING_SYSTEMS: { value: BillingSystem; label: string; hint: string }[] = [
  { value: 'NON_TAX', label: 'غير ضريبي', hint: 'بيان سعر (CLEARANCE + TRUCKING + العروض + البنود بدون إيصال + البياتات) · STATEMENT' },
  { value: 'TAX', label: 'ضريبي', hint: 'CLEARANCE 10% · TRUCKING 14% · بيان سعر (العروض + البنود بدون إيصال + البياتات) · STATEMENT' },
  { value: 'TAX_SPECIAL', label: 'ضريبي خاص', hint: 'CLEARANCE 10% (ومعه العروض والبنود بدون إيصال) · TRUCKING 14% (ومعه البياتات) · STATEMENT' },
];

export interface Factory extends Partial<Record<QuoteKey, string>> {
  /** the area it is in: the trucking route's end */
  zone?: { id: number; name: string } | null;
  zoneId?: number | null;
  /** its TRUCKING and CLEARANCE invoices carry VAT */
  billingSystem?: BillingSystem;
  /** the company its invoices are issued in the name of (the first when none) */
  issuingCompanyId?: number | null;
  /** its address on the e-invoice (the tax portal's receiver) */
  etaGovernorate?: string | null;
  etaCity?: string | null;
  etaStreet?: string | null;
  etaBuildingNumber?: string | null;
  /** مواعيد التعتيق, "08:00" to "18:00" */
  unloadingFrom?: string | null;
  unloadingTo?: string | null;
  contactName?: string | null;
  contactMobile?: string | null;
  id: number;
  clientId: number;
  name: string;
  taxNumber: string;
  commercialRegister: string;
  address: string;
}

export interface Client {
  /** SCAN registers its shipments */
  scanRegisters?: boolean;
  /** حالة خاصة: pays its own shipments' costs; we clear only (the CEO sets it) */
  specialCase?: boolean;
  id: number;
  name: string;
  mobile: string;
  email: string;
  importOperationEmployee: { id: number; fullName: string };
  exportOperationEmployee: { id: number; fullName: string } | null;
  importReviewerEmployee: { id: number; fullName: string } | null;
  exportReviewerEmployee: { id: number; fullName: string } | null;
  /** The accountant who handles the client's account. */
  accountantEmployee: { id: number; fullName: string } | null;
  factories?: Factory[];
  /** The balance from before the system: + owed by the client, - paid ahead (who manages clients). */
  openingEgp?: string;
  openingUsd?: string;
  openingDate?: string | null;
  /** بياتة: per truck per night past the factory's unloading hours */
  demurrageRate?: string;
  _count?: { factories: number };
}

export type FactoryInput = Omit<Factory, 'id' | 'clientId' | 'zone' | QuoteKey> & Record<QuoteKey, number>;

export interface ClientInput {
  name: string;
  mobile: string;
  email: string;
  importOperationEmployeeId: number;
  exportOperationEmployeeId: number | null;
  importReviewerEmployeeId: number | null;
  exportReviewerEmployeeId: number | null;
  accountantEmployeeId: number | null;
  scanRegisters?: boolean;
  specialCase?: boolean;
  openingEgp?: number;
  openingUsd?: number;
  openingDate?: string;
  demurrageRate?: number;
  factories?: FactoryInput[];
}

export const clientKeys = {
  all: ['clients'] as const,
  list: (search: string, page: number) => ['clients', 'list', search, page] as const,
  one: (id: number) => ['clients', 'one', id] as const,
};

export const useClients = (search: string, page: number, pageSize = 25) =>
  useQuery({
    queryKey: [...clientKeys.list(search, page), pageSize],
    queryFn: () => api.get<Page<Client>>('/clients', { search, page, pageSize }),
    placeholderData: keepPreviousData,
  });

export const useClient = (id: number | null) =>
  useQuery({
    queryKey: clientKeys.one(id ?? 0),
    queryFn: () => api.get<Client>(`/clients/${id}`),
    enabled: !!id,
  });

export const clientsApi = {
  create: (input: ClientInput) => api.post<Client>('/clients', input),
  update: (id: number, input: Partial<ClientInput>) => api.patch<Client>(`/clients/${id}`, input),
  remove: (id: number) => api.delete(`/clients/${id}`),
  addFactory: (clientId: number, input: FactoryInput) =>
    api.post<Factory>(`/clients/${clientId}/factories`, input),
  updateFactory: (id: number, input: Partial<FactoryInput>) => api.patch<Factory>(`/factories/${id}`, input),
  removeFactory: (id: number) => api.delete(`/factories/${id}`),
};
