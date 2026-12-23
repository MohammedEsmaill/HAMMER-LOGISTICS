import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

export type InboxKind = 'SHIPMENT_NEW' | 'SHIPMENT_ETA' | 'SHIPMENT_STUCK' | 'SHIPMENT_ETA_PASSED' | 'DOCUMENT_EXPIRY' | 'CUSTODY_OPEN' | 'FREE_DAYS_ENDING' | 'DEPOSIT_AWAITING' | 'DOCUMENTS_MISSING' | 'INVOICE_SUPPLEMENT' | 'INVOICE_ADJUSTMENT' | 'TRIP_DATES_MISSING' | 'EINVOICE_PENDING' | 'RECEIPT_PENDING' | 'ACTIVITY' | 'BACKUP_FAILED' | 'CUSTODY_REQUEST' | 'CARD_LOW_BALANCE' | 'CARD_CHECK' | 'NAFEZA';

export interface Inbox {
  unread: number;
  /** «حركة النظام»: the CEO's and financial relations' (no pop-up) */
  unreadActivity: number;
  activity: boolean;
  items: { id: number; kind: InboxKind; title: string; body: string; link: string; readAt: string | null; createdAt: string }[];
  waiting: { type: string; label: string; status: string; count: number }[];
}

export const INBOX_KEY = ['inbox'] as const;

/** The user's alerts and what waits for their approval step, checked every 30 seconds. */
export const useInbox = () =>
  useQuery({ queryKey: INBOX_KEY, queryFn: () => api.get<Inbox>('/inbox'), refetchInterval: 30_000 });

export type InboxTab = 'alerts' | 'activity';
export type ReadFilter = '' | 'unread' | 'read';

/** One tab of the open bell, with its read filter. */
export const useInboxList = (tab: InboxTab, read: ReadFilter, enabled: boolean) =>
  useQuery({
    queryKey: [...INBOX_KEY, 'list', tab, read],
    queryFn: () => api.get<Inbox>('/inbox', { tab, read: read || undefined }),
    enabled,
  });

/** How many documents wait for this user's approval step (the bell and the sidebar share it). */
export function useWaitingCount() {
  const { data } = useInbox();
  return data?.waiting.reduce((n, w) => n + w.count, 0) ?? 0;
}
