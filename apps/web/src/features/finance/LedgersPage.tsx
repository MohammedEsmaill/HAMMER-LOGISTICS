import { useNavigate } from 'react-router';
import { ReportButton } from '@/components/report/ReportButton';
import type { TableReport } from '@/components/report/table-report';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, PageHeader } from '@/components/ui/misc';
import { formatDate } from '@/lib/format';
import { FormTabs } from '../shipments/FormTabs';
import { money } from './api';
import { useHolders, useStatement, type Holders, type HolderTotals, type Statement } from './custody-api';
import { StatementTable } from './LedgerDrawers';
import { ClearerReports, ClearerStatementView, clearerStatementReport, useClearerStatement } from './ClearerLedger';
import { dueTone, sideOf } from './settlement-api';
import { ClearerStats } from './ClearerStats';

type Tab = 'clearers' | 'agents' | 'way-out' | 'stats';

type HolderRow = { id: number; name: string } & HolderTotals;

const TAB_TITLES: Record<Tab, string> = { clearers: 'المستخلصون', agents: 'المندوبون', 'way-out': 'معاملة دولاري', stats: 'إحصائيات المستخلصين' };

/** The holders of a tab, as on screen. */
const holdersReport = (tab: Tab, rows: HolderRow[], currency: 'EGP' | 'USD'): TableReport => ({
  title: `كشوف حساب ${TAB_TITLES[tab]}`,
  filters: [`بال${currency === 'USD' ? 'دولار' : 'جنيه'}`],
  signatures: true,
  sections: [
    {
      columns: [
        { header: 'الاسم', width: 24 },
        { header: 'عهد مفتوحة', kind: 'number' },
        { header: 'الحركات', kind: 'number' },
        { header: 'مدين', kind: 'money' },
        { header: 'دائن', kind: 'money' },
        { header: 'رصيد مدين', kind: 'money' },
        { header: 'مستحقات', kind: 'money' },
        { header: 'آخر حركة', kind: 'date' },
      ],
      rows: rows.map((r) => [
        r.name,
        r.openCustodies || null,
        r.movements,
        r.debit,
        r.credit,
        Number(r.balance) > 0 ? r.balance : null,
        Number(r.balance) < 0 ? Math.abs(Number(r.balance)) : null,
        r.lastDate,
      ]),
      totals: [
        [
          'الإجمالي',
          null,
          null,
          rows.reduce((t, r) => t + Number(r.debit), 0),
          rows.reduce((t, r) => t + Number(r.credit), 0),
          rows.reduce((t, r) => t + Math.max(0, Number(r.balance)), 0),
          rows.reduce((t, r) => t + Math.max(0, -Number(r.balance)), 0),
          null,
        ],
      ],
      empty: 'لا توجد حركات بعد',
    },
  ],
});

/** One holder's statement. */
const statementReport = (st: Statement): TableReport => ({
  title: `كشف حساب ${st.holder.name}`,
  filters: [`بال${st.currency === 'USD' ? 'دولار' : 'جنيه'}`],
  summary: [
    { label: 'مدين', value: money(st.totals.debit, st.currency) },
    { label: 'دائن', value: money(st.totals.credit, st.currency) },
    {
      label: Number(st.totals.balance) < 0 ? 'مستحقات' : 'رصيد مدين',
      value: money(Math.abs(Number(st.totals.balance)), st.currency),
    },
  ],
  signatures: true,
  sections: [
    {
      columns: [
        { header: 'التاريخ', kind: 'date' },
        { header: 'البيان', width: 32 },
        { header: 'المرجع', width: 13 },
        { header: 'الملف', width: 12 },
        { header: 'مدين', kind: 'money' },
        { header: 'دائن', kind: 'money' },
        { header: 'الرصيد', kind: 'money' },
      ],
      rows: st.lines.map((l) => [l.date, [l.kind, l.description].filter(Boolean).join(' · '), l.reference, l.fileNo, Number(l.debit) || null, Number(l.credit) || null, l.balance]),
      totals: [['', 'الإجمالي', '', '', st.totals.debit, st.totals.credit, st.totals.balance]],
      empty: 'لا توجد حركات بعد',
    },
  ],
});

