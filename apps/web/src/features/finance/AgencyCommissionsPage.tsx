import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Settings2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { Badge, PageHeader } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { toastError } from '@/lib/mutations';
import { FormTabs } from '../shipments/FormTabs';
import { CommissionPayDrawer } from './AccountantForms';
import { money } from './api';

type Group = 'HAMMER' | 'WAY_OUT';

interface Row {
  id: number;
  group: Group;
  amount: string;
  permitDate: string;
  shipment: {
    id: number;
    fileNo: string;
    hblNumber: string | null;
    mblNumber: string | null;
    client: { name: string; specialCase: boolean };
    carrier: { name: string } | null;
  };
}

interface Listing {
  groups: { group: Group; name: string; rate: number; count: number; total: string; rows: Row[] }[];
  payments: { expenseId: number; date: string; group: Group; name: string; amount: string; status: string; rows: Row[] }[];
}

const STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' | 'muted' }> = {
  APPROVED: { label: 'معتمد', tone: 'success' },
  PENDING: { label: 'قيد الاعتماد', tone: 'warning' },
  REVIEWED: { label: 'قيد الاعتماد', tone: 'warning' },
  MANAGER_APPROVED: { label: 'قيد الاعتماد', tone: 'warning' },
  REJECTED: { label: 'مرفوض', tone: 'danger' },
};

const KEY = ['finance', 'agency-commissions'];

/**
 * عمولات التوكيلات: every permit collected (تاريخ سحب الإذن) owes each group (جروب هامر,
 * جروب واي آوت) its commission, whatever the client. The chosen
 * permits are paid by a general expense (item «عمولات») and leave the list for the log.
 */
