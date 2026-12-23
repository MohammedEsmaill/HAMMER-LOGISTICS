import { CalendarPlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ReportButton } from '@/components/report/ReportButton';
import type { TableReport } from '@/components/report/table-report';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { Badge, IconButton, PageHeader } from '@/components/ui/misc';
import { MultiSelect } from '@/components/ui/MultiSelect';
import { SearchInput } from '@/components/ui/SearchInput';
import { FilterCard } from '@/components/ui/FilterBar';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { toastError } from '@/lib/mutations';
import { useClientOptions, useFactories } from '../shipments/api';
import { pickable, usePorts } from '../lookups/api';
import { ACID_STATUS, acidsApi, REGIMES, useAcids, type Acid, type AcidInput, type AcidStatus } from './api';

interface Filters {
  status: string[];
  client: string[];
  factory: string[];
  port: string[];
  regime: string[];
  from: string;
  to: string;
  search: string;
}
const EMPTY: Filters = { status: [], client: [], factory: [], port: [], regime: [], from: '', to: '', search: '' };
const today = () => new Date().toISOString().slice(0, 10);
type Form = Omit<AcidInput, 'clientId' | 'factoryId' | 'dischargePortId'> & { clientId: number | ''; factoryId: number | ''; dischargePortId: number | '' };
const BLANK: Form = { acidNo: '', clientId: '', factoryId: '', shipper: '', dischargePortId: '', issuedOn: today(), regime: 'FINAL', notes: '' };

/**
 * «أرقام ACID»: the numbers booked on Nafeza for a proforma invoice, before the
 * shipment exists. Six months from the issue (or the last extension) the row asks for
 * «مد فترة»; a shipment registered with the number removes it.
 */