/** One row per holder: مدين, دائن, then what is left: a debit balance or dues (مستحقات). */
function HolderList({ rows, onOpen, currency }: { rows: HolderRow[]; onOpen: (id: number) => void; currency: 'EGP' | 'USD' }) {
  const columns: Column<HolderRow>[] = [
    { header: 'الاسم', cell: (r) => <span className="font-semibold">{r.name}</span> },
    { header: 'عهد مفتوحة', cell: (r) => (r.openCustodies ? <Badge tone="gold">{r.openCustodies}</Badge> : <span className="text-muted">—</span>) },
    { header: 'عدد الحركات', cell: (r) => r.movements },
    { header: 'مدين', cell: (r) => <span className="font-semibold text-debit" dir="ltr">{money(r.debit, currency)}</span> },
    { header: 'دائن', cell: (r) => <span className="font-semibold text-credit" dir="ltr">{money(r.credit, currency)}</span> },
    {
      header: 'رصيد مدين',
      cell: (r) => (Number(r.balance) > 0 ? <b className="text-warning" dir="ltr">{money(r.balance, currency)}</b> : <span className="text-muted">—</span>),
    },
    {
      header: 'مستحقات',
      cell: (r) => (Number(r.balance) < 0 ? <b className="text-success" dir="ltr">{money(Math.abs(Number(r.balance)), currency)}</b> : <span className="text-muted">—</span>),
    },
    { header: 'آخر حركة', cell: (r) => <span className="whitespace-nowrap">{formatDate(r.lastDate)}</span> },
  ];
  const sum = (k: 'debit' | 'credit') => rows.reduce((s, r) => s + Number(r[k]), 0);
  const owed = rows.reduce((s, r) => s + Math.max(0, Number(r.balance)), 0);
  const dues = rows.reduce((s, r) => s + Math.max(0, -Number(r.balance)), 0);
  return (
    <div className="space-y-3">
      <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} empty="لا توجد حركات بعد" onRowClick={(r) => onOpen(r.id)} />
      {rows.length > 1 && (
        <div className="card grid gap-3 p-4 text-sm sm:grid-cols-4">
          <div>
            مدين: <b className="text-debit" dir="ltr">{money(sum('debit'), currency)}</b>
          </div>
          <div>
            دائن: <b className="text-credit" dir="ltr">{money(sum('credit'), currency)}</b>
          </div>
          <div>
            رصيد مدين: <b className="text-warning" dir="ltr">{money(owed, currency)}</b>
          </div>
          <div>
            مستحقات: <b className="text-success" dir="ltr">{money(dues, currency)}</b>
          </div>
        </div>
      )}
    </div>
  );
}

