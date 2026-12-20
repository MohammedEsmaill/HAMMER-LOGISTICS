import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { FilterBar } from '@/components/ui/FilterBar';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, IconButton, PageHeader, Switch } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { formatMoney } from '@/lib/format';
import { toastError, useAction } from '@/lib/mutations';
import { money, nationalId, optionalText } from '@/lib/schemas';
import {
  clearerKeys,
  clearersApi,
  PRICE_FIELDS,
  useClearers,
  type Clearer,
  type Prices,
} from './api';
import { useLookup, usePorts } from '../lookups/api';
import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';
import { ReportButton } from '@/components/report/ReportButton';
import { allPages, filterWords, type TableReport } from '@/components/report/table-report';
import { useListState, usePageSize } from '@/lib/use-list-state';
import { WorkplacePicker, type Workplaces } from './WorkplacePicker';
import { HistoryButton } from '../audit/HistoryButton';
import { AccountButtons, BankAccountsDrawer, useAccountCounts, type AccountsOwner } from '../finance/BankAccountsDrawer';

const pricesSchema = z.object(
  Object.fromEntries(PRICE_FIELDS.map((f) => [f.key, money])) as Record<keyof Prices, typeof money>,
);

const dataSchema = z.object({
  fullName: z.string().trim().min(3, 'الاسم 3 حروف على الأقل').max(120),
  phone: z.string().trim().min(1, 'أدخل رقم الهاتف').max(20),
  nationalId,
  notes: optionalText(1000),
  // works on permit copies only: a custody balance his copies come off
  permitCopiesOnly: z.boolean().default(false),
});

const createSchema = dataSchema.merge(pricesSchema);

type DataForm = z.input<typeof dataSchema>;
type PricesForm = z.input<typeof pricesSchema>;
type CreateForm = z.input<typeof createSchema>;

function PriceFields({ register, errors }: { register: (k: keyof Prices) => object; errors: Partial<Record<string, { message?: string }>> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {PRICE_FIELDS.map((f) => (
        <TextField
          key={f.key}
          label={`${f.label} (جنيه)`}
          type="number"
          step="0.01"
          min="0"
          dir="ltr"
          error={errors[f.key]?.message}
          {...register(f.key)}
        />
      ))}
    </div>
  );
}

function CreateClearerDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { register, handleSubmit, reset, formState } = useForm<CreateForm, unknown, z.output<typeof createSchema>>({
    resolver: zodResolver(createSchema),
  });
  const [places, setPlaces] = useState<Workplaces>({ portIds: [], freeZoneIds: [] });
  const create = useAction(
    (form: z.output<typeof createSchema>) => clearersApi.create({ ...form, ...places }),
    { success: 'تمت إضافة المستخلص', invalidate: [clearerKeys.all] },
  );
  useEffect(() => {
    if (open) {
      reset({});
      setPlaces({ portIds: [], freeZoneIds: [] });
      create.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the drawer opens
  }, [open]);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="مستخلص جديد"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="create-clearer" type="submit" loading={create.isPending}>
            حفظ
          </Button>
        </div>
      }
    >
      <form
        id="create-clearer"
        noValidate
        className="space-y-6"
        onSubmit={handleSubmit((form) => create.mutateAsync(form).then(onClose).catch(() => undefined))}
      >
        <section className="grid gap-4 sm:grid-cols-2">
          <TextField label="الاسم بالكامل" className="sm:col-span-2" error={formState.errors.fullName?.message} {...register('fullName')} />
          <TextField label="التليفون" dir="ltr" inputMode="tel" error={formState.errors.phone?.message} {...register('phone')} />
          <TextField label="الرقم القومي" dir="ltr" inputMode="numeric" maxLength={14} error={formState.errors.nationalId?.message} {...register('nationalId')} />
          <div className="sm:col-span-2">
            <WorkplacePicker value={places} onChange={setPlaces} />
          </div>
          <TextField label="ملاحظات" className="sm:col-span-2" {...register('notes')} />
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 text-sm sm:col-span-2">
            <input type="checkbox" className="mt-1 size-4 accent-[var(--gold-2)]" {...register('permitCopiesOnly')} />
            <span>
              <b>مستخلص نسخ السماح</b>
              <span className="block text-xs text-muted">يأخذ عهدة ليست على شحنة، وكل نسخة سماح يصفّيها تُخصم من رصيد عهدته. لا يُختار مستخلصاً على الشحنات.</span>
            </span>
          </label>
        </section>
        <section>
          <h3 className="mb-3 font-semibold text-gold">أسعار الأتعاب</h3>
          <PriceFields register={(k) => register(k)} errors={formState.errors} />
        </section>
        {create.error ? <ErrorBox error={create.error} /> : null}
      </form>
    </Drawer>
  );
}

