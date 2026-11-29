import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';
import { ReportButton } from '@/components/report/ReportButton';
import { allPages, filterWords, type TableReport } from '@/components/report/table-report';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Factory as FactoryIcon, Pencil, Plus, Tags, Trash2, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useAuth, useIsTopManager } from '@/auth/auth-context';
import { useListState, usePageSize } from '@/lib/use-list-state';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, IconButton, PageHeader } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { SelectField } from '@/components/ui/SelectField';
import { Spinner } from '@/components/ui/Spinner';
import { TextField } from '@/components/ui/TextField';
import { formatMoney } from '@/lib/format';
import { useAction } from '@/lib/mutations';
import { egyptMobile, money, requiredId, taxNumber } from '@/lib/schemas';
import { useEmployeeOptions } from '../employees/api';
import { useLookup } from '../lookups/api';
import { FactoryPricesDrawer } from './FactoryPricesDrawer';
import {
  clientKeys,
  clientsApi,
  QUOTE_FIELDS,
  type QuoteKey,
  useClient,
  useClients,
  type Client,
  type ClientInput,
  type Factory,
} from './api';

/** An optional field: empty is null (it removes what was there). */
function emptyNull<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess((v) => (v === '' || v === undefined ? null : v), schema.nullable());
}

/** The quote is optional: empty is 0 (the invoices may be priced by hand, company settings). */
const optionalQuote = z.preprocess((v) => (v === '' || v === undefined ? 0 : v), money);

const factorySchema = z.object({
  name: z.string().trim().min(2, 'اسم المصنع حرفين على الأقل').max(150),
  taxNumber,
  commercialRegister: z.string().trim().min(1, 'اكتب السجل التجاري').max(50),
  address: z.string().trim().min(1, 'اكتب العنوان').max(255),
  quoteFinalBase: optionalQuote,
  quoteTemporaryBase: optionalQuote,
  quoteImportExtraContainer: optionalQuote,
  quoteExportBase: optionalQuote,
  quoteExportExtraContainer: optionalQuote,
  zoneId: z.preprocess((v) => (v === '' || v == null ? null : v), z.coerce.number().int().positive().nullable()),
  unloadingFrom: emptyNull(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'الميعاد زي 08:00')),
  unloadingTo: emptyNull(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'الميعاد زي 18:00')),
  contactName: emptyNull(z.string().trim().max(100)),
  contactMobile: emptyNull(egyptMobile),
});

const EMPTY_FACTORY = {
  name: '',
  taxNumber: '',
  commercialRegister: '',
  address: '',
  ...Object.fromEntries(QUOTE_FIELDS.map((f) => [f.key, ''])),
  zoneId: '',
  unloadingFrom: '',
  unloadingTo: '',
  contactName: '',
  contactMobile: '',
} as unknown as z.input<typeof factorySchema>;

/** The factory's area, unloading hours and contact: the trucking and the demurrage. */
function TransportFields({ field, error }: { field: (key: 'zoneId' | 'unloadingFrom' | 'unloadingTo' | 'contactName' | 'contactMobile') => object; error: (key: string) => string | undefined }) {
  const { data: zones = [] } = useLookup('zones');
  return (
    <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
      <SelectField label="المنطقة" placeholder="اختار المنطقة" options={zones.map((zone) => ({ value: zone.id, label: zone.name }))} {...field('zoneId')} />
      <div className="grid grid-cols-2 gap-2">
        <TextField label="مواعيد التعتيق: من" type="time" dir="ltr" error={error('unloadingFrom')} {...field('unloadingFrom')} />
        <TextField label="إلى" type="time" dir="ltr" error={error('unloadingTo')} {...field('unloadingTo')} />
      </div>
      <TextField label="اسم التواصل (اختياري)" {...field('contactName')} />
      <TextField label="موبايل التواصل (اختياري)" dir="ltr" inputMode="tel" maxLength={11} error={error('contactMobile')} {...field('contactMobile')} />
    </div>
  );
}

