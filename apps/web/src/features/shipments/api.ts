import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, uploadWithProgress } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';
import type { ContainerType, CustomsField, CustomsRegime, Direction, LoadType, ShipmentKind, ShipmentMode } from './rules';

interface Named {
  id: number;
  name: string;
}
interface Person {
  id: number;
  fullName: string;
}
interface PortRef {
  id: number;
  name: string;
  code: string | null;
}

export interface ShipmentListItem {
  id: number;
  fileNo: string;
  direction: Direction;
  mode: ShipmentMode;
  currentStage: string;
  stageLabel: string;
  hblDisplay: string | null;
  /** an export's data still lacking before its delivery (packages; containers, or weight and MAWB), in words */
  deliveryMissing?: string[];
  referenceNumber: string | null;
  contractTermId?: number | null;
  contractTerm?: { id: number; name: string } | null;
  commodity: string;
  containersCount: number | null;
  eta: string | null;
  notificationDate: string;
  createdAt: string;
  /** specialCase: حالة خاصة (pays its own costs; no stages, no clearer money) */
  client: Named & { specialCase?: boolean };
  operationEmployee: Person;
  clearer: Person;
  /** the parts of its papers with no file yet (one file a part makes it complete) */
  documentsMissing: DocumentSection[];
}

export interface ExtraBill {
  kind: 'HBL' | 'MBL';
  number: string;
}

export interface Container {
  id: number;
  seq: number;
  containerNo: string | null;
  type: ContainerType;
  weight: string;
}

export type DocumentSection = 'SHIPPING_AGENCY' | 'CUSTOMS' | 'TRANSPORT' | 'SCANS';

/** The sections of a shipment's files. */
export const DOCUMENT_SECTIONS: Record<DocumentSection, string> = {
  SHIPPING_AGENCY: 'توكيلات ملاحية',
  CUSTOMS: 'جمارك',
  TRANSPORT: 'نقل',
  SCANS: 'الصور الضوئية',
};

export interface ShipmentDocument {
  id: number;
  name: string;
  section: DocumentSection;
  /** the fixed type it was filed as; null: «أخرى» */
  typeId: number | null;
  fileName: string;
  url: string;
  mimeType: string;
  size: number;
  createdAt: string;
  uploadedBy: { id: number; email: string };
}

/** A paper of the fixed list: required ones must be on the shipment before its invoices. */
export interface DocumentType {
  id: number;
  section: DocumentSection;
  name: string;
  /** a missing one holds an import's / an export's invoices back */
  requiredImport: boolean;
  requiredExport: boolean;
  /** null: import and export alike */
  direction: 'IMPORT' | 'EXPORT' | null;
  sortOrder: number;
  isActive: boolean;
}

export const useDocumentTypes = () =>
  useQuery({ queryKey: ['shipment-document-types'], queryFn: () => api.get<DocumentType[]>('/shipment-document-types'), staleTime: 60_000 });

/** The shipment's required papers, each with whether it is there. */
export const useDocumentChecklist = (shipmentId: number) =>
  useQuery({
    queryKey: ['shipments', 'checklist', shipmentId],
    queryFn: () => api.get<{ id: number; name: string; section: DocumentSection; present: boolean }[]>(`/shipments/${shipmentId}/documents/checklist`),
  });

export const documentTypesApi = {
  create: (input: { section: DocumentSection; name: string; requiredImport?: boolean; requiredExport?: boolean; direction?: 'IMPORT' | 'EXPORT' | null }) =>
    api.post<DocumentType>('/shipment-document-types', input),
  update: (id: number, input: Partial<Pick<DocumentType, 'name' | 'requiredImport' | 'requiredExport' | 'direction' | 'isActive'>>) =>
    api.patch<DocumentType>(`/shipment-document-types/${id}`, input),
  remove: (id: number) => api.delete(`/shipment-document-types/${id}`),
};

export interface InspectionItem {
  id: string;
  authorityId: number;
  requestedAt: string;
  result: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  resultDate: string | null;
  notes: string | null;
}

