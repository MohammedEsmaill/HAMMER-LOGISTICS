import { ExpenseItemsTab } from './ExpenseItemsTab';
import { TransferPurposesTab } from './TransferPurposesTab';
import { ShipmentItemsTab } from './ShipmentItemsTab';
import { TransportItemsTab } from './TransportItemsTab';
import { ShipmentPapersTab } from './ShipmentPapersTab';
import { TransportRulesTab } from './TransportRulesTab';
import { BlTemplatesTab } from './BlTemplatesTab';
import { OfficesTab } from './OfficesTab';
import { NafezaListTab } from '../nafeza/NafezaListTab';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'motion/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useAuth } from '@/auth/auth-context';
import { useListState } from '@/lib/use-list-state';
import { FilterBar } from '@/components/ui/FilterBar';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Pagination } from '@/components/ui/Pagination';
import { usePageOf } from '@/lib/use-page-of';
import { PriceListsTab, type PriceTab } from './PriceListsTab';
import { ReleaseTipItemsTab } from './ReleaseTipItemsTab';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, IconButton, PageHeader } from '@/components/ui/misc';
import { SearchInput } from '@/components/ui/SearchInput';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { useAction } from '@/lib/mutations';
import { ApiError } from '@/lib/api-error';
import {
  KINDS,
  lookupKeys,
  lookupsApi,
  useCountries,
  useLookup,
  usePorts,
  type Country,
  type LookupRow,
  type Port,
  type SimpleLookup,
  type TransportKind,
} from './api';
import { matchesText } from '@/lib/search';

type Tab = 'ports' | SimpleLookup | 'countries' | PriceTab | 'expense-items' | 'transfer-purposes' | 'shipment-items' | 'transport-items' | 'shipment-papers' | 'transport-rules' | 'bl-templates' | 'offices' | 'nafeza-terms' | 'nafeza-agreements' | 'nafeza-holds' | 'nafeza-attachments' | 'release-tips';
/** The tabs that list lookup rows (not the countries or the price lists). */
type LookupTab = 'ports' | SimpleLookup;

const TABS: { key: Tab; label: string; kinded?: boolean }[] = [
  { key: 'ports', label: 'الموانئ والمطارات', kinded: true },
  { key: 'carriers', label: 'الخطوط وشركات الطيران', kinded: true },
  { key: 'storage-yards', label: 'الساحات والمخازن', kinded: true },
  { key: 'free-zones', label: 'المناطق الحرة' },
  { key: 'inspection-authorities', label: 'جهات الفحص' },
  { key: 'document-types', label: 'أوراق العملاء' },
  { key: 'shipment-papers', label: 'مستندات الشحنة' },
  { key: 'zones', label: 'المناطق' },
  { key: 'transport-rules', label: 'اختيار مورد النقل' },
  { key: 'declarants', label: 'مقدمُ البيان' },
  { key: 'countries', label: 'الدول' },
  { key: 'fee-rates', label: 'أتعاب المستخلص' },
  { key: 'settlement-receipts', label: 'إيصالات تصفية المستخلص' },
  { key: 'customs-offers', label: 'العروض الرقابية الجمركية' },
  { key: 'release-tips', label: 'بنود إكراميات الصرف' },
  { key: 'expense-items', label: 'بنود المصروفات' },
  { key: 'shipment-items', label: 'بنود الشحنة' },
  { key: 'transfer-purposes', label: 'أغراض التحويل' },
  { key: 'transport-items', label: 'بنود النقل' },
  { key: 'bl-templates', label: 'قوالب البوالص' },
  { key: 'offices', label: 'المكاتب والأقسام' },
  { key: 'nafeza-terms', label: 'أنواع التعاقد' },
  { key: 'nafeza-agreements', label: 'اتفاقيات الإعفاء' },
  { key: 'nafeza-holds', label: 'عوائق النافذة' },
  { key: 'nafeza-attachments', label: 'مرفقات وبنود النافذة' },
];

const SINGULAR: Record<LookupTab, string> = {
  ports: 'ميناء / مطار',
  carriers: 'خط / شركة طيران',
  'storage-yards': 'ساحة / مخزن',
  'free-zones': 'منطقة حرة',
  'inspection-authorities': 'جهة فحص',
  'document-types': 'نوع مستند',
  declarants: 'مقدم بيان',
  zones: 'منطقة',
  'transport-suppliers': 'مورد نقل',
};

