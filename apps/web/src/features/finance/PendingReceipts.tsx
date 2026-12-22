import { ChargesBreakdown } from './BankChargesAmount';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField } from '@/components/ui/TextField';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/misc';
import { ApiError } from '@/lib/api-error';
import { formatDate } from '@/lib/format';
import { financeKeys, money } from './api';
import { HistoryButton } from '../audit/HistoryButton';
import { useReceiptElsewhere } from './receipt-elsewhere';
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
  // «استلمت الإيصال»: asks for the receipt's number (the one recorded, if any, to check)
  const [taking, setTaking] = useState<PendingReceipt | null>(null);
  const [number, setNumber] = useState('');
  const open = (r: PendingReceipt) => {
    setNumber(r.receiptNo ?? '');
    setTaking(r);
  };
  const elsewhere = useReceiptElsewhere();
  const receive = async () => {
    const r = taking!;
    const no = number.trim();
    if (!/^[A-Za-z0-9/-]{1,30}$/.test(no)) throw new ApiError(400, ['اكتب رقم الإيصال أو الفاتورة (حروف وأرقام)']);
    await elsewhere.guard((confirmed) => receiptsApi.received(r.kind, r.id, no, confirmed));
    toast.success(`استُلم الإيصال ${no.toUpperCase()}`);
    await Promise.all([queryClient.invalidateQueries({ queryKey: pendingReceiptsKey }), queryClient.invalidateQueries({ queryKey: financeKeys.all })]);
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
    {
      header: 'المبلغ',
      cell: (r) => (
        <div>
          <span dir="ltr">{money(r.amount, r.currency)}</span>
          <ChargesBreakdown amount={r.chargesOnClient ? Number(r.amount) - Number(r.bankCharges) : r.amount} charges={r.bankCharges} onClient={r.chargesOnClient} currency={r.currency} />
        </div>
      ),
    },
    {
      header: 'رقم الإيصال',
      cell: (r) => (r.receiptNo ? <span dir="ltr">{r.receiptNo}</span> : <span className="text-xs text-muted">يُكتب عند الاستلام</span>),
    },
    {
      header: 'التاريخ',
      // its day (short date); two days and more still in amber, how long on hover
      cell: (r) => (
        <span title={since(r.since)} className={`whitespace-nowrap ${Date.now() - new Date(r.since).getTime() >= 2 * DAY_MS ? 'font-semibold text-warning' : ''}`}>
          <bdi>{formatDate(r.since)}</bdi>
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
            <Button variant="ghost" className="h-9 px-3 text-sm" onClick={() => open(r)}>
              استلمت الإيصال
            </Button>
          )}
          <HistoryButton kind={r.doc.kind} id={r.doc.id} title={`${r.what}${r.ref ? ` ${r.ref}` : ''}`} />
        </span>,
    },
  ];
  return (
    <>
      <DataTable
        columns={columns}
        rows={data}
        rowKey={(r) => `${r.kind}-${r.id}`}
        loading={isLoading}
        error={error}
        empty="كل الإيصالات الأصلية مستلمة"
        minWidth={1000}
      />
      <ConfirmDialog
        open={!!taking}
        title="استلام الإيصال الأصلي"
        danger={false}
        confirmLabel="تأكيد الاستلام"
        onConfirm={receive}
        onClose={() => setTaking(null)}
        message={
          taking && (
            <div className="space-y-3">
              <p>
                {taking.what}
                {taking.shipment && (
                  <>
                    {' · '}
                    <span dir="ltr">{taking.shipment.fileNo}</span>
                  </>
                )}
                {' · '}
                <span dir="ltr">{money(taking.amount, taking.currency)}</span>
              </p>
              <TextField
                label="رقم الإيصال أو الفاتورة"
                dir="ltr"
                autoFocus
                maxLength={30}
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                hint={taking.receiptNo ? 'الرقم المسجَّل؛ عدّله إن اختلف عن الأصل' : 'إجباري لتأكيد الاستلام'}
              />
            </div>
          )
        }
      />
      {elsewhere.dialog}
    </>
  );
}
