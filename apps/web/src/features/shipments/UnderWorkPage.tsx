import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ReportButton } from '@/components/report/ReportButton';
import type { TableReport } from '@/components/report/table-report';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { PageHeader } from '@/components/ui/misc';
import { MultiSelect } from '@/components/ui/MultiSelect';
import { SearchInput } from '@/components/ui/SearchInput';
import { FilterCard } from '@/components/ui/FilterBar';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { etaShift } from './tracking';
import { FormTabs } from './FormTabs';

interface Row {
  id: number;
  fileNo: string;
  direction: 'IMPORT' | 'EXPORT';
  client: string;
  factory: string;
  certificateNo: string;
  certificateDate: string | null;
  examinationDate: string | null;
  port: string | null;
  yard: string | null;
  stage: string;
  stageLabel: string;
  status: string;
  statusNote: string | null;
  hold: boolean;
  waitingExam: boolean;
  holds: number;
  days: number | null;
  late: boolean;
  released: boolean;
  carrier: string | null;
  eta: string | null;
  etaPrevious: string | null;
  arrivalDate: string | null;
  supplier: string;
  commodity: string;
  packages: number;
  operation: string;
}

type Tab = 'ALL' | 'WAITING' | 'EXAMINATION' | 'INSPECTION' | 'HOLDS' | 'RELEASED';

const since = (n: number) => (n === 0 ? 'منذ اليوم' : n === 1 ? 'منذ يوم' : n === 2 ? 'منذ يومين' : `منذ ${n} ${n <= 10 ? 'أيام' : 'يوماً'}`);
const ddmmyyyy = (d: string | null) => (d ? formatDate(d) : '—');

/**
 * «شحنات تحت التشغيل»: the operations' CERT STATUS sheet from the shipments themselves:
 * from the certificate number to the release date (export: shipping). The status is the
 * open hold with its note, else the stage.
 */