export default function AcidsPage() {
  const qc = useQueryClient();
  const [f, setF] = useState<Filters>(EMPTY);
  const set = (patch: Partial<Filters>) => setF((x) => ({ ...x, ...patch }));
  const { data, isLoading, error } = useAcids(f);
  const { data: everything } = useAcids({});
  const { data: clients = [] } = useClientOptions('IMPORT');
  const { data: ports = [] } = usePorts({ egyptian: true });
  const [editing, setEditing] = useState<Acid | 'new' | null>(null);
  const [form, setForm] = useState<Form>(BLANK);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Acid | null>(null);
  const [extending, setExtending] = useState<Acid | null>(null);
  const [extendOn, setExtendOn] = useState(today());
  const refresh = () => qc.invalidateQueries({ queryKey: ['nafeza', 'acids'] });

  const all = everything?.items ?? [];
  const rows = data?.items ?? [];
  const c = everything?.counts;
  const uniq = <T,>(list: T[], key: (t: T) => string, label: (t: T) => string) =>
    [...new Map(list.map((t) => [key(t), label(t)])).entries()].map(([value, label]) => ({ value, label }));
  const opts = useMemo(
    () => ({
      status: (Object.keys(ACID_STATUS) as AcidStatus[]).map((s) => ({ value: s, label: ACID_STATUS[s].label })),
      client: uniq(all, (a) => String(a.client.id), (a) => a.client.name),
      factory: uniq(all, (a) => String(a.factory.id), (a) => a.factory.name),
      port: uniq(all.filter((a) => a.dischargePort), (a) => String(a.dischargePort!.id), (a) => a.dischargePort!.name),
      regime: Object.entries(REGIMES).map(([value, label]) => ({ value, label })),
    }),
    [all],
  );
  const FILTERS: { key: keyof typeof opts; label: string }[] = [
    { key: 'status', label: 'الحالة' },
    { key: 'client', label: 'العميل' },
    { key: 'factory', label: 'المصنع' },
    { key: 'port', label: 'الميناء' },
    { key: 'regime', label: 'النظام' },
  ];
  const words = [
    ...FILTERS.filter((x) => f[x.key].length).map((x) => ({ key: x.key as string, text: `${x.label}: ${f[x.key].map((v) => opts[x.key].find((o) => o.value === v)?.label ?? v).join('، ')}` })),
    ...(f.from || f.to ? [{ key: 'dates', text: `تاريخ الإصدار: ${f.from ? formatDate(f.from) : '…'} — ${f.to ? formatDate(f.to) : '…'}` }] : []),
    ...(f.search ? [{ key: 'search', text: `بحث: «${f.search}»` }] : []),
  ];
  const clear = (key: string) => (key === 'dates' ? set({ from: '', to: '' }) : key === 'search' ? set({ search: '' }) : set({ [key]: [] } as Partial<Filters>));

  const { data: factories = [] } = useFactories(form.clientId ? Number(form.clientId) : undefined);
  const open = (a: Acid | 'new') => {
    setEditing(a);
    setForm(
      a === 'new'
        ? BLANK
        : {
            acidNo: a.acidNo,
            clientId: a.client.id,
            factoryId: a.factory.id,
            shipper: a.shipper,
            dischargePortId: a.dischargePort?.id ?? '',
            issuedOn: a.issuedOn.slice(0, 10),
            regime: a.regime,
            notes: a.notes ?? '',
          },
    );
  };
  const save = async () => {
    if (!/^\d{19}$/.test(form.acidNo)) return toast.error('رقم ACID يجب أن يكون 19 رقماً');
    if (!form.clientId || !form.factoryId) return toast.error('اختر العميل والمصنع');
    if (form.shipper.trim().length < 2) return toast.error('اكتب اسم الشاحن (المورد)');
    setBusy(true);
    try {
      const body: AcidInput = { ...form, clientId: Number(form.clientId), factoryId: Number(form.factoryId), dischargePortId: form.dischargePortId ? Number(form.dischargePortId) : null, notes: form.notes?.trim() || null };
      if (editing === 'new') await acidsApi.create(body);
      else if (editing) await acidsApi.update(editing.id, body);
      await refresh();
      toast.success('تم الحفظ');
      setEditing(null);
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  };

  const report = (): TableReport => ({
    title: 'أرقام ACID',
    filters: words.map((w) => w.text),
    summary: [
      { label: 'العدد', value: String(rows.length) },
      { label: 'مد فترة', value: String(rows.filter((r) => r.status === 'EXTEND').length) },
      { label: 'تقرب من 6 شهور', value: String(rows.filter((r) => r.status === 'NEAR').length) },
    ],
    sections: [
      {
        columns: [
          { header: 'العميل / المصنع', width: 20 },
          { header: 'الشاحن', width: 16 },
          { header: 'الميناء', width: 11 },
          { header: 'رقم ACID', width: 21 },
          { header: 'تاريخ الإصدار', kind: 'date' },
          { header: 'آخر مد', kind: 'date' },
          { header: 'النظام', width: 9 },
          { header: 'الحالة', width: 14 },
          { header: 'ملاحظات', width: 16 },
        ],
        rows: rows.map((r) => [`${r.client.name} · ${r.factory.name}`, r.shipper, r.dischargePort?.name, r.acidNo, r.issuedOn.slice(0, 10), r.extendedOn?.slice(0, 10), REGIMES[r.regime], ACID_STATUS[r.status].label, r.notes]),
        empty: 'لا توجد أرقام',
      },
    ],
  });

  const columns: Column<Acid>[] = [
    {
      header: 'العميل / المصنع',
      cell: (a) => (
        <div>
          <b>{a.client.name}</b>
          <div className="text-xs text-muted">{a.factory.name}</div>
        </div>
      ),
    },
    { header: 'الشاحن (المورد)', cell: (a) => a.shipper },
    { header: 'الميناء', cell: (a) => a.dischargePort?.name ?? <span className="text-muted">—</span> },
    { header: 'رقم ACID', cell: (a) => <span className="font-mono tracking-wide" dir="ltr">{a.acidNo}</span> },
    {
      header: 'تاريخ الإصدار',
      cell: (a) => (
        <div>
          {formatDate(a.issuedOn)}
          {a.extendedOn && <div className="text-xs text-muted">مُدّ {formatDate(a.extendedOn)} · {a.extendedBy}</div>}
        </div>
      ),
    },
    { header: 'النظام', cell: (a) => REGIMES[a.regime] },
    {
      header: 'الحالة',
      cell: (a) => (
        <div>
          <Badge tone={ACID_STATUS[a.status].tone}>{ACID_STATUS[a.status].label}</Badge>
          <div className="text-xs text-muted">{a.daysLeft > 0 ? `باقي ${a.daysLeft} يوم على 6 شهور` : `عدّى ${-a.daysLeft} يوم`}</div>
        </div>
      ),
    },
    { header: 'سجّله', cell: (a) => <span className="text-xs text-muted">{a.createdBy}</span> },
    {
      header: '',
      cell: (a) => (
        <span className="flex items-center justify-end gap-1">
          {a.status !== 'ISSUED' && (
            <Button
              variant="ghost"
              className="h-8 whitespace-nowrap px-3 text-xs"
              icon={<CalendarPlus className="size-3.5" />}
              onClick={(e) => {
                e.stopPropagation();
                setExtendOn(today());
                setExtending(a);
              }}
            >
              تم المد
            </Button>
          )}
          <IconButton label={`تعديل ${a.acidNo}`} onClick={() => open(a)}>
            <Pencil className="size-3.5" />
          </IconButton>
          <IconButton label={`حذف ${a.acidNo}`} onClick={() => setDeleting(a)}>
            <Trash2 className="size-3.5" />
          </IconButton>
        </span>
      ),
    },
  ];

  const Stat = ({ label, value, tone = '' }: { label: string; value: number | undefined; tone?: string }) => (
    <div className="card px-4 py-3">
      <div className="text-xs text-muted">{label}</div>
      <div className={`text-2xl font-extrabold ${tone}`}>{value ?? '—'}</div>
    </div>
  );

  return (
    <>
      <PageHeader
        title="أرقام ACID"
        actions={
          <>
            <ReportButton build={report} count={rows.length} />
            <Button className="page-primary" icon={<Plus className="size-4" />} onClick={() => open('new')}>
              ACID جديد
            </Button>
          </>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="إجمالي المحجوز" value={c?.all} />
        <Stat label="تم إصدار ACID" value={c?.ISSUED} tone="text-success" />
        <Stat label="مد فترة (أكثر من 6 شهور)" value={c?.EXTEND} tone="text-danger" />
        <Stat label="تقرب من 6 شهور (15 يوماً)" value={c?.NEAR} tone="text-warning" />
      </div>
      <FilterCard
        search={<SearchInput value={f.search} onChange={(search) => set({ search })} placeholder="رقم ACID أو الشاحن أو العميل أو المصنع" />}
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
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {FILTERS.map((x) => (
            <MultiSelect key={x.key} label={x.label} options={opts[x.key]} value={f[x.key]} onChange={(v) => set({ [x.key]: v } as Partial<Filters>)} />
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <TextField label="أُصدر من" type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} />
          </div>
          <div className="w-40">
            <TextField label="إلى" type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} />
          </div>
        </div>
      </FilterCard>
      <DataTable columns={columns} rows={rows} rowKey={(a) => a.id} loading={isLoading} error={error} empty="لا توجد أرقام ACID" />
      <p className="mt-3 text-xs text-muted">عند تسجيل شحنة بنفس رقم الـ ACID يُحذف السطر من هنا تلقائياً (ويبقى في سجل التعديلات). تاريخ الإصدار يبقى هنا فقط.</p>

      <Drawer
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'ACID جديد' : 'تعديل ACID'}
        subtitle="العميل اتفق مع المورد على فاتورة مبدئية، واتحجز رقم ACID على نافذة"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              إلغاء
            </Button>
            <Button loading={busy} onClick={() => void save()}>
              حفظ
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <SelectField label="العميل" placeholder="اختر العميل" options={clients.map((x) => ({ value: x.id, label: x.name }))} value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value ? Number(e.target.value) : '', factoryId: '' })} />
          <SelectField label="المصنع" placeholder={form.clientId ? 'اختر المصنع' : 'اختر العميل أولاً'} options={factories.map((x) => ({ value: x.id, label: x.name }))} value={form.factoryId} onChange={(e) => setForm({ ...form, factoryId: e.target.value ? Number(e.target.value) : '' })} />
          <TextField label="الشاحن (المورد)" dir="ltr" value={form.shipper} onChange={(e) => setForm({ ...form, shipper: e.target.value })} />
          <SelectField label="ميناء الوصول (اختياري)" placeholder="بدون" options={pickable(ports, form.dischargePortId).map((p) => ({ value: p.id, label: p.name }))} value={form.dischargePortId} onChange={(e) => setForm({ ...form, dischargePortId: e.target.value ? Number(e.target.value) : '' })} />
          <TextField label="رقم ACID (19 رقماً)" dir="ltr" inputMode="numeric" maxLength={19} value={form.acidNo} onChange={(e) => setForm({ ...form, acidNo: e.target.value.replace(/\D/g, '') })} />
          <TextField label="تاريخ الإصدار" type="date" max={today()} value={form.issuedOn} onChange={(e) => setForm({ ...form, issuedOn: e.target.value })} />
          <div>
            <div className="mb-1.5 text-sm font-medium text-muted">النظام الجمركي</div>
            <div className="grid grid-cols-2 gap-2" role="radiogroup">
              {(Object.keys(REGIMES) as (keyof typeof REGIMES)[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={form.regime === r}
                  onClick={() => setForm({ ...form, regime: r })}
                  className={`focus-ring rounded-xl border px-3 py-2.5 text-sm font-semibold ${form.regime === r ? 'border-gold bg-gold/12 text-gold' : 'border-line text-muted hover:border-gold/40'}`}
                >
                  {REGIMES[r]}
                </button>
              ))}
            </div>
          </div>
          <TextField label="ملاحظات (اختياري)" value={form.notes ?? ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <p className="rounded-xl border border-dashed border-gold/40 bg-gold/5 p-3 text-xs leading-6 text-gold">
            الرقم لا يتكرر، ولا يُقبل رقم مسجّل على شحنة. بعد 6 شهور من الإصدار (أو من آخر مد) تصبح الحالة «مد فترة» تلقائياً، مع تنبيه قبلها بـ 15 يوماً.
          </p>
        </div>
      </Drawer>

      <Drawer
        open={!!extending}
        onClose={() => setExtending(null)}
        title="تم المد"
        subtitle={extending ? `ACID ${extending.acidNo}` : undefined}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setExtending(null)}>
              إلغاء
            </Button>
            <Button
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await acidsApi.extend(extending!.id, extendOn);
                  await refresh();
                  toast.success('سُجّل المد: الـ 6 شهور تبدأ من جديد');
                  setExtending(null);
                } catch (e) {
                  toastError(e);
                } finally {
                  setBusy(false);
                }
              }}
            >
              تسجيل المد
            </Button>
          </div>
        }
      >
        <TextField label="تاريخ المد على نافذة" type="date" max={today()} value={extendOn} onChange={(e) => setExtendOn(e.target.value)} />
        <p className="mt-2 text-xs text-muted">الـ 6 شهور تُحسب من جديد من هذا التاريخ.</p>
      </Drawer>

      <ConfirmDialog
        open={!!deleting}
        title="حذف رقم ACID"
        message={`سيُحذف ${deleting?.acidNo} من الصفحة (الصفقة اتلغت). يبقى في سجل التعديلات.`}
        confirmLabel="حذف"
        onConfirm={async () => {
          await acidsApi.remove(deleting!.id);
          await refresh();
        }}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