function EditClearerDrawer({ clearer, onClose }: { clearer: Clearer | null; onClose: () => void }) {
  const [tab, setTab] = useState<'data' | 'prices'>('data');
  const dataForm = useForm<DataForm, unknown, z.output<typeof dataSchema>>({ resolver: zodResolver(dataSchema) });
  const pricesForm = useForm<PricesForm, unknown, z.output<typeof pricesSchema>>({ resolver: zodResolver(pricesSchema) });
  const [places, setPlaces] = useState<Workplaces>({ portIds: [], freeZoneIds: [] });
  const saveData = useAction(
    (form: z.output<typeof dataSchema>) => clearersApi.update(clearer!.id, { ...form, ...places }),
    { success: 'تم حفظ البيانات', invalidate: [clearerKeys.all] },
  );
  const savePrices = useAction((prices: Prices) => clearersApi.updatePrices(clearer!.id, prices), {
    success: 'تم حفظ الأسعار',
    invalidate: [clearerKeys.all],
  });

  useEffect(() => {
    if (!clearer) return;
    setTab('data');
    dataForm.reset({
      fullName: clearer.fullName,
      phone: clearer.phone,
      nationalId: clearer.nationalId,
      notes: clearer.notes ?? '',
      permitCopiesOnly: clearer.permitCopiesOnly,
    });
    setPlaces({ portIds: clearer.ports.map((p) => p.id), freeZoneIds: clearer.freeZones.map((z) => z.id) });
    pricesForm.reset(Object.fromEntries(PRICE_FIELDS.map((f) => [f.key, clearer[f.key]])));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when another clearer opens
  }, [clearer]);

  const active = tab === 'data' ? saveData : savePrices;

  return (
    <Drawer
      open={!!clearer}
      onClose={onClose}
      title={`تعديل ${clearer?.fullName ?? ''}`}
      actions={clearer ? <HistoryButton kind="CLEARER" id={clearer.id} title={`المستخلص ${clearer.fullName}`} /> : undefined}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إغلاق
          </Button>
          <Button form={`clearer-${tab}`} type="submit" loading={active.isPending}>
            {tab === 'data' ? 'حفظ البيانات' : 'حفظ الأسعار'}
          </Button>
        </div>
      }
    >
      <div role="tablist" className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-surface-2 p-1">
        {(['data', 'prices'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`focus-ring h-10 rounded-lg text-sm font-semibold ${tab === t ? 'gold-fill' : 'text-muted hover:text-ink'}`}
          >
            {t === 'data' ? 'البيانات' : 'أسعار الأتعاب'}
          </button>
        ))}
      </div>
      {tab === 'data' ? (
        <form
          id="clearer-data"
          noValidate
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={dataForm.handleSubmit((f) => saveData.mutateAsync(f).catch(() => undefined))}
        >
          <TextField label="الاسم بالكامل" className="sm:col-span-2" error={dataForm.formState.errors.fullName?.message} {...dataForm.register('fullName')} />
          <TextField label="التليفون" dir="ltr" error={dataForm.formState.errors.phone?.message} {...dataForm.register('phone')} />
          <TextField label="الرقم القومي" dir="ltr" maxLength={14} error={dataForm.formState.errors.nationalId?.message} {...dataForm.register('nationalId')} />
          <div className="sm:col-span-2">
            <WorkplacePicker value={places} onChange={setPlaces} />
          </div>
          <TextField label="ملاحظات" className="sm:col-span-2" {...dataForm.register('notes')} />
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 text-sm sm:col-span-2">
            <input type="checkbox" className="mt-1 size-4 accent-[var(--gold-2)]" {...dataForm.register('permitCopiesOnly')} />
            <span>
              <b>مستخلص نسخ السماح</b>
              <span className="block text-xs text-muted">يأخذ عهدة ليست على شحنة، وكل نسخة سماح يصفّيها تُخصم من رصيد عهدته. لا يُختار مستخلصاً على الشحنات.</span>
            </span>
          </label>
          {saveData.error ? (
            <div className="sm:col-span-2">
              <ErrorBox error={saveData.error} />
            </div>
          ) : null}
        </form>
      ) : (
        <form
          id="clearer-prices"
          noValidate
          className="space-y-4"
          onSubmit={pricesForm.handleSubmit((p) => savePrices.mutateAsync(p).catch(() => undefined))}
        >
          <PriceFields register={(k) => pricesForm.register(k)} errors={pricesForm.formState.errors} />
          {savePrices.error ? <ErrorBox error={savePrices.error} /> : null}
        </form>
      )}
    </Drawer>
  );
}

