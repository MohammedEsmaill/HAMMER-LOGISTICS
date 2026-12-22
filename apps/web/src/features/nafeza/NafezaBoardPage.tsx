import { ArrowDownWideNarrow, ArrowUpNarrowWide, X } from 'lucide-react';
import { SelectField } from '@/components/ui/SelectField';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ReportButton } from '@/components/report/ReportButton';
import type { TableReport } from '@/components/report/table-report';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Badge, PageHeader } from '@/components/ui/misc';
import { MultiSelect } from '@/components/ui/MultiSelect';
import { SearchInput } from '@/components/ui/SearchInput';
import { FilterCard } from '@/components/ui/FilterBar';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { FormTabs } from '../shipments/FormTabs';
import { itemsOf, STATUS_LABELS, useBoard, useNafezaLists, type BoardRow, type NafezaStatus } from './api';

type Step = '' | 'ATTACHMENTS' | 'DO' | 'WORKING' | 'APPROVED';

interface Filters {
  status: string[];
  hold: string[];
  client: string[];
  factory: string[];
  port: string[];
  from: string;
  to: string;
  late: boolean;
  search: string;
}
const EMPTY: Filters = { status: [], hold: [], client: [], factory: [], port: [], from: '', to: '', late: false, search: '' };

type SortKey = 'file' | 'status' | 'stage' | 'certificate';
const SORTS: { value: SortKey; label: string }[] = [
  { value: 'file', label: 'رقم الملف' },
  { value: 'status', label: 'حالة النافذة' },
  { value: 'stage', label: 'مرحلة الشحنة' },
  { value: 'certificate', label: 'تاريخ الشهادة (46)' },
];
const STEP_ORDER = ['REGISTERED', 'ACID', 'ATTACHMENTS', 'DO', 'WORKING', 'APPROVED'];

/** The board's rows in the order chosen; ties by file number, newest first. A shipment without a certificate date goes last. */
function sortRows(rows: BoardRow[], by: SortKey, asc: boolean): BoardRow[] {
  const sign = asc ? 1 : -1;
  const key = (r: BoardRow): number | null =>
    by === 'file' ? r.id : by === 'status' ? STEP_ORDER.indexOf(r.step) : by === 'stage' ? r.stageIndex : r.certificateDate ? new Date(r.certificateDate).getTime() : null;
  return [...rows].sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    if (ka === null || kb === null) return ka === kb ? b.id - a.id : ka === null ? 1 : -1;
    return ka !== kb ? (ka - kb) * sign : b.id - a.id;
  });
}

/** Each option once, by its key, named, sorted by name. */
function options<T>(rows: BoardRow[], pick: (r: BoardRow) => T[] | T | null, key: (t: T) => string | number, label: (t: T) => string) {
  const seen = new Map<string, string>();
  for (const r of rows) {
    const v = pick(r);
    for (const t of Array.isArray(v) ? v : v ? [v] : []) seen.set(String(key(t)), label(t));
  }
  return [...seen.entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'ar'));
}

/**
 * «متابعة النافذة»: the sea imports the Nafeza team works on, in place of the sheet. Every
 * filter takes many values at once; the report prints every row the filters keep.
 */