export interface StageHistoryEntry {
  from: string | null;
  to: string;
  movement: 'FORWARD' | 'BACKWARD';
  at: string;
  recordedAt?: string;
  by: number;
  reason?: string;
}

export interface StageStep {
  stage: string;
  label: string;
  group: 'AUTO' | 'OPERATION' | 'CUSTOMS';
  done: boolean;
}

export type Shipment = Omit<ShipmentListItem, 'containersCount'> &
  Partial<Record<Exclude<CustomsField, 'storageYardId' | 'certificateNo' | 'declarantId' | 'storageFreeDays' | 'demurrageFreeDays'>, string | null>> & {
    storageFreeDays?: number | null;
    noInspection?: boolean;
    /** وصف كشف المعاينة (optional free text) */
    inspectionNote?: string | null;
    notes?: string | null;
    demurrageFreeDays?: number | null;
    kind: ShipmentKind;
    version: number;
    containersCount: number | null;
    factory: Named;
    country: { id: number; code: string; nameAr: string };
    foreignPartyName: string;
    consignee: string;
    customsRegime: CustomsRegime | null;
    packagesCount: number | null;
    totalWeight: string;
    carrier: (Named & { trackingUrl?: string | null; isForwarder?: boolean }) | null;
    /** the line that carries a forwarder's shipment, and who named it */
    trackingCarrier?: (Named & { trackingUrl?: string | null }) | null;
    trackingCarrierAt?: string | null;
    trackingCarrierBy?: { id: number; displayName: string | null; employee: { fullName: string } | null; clearer: { fullName: string } | null } | null;
    /** the ETA before its last change, and who wrote the last one */
    etaPrevious?: string | null;
    etaUpdatedAt?: string | null;
    etaUpdatedBy?: { id: number; displayName: string | null; employee: { fullName: string } | null; clearer: { fullName: string } | null } | null;
    loadingPort: PortRef | null;
    dischargePort: PortRef | null;
    freeZone: Named | null;
    storageYard: Named | null;
    storageYardId: number | null;
    declarant: Named | null;
    declarantId: number | null;
    certificateNo: string | null;
    hblNumber: string | null;
    mblNumber: string | null;
    /** bills beyond MB/L and H/BL: another house bill, or a supplier's own */
    extraBills?: ExtraBill[];
    voyageNo: string | null;
    bookingNo: string | null;
    loadType: LoadType | null;
    vesselName: string | null;
    containers: Container[];
    documents: ShipmentDocument[];
    /** the transport supplier: picked by hand (byRule false), or by the rules */
    transportSupplier: { id: number; name: string; byRule: boolean } | null;
    transportSupplierId: number | null;
    inspections: InspectionItem[];
    stageHistory: StageHistoryEntry[];
    stages: StageStep[];
    createdBy: { id: number; email: string };
    clientId: number;
    factoryId: number;
    clearerId: number;
    countryId: number;
    carrierId: number | null;
    loadingPortId: number | null;
    dischargePortId: number | null;
    freeZoneId: number | null;
  };

export interface ShipmentsQuery {
  search: string;
  kind: ShipmentKind | '';
  stage: string;
  /** The shipments of one مقدم بيان. */
  declarantId?: number | '';
  /** «المستندات»: a part with no file yet, or all complete */
  documents?: 'missing' | 'complete' | '';
  page: number;
  pageSize?: number;
}

export interface ContainerInput {
  containerNo?: string;
  type: ContainerType;
  /** a sea export's container may come without it (written later) */
  weight?: number;
}