/** The clearers as the office's sheet: operations, what was spent, open custodies, paid, dues. */
type ClearerRow = Holders['clearers'][number];
const ratio = (r: ClearerRow) => (r.operations?.total ? `${Math.round((r.operations.settled / r.operations.total) * 100)}%` : '—');
const whole = (v: string | number | undefined) => (v === undefined ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 }));
function ClearerList({ rows, onOpen }: { rows: ClearerRow[]; onOpen: (id: number) => void }) {
  const amount = (label: string, of: (t: NonNullable<ClearerRow['totals']>) => string) => ({
    header: label,
    cell: (r: ClearerRow) => (
      <span dir="ltr" className="whitespace-nowrap">
        {whole(r.totals && of(r.totals))}
      </span>
    ),
  });
  const columns: Column<ClearerRow>[] = [
    { header: 'المستخلص', cell: (r) => <span className="font-semibold">{r.name}</span> },
    { header: 'العمليات', cell: (r) => (r.operations ? `${r.operations.settled} / ${r.operations.total}` : '—') },
    { header: 'نسبة التصفية', cell: (r) => ratio(r) },
    { header: 'الحاويات', cell: (r) => r.totals?.containers ?? '—' },
    amount('الفئة', (t) => t.fee),
    amount('المصروف نقدي', (t) => t.cash),
    amount('المصروف فيزا', (t) => t.card),
    amount('إجمالي التصفية', (t) => t.settled),
    {
      header: 'عهد مفتوحة',
      cell: (r) =>
        r.openCustodies ? (
          <span>
            <Badge tone="gold">{r.openCustodies}</Badge> <b dir="ltr">{money(r.openTotal ?? 0, 'EGP')}</b>
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    amount('المسدد له', (t) => t.paid),
    { header: 'آخر سداد', cell: (r) => <span className="whitespace-nowrap">{r.totals?.lastPaid ? formatDate(r.totals.lastPaid) : '—'}</span> },
    {
      header: 'المستحقات',
      cell: (r) => (
        <span className="whitespace-nowrap">
          <b className={dueTone(r.balance)} dir="ltr">
            {money(r.balance, 'EGP')}
          </b>{' '}
          <span className="text-xs text-muted">{sideOf(r.balance)}</span>
        </span>
      ),
    },
  ];
  const sum = (f: (r: ClearerRow) => number) => rows.reduce((t, r) => t + f(r), 0);
  return (
    <div className="space-y-3">
      <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} empty="لا يوجد مستخلصون" onRowClick={(r) => onOpen(r.id)} />
      {rows.length > 1 && (
        <div className="card grid gap-3 p-4 text-sm sm:grid-cols-3">
          <div>
            عهد مفتوحة: <b dir="ltr">{money(sum((r) => Number(r.openTotal ?? 0)), 'EGP')}</b>
          </div>
          <div>
            دائن: <b className="text-success" dir="ltr">{money(sum((r) => Math.max(0, Number(r.balance))), 'EGP')}</b>
          </div>
          <div>
            مدين: <b className="text-danger" dir="ltr">{money(sum((r) => Math.max(0, -Number(r.balance))), 'EGP')}</b>
          </div>
        </div>
      )}
    </div>
  );
}

const clearersReport = (rows: ClearerRow[]): TableReport => ({
  title: 'ملخص المستخلصين',
  filters: [],
  signatures: true,
  sections: [
    {
      columns: [
        { header: 'المستخلص', width: 22 },
        { header: 'العمليات', kind: 'number' },
        { header: 'تمت تصفيتها', kind: 'number' },
        { header: 'نسبة التصفية', width: 10 },
        { header: 'الحاويات', kind: 'number' },
        { header: 'الفئة', kind: 'money' },
        { header: 'المصروف نقدي', kind: 'money' },
        { header: 'المصروف فيزا', kind: 'money' },
        { header: 'إجمالي التصفية', kind: 'money' },
        { header: 'عهد مفتوحة', kind: 'number' },
        { header: 'قيمتها', kind: 'money' },
        { header: 'المسدد له', kind: 'money' },
        { header: 'آخر سداد', kind: 'date' },
        { header: 'المستحقات', kind: 'money' },
      ],
      rows: rows.map((r) => [
        r.name,
        r.operations?.total ?? null,
        r.operations?.settled ?? null,
        ratio(r),
        r.totals?.containers ?? null,
        r.totals?.fee ?? null,
        r.totals?.cash ?? null,
        r.totals?.card ?? null,
        r.totals?.settled ?? null,
        r.openCustodies || null,
        Number(r.openTotal ?? 0) || null,
        r.totals?.paid ?? null,
        r.totals?.lastPaid ?? null,
        r.balance,
      ]),
      empty: 'لا يوجد مستخلصون',
    },
  ],
});

function ClearerDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { data, error } = useClearerStatement(id);
  return (
    <Drawer open={id !== null} onClose={onClose} width="max-w-5xl" title={data ? `حساب المستخلص ${data.holder.name}` : 'حساب المستخلص'}>
      {error ? <ErrorBox error={error} /> : null}
      {!data && !error && <div className="h-40 rounded-2xl shimmer" />}
      {data && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <ReportButton build={() => clearerStatementReport(data)} />
          </div>
          <ClearerStatementView st={data} office />
        </div>
      )}
    </Drawer>
  );
}