const KIND_OPTIONS = Object.entries(KINDS).map(([value, label]) => ({ value, label }));

const optionalId = z.preprocess((v) => (v === '' || v == null ? undefined : v), z.coerce.number().int().positive().optional());

const formSchema = z.object({
  name: z.string().trim().min(2, 'الاسم حرفان على الأقل').max(150),
  kind: z.enum(['SEA', 'AIR']).optional(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z]{2}[A-Z0-9]{3}|[A-Z]{3})$/, 'الكود UN/LOCODE (EGALY) أو IATA (CAI)')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  countryId: optionalId,
  portId: optionalId,
  storageFreeDays: z.preprocess(
    (v) => (v === '' || v == null ? undefined : v),
    z.coerce.number({ message: 'عدد أيام' }).int('عدد أيام صحيح').min(0, 'من 0 لـ 365').max(365, 'من 0 لـ 365').optional(),
  ),
  transportGroup: z.string().trim().max(60).optional(),
  trackingUrl: z
    .string()
    .trim()
    .max(300)
    .regex(/^(https:\/\/\S+)?$/, 'رابط التتبّع يبدأ بـ https://')
    .optional(),
  isForwarder: z.boolean().optional(),
});
type FormIn = z.input<typeof formSchema>;
type FormOut = z.output<typeof formSchema>;

type Row = Port | LookupRow;