export default function UnderWorkPage() {
  const navigate = useNavigate();
  const { data, isLoading, error } = useQuery({ queryKey: ['shipments', 'under-work'], queryFn: () => api.get<Row[]>('/shipments/under-work') });
  const [tab, setTab] = useState<Tab>('ALL');
  const [search, setSearch] = useState('');
  const [factories, setFactories] = useState<string[]>([]);
  const [ports, setPorts] = useState<string[]>([]);
  const [stages, setStages] = useState<string[]>([]);
  const [lateOnly, setLateOnly] = useState(false);

  const all = useMemo(() => data ?? [], [data]);
  const working = all.filter((r) => !r.released);
  const inTab = (r: Row) =>
    tab === 'RELEASED'
      ? r.released
      : !r.released &&
        (tab === 'ALL' || (tab === 'WAITING' ? r.waitingExam : tab === 'EXAMINATION' ? r.stage === 'EXAMINATION' : tab === 'INSPECTION' ? r.stage === 'INSPECTION' : r.hold));
  const options = (pick: (r: Row) => string | null) =>
    [...new Set(all.map(pick).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, 'ar')).map((v) => ({ value: v, label: v }));
  const rows = all
    .filter(inTab)
    .filter((r) => !factories.length || factories.includes(r.factory))
    .filter((r) => !ports.length || (r.port && ports.includes(r.port)))
    .filter((r) => !stages.length || stages.includes(r.stageLabel))
    .filter((r) => !lateOnly || r.late)
    .filter((r) => {
      const q = search.trim().toLowerCase();
      return !q || [r.certificateNo, r.fileNo, r.factory, r.client, r.supplier, r.commodity].some((v) => v.toLowerCase().includes(q));
    });

  const report = (): TableReport => ({
    title: 'CERT STATUS',
    filters: [
      { ALL: 'تحت التشغيل', WAITING: 'انتظار ميعاد الكشف', EXAMINATION: 'جاري الكشف', INSPECTION: 'جاري المعاينة', HOLDS: 'عليها عوائق', RELEASED: 'صُرفت اليوم' }[tab],
      ...(factories.length ? [`المصنع: ${factories.join('، ')}`] : []),
      ...(ports.length ? [`الميناء: ${ports.join('، ')}`] : []),
      ...(stages.length ? [`المرحلة: ${stages.join('، ')}`] : []),
      ...(lateOnly ? ['المتأخر فقط'] : []),
      ...(search ? [`بحث: «${search}»`] : []),
    ],
    summary: [
      { label: 'عدد الشحنات', value: String(rows.length) },
      { label: 'عليها عوائق', value: String(rows.filter((r) => r.hold).length) },
      { label: 'متأخرة', value: String(rows.filter((r) => r.late).length) },
    ],
    sections: [
      {
        columns: [
          { header: 'NU', kind: 'number' },
          { header: 'FACTORY', width: 14 },
          { header: 'CERT NU.', width: 10 },
          { header: 'POD', width: 18 },
          { header: 'CERT. DATE', width: 11 },
          { header: 'DEC. DATE', width: 11 },
          { header: 'STATUS', width: 26 },
          { header: 'DES.', width: 34 },
        ],
        rows: rows.map((r, i) => [
          i + 1,
          r.factory,
          r.certificateNo,
          [r.port, r.yard].filter(Boolean).join(' - '),
          ddmmyyyy(r.certificateDate),
          r.examinationDate ? ddmmyyyy(r.examinationDate) : 'لم يتحدد',
          r.statusNote ? `${r.status} - ${r.statusNote}` : r.status,
          `${r.supplier} - ${r.commodity} - ${r.packages} UNIT`,
        ]),
        empty: 'لا توجد شحنات',
      },
    ],
  });

  const columns: Column<Row & { n: number }>[] = [
    { header: '#', cell: (r) => <span className="text-muted">{r.n}</span> },
    { header: 'المصنع', cell: (r) => <b>{r.factory}</b> },
    { header: 'رقم الشهادة', cell: (r) => <bdi className="font-mono font-bold">{r.certificateNo}</bdi> },
    {
      header: 'الميناء / الساحة',
      cell: (r) => (
        <div>
          {r.port ?? '—'}
          {r.yard && <div className="text-xs font-semibold text-danger">{r.yard}</div>}
        </div>
      ),
    },
    {
      header: 'الوصول',
      cell: (r) => {
        if (r.arrivalDate) return <span className="font-semibold text-success">وصلت {ddmmyyyy(r.arrivalDate)}</span>;
        if (!r.eta) return <span className="text-muted">—</span>;
        const shift = etaShift(r.eta, r.etaPrevious);
        return (
          <div>
            <span className={shift?.late ? 'font-semibold text-danger' : ''}>ETA <bdi>{ddmmyyyy(r.eta)}</bdi></span>
            {shift && <div className="text-xs text-muted">{shift.text}</div>}
            {r.carrier && <div className="text-xs text-muted">{r.carrier}</div>}
          </div>
        );
      },
    },
    { header: 'تاريخ الشهادة', cell: (r) => ddmmyyyy(r.certificateDate) },
    { header: 'تاريخ الكشف', cell: (r) => (r.examinationDate ? ddmmyyyy(r.examinationDate) : <span className="text-muted">لم يتحدد</span>) },
    {
      header: 'الحالة',
      cell: (r) => (
        <div>
          <b>{r.status}</b>
          {r.statusNote && <div className={`text-xs font-semibold ${r.waitingExam ? 'text-warning' : 'text-danger'}`} dir={r.waitingExam ? 'ltr' : undefined}>{r.statusNote}</div>}
          {!r.released && r.days !== null && <div className={`text-xs ${r.late ? 'font-semibold text-danger' : 'text-muted'}`}>{since(r.days)}</div>}
        </div>
      ),
    },
    {
      header: 'المورد والبضاعة',
      cell: (r) => (
        <div dir="ltr" className="text-center">
          <b className="text-danger">{r.supplier}</b>
          <div className="text-xs">
            {r.commodity} · {r.packages} <b className="text-danger">UNIT</b>
          </div>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="شحنات تحت التشغيل" actions={<ReportButton build={report} count={rows.length} />} />
      <FormTabs
        layoutId="under-work-tab"
        tabs={[
          { key: 'ALL' as Tab, label: 'تحت التشغيل', count: working.length },
          { key: 'WAITING' as Tab, label: 'انتظار ميعاد الكشف', count: working.filter((r) => r.waitingExam).length },
          { key: 'EXAMINATION' as Tab, label: 'جاري الكشف', count: working.filter((r) => r.stage === 'EXAMINATION').length },
          { key: 'INSPECTION' as Tab, label: 'جاري المعاينة', count: working.filter((r) => r.stage === 'INSPECTION').length },
          { key: 'HOLDS' as Tab, label: 'عليها عوائق', count: working.filter((r) => r.hold).length },
          { key: 'RELEASED' as Tab, label: 'صُرفت اليوم', count: all.filter((r) => r.released).length },
        ]}
        active={tab}
        onChange={setTab}
      />
      <FilterCard
        search={<SearchInput value={search} onChange={setSearch} placeholder="رقم الشهادة، الملف، المصنع، المورد، الصنف" />}
        active={factories.length + ports.length + stages.length + (lateOnly ? 1 : 0)}
      >
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <MultiSelect label="المصنع" options={options((r) => r.factory)} value={factories} onChange={setFactories} />
          <MultiSelect label="الميناء" options={options((r) => r.port)} value={ports} onChange={setPorts} />
          <MultiSelect label="المرحلة" options={options((r) => r.stageLabel)} value={stages} onChange={setStages} />
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--gold)]" checked={lateOnly} onChange={(e) => setLateOnly(e.target.checked)} />
            المتأخر فقط <span className="text-xs text-danger">({working.filter((r) => r.late).length})</span>
          </label>
        </div>
      </FilterCard>
      <DataTable
        columns={columns}
        rows={rows.map((r, i) => ({ ...r, n: i + 1 }))}
        rowKey={(r) => r.id}
        loading={isLoading}
        error={error}
        empty="لا توجد شحنات تحت التشغيل بهذه الفلاتر"
        onRowClick={(r) => navigate(`/shipments/${r.id}`)}
      />
      <p className="mt-3 text-xs text-muted">
        من تسجيل رقم الشهادة حتى تاريخ الصرف (الصادر: حتى الشحن). الحالة: العائق المفتوح وتحته ملاحظته، وإلا المرحلة. المتأخر: أكثر من 3 أيام في نفس الحالة. الضغط على الصف يفتح الشحنة.
      </p>
    </>
  );
}