/** The registration body; fields a type does not use must be left out. */
export interface ShipmentInput {
  direction: Direction;
  mode: ShipmentMode;
  clientId: number;
  factoryId: number;
  clearerId: number;
  foreignPartyName: string;
  countryId: number;
  consignee: string;
  commodity: string;
  customsRegime?: CustomsRegime;
  notificationDate?: string;
  packagesCount?: number;
  totalWeight?: number;
  carrierId?: number;
  loadingPortId?: number;
  dischargePortId?: number;
  freeZoneId?: number;
  referenceNumber?: string;
  contractTermId?: number | null;
  hblNumber?: string;
  mblNumber?: string;
  voyageNo?: string;
  bookingNo?: string;
  loadType?: LoadType;
  containers?: ContainerInput[];
  extraBills?: ExtraBill[];
  vesselName?: string;
  eta?: string;
}

export const shipmentKeys = {
  all: ['shipments'] as const,
  list: (q: ShipmentsQuery) => ['shipments', 'list', q] as const,
  one: (id: number) => ['shipments', 'one', id] as const,
};

/** The list's filters as the API reads them (the list and its report share them). */
export function shipmentFilters(q: Pick<ShipmentsQuery, 'search' | 'kind' | 'stage' | 'declarantId'>) {
  const [direction, ...mode] = q.kind ? q.kind.split('_') : [];
  return {
    search: q.search || undefined,
    stage: q.stage || undefined,
    declarantId: q.declarantId || undefined,
    direction,
    mode: mode.join('_') || undefined,
  };
}

export const useShipments = (q: ShipmentsQuery) =>
  useQuery({
    queryKey: shipmentKeys.list(q),
    queryFn: () =>
      api.get<Page<ShipmentListItem> & { approximate?: boolean }>('/shipments', { ...shipmentFilters(q), documents: q.documents || undefined, page: q.page, pageSize: q.pageSize ?? 25 }),
    placeholderData: keepPreviousData,
  });

export interface ReportShipment extends Omit<ShipmentListItem, 'containersCount'> {
  factory: Named;
  carrier: Named | null;
  declarant: Named | null;
  place: Named | null;
  vesselName: string | null;
  certificateNo: string | null;
  arrivalDate: string | null;
  examinationDate: string | null;
  inspectionDate: string | null;
  approvalDate: string | null;
  releaseDate: string | null;
  packagesCount: number | null;
  totalWeight: string;
  containers: ContainerType[];
}

export interface ShipmentsReport {
  items: ReportShipment[];
  summary: { count: number; containers: Partial<Record<ContainerType, number>>; packages: number; weight: string };
}

/** Every shipment the filters match (not one page), for the printed and Excel report. */
export const useShipmentsReport = (q: Pick<ShipmentsQuery, 'search' | 'kind' | 'stage' | 'declarantId'>) =>
  useQuery({
    queryKey: [...shipmentKeys.all, 'report', q],
    queryFn: () => api.get<ShipmentsReport>('/shipments/report', shipmentFilters(q)),
  });

export const useShipment = (id: number) =>
  useQuery({ queryKey: shipmentKeys.one(id), queryFn: () => api.get<Shipment>(`/shipments/${id}`) });

// pickers for the registration form; short-lived cache (they change with the admin screens)
/** With a direction, an operation employee gets only their clients for it. */
export const useClientOptions = (direction?: 'IMPORT' | 'EXPORT', enabled = true) =>
  useQuery({
    queryKey: ['clients', 'options', direction ?? 'all'],
    queryFn: () => api.get<Named[]>('/clients/options', { direction }),
    staleTime: 5 * 60_000,
    enabled,
  });

export type AcidMatch =
  | { taxNumber: string; found: false }
  | { taxNumber: string; found: true; factoryId: number; factoryName: string; clientId: number; clientName: string; allowed: boolean };
/** The factory and client of an ACID (its first nine digits: the importer's tax number). */
export const useAcidMatch = (acid: string | null, direction: 'IMPORT' | 'EXPORT') =>
  useQuery({
    queryKey: ['clients', 'by-acid', acid, direction],
    queryFn: () => api.get<AcidMatch>('/clients/by-acid', { acid: acid!, direction }),
    enabled: !!acid,
    staleTime: 60_000,
  });