function StatementDrawer({ kind, id, onClose }: { kind: Tab | null; id: number | null; onClose: () => void }) {
  const { data, error } = useStatement(kind, id);
  return (
    <Drawer open={!!kind} onClose={onClose} width="max-w-4xl" title={data ? `كشف حساب ${data.holder.name}` : 'كشف الحساب'}>
      {error ? <ErrorBox error={error} /> : null}
      {!data && !error && <div className="h-40 rounded-2xl shimmer" />}
      {data && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <ReportButton build={() => statementReport(data)} />
          </div>
          <StatementTable statement={data} />
        </div>
      )}
    </Drawer>
  );
}

/** A clearer's own statement (their account sees nothing else). */
function MyStatement() {
  const { data, error } = useClearerStatement('me');
  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="h-40 rounded-2xl shimmer" />;
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <ReportButton build={() => clearerStatementReport(data)} />
      </div>
      <ClearerStatementView st={data} />
    </div>
  );
}

export default function LedgersPage() {
  const { can } = useAuth();
  const all = can('finance.ledgers.view');
  const { data, error } = useHolders(all);
  const [tab, setTab] = useState<Tab>('clearers');
  const navigate = useNavigate();
  const [open, setOpen] = useState<{ kind: Tab; id: number | null } | null>(null);

  if (!all) {
    return (
      <>
        <PageHeader title="كشف حسابي" />
        <MyStatement />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="كشوف الحساب"
        actions={
          data &&
          tab !== 'stats' && (
            <ReportButton
              build={() =>
                tab === 'way-out'
                  ? holdersReport(tab, data.wayOut ? [{ id: 0, name: 'معاملة دولاري', ...data.wayOut }] : [], 'USD')
                  : tab === 'clearers'
                    ? clearersReport(data.clearers)
                    : holdersReport(tab, data.agents, 'EGP')
              }
            />
          )
        }
      />
      <div className="mb-4">
        <FormTabs
          tabs={[
            { key: 'clearers', label: 'المستخلصون', count: data?.clearers.length },
            { key: 'agents', label: 'المندوبون', count: data?.agents.length },
            { key: 'way-out', label: 'معاملة دولاري' },
            { key: 'stats', label: 'إحصائيات المستخلصين' },
          ]}
          active={tab}
          onChange={setTab}
          layoutId="ledgers-tab"
        />
      </div>
      {error ? <ErrorBox error={error} /> : null}
      {!data && !error && <div className="h-40 rounded-2xl shimmer" />}
      {data && tab === 'clearers' && (
        <>
          <ClearerList rows={data.clearers} onOpen={(id) => navigate(`/ledgers/clearers/${id}`)} />
          <ClearerReports />
        </>
      )}
      {tab === 'stats' && <ClearerStats onOpenClearer={(id) => navigate(`/ledgers/clearers/${id}`)} />}
      {data && tab === 'agents' && <HolderList rows={data.agents} currency="EGP" onOpen={(id) => setOpen({ kind: 'agents', id })} />}
      {data && tab === 'way-out' &&
        (data.wayOut ? (
          <HolderList rows={[{ id: 0, name: 'معاملة دولاري', ...data.wayOut }]} currency="USD" onOpen={() => setOpen({ kind: 'way-out', id: null })} />
        ) : (
          <EmptyState compact text="لا توجد معاملات دولاري بعد" />
        ))}
      <StatementDrawer kind={open && open.kind !== 'clearers' ? open.kind : null} id={open?.id ?? null} onClose={() => setOpen(null)} />
      <ClearerDrawer id={open?.kind === 'clearers' ? open.id : null} onClose={() => setOpen(null)} />
    </>
  );
}
