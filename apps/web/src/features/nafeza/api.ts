import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

export type NafezaList = 'CONTRACT_TERM' | 'AGREEMENT' | 'HOLD_TYPE' | 'ATTACHMENT' | 'EXAM_CHECK' | 'DOC_CHECK' | 'CERT_DOC';

export interface NafezaItem {
  id: number;
  list: NafezaList;
  name: string;
  isDefault: boolean;
  sortOrder: number;
  isActive: boolean;
}

export const NAFEZA_LISTS: Record<NafezaList, { label: string; hint: string; defaultLabel?: string }> = {
  CONTRACT_TERM: { label: 'أنواع التعاقد', hint: 'CIF، CFR، FOB، EX-W …', defaultLabel: 'يُطلب إيصال النولون' },
  AGREEMENT: { label: 'اتفاقيات الإعفاء', hint: 'الاتفاقية المتطبقة على الشحنة' },
  HOLD_TYPE: { label: 'عوائق النافذة', hint: 'ما يوقف العمل على الشحنة' },
  ATTACHMENT: { label: 'مرفقات نافذة', hint: 'مرفقات الشحنة على موقع نافذة', defaultLabel: 'على كل شحنة جديدة' },
  // the old checks' lists (stopped): kept only to name their items
  EXAM_CHECK: { label: 'الكشف والعينة (قديمة)', hint: '' },
  DOC_CHECK: { label: 'مستندات النافذة (قديمة)', hint: '' },
  CERT_DOC: { label: 'مستندات تشغيل الشهادة', hint: 'تُختار لكل شحنة، وأمام كل مستند: استُلم / تم الرفع' },
};

export const nafezaKeys = {
  lists: ['nafeza', 'lists'] as const,
  tab: (id: number) => ['nafeza', 'tab', id] as const,
  board: (q: object) => ['nafeza', 'board', q] as const,
  acids: (q: object) => ['nafeza', 'acids', q] as const,
  all: ['nafeza'] as const,
};

export const useNafezaLists = () =>
  useQuery({ queryKey: nafezaKeys.lists, queryFn: () => api.get<NafezaItem[]>('/nafeza/lists'), staleTime: 60_000 });

/** One list's items, active only unless asked. */
export const itemsOf = (items: NafezaItem[] | undefined, list: NafezaList, all = false) =>
  (items ?? []).filter((i) => i.list === list && (all || i.isActive));

export type NafezaStatus =
  | 'NO_ATTACHMENTS'
  | 'BAD_ATTACHMENTS'
  | 'AWAITING_DO'
  | 'AWAITING_CERTIFICATE'
  | 'SUBMITTED'
  | 'EXAMINATION'
  | 'VALUATION'
  | 'APPROVAL_PENDING'
  | 'APPROVED';
export type NafezaStep = 'REGISTERED' | 'ACID' | 'ATTACHMENTS' | 'DO' | 'WORKING' | 'APPROVED';

export const STATUS_LABELS: Record<NafezaStatus, string> = {
  NO_ATTACHMENTS: 'تم إصدار ACID — بدون مرفقات',
  BAD_ATTACHMENTS: 'انتظار رفع المرفقات الصحيحة',
  AWAITING_DO: 'انتظار سحب الإذن',
  AWAITING_CERTIFICATE: 'انتظار تقديم الشهادة',
  SUBMITTED: 'تم تقديم الشهادة',
  EXAMINATION: 'جاري الكشف',
  VALUATION: 'جاري إنهاء التثمين',
  APPROVAL_PENDING: 'جاري الاعتماد',
  APPROVED: 'معتمدة',
};

export interface Stamp {
  at: string;
  by: number;
  byName: string;
}

export interface NafezaTab {
  id: number;
  state: {
    status: NafezaStatus;
    label: string;
    step: NafezaStep;
    problem: boolean;
    since: string;
    days: number;
    attachments: 'NONE' | 'BAD' | 'OK';
    approved: boolean;
    detail: { key: string; label: string; state: 'DONE' | 'NOW' | 'TODO' | 'NONE'; date: string | null }[];
  };
  contractTermId: number | null;
  contractTerm: { id: number; name: string; isDefault: boolean } | null;
  freightAsked: boolean;
  declaredValue: string | null;
  acceptedValue: string | null;
  agreementApplies: boolean;
  agreementId: number | null;
  agreement: { id: number; name: string } | null;
  originCertificate: string | null;
  attachments: (Stamp & { itemId: number; state: 'MISSING' | 'OK' | 'PROBLEM'; reason?: string | null; name: string })[];
  docs: { itemId: number; name: string; received: Stamp | null; uploaded: Stamp | null }[];
  manifest: Stamp | null;
  freight: Stamp | null;
  bank: (Stamp & { bankName: string; ref: string | null; date: string | null }) | null;
  updatedAt: string | null;
  updatedByName: string | null;
  holds: {
    id: number;
    type: { id: number; name: string };
    note: string | null;
    expectedOn: string | null;
    openedAt: string;
    openedBy: string | null;
    resolvedAt: string | null;
    resolvedBy: string | null;
    overdue: boolean;
  }[];
  followUps: { id: number; text: string; at: string; by: string | null }[];
}

export const useNafezaTab = (id: number, enabled = true) =>
  useQuery({ queryKey: nafezaKeys.tab(id), queryFn: () => api.get<NafezaTab>(`/nafeza/shipments/${id}`), enabled });