export const useFactories = (clientId: number | undefined) =>
  useQuery({
    queryKey: ['clients', 'factory-options', clientId],
    queryFn: () => api.get<(Named & { taxNumber: string })[]>(`/clients/${clientId}/factories/options`),
    enabled: !!clientId,
    staleTime: 5 * 60_000,
  });

export interface ClearerOption {
  id: number;
  fullName: string;
  /** جهة التخليص */
  portIds: number[];
  freeZoneIds: number[];
  /** a permit-copy clearer: picked on the permit copies, not as a shipment's clearer */
  permitCopiesOnly?: boolean;
}

export const useClearerOptions = () =>
  useQuery({ queryKey: ['clearers', 'options'], queryFn: () => api.get<ClearerOption[]>('/clearers/options'), staleTime: 5 * 60_000 });

const path = (id: number, rest = '') => `/shipments/${id}${rest}`;

/** Optional numbers an edit may clear (null). */
type Clearable = 'hblNumber' | 'voyageNo' | 'bookingNo';

export const shipmentsApi = {
  create: (input: ShipmentInput) => api.post<Shipment>('/shipments', input),
  updateBasic: (
    id: number,
    input: Partial<Omit<ShipmentInput, Clearable>> & { version: number } & Partial<Record<Clearable, string | null>>,
  ) =>
    api.patch<Shipment>(path(id, '/basic'), input),
  updateNotes: (id: number, input: { version: number; notes: string | null }) => api.patch<Shipment>(path(id, '/notes'), input),
  updateOperation: (id: number, input: { version: number; vesselName?: string | null; eta?: string | null; transportSupplierId?: number | null; trackingCarrierId?: number | null }) =>
    api.patch<Shipment>(path(id, '/operation'), input),
  reassign: (id: number, input: { version: number; operationEmployeeId: number }) =>
    api.patch<Shipment>(path(id, '/operation-employee'), input),
  updateCustoms: (id: number, input: Record<string, unknown> & { version: number }) =>
    api.patch<Shipment>(path(id, '/customs'), input),
  addInspection: (id: number, input: Omit<InspectionItem, 'id'> & { version: number }) =>
    api.post<Shipment>(path(id, '/inspections'), input),
  updateInspection: (id: number, itemId: string, input: Partial<Omit<InspectionItem, 'id' | 'authorityId'>> & { version: number }) =>
    api.patch<Shipment>(path(id, `/inspections/${itemId}`), input),
  removeInspection: (id: number, itemId: string, version: number) =>
    api.delete<Shipment>(path(id, `/inspections/${itemId}`), { version }),
  /** An export's packages, containers (sea) or weight and MAWB (air), before its delivery. */
  updateDelivery: (
    id: number,
    input: { version: number; packagesCount?: number; totalWeight?: number; mblNumber?: string; containers?: { containerNo?: string; type: string; weight?: number }[]; confirmContainers?: boolean },
  ) => api.patch<Shipment>(path(id, '/delivery'), input),
  moveStage: (id: number, input: { version: number; to: string; occurredAt?: string; reason?: string; override?: boolean }) =>
    api.post<Shipment>(path(id, '/stage'), input),
  /** By its fixed type, or «أخرى» with a name and a section. */
  uploadDocument: (
    id: number,
    as: { typeId: number } | { name: string; section: DocumentSection },
    file: File,
    onProgress: (sent: number) => void = () => undefined,
  ) => {
    const form = new FormData();
    if ('typeId' in as) form.append('typeId', String(as.typeId));
    else {
      form.append('name', as.name);
      form.append('section', as.section);
    }
    form.append('file', file);
    return uploadWithProgress<ShipmentDocument>(path(id, '/documents'), form, onProgress);
  },
  moveDocument: (id: number, documentId: number, section: DocumentSection) =>
    api.patch<ShipmentDocument>(path(id, `/documents/${documentId}`), { section }),
  removeDocument: (id: number, documentId: number) => api.delete(path(id, `/documents/${documentId}`)),
};