export default function NafezaBoardPage() {
  const [params] = useSearchParams();
  const [step, setStep] = useState<Step>((params.get('step') as Step) ?? '');
  const [f, setF] = useState<Filters>({ ...EMPTY, late: params.get('late') === '1' });
  const set = (patch: Partial<Filters>) => setF((x) => ({ ...x, ...patch }));
  const query = { ...f, step: step || undefined };
  const { data, isLoading, error } = useBoard(query);
  // the filters' choices: from every shipment on the board, not only the filtered ones
  const { data: everything } = useBoard({});
  const { data: lists } = useNafezaLists();
  const all = everything?.rows ?? [];

  const opts = useMemo(
    () => ({
      status: (Object.keys(STATUS_LABELS) as NafezaStatus[]).map((s) => ({ value: s, label: STATUS_LABELS[s] })),
      hold: [{ value: '0', label: 'بدون عوائق' }, ...itemsOf(lists, 'HOLD_TYPE').map((h) => ({ value: String(h.id), label: h.name }))],
      client: options(all, (r) => r.client, (t) => t.id, (t) => t.name),
      factory: options(all, (r) => r.factory, (t) => t.id, (t) => t.name),
      port: options(all, (r) => r.port, (t) => t.id, (t) => t.name),
    }),
    [all, lists],
  );
  const FILTERS: { key: keyof typeof opts; label: string }[] = [
    { key: 'status', label: 'حالة النافذة' },
    { key: 'hold', label: 'العوائق' },
    { key: 'client', label: 'العميل' },
    { key: 'factory', label: 'المصنع' },
    { key: 'port', label: 'الميناء' },
  ];
  // the chosen filters in words (the chips under the bar and the report's header)
  const words = [
    ...FILTERS.filter((x) => f[x.key].length).map((x) => ({
      key: x.key,
      text: `${x.label}: ${f[x.key].map((v) => opts[x.key].find((o) => o.value === v)?.label ?? v).join('، ')}`,
    })),
    ...(f.from || f.to ? [{ key: 'dates' as const, text: `تاريخ التسجيل: ${f.from ? formatDate(f.from) : '…'} — ${f.to ? formatDate(f.to) : '…'}` }] : []),
    ...(f.late ? [{ key: 'late' as const, text: 'المتأخر فقط' }] : []),
    ...(f.search ? [{ key: 'search' as const, text: `بحث: «${f.search}»` }] : []),
  ];
  const clear = (key: string) =>
    key === 'dates' ? set({ from: '', to: '' }) : key === 'late' ? set({ late: false }) : key === 'search' ? set({ search: '' }) : set({ [key]: [] } as Partial<Filters>);

  // «ترتيب حسب»: file number (newest first by default), Nafeza state, stage, certificate date
  const [sortBy, setSortBy] = useState<SortKey>('file');
  const [asc, setAsc] = useState(false);
  const rows = useMemo(() => sortRows(data?.rows ?? [], sortBy, asc), [data, sortBy, asc]);
  const c = data?.counts;
  const stepLabel: Record<Step, string> = { '': 'الكل', ATTACHMENTS: 'المرفقات', DO: 'انتظار سحب الإذن', WORKING: 'جاري العمل', APPROVED: 'معتمدة (آخر 30 يوم)' };

  const report = (): TableReport => ({
    title: 'متابعة النافذة',
    filters: [...(step ? [`المرحلة: ${stepLabel[step]}`] : []), ...words.map((w) => w.text)],
    summary: [
      { label: 'عدد الشحنات', value: String(rows.length) },
      { label: 'متأخرة', value: String(rows.filter((r) => r.late).length) },
      { label: 'عليها عوائق', value: String(rows.filter((r) => r.holds.length).length) },
    ],
    sections: [
      {
        columns: [
          { header: 'الشحنة', width: 11 },
          { header: 'العميل / المصنع', width: 18 },
          { header: 'الميناء / الساحة', width: 13 },
          { header: 'ACID', width: 17 },
          { header: 'الشهادة', width: 9 },
          { header: 'التعاقد', width: 7 },
          { header: 'البضاعة', width: 16 },
          { header: 'حالة النافذة', width: 18 },
          { header: 'منذ', kind: 'number' },
          { header: 'العوائق', width: 20 },
          { header: 'ناقص', width: 22 },
          { header: 'آخر تحديث', width: 14 },
        ],
        rows: rows.map((r) => [
          r.fileNo,
          `${r.client.name} · ${r.factory.name}`,
          [r.port?.name, r.yard?.name].filter(Boolean).join(' · '),
          r.referenceNumber,
          r.certificateNo,
          r.contractTerm?.name,
          `${r.commodity} · ${r.packagesCount ?? '—'}`,
          r.label,
          r.days,
          r.holds.map((h) => `${h.name} ${h.days}ي`).join('، '),
          r.missing.map((m) => m.name).join('، '),
          r.updatedByName ? `${r.updatedByName} ${r.updatedAt ? formatDate(r.updatedAt) : ''}` : '',
        ]),
        empty: 'لا توجد شحنات',
      },
    ],
  });

  const columns: Column<BoardRow>[] = [
    {
      header: 'الشحنة',
      cell: (r) => (
        <div>
          <Link to={`/shipments/${r.id}?tab=customs`} className="font-bold hover:text-gold" dir="ltr">
            {r.fileNo}
          </Link>
          <div className="text-xs text-muted" dir="ltr" style={{ textAlign: 'right' }}>
            {r.certificateNo ? `شهادة ${r.certificateNo}` : r.referenceNumber ?? '—'}
          </div>
          {/* what the rows are sorted by, when the table does not show it */}
          {sortBy === 'stage' && <div className="text-xs text-gold">{r.stage}</div>}
          {sortBy === 'certificate' && <div className="text-xs text-gold">{r.certificateDate ? formatDate(r.certificateDate) : 'بدون تاريخ شهادة'}</div>}
        </div>
      ),
    },
    {
      header: 'العميل / المصنع',
      cell: (r) => (
        <div>
          {r.client.name}
          <div className="text-xs text-muted">{r.factory.name}</div>
        </div>
      ),
    },
    {
      header: 'الميناء / الساحة',
      cell: (r) => (
        <div>
          {r.port?.name ?? '—'}
          {r.yard && <div className="text-xs text-muted">{r.yard.name}</div>}
        </div>
      ),
    },
    { header: 'التعاقد', cell: (r) => r.contractTerm?.name ?? <span className="text-muted">—</span> },
    {
      header: 'حالة النافذة',
      cell: (r) => (
        <div>
          <Badge tone={r.status === 'APPROVED' ? 'success' : r.problem ? 'danger' : 'gold'}>{r.label}</Badge>
          {r.status !== 'APPROVED' && <div className={`text-xs ${r.late ? 'font-semibold text-danger' : 'text-muted'}`}>منذ {r.days} يوم</div>}
        </div>
      ),
    },
    {
      header: 'العوائق',
      cell: (r) =>
        r.holds.length ? (
          <div className="flex flex-wrap gap-1">
            {r.holds.map((h) => (
              <Badge key={h.id} tone={h.overdue ? 'danger' : 'warning'}>
                {h.name} · {h.days}ي
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      header: 'ناقص',
      cell: (r) => (
        <div className="flex max-w-xs flex-wrap gap-1">
          {r.missing.slice(0, 4).map((m) => (
            <span key={m.key} className={`rounded-full px-2 py-0.5 text-xs ${m.problem ? 'bg-danger/12 text-danger' : 'bg-surface-2 text-muted'}`}>
              {m.name}
            </span>
          ))}
          {r.missing.length > 4 && <span className="text-xs text-muted">+{r.missing.length - 4}</span>}
        </div>
      ),
    },
    { header: 'آخر تحديث', cell: (r) => (r.updatedByName ? <span className="text-xs text-muted">{r.updatedByName} · {r.updatedAt ? formatDate(r.updatedAt) : ''}</span> : <span className="text-muted">—</span>) },
  ];

  return (
    <>
      <PageHeader title="متابعة النافذة" actions={<ReportButton build={report} count={rows.length} />} />
      <FormTabs
        layoutId="nafeza-step"
        tabs={[
          { key: '' as Step, label: 'الكل', count: c?.all },
          { key: 'ATTACHMENTS' as Step, label: 'المرفقات', count: c?.ATTACHMENTS },
          { key: 'DO' as Step, label: 'انتظار سحب الإذن', count: c?.DO },
          { key: 'WORKING' as Step, label: 'جاري العمل', count: c?.WORKING },
          { key: 'APPROVED' as Step, label: 'معتمدة', count: c?.APPROVED },
        ]}
        active={step}
        onChange={(k) => setStep(k)}
      />
      <FilterCard
        search={<SearchInput value={f.search} onChange={(search) => set({ search })} placeholder="رقم الشحنة، ACID، الشهادة، البوليصة، المورد، العميل" />}
        active={words.filter((w) => w.key !== 'search').length}
        chips={
          words.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted">الفلاتر:</span>
            {words.map((w) => (
              <button key={w.key} type="button" onClick={() => clear(w.key)} className="inline-flex items-center gap-1 rounded-full bg-gold/12 px-2.5 py-1 text-gold hover:bg-gold/20">
                {w.text} <X className="size-3" />
              </button>
            ))}
            <button type="button" className="text-muted underline" onClick={() => setF(EMPTY)}>
              مسح الكل
            </button>
            <b className="ms-2">{rows.length} نتيجة</b>
          </div>
        )
        }
      >
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
          {FILTERS.map((x) => (
            <MultiSelect key={x.key} label={x.label} options={opts[x.key]} value={f[x.key]} onChange={(v) => set({ [x.key]: v } as Partial<Filters>)} />
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <TextField label="سُجّلت من" type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} />
          </div>
          <div className="w-40">
            <TextField label="إلى" type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} />
          </div>
          <div className="w-52">
            <SelectField label="ترتيب حسب" options={SORTS} value={sortBy} onChange={(e) => setSortBy(e.target.value as SortKey)} />
          </div>
          <button
            type="button"
            onClick={() => setAsc((v) => !v)}
            className="focus-ring flex h-12 items-center gap-1.5 rounded-xl border border-line px-3 text-sm text-muted hover:border-gold/50 hover:text-ink"
            title={asc ? 'تصاعدي' : 'تنازلي'}
          >
            {asc ? <ArrowUpNarrowWide className="size-4" /> : <ArrowDownWideNarrow className="size-4" />}
            {asc ? 'تصاعدي' : 'تنازلي'}
          </button>
          <label className="flex h-12 cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--gold)]" checked={f.late} onChange={(e) => set({ late: e.target.checked })} />
            المتأخر فقط {c ? <span className="text-xs text-danger">({c.late})</span> : null}
          </label>
        </div>
      </FilterCard>
      <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} loading={isLoading} error={error} empty="لا توجد شحنات بهذه الفلاتر" />
      <p className="mt-3 text-xs text-muted">المتأخر: عائق عدّى موعده، أو شحنة لها أكثر من 3 أيام في نفس الحالة. الضغط على رقم الشحنة يفتحها على تبويب النافذة.</p>
    </>
  );
}
