import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, PageHeader } from '@/components/ui/misc';
import { formatDate } from '@/lib/format';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { financeKeys, money } from './api';
import { custodyRequestsApi, REQUEST_TONE, useMyCustodyRequests, type CustodyRequest, type CustodyRequestStatus } from './custody-requests-api';

type Row = CustodyRequest & { canCancel: boolean };

const TABS: { key: 'open' | CustodyRequestStatus | 'all'; label: string }[] = [
  { key: 'open', label: 'لم تُصرف بعد' },
  { key: 'PAID', label: 'صُرفت' },
  { key: 'REJECTED', label: 'مرفوضة' },
  { key: 'all', label: 'الكل' },
];

/**
 * «طلبات العهد» of the operation employee: every request they asked from a shipment, where it
 * stands (with the auditor, with the treasury, paid, refused and why), and a waiting one
 * taken back. A new request is asked from the shipment itself.
 */
export default function MyCustodyRequestsPage() {
  const navigate = useNavigate();
  const { data = [], isLoading, error } = useMyCustodyRequests();
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('open');
  const [cancelling, setCancelling] = useState<Row | null>(null);
  const qc = useQueryClient();
  const cancel = async () => {
    await custodyRequestsApi.cancel(cancelling!.id, cancelling!.version);
    toast.success('تم سحب الطلب');
    setCancelling(null);
    await Promise.all([qc.invalidateQueries({ queryKey: financeKeys.all }), qc.invalidateQueries({ queryKey: ['nav-counts'] })]);
  };
  const count = (k: (typeof TABS)[number]['key']) =>
    data.filter((r) => (k === 'all' ? true : k === 'open' ? r.status === 'PENDING' || r.status === 'APPROVED' : r.status === k)).length;
  const rows = useMemo(
    () => data.filter((r) => (tab === 'all' ? true : tab === 'open' ? r.status === 'PENDING' || r.status === 'APPROVED' : r.status === tab)),
    [data, tab],
  );

  const columns: Column<Row>[] = [
    { header: 'التاريخ', cell: (r) => formatDate(r.createdAt) },
    {
      header: 'الشحنة',
      className: 'cell-start',
      cell: (r) => (
        <div>
          <b dir="ltr">{r.shipment.fileNo}</b>
          <div className="text-xs text-muted">{r.shipment.client.name}</div>
        </div>
      ),
    },
    { header: 'المستخلص', cell: (r) => r.clearer.fullName },
    {
      header: 'المبلغ',
      cell: (r) => (
        <div dir="ltr">
          {money(r.amount, 'EGP')}
          {r.approvedAmount && r.approvedAmount !== r.amount && <div className="text-xs text-muted">المعتمد {money(r.approvedAmount, 'EGP')}</div>}
        </div>
      ),
    },
    { header: 'السبب', className: 'cell-start', cell: (r) => r.reason },
    {
      header: 'الحالة',
      cell: (r) => (
        <div className="space-y-1">
          <Badge tone={REQUEST_TONE[r.status]}>{r.statusLabel}</Badge>
          {r.rejectionReason && <div className="text-xs text-danger">{r.rejectionReason}</div>}
          {r.custody && <div className="text-xs text-muted" dir="ltr">{r.custody.custodyNo}</div>}
        </div>
      ),
    },
    {
      header: '',
      cell: (r) =>
        r.canCancel ? (
          <Button
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              setCancelling(r);
            }}
          >
            سحب الطلب
          </Button>
        ) : null,
    },
  ];

  return (
    <div>
      <PageHeader title="طلبات العهد" />
      <p className="-mt-3 mb-4 text-sm text-muted">يُطلب طلب العهدة من صفحة الشحنة (تاب العهد). هنا تتابع كل طلباتك وحالتها.</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl border px-3 py-1.5 text-sm ${tab === t.key ? 'border-gold/50 bg-gold/15 font-semibold text-gold' : 'border-line text-muted'}`}
          >
            {t.label} <span className="text-xs">({count(t.key)})</span>
          </button>
        ))}
      </div>
      {error ? (
        <ErrorBox error={error} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          loading={isLoading}
          empty="لا توجد طلبات"
          onRowClick={(r) => navigate(`/shipments/${r.shipment.id}`)}
        />
      )}
      <ConfirmDialog
        open={!!cancelling}
        title="سحب طلب العهدة"
        message={cancelling ? `سحب طلب ${money(cancelling.amount, 'EGP')} على ${cancelling.shipment.fileNo}؟` : ''}
        confirmLabel="سحب الطلب"
        onConfirm={cancel}
        onClose={() => setCancelling(null)}
      />
    </div>
  );
}