export default function AgencyCommissionsPage() {
  const { can } = useAuth();
  const mayPay = can('finance.expenses.manage') || can('finance.bank.record');
  const { data, isLoading, error } = useQuery({ queryKey: KEY, queryFn: () => api.get<Listing>('/finance/agency-commissions') });
  const [tab, setTab] = useState<Group | 'LOG'>('HAMMER');
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [paying, setPaying] = useState(false);
  const [rates, setRates] = useState(false);

  const group = data?.groups.find((g) => g.group === tab);
  const rows = group?.rows ?? [];
  const chosen = rows.filter((r) => picked.has(r.id));
  const chosenTotal = chosen.reduce((s, r) => s + Number(r.amount), 0);
  const left = rows.length - chosen.length;
  const leftTotal = Number(group?.total ?? 0) - chosenTotal;

  const pick = (id: number, on: boolean) =>
    setPicked((p) => {
      const next = new Set(p);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const all = rows.length > 0 && chosen.length === rows.length;
  const switchTab = (t: Group | 'LOG') => {
    setTab(t);
    setPicked(new Set());
  };

  const columns: Column<Row>[] = [
    ...(mayPay
      ? [
          {
            header: 'تحديد',
            headerCell: (
              <input
                type="checkbox"
                aria-label="تحديد الكل"
                className="size-4 accent-[var(--gold)]"
                checked={all}
                onChange={(e) => setPicked(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())}
              />
            ),
            className: 'w-0',
            cell: (r: Row) => (
              <input type="checkbox" aria-label={`تحديد ${r.shipment.fileNo}`} className="size-4 accent-[var(--gold)]" checked={picked.has(r.id)} onChange={(e) => pick(r.id, e.target.checked)} />
            ),
          } satisfies Column<Row>,
        ]
      : []),
    { header: 'تاريخ سحب الإذن', cell: (r) => <bdi>{formatDate(r.permitDate)}</bdi> },
    {
      header: 'الملف',
      cell: (r) => (
        <Link to={`/shipments/${r.shipment.id}`} className="font-semibold text-gold hover:underline" dir="ltr">
          {r.shipment.fileNo}
        </Link>
      ),
    },
    { header: 'البوليصة', cell: (r) => <bdi className="font-mono text-sm">{r.shipment.mblNumber ?? r.shipment.hblNumber ?? '—'}</bdi> },
    {
      header: 'العميل',
      cell: (r) => (
        <span className="flex flex-wrap items-center gap-1.5">
          {r.shipment.client.name}
          {r.shipment.client.specialCase && <Badge tone="gold">حالة خاصة</Badge>}
        </span>
      ),
    },
    { header: 'التوكيل', cell: (r) => r.shipment.carrier?.name ?? '—' },
    { header: 'العمولة', cell: (r) => <b dir="ltr">{money(r.amount)}</b> },
  ];

  const tabs = useMemo(
    () => [
      ...(data?.groups ?? []).map((g) => ({ key: g.group as Group | 'LOG', label: g.name, count: g.count || undefined })),
      { key: 'LOG' as const, label: 'المصروف (السجل)', count: data?.payments.length || undefined },
    ],
    [data],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="عمولات التوكيلات"
        actions={
          can('lookups.manage') && data ? (
            <Button variant="ghost" icon={<Settings2 className="size-4" />} onClick={() => setRates(true)}>
              قيمة الإذن
            </Button>
          ) : null
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(data?.groups ?? []).map((g) => (
          <button
            key={g.group}
            type="button"
            onClick={() => switchTab(g.group)}
            className={`card p-4 text-start transition ${tab === g.group ? 'border-gold/60 ring-1 ring-gold/30' : 'hover:border-gold/40'}`}
          >
            <div className="text-xs text-muted">{g.name} · المستحق</div>
            <div className="mt-1 text-2xl font-bold text-gold" dir="ltr" style={{ textAlign: 'right' }}>
              {money(g.total)}
            </div>
            <div className="mt-1 text-xs text-muted">
              {g.count} إذن · {money(g.rate)} للإذن
            </div>
          </button>
        ))}
      </div>

      <FormTabs tabs={tabs} active={tab} onChange={switchTab} layoutId="commission-tab" />

      {tab !== 'LOG' ? (
        <div className="space-y-3">
          <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} loading={isLoading} error={error} empty="لا توجد أذونات مستحقة" />
          {mayPay && rows.length > 0 && (
            <div className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink px-4 py-3 text-surface lg:bottom-4">
              <span className="text-sm">
                محدد <b className="text-gold">{chosen.length}</b> إذن · <b className="text-gold">{money(chosenTotal)}</b>
                {chosen.length > 0 && left > 0 && (
                  <span className="opacity-70">
                    {' '}
                    — الباقي ({left} · {money(leftTotal)}) يبقى مستحقاً
                  </span>
                )}
              </span>
              <Button disabled={!chosen.length} onClick={() => setPaying(true)}>
                صرف المحدد
              </Button>
            </div>
          )}
        </div>
      ) : (
        <PaymentsLog payments={data?.payments ?? []} />
      )}

      {group && (
        <CommissionPayDrawer
          open={paying}
          onClose={() => {
            setPaying(false);
            setPicked(new Set());
          }}
          groupName={group.name}
          ids={chosen.map((r) => r.id)}
          amount={chosenTotal}
          cash={can('finance.expenses.manage')}
        />
      )}
      {data && <RatesDrawer open={rates} onClose={() => setRates(false)} groups={data.groups} />}
    </div>
  );
}

/** Each payment and the permits it paid; a cancelled one is gone from here (its permits owed again). */
function PaymentsLog({ payments }: { payments: Listing['payments'] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!payments.length) return <div className="card p-6 text-center text-muted">لم تُصرف عمولات بعد</div>;
  return (
    <div className="card divide-y divide-line">
      {payments.map((p) => {
        const st = STATUS[p.status] ?? { label: p.status, tone: 'muted' as const };
        return (
          <div key={p.expenseId}>
            <button
              type="button"
              onClick={() => setOpen(open === p.expenseId ? null : p.expenseId)}
              className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-start hover:bg-surface-2"
            >
              <bdi className="text-sm">{formatDate(p.date)}</bdi>
              <span className="font-semibold">{p.name}</span>
              <span className="text-sm text-muted">{p.rows.length} إذن</span>
              <b dir="ltr">{money(p.amount)}</b>
              <span className="text-sm text-muted">مصروف #{p.expenseId}</span>
              <Badge tone={st.tone}>{st.label}</Badge>
              <ChevronDown className={`ms-auto size-4 text-muted transition-transform ${open === p.expenseId ? 'rotate-180' : ''}`} />
            </button>
            {open === p.expenseId && (
              <div className="space-y-1 bg-surface-2/60 px-4 py-2 text-sm">
                {p.rows.map((r) => (
                  <div key={r.id} className="flex flex-wrap gap-x-4">
                    <bdi>{formatDate(r.permitDate)}</bdi>
                    <Link to={`/shipments/${r.shipment.id}`} className="text-gold hover:underline" dir="ltr">
                      {r.shipment.fileNo}
                    </Link>
                    <span>{r.shipment.client.name}</span>
                    <span className="text-muted">{r.shipment.carrier?.name}</span>
                    <b dir="ltr">{money(r.amount)}</b>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** What one permit earns each group, from now on (the CEO and the moderator). */
function RatesDrawer({ open, onClose, groups }: { open: boolean; onClose: () => void; groups: Listing['groups'] }) {
  const qc = useQueryClient();
  const [values, setValues] = useState<Record<Group, string>>(() => Object.fromEntries(groups.map((g) => [g.group, String(g.rate)])) as Record<Group, string>);
  const [busy, setBusy] = useState(false);
  const bad = groups.find((g) => !/^\d+(\.\d{1,2})?$/.test(values[g.group] ?? ''));
  const save = async () => {
    if (bad) return;
    setBusy(true);
    try {
      await api.put('/finance/agency-commissions/rates', { HAMMER: Number(values.HAMMER), WAY_OUT: Number(values.WAY_OUT) });
      await qc.invalidateQueries({ queryKey: KEY });
      onClose();
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="قيمة الإذن لكل جروب"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={busy} disabled={!!bad} onClick={save}>
            حفظ
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {groups.map((g) => (
          <TextField
            key={g.group}
            label={`${g.name} (جنيه للإذن)`}
            dir="ltr"
            inputMode="decimal"
            value={values[g.group] ?? ''}
            onChange={(e) => setValues((v) => ({ ...v, [g.group]: e.target.value.replace(/[^\d.]/g, '') }))}
          />
        ))}
        <p className="text-xs text-muted">القيمة الجديدة على الأذونات التي تُسجَّل من الآن؛ المستحق قبلها يبقى بقيمته.</p>
      </div>
    </Drawer>
  );
}
