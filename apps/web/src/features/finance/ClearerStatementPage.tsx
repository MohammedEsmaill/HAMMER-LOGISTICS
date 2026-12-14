import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { ReportButton } from '@/components/report/ReportButton';
import type { TableReport } from '@/components/report/table-report';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, PageHeader } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { HistoryDrawer } from '../audit/HistoryButton';
import type { HistoryKind } from '../audit/api';
import { FormTabs } from '../shipments/FormTabs';
import { money } from './api';
import { ClearerStatementView, clearerStatementReport, useClearerStatement } from './ClearerLedger';

type Tab = 'statement' | 'accounts' | 'shipments';
const TABS: { key: Tab; label: string }[] = [
  { key: 'statement', label: 'الحركات المجمّعة' },
  { key: 'accounts', label: 'الحسابات' },
  { key: 'shipments', label: 'الشحنات' },
];

interface Accounts {
  cards: { id: number; name: string; bankName: string | null; accountNumber: string | null; balance: string; lowBalanceAlert: string; isActive: boolean }[];
  accounts: { id: number; name: string; bankName: string | null; accountNumber: string | null; debitCard: boolean; isActive: boolean; count: number; total: string }[];
}
interface Movement {
  id: string;
  date: string;
  description: string;
  reference: string;
  shipment: { id: number; fileNo: string } | null;
  otherClearer: string | null;
  doc: { kind: HistoryKind; id: number } | null;
  in: string;
  out: string;
  balance: string;
}
interface Movements {
  title: string;
  balance: string | null;
  lines: Movement[];
}
interface ShipmentRow {
  id: number;
  fileNo: string;
  certificateNo: string | null;
  client: string;
  state: 'OPEN' | 'FINISHED';
  settlement: { id: number; settlementNo: string; date: string; approved: boolean; fee: string; cash: string; difference: string } | null;
  custodies: { id: number; custodyNo: string; amount: string; status: 'OPEN' | 'SETTLED'; issueDate: string }[];
  custodyTotal: string;
  items: { name: string; amount: string }[];
  cards: string;
  remaining: string;
}

type Picked = { kind: 'card' | 'account'; id: number };

const accountTitle = (a: { bankName: string | null; name: string; accountNumber: string | null }) => `${a.bankName ?? a.name}${a.accountNumber ? ` ·${a.accountNumber.slice(-4)}` : ''}`;

/**
 * «كشف المستخلص»: his figures, every movement, each of his accounts (the company's
 * cards in his name, his own bank accounts and debit visas) and his shipments under way
 * or finished, with their custodies and settlement items. Every row opens its source;
 * each part prints or goes to Excel.
 */
export default function ClearerStatementPage() {
  const id = Number(useParams().id);
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.key === params.get('tab'))?.key ?? 'statement') as Tab;
  const { data: st, error } = useClearerStatement(id);
  const { data: accounts } = useQuery({
    queryKey: ['finance', 'clearer-accounts', id],
    queryFn: () => api.get<Accounts>(`/finance/ledgers/clearers/${id}/accounts`),
  });
  const { data: shipments } = useQuery({
    queryKey: ['finance', 'clearer-shipments', id],
    queryFn: () => api.get<ShipmentRow[]>(`/finance/ledgers/clearers/${id}/shipments`),
  });
  if (error) return <ErrorBox error={error} />;
  if (!st) return <div className="h-40 rounded-2xl shimmer" />;

  const open = (shipments ?? []).filter((s) => s.state === 'OPEN');
  const finished = (shipments ?? []).filter((s) => s.state === 'FINISHED');
  const cardsTotal = (accounts?.cards ?? []).reduce((t, c) => t + Number(c.balance), 0);
  const kpis = [
    { label: Number(st.position.balance) >= 0 ? 'رصيده (له)' : 'رصيده (عليه)', value: money(Math.abs(Number(st.position.balance)), 'EGP') },
    { label: 'عهد مفتوحة', value: `${st.position.openCount} · ${money(st.position.openTotal, 'EGP')}` },
    { label: 'شحنات تحت التشغيل', value: String(open.length) },
    { label: 'شحنات منتهية', value: String(finished.length) },
    { label: 'رصيد كروته', value: money(cardsTotal, 'EGP') },
  ];

  return (
    <>
      <Link to="/ledgers" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-gold">
        <ArrowRight className="size-4" /> كشوف الحساب
      </Link>
      <PageHeader title={`كشف المستخلص · ${st.holder.name}`} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {kpis.map((k) => (
          <div key={k.label} className="card p-4">
            <div className="text-xs text-muted">{k.label}</div>
            <div className="mt-1 text-lg font-bold" dir="ltr" style={{ textAlign: 'right' }}>
              {k.value}
            </div>
          </div>
        ))}
      </div>
      <div className="mb-4">
        <FormTabs tabs={TABS} active={tab} onChange={(k) => setParams(k === 'statement' ? {} : { tab: k }, { replace: true })} layoutId="clearer-statement-tab" />
      </div>
      {tab === 'statement' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <ReportButton build={() => clearerStatementReport(st)} />
          </div>
          <ClearerStatementView st={st} office />
        </div>
      )}
      {tab === 'accounts' && accounts && <AccountsTab clearerId={id} clearer={st.holder.name} data={accounts} />}
      {tab === 'shipments' && shipments && <ShipmentsTab clearer={st.holder.name} rows={shipments} />}
    </>
  );
}