function LookupFormDrawer({
  tab,
  row,
  open,
  onClose,
}: {
  tab: LookupTab;
  row: Row | null;
  open: boolean;
  onClose: () => void;
}) {
  const isNew = !row;
  const kinded = tab === 'ports' || tab === 'carriers' || tab === 'storage-yards';
  const { data: countries = [] } = useCountries();
  const { register, handleSubmit, control, reset, setError, formState } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(formSchema),
  });
  const kind = useWatch({ control, name: 'kind' }) as TransportKind | undefined;
  const { data: egyptPorts = [] } = usePorts({ egyptian: true, kind: kind ?? 'SEA' });

  const save = useAction(
    (f: FormOut): Promise<unknown> => {
      if (tab === 'ports') {
        return row
          ? lookupsApi.updatePort(row.id, { name: f.name, code: f.code, transportGroup: f.transportGroup || null })
          : lookupsApi.createPort({ name: f.name, kind: f.kind!, code: f.code, countryId: f.countryId! });
      }
      const extra = {
        ...(tab === 'carriers' && f.kind !== 'AIR'
          ? { trackingUrl: f.trackingUrl || (row ? null : undefined), isForwarder: !!f.isForwarder }
          : {}),
        ...(tab === 'storage-yards'
          ? { portId: f.portId ?? (row ? null : undefined), storageFreeDays: f.storageFreeDays ?? (row ? null : undefined) }
          : {}),
      };
      return row
        ? lookupsApi.update(tab, row.id, { name: f.name, ...extra })
        : lookupsApi.create(tab, { name: f.name, ...(kinded ? { kind: f.kind } : {}), ...extra } as Parameters<
            typeof lookupsApi.create
          >[1]);
    },
    { success: isNew ? 'تمت الإضافة إلى القائمة' : 'تم حفظ التعديل', invalidate: [lookupKeys.all] },
  );

  useEffect(() => {
    if (!open) return;
    save.reset();
    const r = row as Partial<Port & LookupRow> | null;
    reset({
      name: r?.name ?? '',
      kind: r?.kind ?? 'SEA',
      code: r?.code ?? '',
      countryId: r?.countryId ?? countries.find((c: Country) => c.code === 'EG')?.id ?? '',
      portId: r?.portId ?? '',
      storageFreeDays: r?.storageFreeDays ?? '',
      trackingUrl: r?.trackingUrl ?? '',
      isForwarder: r?.isForwarder ?? false,
      transportGroup: r?.transportGroup ?? '',
    } as FormIn);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, row]);

  const submit = (f: FormOut) => {
    // the per-list rules that the shared schema cannot express
    if (tab === 'ports' && isNew && !f.countryId) return setError('countryId', { message: 'اختر الدولة' });
    return save.mutateAsync(f).then(onClose).catch(() => undefined);
  };
  const errors = formState.errors;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={row ? `تعديل ${row.name}` : `إضافة ${SINGULAR[tab]}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="lookup-form" type="submit" loading={save.isPending}>
            حفظ
          </Button>
        </div>
      }
    >
      <form id="lookup-form" noValidate className="space-y-4" onSubmit={handleSubmit(submit)}>
        <TextField label="الاسم" error={errors.name?.message} {...register('name')} />
        {kinded && (
          <SelectField
            label="النوع"
            options={KIND_OPTIONS}
            disabled={!isNew}
            title={isNew ? undefined : 'لا يمكن تغيير النوع بعد الإضافة'}
            {...register('kind')}
          />
        )}
        {tab === 'ports' && (
          <>
            <TextField
              label="الكود (اختياري)"
              dir="ltr"
              maxLength={5}
              error={errors.code?.message}
              {...register('code')}
            />
            {!isNew && (row as Port).isEgyptian && (row as Port).kind === 'SEA' && (
              <TextField label="مجموعة النقل (اختياري)" placeholder="مثلاً الإسكندرية" {...register('transportGroup')} />
            )}
            {isNew && (
              <SelectField
                label="الدولة"
                placeholder="اختر الدولة"
                options={countries.map((c) => ({ value: c.id, label: `${c.nameAr} · ${c.nameEn}`, code: c.code }))}
                error={errors.countryId?.message}
                {...register('countryId')}
              />
            )}
          </>
        )}
        {tab === 'storage-yards' && (
          <SelectField
            label={kind === 'AIR' ? 'المطار' : 'الميناء'}
            placeholder="بدون تحديد"
            options={egyptPorts.map((p) => ({ value: p.id, label: p.name }))}
            error={errors.portId?.message}
            {...register('portId')}
          />
        )}
        {tab === 'carriers' && kind !== 'AIR' && (
          <TextField
            label="رابط التتبّع (اختياري)"
            dir="ltr"
            placeholder="https://…{no}"
            hint="{no} يُستبدل برقم الحاوية أو البوليصة؛ يظهر في الشحنة زر «تتبّع على موقع الخط»"
            error={errors.trackingUrl?.message}
            {...register('trackingUrl')}
          />
        )}
        {tab === 'carriers' && kind !== 'AIR' && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--gold)]" {...register('isForwarder')} />
            <span>
              وكيل شحن (NVOCC)
              <span className="block text-xs text-muted">بوليصته لا تُتتبّع على مواقع الخطوط: يُختار في الشحنة «الخط الناقل الفعلي»</span>
            </span>
          </label>
        )}
        {tab === 'storage-yards' && kind !== 'AIR' && (
          <TextField
            label="سماح الحراسة الافتراضي (اختياري)"
            dir="ltr"
            inputMode="numeric"
            placeholder="عدد الأيام"
            hint="يملأ «أيام سماح الحراسة» في بيانات النافذة عند اختيار الساحة"
            error={errors.storageFreeDays?.message}
            {...register('storageFreeDays')}
          />
        )}
        {save.error ? <ErrorBox error={save.error} /> : null}
      </form>
    </Drawer>
  );
}

const isPriceTab = (tab: Tab): tab is PriceTab => tab === 'fee-rates' || tab === 'settlement-receipts' || tab === 'customs-offers';
/** Tabs with a screen of their own (no lookup rows). */
const isOwnTab = (tab: Tab) => isPriceTab(tab) || tab === 'expense-items' || tab === 'transfer-purposes' || tab === 'shipment-items' || tab === 'transport-items' || tab === 'shipment-papers' || tab === 'transport-rules' || tab === 'bl-templates' || tab === 'offices' || tab === 'release-tips' || tab.startsWith('nafeza-');

function useTabRows(tab: Tab) {
  const ports = usePorts();
  const countries = useCountries();
  const simple = useLookup(tab === 'ports' || tab === 'countries' || isOwnTab(tab) ? 'carriers' : (tab as SimpleLookup));
  if (tab === 'ports') return ports;
  if (tab === 'countries') return countries;
  return simple;
}

export default function LookupsPage() {
  const { can } = useAuth();
  const manage = can('lookups.manage');
  const add = manage || can('lookups.add');
  // the tab and filters live in the address
  const [list, setList] = useListState({ tab: 'ports' as Tab, search: '', kind: '' as TransportKind | '', egyptian: '' as '' | 'yes' | 'no', status: '' as '' | 'active' | 'stopped', page: 1 });
  const { tab, search, kind, egyptian, status } = list;
  const setTab = (t: Tab) => setList({ tab: t, search: '', kind: '', egyptian: '', status: '' });
  const setStatus = (v: '' | 'active' | 'stopped') => setList({ status: v });
  // the lists that can be stopped instead of deleted
  const stoppable = tab !== 'transport-suppliers' && tab !== 'countries' && !isOwnTab(tab);
  const setSearch = (s: string) => setList({ search: s });
  const setKind = (k: TransportKind | '') => setList({ kind: k });
  const setEgyptian = (e: '' | 'yes' | 'no') => setList({ egyptian: e });
  const [editing, setEditing] = useState<Row | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Row | null>(null);
  // a delete refused because the row is in use: the refusal, with «إيقاف بدلاً من الحذف»
  const [inUse, setInUse] = useState<{ row: Row; message: string } | null>(null);
  const meta = TABS.find((t) => t.key === tab)!;
  const { data, isLoading, error } = useTabRows(tab);

  const remove = useAction(
    (row: Row) => (tab === 'ports' ? lookupsApi.removePort(row.id) : lookupsApi.remove(tab as SimpleLookup, row.id)),
    { success: 'تم الحذف من القائمة', invalidate: [lookupKeys.all] },
  );
  const setActive = useAction(
    ({ row, on }: { row: Row; on: boolean }): Promise<unknown> =>
      tab === 'ports' ? lookupsApi.updatePort(row.id, { isActive: on }) : lookupsApi.update(tab as SimpleLookup, row.id, { isActive: on }),
    { success: 'تم الحفظ', invalidate: [lookupKeys.all] },
  );
  const removeOrAsk = async (row: Row) => {
    try {
      await remove.mutateAsync(row);
    } catch (e) {
      // in use: say where, and offer to stop it instead
      if (e instanceof ApiError && (e.body as { code?: string } | undefined)?.code === 'IN_USE') {
        setDeleting(null);
        setInUse({ row, message: e.messages[0] });
        return;
      }
      throw e;
    }
  };

  const rows = useMemo(() => {
    const q = search;
    return (data as (Row | Country)[] | undefined)?.filter((r) => {
      // a port: its name, its code, or its country (Arabic, English, ISO)
      const country = 'country' in r && r.country ? ` ${r.country.nameAr} ${r.country.nameEn ?? ''} ${r.country.code}` : '';
      const text = 'nameAr' in r ? `${r.nameAr} ${r.nameEn} ${r.code}` : `${r.name} ${'code' in r ? (r.code ?? '') : ''}${country}`;
      if (!matchesText(text, q)) return false;
      if (meta.kinded && kind && 'kind' in r && r.kind !== kind) return false;
      if (tab === 'ports' && egyptian && (r as Port).isEgyptian !== (egyptian === 'yes')) return false;
      if (status && 'name' in r && (status === 'stopped') !== ((r as Row).isActive === false)) return false;
      return true;
    });
  }, [data, search, kind, egyptian, status, tab, meta.kinded]);

  const paged = usePageOf(rows, `${tab}|${search}|${kind}|${egyptian}|${status}`);

  const actions: Column<Row> = {
    header: '',
    className: 'w-0 whitespace-nowrap',
    cell: (r) =>
      manage ? (
        <div className="flex items-center justify-end gap-1">
          {stoppable && (
            <Button variant="ghost" className="border border-line px-3 py-1 text-xs" loading={setActive.isPending && setActive.variables?.row.id === r.id} onClick={() => setActive.mutate({ row: r, on: r.isActive === false })}>
              {r.isActive === false ? 'تفعيل' : 'إيقاف'}
            </Button>
          )}
          <IconButton
            label="تعديل"
            onClick={() => {
              setEditing(r);
              setFormOpen(true);
            }}
          >
            <Pencil className="size-4" />
          </IconButton>
          {/* in use: stopped, never deleted */}
          {!(stoppable && (r.uses ?? 0) > 0) && (
            <IconButton label="حذف" tone="danger" onClick={() => setDeleting(r)}>
              <Trash2 className="size-4" />
            </IconButton>
          )}
        </div>
      ) : null,
  };
  // how many records use it, and whether it is offered on the pickers
  const usage: Column<Row> = {
    header: 'الاستخدام',
    className: 'w-0 whitespace-nowrap',
    cell: (r) => (r.uses ? <span>{r.uses}</span> : <span className="text-muted">لم يُستخدم</span>),
  };
  const state: Column<Row> = {
    header: 'الحالة',
    className: 'w-0 whitespace-nowrap',
    cell: (r) => (r.isActive === false ? <Badge tone="muted">موقوف</Badge> : <Badge tone="success">مفعّل</Badge>),
  };
  const kindCol: Column<Row> = {
    header: 'النوع',
    cell: (r) => <Badge tone={r.kind === 'AIR' ? 'muted' : 'gold'}>{r.kind ? KINDS[r.kind] : '—'}</Badge>,
  };
  const name: Column<Row> = { header: 'الاسم', cell: (r) => <span className={`font-semibold ${r.isActive === false ? 'text-muted' : ''}`}>{r.name}</span> };

  const columns: Record<LookupTab, Column<Row>[]> = {
    ports: [
      name,
      { header: 'الكود', cell: (r) => <span dir="ltr">{(r as Port).code ?? '—'}</span> },
      kindCol,
      {
        header: 'الدولة',
        cell: (r) => (
          <span className="flex items-center gap-2">
            {(r as Port).country.nameAr}
            {(r as Port).isEgyptian && <Badge tone="success">مصري</Badge>}
          </span>
        ),
      },
      { header: 'مجموعة النقل', cell: (r) => (r as Port).transportGroup ?? '—' },
      { header: 'شحنات آخر 12 شهرًا', className: 'w-0 whitespace-nowrap', cell: (r) => (r as LookupRow | Port).shipments || '—' },
      usage,
      state,
      actions,
    ],
    carriers: [
      name,
      kindCol,
      { header: 'شحنات آخر 12 شهرًا', className: 'w-0 whitespace-nowrap', cell: (r) => (r as LookupRow | Port).shipments || '—' },
      {
        header: 'التتبّع',
        className: 'w-0 whitespace-nowrap',
        cell: (r) => {
          const c = r as LookupRow;
          if (c.isForwarder) return <Badge tone="info">وكيل شحن</Badge>;
          return c.trackingUrl ? <Badge tone="success">رابط</Badge> : <span className="text-muted">—</span>;
        },
      },
      usage,
      state,
      actions,
    ],
    'storage-yards': [
      name,
      kindCol,
      { header: 'الميناء / المطار', cell: (r) => (r as LookupRow).port?.name ?? '—' },
      {
        header: 'سماح الحراسة',
        cell: (r) => {
          const d = (r as LookupRow).storageFreeDays;
          return d == null ? <span className="text-muted">—</span> : `${d} يوم`;
        },
      },
      usage,
      state,
      actions,
    ],
    'free-zones': [name, usage, state, actions],
    'inspection-authorities': [name, usage, state, actions],
    'document-types': [name, usage, state, actions],
    declarants: [name, usage, state, actions],
    zones: [name, usage, state, actions],
    'transport-suppliers': [name, actions],
  };
  const countryColumns: Column<Country>[] = [
    { header: 'الكود', className: 'w-0', cell: (c) => <span dir="ltr">{c.code}</span> },
    { header: 'الاسم', cell: (c) => <span className="font-semibold">{c.nameAr}</span> },
    { header: 'بالإنجليزية', cell: (c) => <span dir="ltr">{c.nameEn}</span> },
  ];

  return (
    <>
      <PageHeader
        title="القوائم الثابتة"
        actions={
          add &&
          tab !== 'countries' &&
          !isOwnTab(tab) && (
            <Button
              className="page-primary"
              icon={<Plus className="size-4" />}
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              إضافة {SINGULAR[tab as LookupTab]}
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap gap-1 rounded-xl border border-line bg-surface p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            // one change: the tab, with its filters cleared
            onClick={() => setTab(t.key)}
            className="focus-ring relative shrink-0 rounded-lg px-3 py-2 text-sm font-semibold whitespace-nowrap"
          >
            {tab === t.key && (
              <motion.span layoutId="lookup-tab" className="absolute inset-0 rounded-lg bg-gold/12 ring-1 ring-gold/30" />
            )}
            <span className={`relative ${tab === t.key ? 'text-gold' : 'text-muted'}`}>{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'expense-items' ? (
        <ExpenseItemsTab />
      ) : tab === 'shipment-items' ? (
        <ShipmentItemsTab />
      ) : tab === 'transfer-purposes' ? (
        <TransferPurposesTab />
      ) : tab === 'transport-items' ? (
        <TransportItemsTab />
      ) : tab === 'shipment-papers' ? (
        <ShipmentPapersTab />
      ) : tab === 'transport-rules' ? (
        <TransportRulesTab />
      ) : tab === 'bl-templates' ? (
        <BlTemplatesTab />
      ) : tab === 'offices' ? (
        <OfficesTab />
      ) : tab === 'nafeza-terms' ? (
        <NafezaListTab lists={['CONTRACT_TERM']} />
      ) : tab === 'nafeza-agreements' ? (
        <NafezaListTab lists={['AGREEMENT']} />
      ) : tab === 'nafeza-holds' ? (
        <NafezaListTab lists={['HOLD_TYPE']} />
      ) : tab === 'nafeza-attachments' ? (
        <NafezaListTab lists={['ATTACHMENT', 'CERT_DOC']} />
      ) : tab === 'release-tips' ? (
        <ReleaseTipItemsTab />
      ) : isPriceTab(tab) ? (
        <PriceListsTab tab={tab} />
      ) : (
        <>
      <FilterBar
        search={
          <SearchInput value={search} onChange={setSearch} placeholder={tab === 'ports' ? 'بحث باسم الميناء أو الكود أو البلد' : 'بحث بالاسم أو الكود'} />
        }
      >
        {meta.kinded && (
          <div className="w-36">
            <SelectField
              label="النوع"
              placeholder="الكل"
              options={KIND_OPTIONS}
              value={kind}
              onChange={(e) => setKind(e.target.value as TransportKind | '')}
            />
          </div>
        )}
        {tab === 'ports' && (
          <div className="w-36">
            <SelectField
              label="الدولة"
              placeholder="الكل"
              options={[
                { value: 'yes', label: 'مصر' },
                { value: 'no', label: 'خارج مصر' },
              ]}
              value={egyptian}
              onChange={(e) => setEgyptian(e.target.value as '' | 'yes' | 'no')}
            />
          </div>
        )}
        {stoppable && (
          <div className="w-36">
            <SelectField
              label="الحالة"
              placeholder="الكل"
              options={[
                { value: 'active', label: 'المفعّل' },
                { value: 'stopped', label: 'الموقوف' },
              ]}
              value={status}
              onChange={(e) => setStatus(e.target.value as '' | 'active' | 'stopped')}
            />
          </div>
        )}
      </FilterBar>

      {tab === 'countries' ? (
        <DataTable columns={countryColumns} rows={paged.items as Country[] | undefined} rowKey={(c) => c.id} loading={isLoading} error={error} empty="لا توجد نتائج" />
      ) : (
        <DataTable columns={columns[tab as LookupTab]} rows={paged.items as Row[] | undefined} rowKey={(r) => r.id} loading={isLoading} error={error} empty="لا توجد نتائج" />
      )}
      <div className="mt-4">
        {paged.total > paged.pageSize ? (
          <Pagination page={paged.page} pageSize={paged.pageSize} total={paged.total} onChange={paged.setPage} onPageSizeChange={paged.setPageSize} />
        ) : (
          rows && <p className="text-xs text-muted">{rows.length} عنصر</p>
        )}
      </div>

        </>
      )}

      {tab !== 'countries' && !isOwnTab(tab) && <LookupFormDrawer tab={tab as LookupTab} row={editing} open={formOpen} onClose={() => setFormOpen(false)} />}
      <ConfirmDialog
        open={!!deleting}
        title="حذف من القائمة"
        message={`سيُحذف «${deleting?.name}». سيُرفض الحذف إذا كان مستخدماً في أي شحنة.`}
        confirmLabel="حذف"
        onConfirm={() => removeOrAsk(deleting!)}
        onClose={() => setDeleting(null)}
      />
      <ConfirmDialog
        open={!!inUse}
        danger={false}
        title={`حذف «${inUse?.row.name ?? ''}»`}
        message={
          <>
            <span className="mb-2 block rounded-lg border border-warning/40 bg-warning/10 p-2 text-ink">{inUse?.message}</span>
            يمكنك إيقافه: لن يظهر في الاختيارات الجديدة، ويبقى على السجلات القديمة.
          </>
        }
        confirmLabel="إيقاف بدلاً من الحذف"
        onConfirm={() => setActive.mutateAsync({ row: inUse!.row, on: false })}
        onClose={() => setInUse(null)}
      />
    </>
  );
}