/** The factory's CLEARANCE quotation fields. */
function QuoteFields({ field, error }: { field: (key: QuoteKey) => object; error: (key: QuoteKey) => string | undefined }) {
  return (
    <div className="space-y-2 sm:col-span-2">
      <div className="text-sm font-semibold text-gold">كوتيشن CLEARANCE (جنيه) <span className="font-normal text-muted">اختياري</span></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {QUOTE_FIELDS.map((f) => (
          <TextField key={f.key} label={f.label} type="number" step="0.01" min="0" dir="ltr" error={error(f.key)} {...field(f.key)} />
        ))}
      </div>
    </div>
  );
}

const optionalId = z.preprocess((v) => (v === '' || v === undefined ? null : v), z.coerce.number().int().nullable());

const clientSchema = z.object({
  name: z.string().trim().min(2, 'اسم العميل حرفين على الأقل').max(150),
  mobile: egyptMobile,
  email: z.string().trim().email('الإيميل غير صحيح'),
  importOperationEmployeeId: requiredId,
  exportOperationEmployeeId: optionalId,
  importReviewerEmployeeId: optionalId,
  exportReviewerEmployeeId: optionalId,
  accountantEmployeeId: optionalId,
  scanRegisters: z.boolean(),
  openingEgp: z.preprocess((v) => (v === '' ? 0 : v), money),
  openingEgpSide: z.enum(['OWED', 'AHEAD']),
  openingUsd: z.preprocess((v) => (v === '' ? 0 : v), money),
  openingUsdSide: z.enum(['OWED', 'AHEAD']),
  openingDate: z.string(),
  demurrageRate: z.preprocess((v) => (v === '' ? 0 : v), money),
  factories: z.array(factorySchema),
}).refine((f) => !(f.openingEgp || f.openingUsd) || !!f.openingDate, { path: ['openingDate'], message: 'اكتب تاريخ الرصيد السابق' });

const SIDES = [
  { value: 'OWED', label: 'عليه (مديونية)' },
  { value: 'AHEAD', label: 'ليه (دفع مقدم)' },
];
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });

type ClientForm = z.input<typeof clientSchema>;
type ClientOut = z.output<typeof clientSchema>;