function AccountsTab({ clearerId, clearer, data }: { clearerId: number; clearer: string; data: Accounts }) {
  const navigate = useNavigate();
  const first: Picked | null = data.cards[0] ? { kind: 'card', id: data.cards[0].id } : data.accounts[0] ? { kind: 'account', id: data.accounts[0].id } : null;
  const [picked, setPicked] = useState<Picked | null>(first);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [history, setHistory] = useState<Movement | null>(null);
  const { data: moves, error } = useQuery({
    queryKey: ['finance', 'clearer-account', clearerId, picked, from, to],
    queryFn: () => api.get<Movements>(`/finance/ledgers/clearers/${clearerId}/accounts/${picked!.kind}/${picked!.id}`, { from: from || undefined, to: to || undefined }),
    enabled: !!picked,
  });
  const card = picked?.kind === 'card';
  const columns: Column<Movement>[] = [
    { header: 'التاريخ', cell: (m) => <span className="whitespace-nowrap">{formatDate(m.date)}</span> },
    {
      header: 'الحركة',
      cell: (m) => (
        <div>
          <span className="font-medium">{m.description}</span>
          {m.otherClearer && (
            <span className="ms-2">
              <Badge tone="warning">مستخلص آخر</Badge>
            </span>
          )}
        </div>
      ),
    },
    {
      header: 'الشحنة',
      cell: (m) =>
        m.shipment ? (
          <span dir="ltr">
            {m.shipment.fileNo}
            {m.otherClearer && <span className="text-xs text-muted"> · {m.otherClearer}</span>}
          </span>
        ) : (
          '—'
        ),
    },
    { header: 'المرجع', cell: (m) => <span dir="ltr">{m.reference || '—'}</span> },
    { header: card ? 'داخل' : 'حُوّل إليه', cell: (m) => (Number(m.in) ? <b className="text-success" dir="ltr">{money(m.in, 'EGP')}</b> : '—') },
    ...(card ? [{ header: 'خارج', cell: (m: Movement) => (Number(m.out) ? <b className="text-danger" dir="ltr">{money(m.out, 'EGP')}</b> : '—') }] : []),
    { header: card ? 'الرصيد' : 'الإجمالي', cell: (m) => <span dir="ltr">{money(m.balance, 'EGP')}</span> },
  ];
  const report = (): TableReport => ({
    title: `${moves?.title ?? 'حساب'} · ${clearer}`,
    filters: [from && `من ${from}`, to && `إلى ${to}`].filter(Boolean) as string[],
    summary: moves?.balance !== null && moves?.balance !== undefined ? [{ label: 'الرصيد الحالي', value: money(moves.balance, 'EGP') }] : undefined,
    sections: [
      {
        columns: [
          { header: 'التاريخ', kind: 'date' },
          { header: 'الحركة', width: 34 },
          { header: 'الشحنة' },
          { header: 'المرجع' },
          { header: card ? 'داخل' : 'حُوّل إليه', kind: 'money' },
          ...(card ? [{ header: 'خارج', kind: 'money' as const }] : []),
          { header: card ? 'الرصيد' : 'الإجمالي', kind: 'money' },
        ],
        rows: (moves?.lines ?? []).map((m) => [
          m.date.slice(0, 10),
          `${m.description}${m.otherClearer ? ` (مستخلص آخر: ${m.otherClearer})` : ''}`,
          m.shipment?.fileNo ?? '',
          m.reference,
          Number(m.in) || null,
          ...(card ? [Number(m.out) || null] : []),
          Number(m.balance),
        ]),
        empty: 'لا توجد حركات',
      },
    ],
  });

  const chip = (p: Picked, icon: string, title: string, sub: string, value: string) => {
    const on = picked?.kind === p.kind && picked.id === p.id;
    return (
      <button
        key={`${p.kind}-${p.id}`}
        type="button"
        onClick={() => setPicked(p)}
        className={`focus-ring flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-start text-sm ${on ? 'border-gold bg-gold/10' : 'border-line hover:border-gold/50'}`}
      >
        <span className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-gold/12">{icon}</span>
          <span>
            <span className="block font-medium" dir="ltr" style={{ textAlign: 'right' }}>
              {title}
            </span>
            <span className="block text-xs text-muted">{sub}</span>
          </span>
        </span>
        <b className="text-xs" dir="ltr">
          {value}
        </b>
      </button>
    );
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[280px_1fr]">
      <div className="card space-y-2 p-3">
        <p className="px-1 text-xs font-bold text-gold">حساباته</p>
        {data.cards.map((c) => chip({ kind: 'card', id: c.id }, '💳', c.name, 'فيزا Credit · أصل للشركة', money(c.balance, 'EGP')))}
        {data.accounts.map((a) => chip({ kind: 'account', id: a.id }, a.debitCard ? '💳' : '🏦', accountTitle(a), a.debitCard ? 'فيزا Debit' : 'حساب بنكي', `${a.count} تحويل`))}
        {!data.cards.length && !data.accounts.length && <p className="p-3 text-sm text-muted">لا توجد حسابات مسجلة له</p>}
      </div>
      <div className="card space-y-3 p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <b>{moves?.title ?? '—'}</b>
            {moves?.balance != null && <span className="ms-2 text-sm text-muted">الرصيد {money(moves.balance, 'EGP')}</span>}
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <TextField label="من" type="date" className="w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
            <TextField label="إلى" type="date" className="w-40" value={to} onChange={(e) => setTo(e.target.value)} />
            <ReportButton build={report} disabled={!moves} />
          </div>
        </div>
        {error ? <ErrorBox error={error} /> : null}
        <DataTable
          columns={columns}
          rows={moves?.lines}
          rowKey={(m) => m.id}
          loading={!!picked && !moves && !error}
          empty="لا توجد حركات"
          minWidth={600}
          onRowClick={(m) => (m.shipment ? navigate(`/shipment-accounts/${m.shipment.id}`) : m.doc ? setHistory(m) : undefined)}
        />
        <p className="text-xs text-muted">اضغط على الحركة لفتح الشحنة، أو سجل الحركة إن لم تكن على شحنة.</p>
      </div>
      {history?.doc && <HistoryDrawer kind={history.doc.kind} id={history.doc.id} title={`${history.description} ${history.reference}`} onClose={() => setHistory(null)} />}
    </div>
  );
}