export default function ClearersPage() {
  const [pageSize, setPageSize] = usePageSize();
  const [{ search, page, place }, setList] = useListState({ search: '', page: 1, place: '' });
  const { data, isLoading, error } = useClearers(search, page, place, pageSize);
  const { data: ports = [] } = usePorts({ egyptian: true });
  const { data: zones = [] } = useLookup('free-zones');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Clearer | null>(null);
  const [banking, setBanking] = useState<AccountsOwner | null>(null);
  const [deleting, setDeleting] = useState<Clearer | null>(null);
  const setActive = useAction((c: { id: number; isActive: boolean }) => clearersApi.update(c.id, { isActive: c.isActive }), {
    invalidate: [clearerKeys.all],
  });
  const remove = useAction((id: number) => clearersApi.remove(id), { success: 'تم حذف المستخلص', invalidate: [clearerKeys.all] });

  const report = async (): Promise<TableReport> => {
    const { items, truncated } = await allPages((p, size) =>
      api.get<Page<Clearer>>('/clearers', {
        search,
        page: p,
        pageSize: size,
        ...(place.startsWith('p') ? { portId: Number(place.slice(1)) } : {}),
        ...(place.startsWith('z') ? { freeZoneId: Number(place.slice(1)) } : {}),
      }),
    );
    const placeName = place.startsWith('p') ? ports.find((x) => `p${x.id}` === place)?.name : zones.find((z) => `z${z.id}` === place)?.name;
    return {
      title: 'تقرير المستخلصين',
      filters: filterWords([
        ['جهة التخليص', placeName],
        ['بحث', search && `«${search}»`],
      ]),
      summary: [
        { label: 'عدد المستخلصين', value: String(items.length) },
        { label: 'النشطون', value: String(items.filter((c) => c.isActive).length) },
      ],
      truncated,
      sections: [
        {
          columns: [
            { header: 'المستخلص', width: 22 },
            { header: 'جهة التخليص', width: 26 },
            ...PRICE_FIELDS.map((f) => ({ header: f.label, kind: 'money' as const, width: 13 })),
            { header: 'الحالة', width: 9 },
          ],
          rows: items.map((c) => [
            c.fullName,
            [...c.ports.map((x) => x.name), ...c.freeZones.map((z) => z.name)].join('، '),
            ...PRICE_FIELDS.map((f) => c[f.key]),
            c.isActive ? 'نشط' : 'موقوف',
          ]),
          empty: 'لا يوجد مستخلصون',
        },
      ],
    };
  };

  const accountCounts = useAccountCounts('CLEARER');
  const columns: Column<Clearer>[] = [
    {
      header: 'المستخلص',
      cell: (c) => (
        <div>
          <div className="font-semibold">{c.fullName}</div>
          <div className="text-xs text-muted" dir="ltr">
            {c.phone}
          </div>
        </div>
      ),
    },
    {
      header: 'جهة التخليص',
      cell: (c) => {
        const places = [...c.ports.map((p) => p.name), ...c.freeZones.map((z) => z.name)];
        return (
          <div className="flex flex-wrap gap-1">
            {places.length ? places.map((o) => <Badge key={o}>{o}</Badge>) : <span className="text-muted">—</span>}
          </div>
        );
      },
    },
    { header: 'أساس النهائي', cell: (c) => formatMoney(c.importFinalBase) },
    { header: 'أساس السماح', cell: (c) => formatMoney(c.importTemporaryBase) },
    { header: 'الحاوية الإضافية', cell: (c) => formatMoney(c.importExtraContainer) },
    { header: 'أساس الصادر', cell: (c) => formatMoney(c.exportBase) },
    {
      header: 'الحالة',
      cell: (c) => (
        <Switch
          checked={c.isActive}
          label={c.isActive ? 'إيقاف المستخلص' : 'تفعيل المستخلص'}
          onChange={(isActive) => setActive.mutateAsync({ id: c.id, isActive }).catch(toastError)}
        />
      ),
    },
    {
      header: '',
      className: 'w-0 whitespace-nowrap',
      cell: (c) => (
        <div className="flex items-center justify-end gap-1">
          <AccountButtons counts={accountCounts.get(c.id)} onOpen={(debitCard) => setBanking({ kind: 'CLEARER', id: c.id, name: c.fullName, debitCard })} />
          <IconButton label="تعديل" onClick={() => setEditing(c)}>
            <Pencil className="size-4" />
          </IconButton>
          <IconButton label="حذف" tone="danger" onClick={() => setDeleting(c)}>
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="المستخلصون"
        actions={
          <>
            <ReportButton build={report} />
            <Button className="page-primary" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              مستخلص جديد
            </Button>
          </>
        }
      />
      <FilterBar
        search={
          <SearchInput
            value={search}
            onChange={(s) => setList({ search: s })}
            placeholder="بحث بالاسم أو الرقم القومي أو الموبايل كامل"
          />
        }
        active={[place].filter(Boolean).length}
      >
        <div className="w-64">
          <SelectField
            label="جهة التخليص"
            placeholder="الكل"
            options={[...ports.map((p) => ({ value: `p${p.id}`, label: p.name })), ...zones.map((z) => ({ value: `z${z.id}`, label: z.name }))]}
            value={place}
            onChange={(e) => setList({ place: e.target.value })}
          />
        </div>
      </FilterBar>
      <DataTable columns={columns} rows={data?.items} rowKey={(c) => c.id} loading={isLoading} error={error} empty="لا يوجد مستخلصون" onRowClick={setEditing} />
      <div className="mt-4">
        <Pagination page={page} pageSize={pageSize} total={data?.total ?? 0} onChange={(p) => setList({ page: p })} onPageSizeChange={(n) => (setPageSize(n), setList({ page: 1 }))} />
      </div>
      <CreateClearerDrawer open={creating} onClose={() => setCreating(false)} />
      <EditClearerDrawer clearer={editing} onClose={() => setEditing(null)} />
      <BankAccountsDrawer owner={banking} onClose={() => setBanking(null)} />
      <ConfirmDialog
        open={!!deleting}
        title="حذف المستخلص"
        message={`سيُحذف ${deleting?.fullName} وحساب الدخول الخاص به. لا يُسمح بالحذف إذا كانت عليه شحنات قيد التشغيل.`}
        confirmLabel="حذف"
        onConfirm={() => remove.mutateAsync(deleting!.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
