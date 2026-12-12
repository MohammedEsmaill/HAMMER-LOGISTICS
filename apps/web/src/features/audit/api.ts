import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';

export interface AuditRow {
  id: number;
  action: string;
  entity: string;
  entityId: string;
  ref: string | null;
  ip: string | null;
  createdAt: string;
  user: { id: number; email: string; name: string | null } | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface AuditQuery {
  tab: 'operations' | 'logins';
  userId?: number;
  action?: string;
  section?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  /** Rows per page (the user's choice). */
  pageSize?: number;
}

export const useAudit = (q: AuditQuery) =>
  useQuery({
    queryKey: ['audit', q],
    queryFn: () => api.get<Page<AuditRow>>('/audit', { pageSize: 50, ...q }),
    placeholderData: keepPreviousData,
  });

export const fetchAuditAll = (q: AuditQuery) => api.get<Page<AuditRow>>('/audit', { ...q, page: 1, pageSize: 5000 });

export const useAuditUsers = () =>
  useQuery({
    queryKey: ['audit', 'users'],
    queryFn: () => api.get<{ id: number; email: string; employee: { fullName: string } | null }[]>('/audit/users'),
    staleTime: 5 * 60_000,
  });

export const useShipmentHistory = (id: number) =>
  useQuery({ queryKey: ['audit', 'shipment', id], queryFn: () => api.get<AuditRow[]>(`/audit/shipments/${id}`) });

/** What a «سجل التعديلات» opens on: a page's record, or a financial operation's type. */
export type HistoryKind =
  | 'SHIPMENT'
  | 'SHIPMENT_ACCOUNT'
  | 'JOURNAL_DAY'
  | 'CLIENT'
  | 'FACTORY'
  | 'CLEARER'
  | 'EMPLOYEE'
  | 'USER'
  | 'TRANSFER'
  | 'OTHER'
  | 'SALARY'
  | 'ADVANCE'
  | 'EXPENSE'
  | 'CUSTODY'
  | 'FEE_ADJUSTMENT'
  | 'FEE_PAYMENT'
  | 'INVOICE'
  | 'COLLECTION'
  | 'PARTY'
  | 'SETTLEMENT'
  | 'CARD'
  | 'PERMIT_COPY'
  | 'TRANSPORT_CLAIM'
  | 'TRANSPORT'
  | 'ASSET';

export const useRecordHistory = (kind: HistoryKind, id: number | string, enabled: boolean) =>
  useQuery({ queryKey: ['audit', 'history', kind, String(id)], queryFn: () => api.get<AuditRow[]>(`/audit/history/${kind}/${id}`), enabled });

/** A financial operation's name, for the history's title. */
export const HISTORY_TITLES: Record<HistoryKind, string> = {
  SHIPMENT: 'الشحنة',
  SHIPMENT_ACCOUNT: 'حساب الشحنة',
  JOURNAL_DAY: 'اليومية',
  CLIENT: 'العميل',
  FACTORY: 'المصنع',
  CLEARER: 'المستخلص',
  EMPLOYEE: 'الموظف',
  USER: 'المستخدم',
  TRANSFER: 'التحويل',
  OTHER: 'المعاملة',
  SALARY: 'المرتب',
  ADVANCE: 'السلفة',
  EXPENSE: 'المصروف',
  CUSTODY: 'العهدة',
  FEE_ADJUSTMENT: 'تسوية الأتعاب',
  FEE_PAYMENT: 'صرف الأتعاب',
  INVOICE: 'الفاتورة',
  COLLECTION: 'التحصيل',
  PARTY: 'حركة الحساب الداخلي',
  SETTLEMENT: 'تصفية الشحنة',
  CARD: 'إيصال الفيزا',
  PERMIT_COPY: 'نسخة السماح',
  TRANSPORT_CLAIM: 'فاتورة مورد النقل',
  TRANSPORT: 'الصرف لمورد النقل',
  ASSET: 'حركة الأصل',
};
