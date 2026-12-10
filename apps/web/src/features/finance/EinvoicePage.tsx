import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, RefreshCw, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, PageHeader } from '@/components/ui/misc';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { useAction } from '@/lib/mutations';
import { money } from './api';

type EtaStatus = 'SUBMITTED' | 'VALID' | 'INVALID' | 'REJECTED' | 'CANCELLED';

interface Row {
  id: number;
  type: 'CLEARANCE' | 'TRUCKING';
  invoiceNo: string;
  invoiceDate: string;
  total: string;
  shipment: { id: number; fileNo: string };
  client: string;
  factory: string;
  issuer: string | null;
  etaStatus: EtaStatus | null;
  etaSubmittedAt: string | null;
  etaError: string | null;
  url: string | null;
  problems: string[];
  ready: boolean;
  unavailable: string | null;
}
interface Overview {
  env: 'preprod' | 'prod';
  version: '1.0' | '0.9';
  counts: { notSent: number; ready: number; submitted: number; refused: number; valid: number };
  invoices: Row[];
}
interface SendResult {
  id: number;
  invoiceNo: string;
  ok: boolean;
  message?: string;
}

const KEY = ['einvoice'];
const STATUS: Record<EtaStatus, { label: string; tone: 'gold' | 'success' | 'danger' | 'muted' | 'warning' }> = {
  SUBMITTED: { label: 'مُرسَلة · بانتظار الفحص', tone: 'warning' },
  VALID: { label: 'صحيحة', tone: 'success' },
  INVALID: { label: 'غير صحيحة', tone: 'danger' },
  REJECTED: { label: 'مرفوضة', tone: 'danger' },
  CANCELLED: { label: 'ملغاة', tone: 'muted' },
};
type Filter = 'todo' | 'submitted' | 'refused' | 'valid' | 'all';
const FILTERS: { key: Filter; label: string; of: (r: Row) => boolean }[] = [
  { key: 'todo', label: 'لم تُرسَل', of: (r) => !r.etaStatus },
  { key: 'submitted', label: 'بانتظار الفحص', of: (r) => r.etaStatus === 'SUBMITTED' },
  { key: 'refused', label: 'مرفوضة', of: (r) => r.etaStatus === 'REJECTED' || r.etaStatus === 'INVALID' },
  { key: 'valid', label: 'صحيحة', of: (r) => r.etaStatus === 'VALID' },
  { key: 'all', label: 'الكل', of: () => true },
];

