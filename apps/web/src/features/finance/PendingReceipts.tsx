import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/misc';
import { formatDate } from '@/lib/format';
import { toastError } from '@/lib/mutations';
import { financeKeys, money } from './api';
import { HistoryButton } from '../audit/HistoryButton';
import { pendingReceiptsKey, receiptsApi, usePendingReceipts, type PendingReceipt } from './receipts-api';

const DAY_MS = 86_400_000;

/** How long the receipt has been awaited, in words. */
function since(iso: string) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS));
  if (days === 0) return 'اليوم';
  if (days === 1) return 'يوم';
  if (days === 2) return 'يومان';
  return days <= 10 ? `${days} أيام` : `${days} يومًا`;
}

/**
 * The original receipts not received yet (paid before they came): the managers see
 * everyone's, the rest their own; whoever recorded one, the accounts manager and the
 * CEO mark it received.
 */
export function PendingReceiptsTable({ filter }: { filter?: (r: PendingReceipt) => boolean } = {}) {
  const { data: all, isLoading, error } = usePendingReceipts();
  const data = filter ? all?.filter(filter) : all;
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const receive = async (r: PendingReceipt) => {
    const key = `${r.kind}-${r.id}`;
    setBusy(key);
    try {
      await receiptsApi.received(r.kind, r.id);
      toast.success(`استُلم الإيصال ${r.receiptNo}`);
      await Promise.all([queryClient.invalidateQueries({ queryKey: pendingReceiptsKey }), queryClient.invalidateQueries({ queryKey: financeKeys.all })]);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };
  const columns: Column<PendingReceipt>[] = [
    {
      header: 'العملية',
      cell: (r) => (
        <div>
          <div className="font-medium">{r.what}</div>
          {r.ref && (
            <div className="text-xs text-muted" dir="ltr">
              {r.ref}
            </div>
          )}
        </div>
      ),
    },
    { header: 'الشحنة', cell: (r) => (r.shipment ? <span dir="ltr">{r.shipment.fileNo}</span> : '—') },
    { header: 'الطرف', cell: (r) => r.party ?? '—' },
    { header: 'المبلغ', cell: (r) => <span dir="ltr">{money(r.amount, r.currency)}</span> },
    { header: 'رقم الإيصال', cell: (r) => <span dir="ltr">{r.receiptNo}</span> },
    {
      header: 'منذ',
      cell: (r) => (
        <span title={formatDate(r.since)} className={Date.now() - new Date(r.since).getTime() >= 2 * DAY_MS ? 'font-semibold text-warning' : ''}>
          {since(r.since)}
        </span>
      ),
    },
    { header: 'سجّلها', cell: (r) => r.recordedBy.name },
    { header: 'الإيصال', cell: () => <Badge tone="warning">بانتظار الإيصال</Badge> },
    {
      header: '',
      cell: (r) =>
        <span className="inline-flex items-center gap-1">
          {r.canReceive && (
            <Button variant="ghost" className="h-9 px-3 text-sm" loading={busy === `${r.kind}-${r.id}`} onClick={() => void receive(r)}>
              استلمت الإيصال
            </Button>
          )}
          <HistoryButton kind={r.doc.kind} id={r.doc.id} title={`${r.what}${r.ref ? ` ${r.ref}` : ''}`} />
        </span>,
    },
  ];
  return (
    <DataTable
      columns={columns}
      rows={data}
      rowKey={(r) => `${r.kind}-${r.id}`}
      loading={isLoading}
      error={error}
      empty="كل الإيصالات الأصلية مستلمة"
      minWidth={1000}
    />
  );
}
