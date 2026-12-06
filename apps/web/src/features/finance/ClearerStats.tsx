import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ReportButton } from '@/components/report/ReportButton';
import type { TableReport } from '@/components/report/table-report';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { money, today } from './api';

interface StatsRow {
  clearerId: number;
  clearer: string;
  shipments: number;
  containers: number;
  settlements: number;
  avgDays: number | null;
  late: number;
  fees: string;
  difference: string;
}

interface LateCustody {
  id: number;
  custodyNo: string;
  clearerId: number | null;
  clearer: string;
  shipmentId: number;
  fileNo: string;
  issueDate: string;
  days: number;
  amount: string;
}

interface ClearerStatsData {
  lateDays: number;
  totals: Omit<StatsRow, 'clearerId' | 'clearer'> & { unsettled: number; lateAmount: string };
  rows: StatsRow[];
  late: LateCustody[];
}

/** The average days to settle: red past 15, orange past 10. */
const dayTone = (d: number | null) => (d === null ? 'muted' : d > 15 ? 'danger' : d > 10 ? 'warning' : 'gold');
const TONE_TEXT = { danger: 'text-danger', warning: 'text-warning', gold: 'text-ink', muted: 'text-muted' } as const;
const TONE_BAR = { danger: 'bg-danger', warning: 'bg-warning', gold: 'bg-gold', muted: 'bg-line' } as const;
const signed = (v: string) => (Number(v) > 0 ? `+${money(v)}` : money(v));
const diffTone = (v: string) => (Number(v) > 0 ? 'text-success' : Number(v) < 0 ? 'text-danger' : 'text-muted');