function ShipmentsTab({ clearer, rows }: { clearer: string; rows: ShipmentRow[] }) {
  const navigate = useNavigate();
  const [state, setState] = useState<'OPEN' | 'FINISHED'>('OPEN');
  const shown = rows.filter((r) => r.state === state);
  const items = (r: ShipmentRow) => r.items.map((i) => `${i.name} ${money(i.amount, 'EGP')}`).join(' · ');
  const columns: Column<ShipmentRow>[] = [
    {
      header: 'الملف',
      cell: (r) => (
        <div>
          <b dir="ltr" className="whitespace-nowrap">
            {r.fileNo}
          </b>
          <div className="text-xs text-muted">{r.client}</div>
        </div>
      ),
    },
    { header: 'الشهادة', cell: (r) => (r.certificateNo ? <span dir="ltr">{r.certificateNo}</span> : '—') },
    {
      header: 'العهد',
      cell: (r) => (
        <div>
          <b dir="ltr">{money(r.custodyTotal, 'EGP')}</b>
          <div className="text-xs text-muted" dir="ltr">
            {r.custodies.map((c) => c.custodyNo).join('، ') || '—'}
          </div>
        </div>
      ),
    },
    ...(state === 'FINISHED'
      ? [
          { header: 'الفئة', cell: (r: ShipmentRow) => <span dir="ltr" className="whitespace-nowrap">{money(r.settlement?.fee ?? 0, 'EGP')}</span> },
          { header: 'بنود التصفية', cell: (r: ShipmentRow) => <span className="line-clamp-3 max-w-80 text-xs">{items(r) || '—'}</span> },
        ]
      : []),
    { header: 'الفيزا', cell: (r) => (Number(r.cards) ? <span dir="ltr" className="whitespace-nowrap">{money(r.cards, 'EGP')}</span> : '—') },
    {
      header: state === 'FINISHED' ? 'نتيجة التصفية' : 'معه الآن',
      cell: (r) => <Remaining value={r.remaining} finished={state === 'FINISHED'} />,
    },
    ...(state === 'FINISHED'
      ? [{ header: 'التصفية', cell: (r: ShipmentRow) => (r.settlement?.approved ? <Badge tone="success">معتمدة</Badge> : <Badge tone="warning">بالمراجعة</Badge>) }]
      : []),
  ];
  const report = (): TableReport => ({
    title: `شحنات ${clearer} · ${state === 'OPEN' ? 'تحت التشغيل' : 'منتهية'}`,
    filters: [],
    summary: [
      { label: 'عدد الشحنات', value: String(shown.length) },
      { label: 'قيمة العهد', value: money(shown.reduce((t, r) => t + Number(r.custodyTotal), 0), 'EGP') },
    ],
    sections: [
      {
        columns: [
          { header: 'الملف' },
          { header: 'العميل', width: 22 },
          { header: 'الشهادة' },
          { header: 'العهد', width: 18 },
          { header: 'قيمة العهد', kind: 'money' },
          ...(state === 'FINISHED' ? [{ header: 'الفئة', kind: 'money' as const }, { header: 'بنود التصفية', width: 44 }] : []),
          { header: 'الفيزا', kind: 'money' },
          { header: state === 'FINISHED' ? 'نتيجة التصفية' : 'معه الآن', width: 18 },
        ],
        rows: shown.map((r) => [
          r.fileNo,
          r.client,
          r.certificateNo ?? '',
          r.custodies.map((c) => c.custodyNo).join('، '),
          Number(r.custodyTotal),
          ...(state === 'FINISHED' ? [Number(r.settlement?.fee ?? 0), r.items.map((i) => `${i.name} ${Number(i.amount)}`).join(' · ')] : []),
          Number(r.cards) || null,
          remainingWords(r.remaining, state === 'FINISHED'),
        ]),
        empty: 'لا توجد شحنات',
      },
    ],
  });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1" role="radiogroup">
          {(
            [
              ['OPEN', `تحت التشغيل · ${rows.filter((r) => r.state === 'OPEN').length}`],
              ['FINISHED', `منتهية · ${rows.filter((r) => r.state === 'FINISHED').length}`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={state === k}
              onClick={() => setState(k)}
              className={`focus-ring rounded-lg px-4 py-2 text-sm font-semibold ${state === k ? 'gold-fill' : 'text-muted hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <ReportButton build={report} />
      </div>
      <DataTable columns={columns} rows={shown} rowKey={(r) => r.id} empty="لا توجد شحنات" minWidth={980} onRowClick={(r) => navigate(`/shipment-accounts/${r.id}`)} />
    </div>
  );
}

/** A settlement leaves something on him (عليه) or owed to him (له); under way, what he holds. */
function remainingWords(value: string, finished: boolean) {
  const n = Number(value);
  if (!finished) return money(n, 'EGP');
  if (!n) return 'متساوية';
  return `${n > 0 ? 'عليه' : 'له'} ${money(Math.abs(n), 'EGP')}`;
}

function Remaining({ value, finished }: { value: string; finished: boolean }) {
  const n = Number(value);
  if (!finished || !n) return <b dir="ltr">{remainingWords(value, finished)}</b>;
  return <b className={`whitespace-nowrap ${n > 0 ? 'text-danger' : 'text-success'}`}>{remainingWords(value, finished)}</b>;
}