/** The approved CLEARANCE and TRUCKING invoices on the tax portal: send them, follow their state. */
export default function EinvoicePage() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: KEY, queryFn: () => api.get<Overview>('/finance/einvoice') });
  const [filter, setFilter] = useState<Filter>('todo');
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [results, setResults] = useState<SendResult[]>([]);
  const rows = useMemo(() => (data?.invoices ?? []).filter(FILTERS.find((f) => f.key === filter)!.of), [data, filter]);
  const ready = rows.filter((r) => r.ready);

  const send = useAction((ids: number[]) => api.post<SendResult[]>('/finance/einvoice/submit', { invoiceIds: ids }), {
    success: 'تم الإرسال إلى منظومة الضرائب',
  });
  const refresh = useAction(() => api.post<{ checked: number; changed: number }>('/finance/einvoice/refresh', {}), {
    success: 'تم تحديث حالة الفواتير',
  });
  const after = () => {
    setPicked(new Set());
    void queryClient.invalidateQueries({ queryKey: KEY });
  };
  const toggle = (id: number) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const columns: Column<Row>[] = [
    {
      header: '',
      className: 'w-0',
      cell: (r) =>
        r.ready ? (
          <input type="checkbox" aria-label={`تحديد ${r.invoiceNo}`} className="size-4 accent-[var(--gold)]" checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
        ) : null,
    },
    {
      header: 'الفاتورة',
      cell: (r) => (
        <span dir="ltr" className="font-semibold whitespace-nowrap">
          {r.type} {r.invoiceNo}
        </span>
      ),
    },
    { header: 'التاريخ', className: 'whitespace-nowrap', cell: (r) => formatDate(r.invoiceDate) },
    {
      header: 'الشحنة',
      cell: (r) => (
        <Link to={`/shipment-accounts/${r.shipment.id}`} className="whitespace-nowrap text-gold hover:underline" dir="ltr">
          {r.shipment.fileNo}
        </Link>
      ),
    },
    { header: 'المصنع', cell: (r) => r.factory },
    { header: 'تُصدَر باسم', cell: (r) => <span dir="ltr">{r.issuer ?? '—'}</span> },
    { header: 'الإجمالي', className: 'whitespace-nowrap', cell: (r) => <span dir="ltr">{money(r.total, 'EGP')}</span> },
    {
      header: 'الحالة',
      cell: (r) => (
        <div className="space-y-1">
          {r.etaStatus ? <Badge tone={STATUS[r.etaStatus].tone}>{STATUS[r.etaStatus].label}</Badge> : <Badge>لم تُرسَل</Badge>}
          {r.etaError && <p className="max-w-md text-xs text-danger">{r.etaError}</p>}
          {!r.etaStatus && r.problems.length > 0 && <p className="max-w-md text-xs text-warning">{r.problems.join('، ')}</p>}
          {r.unavailable && !r.etaStatus && !r.problems.length && <p className="max-w-md text-xs text-muted">{r.unavailable}</p>}
          {r.url && (
            <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-gold hover:underline">
              عرضها على المنظومة <ExternalLink className="size-3" />
            </a>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="الفاتورة الإلكترونية"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" loading={refresh.isPending} onClick={() => refresh.mutateAsync(undefined).then(after, () => undefined)}>
              <RefreshCw className="size-4" /> تحديث الحالة
            </Button>
            <Button
              disabled={!picked.size}
              loading={send.isPending}
              onClick={() =>
                send.mutateAsync([...picked]).then(
                  (r) => {
                    setResults(r);
                    after();
                  },
                  () => undefined,
                )
              }
            >
              <Send className="size-4" /> إرسال المحدَّد ({picked.size})
            </Button>
          </div>
        }
      />
      {data && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <Badge tone={data.env === 'prod' ? 'success' : 'info'}>{data.env === 'prod' ? 'المنظومة الحقيقية' : 'المنظومة التجريبية'}</Badge>
          <Badge tone={data.version === '1.0' ? 'success' : 'warning'}>{data.version === '1.0' ? 'موقَّعة (1.0)' : 'بدون توقيع (0.9)'}</Badge>
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {FILTERS.map((f) => {
          const n = f.key === 'todo' ? data?.counts.notSent : f.key === 'submitted' ? data?.counts.submitted : f.key === 'refused' ? data?.counts.refused : f.key === 'valid' ? data?.counts.valid : data?.invoices.length;
          return (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-xl border px-3 py-1.5 text-sm ${filter === f.key ? 'border-gold bg-gold/10 text-gold' : 'border-line text-muted hover:text-ink'}`}
            >
              {f.label} {n !== undefined && <span className="ms-1 font-semibold">{n}</span>}
            </button>
          );
        })}
        {ready.length > 0 && (
          <button className="ms-auto text-sm text-gold hover:underline" onClick={() => setPicked(new Set(ready.map((r) => r.id)))}>
            تحديد كل الجاهز ({ready.length})
          </button>
        )}
      </div>
      {results.some((r) => !r.ok) && (
        <div className="mb-4 space-y-1 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm">
          {results
            .filter((r) => !r.ok)
            .map((r) => (
              <p key={r.id}>
                <span dir="ltr" className="font-semibold">
                  {r.invoiceNo}
                </span>
                : {r.message}
              </p>
            ))}
        </div>
      )}
      {error ? <ErrorBox error={error} /> : null}
      {send.error ? <ErrorBox error={send.error} /> : null}
      {refresh.error ? <ErrorBox error={refresh.error} /> : null}
      <div className="card p-2">
        <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} loading={isLoading} empty="لا توجد فواتير هنا" />
      </div>
    </>
  );
}