function ClientFormDrawer({
  client,
  open,
  onClose,
}: {
  client: Client | null;
  open: boolean;
  onClose: () => void;
}) {
  const { data: operations = [] } = useEmployeeOptions('OPERATION');
  const opsOptions = operations.map((e) => ({ value: e.id, label: e.fullName }));
  const { data: accountants = [] } = useEmployeeOptions('ACCOUNTS');
  const { register, handleSubmit, control, reset, formState } = useForm<ClientForm, unknown, ClientOut>({
    resolver: zodResolver(clientSchema),
  });
  const factories = useFieldArray({ control, name: 'factories' });
  // the opening balance: whoever registers the client; afterwards the CEO only
  const top = useIsTopManager();
  const openingEditable = !client || top;
  // a reviewer is someone other than the operation employee of the same side
  const [importOps, exportOps] = useWatch({ control, name: ['importOperationEmployeeId', 'exportOperationEmployeeId'] });
  const othersThan = (id: unknown) => opsOptions.filter((o) => String(o.value) !== String(id ?? ''));
  const errors = formState.errors;
  const save = useAction(
    ({ factories: newFactories, openingEgp, openingEgpSide, openingUsd, openingUsdSide, openingDate, ...form }: ClientOut) => {
      const opening = {
        openingEgp: openingEgpSide === 'AHEAD' ? -openingEgp : openingEgp,
        openingUsd: openingUsdSide === 'AHEAD' ? -openingUsd : openingUsd,
        ...(openingDate ? { openingDate } : {}),
      };
      const body = { ...form, ...(openingEditable ? opening : {}) } as Omit<ClientInput, 'factories'>;
      // factories are edited one by one on an existing client
      return client ? clientsApi.update(client.id, body) : clientsApi.create({ ...body, factories: newFactories });
    },
    { success: client ? 'اتحفظت بيانات العميل' : 'اتضاف العميل', invalidate: [clientKeys.all] },
  );

  useEffect(() => {
    if (!open) return;
    save.reset();
    reset({
      name: client?.name ?? '',
      mobile: client?.mobile ?? '',
      email: client?.email ?? '',
      importOperationEmployeeId: client?.importOperationEmployee.id ?? '',
      exportOperationEmployeeId: client?.exportOperationEmployee?.id ?? '',
      importReviewerEmployeeId: client?.importReviewerEmployee?.id ?? '',
      exportReviewerEmployeeId: client?.exportReviewerEmployee?.id ?? '',
      accountantEmployeeId: client?.accountantEmployee?.id ?? '',
      scanRegisters: client?.scanRegisters ?? false,
      openingEgp: Math.abs(Number(client?.openingEgp ?? 0)) || '',
      openingEgpSide: Number(client?.openingEgp ?? 0) < 0 ? 'AHEAD' : 'OWED',
      openingUsd: Math.abs(Number(client?.openingUsd ?? 0)) || '',
      openingUsdSide: Number(client?.openingUsd ?? 0) < 0 ? 'AHEAD' : 'OWED',
      openingDate: client?.openingDate?.slice(0, 10) ?? today(),
      demurrageRate: client?.demurrageRate && Number(client.demurrageRate) ? client.demurrageRate : '',
      factories: [],
    } as ClientForm);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, client]);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-2xl"
      title={client ? `تعديل ${client.name}` : 'عميل جديد'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="client-form" type="submit" loading={save.isPending}>
            حفظ
          </Button>
        </div>
      }
    >
      <form
        id="client-form"
        noValidate
        className="space-y-6"
        onSubmit={handleSubmit((form) => save.mutateAsync(form).then(onClose).catch(() => undefined))}
      >
        <section className="grid gap-4 sm:grid-cols-2">
          <TextField label="اسم العميل" className="sm:col-span-2" error={errors.name?.message} {...register('name')} />
          <TextField label="الموبايل" dir="ltr" inputMode="tel" maxLength={11} error={errors.mobile?.message} {...register('mobile')} />
          <TextField label="الإيميل" type="email" dir="ltr" error={errors.email?.message} {...register('email')} />
          <SelectField label="موظف أوبريشن الوارد" options={opsOptions} error={errors.importOperationEmployeeId?.message} {...register('importOperationEmployeeId')} />
          <SelectField
            label="موظف أوبريشن الصادر (اختياري)"
            placeholder="نفس موظف الوارد"
            options={opsOptions}
            {...register('exportOperationEmployeeId')}
          />
          <SelectField
            label="مراجع الوارد (اختياري)"
            placeholder="بدون مراجع"
            options={othersThan(importOps)}
            {...register('importReviewerEmployeeId')}
          />
          <SelectField
            label="مراجع الصادر (اختياري)"
            placeholder={exportOps ? 'بدون مراجع' : 'نفس مراجع الوارد'}
            disabled={!exportOps}
            options={othersThan(exportOps)}
            {...register('exportReviewerEmployeeId')}
          />
          <SelectField
            label="محاسب العميل (اختياري)"
            placeholder="من غير محاسب"
            className="sm:col-span-2"
            options={accountants.map((e) => ({ value: e.id, label: e.fullName }))}
            {...register('accountantEmployeeId')}
          />
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-3 text-sm sm:col-span-2">
            <input type="checkbox" className="size-4 accent-[var(--gold-2)]" {...register('scanRegisters')} />
            الـ SCAN يسجل شحناته (زي WAY OUT)
          </label>
          <TextField
            label="سعر البياتة لليلة (جنيه)"
            type="number"
            step="0.01"
            min="0"
            dir="ltr"
            placeholder="0"
            error={errors.demurrageRate?.message}
            {...register('demurrageRate')}
          />
        </section>

        {(!client || client.openingEgp !== undefined) && (
          <section className="space-y-3">
            <h3 className="font-semibold text-gold">الرصيد السابق</h3>
            <fieldset disabled={!openingEditable} className="grid gap-3 sm:grid-cols-2 disabled:opacity-70">
              <TextField label="جنيه" type="number" step="0.01" min="0" dir="ltr" placeholder="0" error={errors.openingEgp?.message} {...register('openingEgp')} />
              <SelectField label="الجنيه" options={SIDES} {...register('openingEgpSide')} />
              <TextField label="دولار" type="number" step="0.01" min="0" dir="ltr" placeholder="0" error={errors.openingUsd?.message} {...register('openingUsd')} />
              <SelectField label="الدولار" options={SIDES} {...register('openingUsdSide')} />
              <TextField label="بتاريخ" type="date" max={today()} error={errors.openingDate?.message} {...register('openingDate')} />
            </fieldset>
            {!openingEditable && <p className="text-xs text-muted">تعديله للمدير التنفيذي بس</p>}
          </section>
        )}

        {!client && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gold">المصانع</h3>
              <Button
                type="button"
                variant="ghost"
                className="h-9 px-3 text-sm"
                icon={<Plus className="size-4" />}
                onClick={() => factories.append(EMPTY_FACTORY)}
              >
                مصنع
              </Button>
            </div>
            {factories.fields.map((field, i) => (
              <div key={field.id} className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-2">
                <TextField label="اسم المصنع" error={errors.factories?.[i]?.name?.message} {...register(`factories.${i}.name`)} />
                <TextField label="الرقم الضريبي" dir="ltr" maxLength={9} error={errors.factories?.[i]?.taxNumber?.message} {...register(`factories.${i}.taxNumber`)} />
                <TextField label="السجل التجاري" dir="ltr" error={errors.factories?.[i]?.commercialRegister?.message} {...register(`factories.${i}.commercialRegister`)} />
                <TextField label="العنوان" error={errors.factories?.[i]?.address?.message} {...register(`factories.${i}.address`)} />
                <TransportFields field={(k) => register(`factories.${i}.${k}`)} error={(k) => (errors.factories?.[i] as Record<string, { message?: string }> | undefined)?.[k]?.message} />
                <QuoteFields field={(k) => register(`factories.${i}.${k}`)} error={(k) => errors.factories?.[i]?.[k]?.message} />
                <button type="button" className="text-start text-sm text-danger hover:underline" onClick={() => factories.remove(i)}>
                  شيل المصنع ده
                </button>
              </div>
            ))}
          </section>
        )}
        {save.error ? <ErrorBox error={save.error} /> : null}
      </form>
    </Drawer>
  );
}