function Figure({ label, value, unit, sub, tone }: { label: string; value: string; unit?: string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-surface-2 p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-1 text-2xl font-bold ${tone ?? ''}`}>
        <bdi dir="ltr">{value}</bdi>
        {unit && <span className="ms-1.5 text-sm font-normal text-muted">{unit}</span>}
      </div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

/** «إحصائيات المستخلصين»: who settles slowly, and the custodies late now. */
export function ClearerStats({ onOpenClearer }: { onOpenClearer: (id: number) => void }) {
  const navigate = useNavigate();
  const [from, setFrom] = useState(today().slice(0, 8) + '01');
  const [to, setTo] = useState(today());
  const { data, error, isLoading } = useQuery({
    queryKey: ['finance', 'clearer-stats', from, to],
    queryFn: () => api.get<ClearerStatsData>('/finance/ledgers/clearer-stats', { ...(from ? { from } : {}), ...(to ? { to } : {}) }),
    placeholderData: keepPreviousData,
  });
  const maxDays = Math.max(1, ...(data?.rows.map((r) => r.avgDays ?? 0) ?? []));
  const period = `من ${formatDate(from)} إلى ${formatDate(to)}`;

  const columns: Column<StatsRow>[] = [
    { header: 'المستخلص', cell: (r) => <span className="font-medium">{r.clearer}</span> },
    { header: 'الشحنات', cell: (r) => r.shipments },
    { header: 'الحاويات', cell: (r) => r.containers },
    { header: 'التصفيات', cell: (r) => r.settlements },
    {
      header: 'متوسط أيام التصفية',
      cell: (r) => {
        const tone = dayTone(r.avgDays);
        return (
          <div className="flex w-full max-w-56 min-w-0 items-center gap-2">
            <span className={`w-10 font-semibold ${TONE_TEXT[tone]}`} dir="ltr">
              {r.avgDays ?? '—'}
            </span>
            <div className="h-2 min-w-12 flex-1 overflow-hidden rounded-full bg-surface-2">
              <i className={`block h-full rounded-full ${TONE_BAR[tone]}`} style={{ width: `${((r.avgDays ?? 0) / maxDays) * 100}%` }} />
            </div>
          </div>
        );
      },
    },
    { header: 'عهد متأخرة', cell: (r) => (r.late ? <Badge tone={r.late > 1 ? 'danger' : 'warning'}>{r.late}</Badge> : <span className="text-muted">—</span>) },
    { header: 'إجمالي الفئة', cell: (r) => <span dir="ltr">{money(r.fees)}</span> },
    {
      header: 'صافي الفروق',
      cell: (r) => (
        <span dir="ltr" className={diffTone(r.difference)}>
          {signed(r.difference)}
        </span>
      ),
    },
  ];

  const lateColumns: Column<LateCustody>[] = [
    {
      header: 'العهدة',
      cell: (l) => (
        <div>
          <div className="font-medium" dir="ltr" style={{ textAlign: 'right' }}>
            {l.custodyNo}
          </div>
          <div className="text-xs text-muted" dir="ltr" style={{ textAlign: 'right' }}>
            {l.fileNo}
          </div>
        </div>
      ),
    },
    { header: 'المستخلص', cell: (l) => l.clearer },
    { header: 'منذ', cell: (l) => <Badge tone={l.days > 25 ? 'danger' : 'warning'}>{l.days} يوماً</Badge> },
    { header: 'المبلغ', cell: (l) => <span dir="ltr">{money(l.amount)}</span> },
  ];

  const report = (): TableReport => {
    const d = data!;
    return {
      title: 'إحصائيات المستخلصين',
      filters: [period],
      signatures: true,
      summary: [
        { label: 'الشحنات المسندة', value: String(d.totals.shipments) },
        { label: 'التصفيات المغلقة', value: String(d.totals.settlements) },
        { label: 'متوسط أيام التصفية', value: d.totals.avgDays === null ? '—' : `${d.totals.avgDays} يوم` },
        { label: `عهد مفتوحة أكثر من ${d.lateDays} يوماً`, value: `${d.totals.late} · ${money(d.totals.lateAmount, 'EGP')}` },
      ],
      sections: [
        {
          title: 'المستخلصون',
          columns: [
            { header: 'المستخلص', width: 22 },
            { header: 'الشحنات', kind: 'number' },
            { header: 'الحاويات', kind: 'number' },
            { header: 'التصفيات', kind: 'number' },
            { header: 'متوسط أيام التصفية', kind: 'number' },
            { header: 'عهد متأخرة', kind: 'number' },
            { header: 'إجمالي الفئة', kind: 'money' },
            { header: 'صافي الفروق', kind: 'money' },
          ],
          rows: d.rows.map((r) => [r.clearer, r.shipments, r.containers, r.settlements, r.avgDays, r.late || null, r.fees, r.difference] as never),
          totals: [['الإجمالي', d.totals.shipments, d.totals.containers, d.totals.settlements, d.totals.avgDays, d.totals.late, d.totals.fees, d.totals.difference] as never],
          empty: 'لا توجد بيانات في الفترة',
        },
        {
          title: `العهد المتأخرة (أكثر من ${d.lateDays} يوماً)`,
          columns: [
            { header: 'العهدة', width: 14 },
            { header: 'الملف', width: 12 },
            { header: 'المستخلص', width: 20 },
            { header: 'التاريخ', kind: 'date' },
            { header: 'أيام', kind: 'number' },
            { header: 'المبلغ', kind: 'money' },
          ],
          rows: d.late.map((l) => [l.custodyNo, l.fileNo, l.clearer, l.issueDate, l.days, l.amount] as never),
          totals: [['الإجمالي', '', '', null, null, d.totals.lateAmount] as never],
          empty: 'لا توجد عهد متأخرة',
        },
      ],
    };
  };

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-4">
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <TextField label="من" type="date" max={to || undefined} value={from} onChange={(e) => setFrom(e.target.value)} />
          <TextField label="إلى" type="date" min={from || undefined} value={to} onChange={(e) => setTo(e.target.value)} />
          {data && <ReportButton build={report} />}
        </div>
        {error ? <ErrorBox error={error} /> : null}
        {!data && isLoading && <div className="h-24 rounded-2xl shimmer" />}
        {data && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Figure label="الشحنات المسندة" value={String(data.totals.shipments)} sub={`${data.totals.containers} حاوية`} />
            <Figure label="التصفيات المغلقة" value={String(data.totals.settlements)} sub={data.totals.unsettled ? `${data.totals.unsettled} لم تُصفَّ بعد` : 'كل الشحنات صُفّيت'} />
            <Figure label="متوسط أيام التصفية" value={data.totals.avgDays === null ? '—' : String(data.totals.avgDays)} unit={data.totals.avgDays === null ? undefined : 'يوم'} sub="من أول عهدة حتى التصفية" />
            <Figure
              label={`عهد مفتوحة أكثر من ${data.lateDays} يوماً`}
              value={String(data.totals.late)}
              tone={data.totals.late ? 'text-danger' : undefined}
              sub={data.totals.late ? `بقيمة ${money(data.totals.lateAmount, 'EGP')}` : 'لا توجد عهد متأخرة'}
            />
          </div>
        )}
      </div>
      {data && (
        <div className="grid gap-4 2xl:grid-cols-[2fr_1fr]">
          <div className="card min-w-0 p-4">
            <h3 className="mb-3 font-semibold">المستخلصون (الأبطأ في التصفية أولاً)</h3>
            <DataTable columns={columns} rows={data.rows} rowKey={(r) => r.clearerId} empty="لا توجد بيانات في الفترة" onRowClick={(r) => onOpenClearer(r.clearerId)} />
            {data.rows.length > 0 && (
              <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-line pt-3 text-sm font-semibold">
                <span>الإجمالي</span>
                <span className="text-muted">
                  {data.totals.shipments} شحنة · {data.totals.containers} حاوية · {data.totals.settlements} تصفية · فئة <span dir="ltr">{money(data.totals.fees)}</span> · فروق{' '}
                  <span dir="ltr" className={diffTone(data.totals.difference)}>
                    {signed(data.totals.difference)}
                  </span>
                </span>
              </div>
            )}
            <p className="mt-3 text-xs text-muted">اللون: أحمر فوق 15 يوماً، برتقالي فوق 10 أيام · الضغط على المستخلص يفتح كشف حسابه · الفروق: + تُضاف لمستحقاته، − تُخصم منها</p>
          </div>
          <div className="card min-w-0 p-4">
            <h3 className="mb-3 font-semibold">العهد المتأخرة (أكثر من {data.lateDays} يوماً)</h3>
            <DataTable columns={lateColumns} rows={data.late} rowKey={(l) => l.id} empty="لا توجد عهد متأخرة" onRowClick={(l) => navigate(`/shipment-accounts/${l.shipmentId}`)} />
            <p className="mt-3 text-xs text-muted">العهد المفتوحة الآن، أياً كانت الفترة · الضغط على العهدة يفتح حساب الشحنة</p>
          </div>
        </div>
      )}
    </div>
  );
}