const base = (id: number) => `/nafeza/shipments/${id}`;
export const nafezaApi = {
  setAttachment: (id: number, body: { itemId: number; state: string; reason?: string }) => api.put<NafezaTab>(`${base(id)}/attachments`, body),
  allOk: (id: number) => api.post<NafezaTab>(`${base(id)}/attachments/all-ok`),
  removeAttachment: (id: number, itemId: number) => api.delete<NafezaTab>(`${base(id)}/attachments/${itemId}`),
  setDoc: (id: number, body: { itemId: number; received?: boolean; uploaded?: boolean }) => api.put<NafezaTab>(`${base(id)}/docs`, body),
  removeDoc: (id: number, itemId: number) => api.delete<NafezaTab>(`${base(id)}/docs/${itemId}`),
  setFlag: (id: number, flag: 'MANIFEST' | 'FREIGHT', on: boolean) => api.put<NafezaTab>(`${base(id)}/flags`, { flag, on }),
  setBank: (id: number, body: { on: boolean; bankName?: string; ref?: string; date?: string }) => api.put<NafezaTab>(`${base(id)}/bank`, body),
  update: (id: number, body: Record<string, unknown>) => api.patch<NafezaTab>(base(id), body),
  openHold: (id: number, body: { typeId: number; note?: string; expectedOn?: string }) => api.post<NafezaTab>(`${base(id)}/holds`, body),
  resolveHold: (id: number, holdId: number) => api.post<NafezaTab>(`${base(id)}/holds/${holdId}/resolve`),
  followUp: (id: number, text: string) => api.post<NafezaTab>(`${base(id)}/follow-ups`, { text }),
  createItem: (body: { list: NafezaList; name: string; isDefault?: boolean }) => api.post<NafezaItem>('/nafeza/lists', body),
  updateItem: (id: number, body: Partial<Pick<NafezaItem, 'name' | 'isDefault' | 'isActive'>>) => api.patch<NafezaItem>(`/nafeza/lists/${id}`, body),
  removeItem: (id: number) => api.delete(`/nafeza/lists/${id}`),
};

export interface BoardRow {
  id: number;
  fileNo: string;
  client: { id: number; name: string };
  factory: { id: number; name: string };
  port: { id: number; name: string } | null;
  yard: { id: number; name: string } | null;
  contractTerm: { id: number; name: string } | null;
  agreement: { id: number; name: string } | null;
  referenceNumber: string | null;
  certificateNo: string | null;
  /** the certificate's day (46), for sorting */
  certificateDate: string | null;
  /** the shipment's stage, named, and its place in the flow (for sorting) */
  stage: string;
  stageIndex: number;
  bl: string | null;
  supplier: string;
  commodity: string;
  packagesCount: number | null;
  createdAt: string;
  status: NafezaStatus;
  label: string;
  step: NafezaStep;
  problem: boolean;
  days: number;
  holds: { id: number; typeId: number; name: string; note: string | null; days: number; overdue: boolean }[];
  missing: { key: string; name: string; problem: boolean }[];
  updatedAt: string | null;
  updatedBy: number | null;
  updatedByName: string | null;
  late: boolean;
}

export interface Board {
  rows: BoardRow[];
  counts: { all: number; ATTACHMENTS: number; DO: number; WORKING: number; APPROVED: number; late: number };
}

/** A filter object as query text: lists joined with commas, empty ones left out. */
export const toQuery = (q: object) =>
  Object.fromEntries(
    Object.entries(q)
      .map(([k, v]) => [k, Array.isArray(v) ? v.join(',') : v === true ? '1' : v])
      .filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== false),
  ) as Record<string, string>;

export const useBoard = (q: object) =>
  useQuery({ queryKey: nafezaKeys.board(q), queryFn: () => api.get<Board>('/nafeza/board', toQuery(q)), placeholderData: keepPreviousData });

export type AcidStatus = 'ISSUED' | 'NEAR' | 'EXTEND';
export const ACID_STATUS: Record<AcidStatus, { label: string; tone: 'success' | 'warning' | 'danger' }> = {
  ISSUED: { label: 'تم إصدار ACID', tone: 'success' },
  NEAR: { label: 'تقرب من 6 شهور', tone: 'warning' },
  EXTEND: { label: 'مد فترة', tone: 'danger' },
};
export const REGIMES = { FINAL: 'قطعي', TEMPORARY: 'سماح مؤقت' } as const;

export interface Acid {
  id: number;
  acidNo: string;
  client: { id: number; name: string };
  factory: { id: number; name: string };
  shipper: string;
  dischargePort: { id: number; name: string } | null;
  issuedOn: string;
  regime: keyof typeof REGIMES;
  notes: string | null;
  extendedOn: string | null;
  extendedBy: string | null;
  createdBy: string | null;
  status: AcidStatus;
  due: string;
  daysLeft: number;
}

export const useAcids = (q: object) =>
  useQuery({
    queryKey: nafezaKeys.acids(q),
    queryFn: () => api.get<{ items: Acid[]; counts: Record<'all' | AcidStatus, number> }>('/nafeza/acids', toQuery(q)),
    placeholderData: keepPreviousData,
  });

export interface AcidInput {
  acidNo: string;
  clientId: number;
  factoryId: number;
  shipper: string;
  dischargePortId: number | null;
  issuedOn: string;
  regime: keyof typeof REGIMES;
  notes: string | null;
}
export const acidsApi = {
  create: (body: AcidInput) => api.post<Acid>('/nafeza/acids', body),
  update: (id: number, body: Partial<AcidInput>) => api.patch<Acid>(`/nafeza/acids/${id}`, body),
  extend: (id: number, on?: string) => api.post(`/nafeza/acids/${id}/extend`, on ? { on } : {}),
  remove: (id: number) => api.delete(`/nafeza/acids/${id}`),
};