function FactoryDrawer({
  clientId,
  factory,
  open,
  onClose,
}: {
  clientId: number;
  factory: Factory | null;
  open: boolean;
  onClose: () => void;
}) {
  const { register, handleSubmit, reset, formState } = useForm<z.input<typeof factorySchema>>({ resolver: zodResolver(factorySchema) });
  const save = useAction(
    (form: z.output<typeof factorySchema>) => (factory ? clientsApi.updateFactory(factory.id, form) : clientsApi.addFactory(clientId, form)),
    { success: factory ? 'اتحفظ المصنع' : 'اتضاف المصنع', invalidate: [clientKeys.all] },
  );
  useEffect(() => {
    if (!open) return;
    save.reset();
    reset(
      factory
        ? ({
            ...EMPTY_FACTORY,
            ...Object.fromEntries(Object.entries(factory).map(([k, v]) => [k, v ?? ''])),
            zoneId: factory.zone?.id ?? '',
          } as z.input<typeof factorySchema>)
        : EMPTY_FACTORY,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, factory]);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={factory ? `تعديل ${factory.name}` : 'مصنع جديد'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="factory-form" type="submit" loading={save.isPending}>
            حفظ
          </Button>
        </div>
      }
    >
      <form id="factory-form" noValidate className="space-y-4" onSubmit={handleSubmit((f) => save.mutateAsync(f as unknown as z.output<typeof factorySchema>).then(onClose).catch(() => undefined))}>
        <TextField label="اسم المصنع" error={formState.errors.name?.message} {...register('name')} />
        <TextField label="الرقم الضريبي" dir="ltr" maxLength={9} error={formState.errors.taxNumber?.message} {...register('taxNumber')} />
        <TextField label="السجل التجاري" dir="ltr" error={formState.errors.commercialRegister?.message} {...register('commercialRegister')} />
        <TextField label="العنوان" error={formState.errors.address?.message} {...register('address')} />
        <TransportFields field={(k) => register(k)} error={(k) => (formState.errors as Record<string, { message?: string }>)[k]?.message} />
        <QuoteFields field={(k) => register(k)} error={(k) => formState.errors[k]?.message} />
        {save.error ? <ErrorBox error={save.error} /> : null}
      </form>
    </Drawer>
  );
}

function ClientDetailsDrawer({
  clientId,
  onClose,
  onEdit,
}: {
  clientId: number | null;
  onClose: () => void;
  onEdit: (client: Client) => void;
}) {
  const { can } = useAuth();
  const manage = can('clients.manage');
  // a factory's prices for the clearer settlement items: the CEO
  const canPrices = can('finance.prices.manage');
  const { data: client, isLoading, error } = useClient(clientId);
  const [factory, setFactory] = useState<Factory | null>(null);
  const [pricing, setPricing] = useState<Factory | null>(null);
  const [factoryOpen, setFactoryOpen] = useState(false);
  const [deleting, setDeleting] = useState<Factory | null>(null);
  const removeFactory = useAction((id: number) => clientsApi.removeFactory(id), {
    success: 'اتمسح المصنع',
    invalidate: [clientKeys.all],
  });

  return (
    <>
      <Drawer open={!!clientId} onClose={onClose} width="max-w-2xl" title={client?.name ?? 'العميل'}>
        {isLoading && (
          <div className="grid h-40 place-items-center text-gold">
            <Spinner className="size-7" />
          </div>
        )}
        {error ? <ErrorBox error={error} /> : null}
        {client && (
          <div className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-surface-2 p-3">
                <div className="text-xs text-muted">الموبايل</div>
                <div dir="ltr" className="text-end font-semibold">
                  {client.mobile}
                </div>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <div className="text-xs text-muted">الإيميل</div>
                <div dir="ltr" className="truncate text-end font-semibold">
                  {client.email}
                </div>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <div className="text-xs text-muted">أوبريشن الوارد</div>
                <div className="font-semibold">{client.importOperationEmployee.fullName}</div>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <div className="text-xs text-muted">أوبريشن الصادر</div>
                <div className="font-semibold">{client.exportOperationEmployee?.fullName ?? 'نفس موظف الوارد'}</div>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <div className="text-xs text-muted">مراجع الوارد</div>
                <div className="font-semibold">{client.importReviewerEmployee?.fullName ?? '—'}</div>
              </div>
              <div className="rounded-xl bg-surface-2 p-3">
                <div className="text-xs text-muted">مراجع الصادر</div>
                <div className="font-semibold">
                  {client.exportOperationEmployee ? (client.exportReviewerEmployee?.fullName ?? '—') : (client.importReviewerEmployee?.fullName ?? '—')}
                </div>
              </div>
              <div className="rounded-xl bg-surface-2 p-3 sm:col-span-2">
                <div className="text-xs text-muted">محاسب العميل</div>
                <div className="font-semibold">{client.accountantEmployee?.fullName ?? '—'}</div>
              </div>
            </div>

            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-semibold text-gold">المصانع ({client.factories?.length ?? 0})</h3>
                {manage && (
                  <Button
                    variant="ghost"
                    className="h-9 px-3 text-sm"
                    icon={<Plus className="size-4" />}
                    onClick={() => {
                      setFactory(null);
                      setFactoryOpen(true);
                    }}
                  >
                    مصنع
                  </Button>
                )}
              </div>
              <div className="space-y-2">
                {client.factories?.map((f) => (
                  <div key={f.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
                    <FactoryIcon className="size-5 text-gold" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{f.name}</div>
                      <div className="text-xs text-muted">
                        ض: <span dir="ltr">{f.taxNumber}</span>{f.commercialRegister && <> · س.ت: <span dir="ltr">{f.commercialRegister}</span></>} · {f.address}
                      </div>
                      {(f.zone || f.unloadingFrom) && (
                        <div className="text-xs text-muted">
                          {f.zone && <>المنطقة: <b className="text-ink">{f.zone.name}</b></>}
                          {f.unloadingFrom && f.unloadingTo && <> · التعتيق <span dir="ltr">{f.unloadingFrom}–{f.unloadingTo}</span></>}
                          {f.contactMobile && <> · {f.contactName ?? 'تواصل'} <span dir="ltr">{f.contactMobile}</span></>}
                        </div>
                      )}
                      {f.quoteFinalBase !== undefined && (
                        <div className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
                          {QUOTE_FIELDS.map((q) => (
                            <div key={q.key} className="flex justify-between gap-2 rounded-lg bg-surface-2 px-2 py-1">
                              <span className="text-muted">{q.label}</span>
                              <span className="font-semibold">{formatMoney(f[q.key])} ج</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    {canPrices && (
                      <IconButton label={`أسعار بنود التصفية لـ ${f.name}`} onClick={() => setPricing(f)}>
                        <Tags className="size-4" />
                      </IconButton>
                    )}
                    {manage && (
                      <>
                        <IconButton
                          label="تعديل المصنع"
                          onClick={() => {
                            setFactory(f);
                            setFactoryOpen(true);
                          }}
                        >
                          <Pencil className="size-4" />
                        </IconButton>
                        <IconButton label="حذف المصنع" tone="danger" onClick={() => setDeleting(f)}>
                          <Trash2 className="size-4" />
                        </IconButton>
                      </>
                    )}
                  </div>
                ))}
                {client.factories?.length === 0 && <EmptyState compact text="مفيش مصانع لسه." />}
              </div>
            </section>

            {manage && (
              <Button variant="ghost" icon={<Pencil className="size-4" />} onClick={() => onEdit(client)}>
                تعديل بيانات العميل
              </Button>
            )}
          </div>
        )}
      </Drawer>
      {clientId && <FactoryDrawer clientId={clientId} factory={factory} open={factoryOpen} onClose={() => setFactoryOpen(false)} />}
      <FactoryPricesDrawer factory={pricing} onClose={() => setPricing(null)} />
      <ConfirmDialog
        open={!!deleting}
        title="حذف المصنع"
        message={`هتمسح ${deleting?.name}. الحذف مش مسموح لو عليه شحنات شغالة.`}
        confirmLabel="حذف"
        onConfirm={() => removeFactory.mutateAsync(deleting!.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}

export default function ClientsPage() {
  const { can } = useAuth();
  const manage = can('clients.manage');
  const [pageSize, setPageSize] = usePageSize();
  const [{ search, page }, setList] = useListState({ search: '', page: 1 });
  const { data, isLoading, error } = useClients(search, page, pageSize);
  const [viewing, setViewing] = useState<number | null>(null);
  const [editing, setEditing] = useState<Client | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Client | null>(null);
  const remove = useAction((id: number) => clientsApi.remove(id), { success: 'اتمسح العميل ومصانعه', invalidate: [clientKeys.all] });

  const openForm = (client: Client | null) => {
    setEditing(client);
    setFormOpen(true);
  };

  const report = async (): Promise<TableReport> => {
    const { items, truncated } = await allPages((p, size) => api.get<Page<Client>>('/clients', { search, page: p, pageSize: size }));
    return {
      title: 'تقرير العملاء',
      filters: filterWords([['بحث', search && `«${search}»`]]),
      summary: [{ label: 'عدد العملاء', value: String(items.length) }],
      truncated,
      sections: [
        {
          columns: [
            { header: 'العميل', width: 26 },
            { header: 'الموبايل', width: 13 },
            { header: 'الإيميل', width: 22 },
            { header: 'أوبريشن الوارد', width: 18 },
            { header: 'أوبريشن الصادر', width: 18 },
            { header: 'المحاسب', width: 16 },
            { header: 'المصانع', kind: 'number' },
          ],
          rows: items.map((c) => [
            c.name,
            c.mobile,
            c.email,
            c.importOperationEmployee.fullName,
            c.exportOperationEmployee?.fullName ?? '',
            c.accountantEmployee?.fullName ?? '',
            c._count?.factories ?? 0,
          ]),
          empty: 'مفيش عملاء',
        },
      ],
    };
  };

  const columns: Column<Client>[] = [
    {
      header: 'العميل',
      className: 'cell-start',
      cell: (c) => (
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-lg bg-gold/10 text-gold">
            <Building2 className="size-4" />
          </span>
          <div>
            <div className="text-right font-semibold" dir="auto">
              {c.name}
            </div>
            <div className="text-right text-xs text-muted" dir="ltr">
              {c.mobile}
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'الأوبريشن',
      cell: (c) => (
        <span className="flex items-center gap-1.5">
          <UserRound className="size-4 text-muted" />
          {c.importOperationEmployee.fullName}
        </span>
      ),
    },
    { header: 'المصانع', cell: (c) => <Badge tone="gold">{c._count?.factories ?? 0}</Badge> },
    {
      header: '',
      className: 'w-0 whitespace-nowrap',
      cell: (c) =>
        manage ? (
          <div className="flex justify-end">
            <IconButton label="تعديل" onClick={() => openForm(c)}>
              <Pencil className="size-4" />
            </IconButton>
            <IconButton label="حذف" tone="danger" onClick={() => setDeleting(c)}>
              <Trash2 className="size-4" />
            </IconButton>
          </div>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader
        title="العملاء والمصانع"
        actions={
          <>
            <ReportButton build={report} />
            {manage && (
              <Button icon={<Plus className="size-4" />} onClick={() => openForm(null)}>
                عميل جديد
              </Button>
            )}
          </>
        }
      />
      <div className="mb-4">
        <SearchInput
          value={search}
          onChange={(s) => setList({ search: s })}
          placeholder="بحث بالاسم أو الموبايل أو الإيميل"
        />
      </div>
      <DataTable columns={columns} rows={data?.items} rowKey={(c) => c.id} loading={isLoading} error={error} empty="مفيش عملاء" onRowClick={(c) => setViewing(c.id)} />
      <div className="mt-4">
        <Pagination page={page} pageSize={pageSize} total={data?.total ?? 0} onChange={(p) => setList({ page: p })} onPageSizeChange={(n) => (setPageSize(n), setList({ page: 1 }))} />
      </div>
      <ClientDetailsDrawer
        clientId={viewing}
        onClose={() => setViewing(null)}
        onEdit={(c) => {
          setViewing(null);
          openForm(c);
        }}
      />
      <ClientFormDrawer client={editing} open={formOpen} onClose={() => setFormOpen(false)} />
      <ConfirmDialog
        open={!!deleting}
        title="حذف العميل"
        message={`هتمسح ${deleting?.name} وكل مصانعه. الحذف مش مسموح لو عليه شحنات شغالة.`}
        confirmLabel="حذف"
        onConfirm={() => remove.mutateAsync(deleting!.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
