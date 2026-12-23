import { Plus, Trash2 } from 'lucide-react';
import { useEffect } from 'react';
import { Controller, useFieldArray, useWatch, type FieldPath, type UseFormReturn } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { ComboField } from '@/components/ui/ComboField';
import { IconButton } from '@/components/ui/misc';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { useFieldMarks } from '@/components/ui/field-mark';
import { formatMoney } from '@/lib/format';
import { pickable, useCountries, useLookup, usePorts, type Port } from '../lookups/api';
import { useAcidMatch, useClearerOptions, useClientOptions, useFactories } from './api';
import { CONTAINER_TYPES, partyLabels, REGIMES, type TypeRules } from './rules';
import type { ShipmentFormIn, ShipmentFormOut } from './shipment-form';

export type ShipmentForm = UseFormReturn<ShipmentFormIn, unknown, ShipmentFormOut>;
export type FormTab = 'basic' | 'shipping' | 'containers';

const CONTAINER_OPTIONS = Object.entries(CONTAINER_TYPES).map(([value, label]) => ({ value, label }));
const REGIME_OPTIONS = Object.entries(REGIMES).map(([value, label]) => ({ value, label }));

function errorAt(form: ShipmentForm, path: string): string | undefined {
  const parts = path.split('.');
  let node: unknown = form.formState.errors;
  for (const p of parts) node = (node as Record<string, unknown> | undefined)?.[p];
  return (node as { message?: string } | undefined)?.message;
}

/** A searchable picker bound to one form field. */
function Combo({
  form,
  name,
  label,
  options,
  placeholder,
  disabled,
  onPicked,
}: {
  form: ShipmentForm;
  name: FieldPath<ShipmentFormIn>;
  label: string;
  options: { value: number | string; label: string }[];
  placeholder?: string;
  disabled?: boolean;
  onPicked?: () => void;
}) {
  const marks = useFieldMarks();
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <ComboField
          label={label}
          options={options}
          value={field.value as number | string | undefined}
          onChange={(v) => {
            field.onChange(v);
            onPicked?.();
          }}
          onBlur={field.onBlur}
          placeholder={placeholder}
          disabled={disabled}
          error={errorAt(form, name)}
          mark={marks[name]}
        />
      )}
    />
  );
}

/**
 * The shipment's basic data. The registration form shows it in two sections: who it is
 * for (`parties`) and what it carries (`goods`); without `part`, all of it (editing).
 */
export function BasicFields({ form, rules, part }: { form: ShipmentForm; rules: TypeRules; part?: 'parties' | 'goods' }) {
  const parties = part !== 'goods';
  const goods = part !== 'parties';
  const { register } = form;
  const marks = useFieldMarks();
  const labels = partyLabels(rules.direction);
  const clientId = useWatch({ control: form.control, name: 'clientId' });
  const { data: clients = [] } = useClientOptions(rules.direction);
  const { data: factories = [] } = useFactories(clientId ? Number(clientId) : undefined);
  const { data: clearers = [] } = useClearerOptions();
  const { data: countries = [] } = useCountries();
  // the shipment's Egyptian side: discharge port (import), loading port (export), or free zone
  const [dischargePortId, loadingPortId, freeZoneId] = useWatch({ control: form.control, name: ['dischargePortId', 'loadingPortId', 'freeZoneId'] });
  const place = rules.freeZone
    ? { zone: Number(freeZoneId) || 0 }
    : { port: Number(rules.direction === 'IMPORT' ? dischargePortId : loadingPortId) || 0 };
  const works = (c: (typeof clearers)[number]) =>
    'zone' in place ? !!place.zone && c.freeZoneIds.includes(place.zone) : !!place.port && c.portIds.includes(place.port);
  // everyone stays pickable; who works at the shipment's place comes first
  const clearerOptions = [...clearers]
    // a permit-copy clearer is picked on the permit copies, not as a shipment's clearer
    .filter((c) => !c.permitCopiesOnly || c.id === Number(form.getValues('clearerId')))
    .sort((a, b) => Number(works(b)) - Number(works(a)))
    .map((c) => ({ value: c.id, label: works(c) ? `${c.fullName} ✓` : c.fullName }));

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {parties && (
        <>
      <Combo
        form={form}
        name="clientId"
        label="العميل"
        options={clients.map((c) => ({ value: c.id, label: c.name }))}
        // a factory belongs to one client: picking another client clears it
        onPicked={() => form.setValue('factoryId', '')}
      />
      <Combo
        form={form}
        name="factoryId"
        label="المصنع"
        disabled={!clientId}
        placeholder={clientId ? 'اختر المصنع' : 'اختر العميل أولاً'}
        options={factories.map((f) => ({ value: f.id, label: `${f.name} (${f.taxNumber})` }))}
      />
      <Combo form={form} name="clearerId" label="المستخلص" options={clearerOptions} />
      <Combo form={form} name="countryId" label={labels.country} options={countries.map((c) => ({ value: c.id, label: `${c.nameAr} · ${c.nameEn}`, code: c.code }))} />
      <TextField label={labels.foreignParty} error={errorAt(form, 'foreignPartyName')} mark={marks['foreignPartyName']} {...register('foreignPartyName')} />
      <TextField label={labels.consignee} error={errorAt(form, 'consignee')} mark={marks['consignee']} {...register('consignee')} />
        </>
      )}
      {goods && (
        <>
      <TextField label="نوع البضاعة" className="sm:col-span-2" error={errorAt(form, 'commodity')} mark={marks['commodity']} {...register('commodity')} />
      {rules.customsRegime && (
        <SelectField label="النظام الجمركي" options={REGIME_OPTIONS} error={errorAt(form, 'customsRegime')} mark={marks['customsRegime']} {...register('customsRegime')} />
      )}
      <TextField label="تاريخ الإخطار" type="date" error={errorAt(form, 'notificationDate')} mark={marks['notificationDate']} {...register('notificationDate')} />
      <TextField
        label="عدد الطرود"
        type="number"
        min={1}
        dir="ltr"
        hint={rules.direction === 'EXPORT' ? 'اختياري الآن، ويُكمَّل قبل التسليم للميناء أو المطار' : undefined}
        error={errorAt(form, 'packagesCount')}
        mark={marks['packagesCount']} {...register('packagesCount')}
      />
      {!rules.containers && (
        <TextField
          label="الوزن الكلي (كجم)"
          hint={rules.direction === 'EXPORT' ? 'اختياري الآن، ويُكمَّل قبل التسليم للمطار' : undefined}
          type="number"
          step="0.001"
          min={0}
          dir="ltr"
          error={errorAt(form, 'totalWeight')}
          mark={marks['totalWeight']} {...register('totalWeight')}
        />
      )}
        </>
      )}
    </div>
  );
}

export function ShippingFields({ form, rules, withOperation }: { form: ShipmentForm; rules: TypeRules; withOperation: boolean }) {
  const { register } = form;
  const marks = useFieldMarks();
  const { data: loading = [] } = usePorts(rules.route?.loading ?? {});
  const { data: discharge = [] } = usePorts(rules.route?.discharge ?? {});
  const { data: carriers = [] } = useLookup('carriers', { kind: rules.carrierKind ?? undefined });
  const { data: freeZones = [] } = useLookup('free-zones');
  const portLabel = (p: Port) => `${p.code ? `${p.name} (${p.code})` : p.name} · ${p.country.nameAr}`;
  // found by its name, its code, or its country (Arabic, English, ISO)
  const portOption = (p: Port) => ({ value: p.id, label: portLabel(p), code: p.code ?? undefined, keywords: `${p.country.nameAr} · ${p.country.nameEn ?? ''} · ${p.country.code}` });
  const air = rules.mode === 'AIR';
  // a stopped row is offered only where it is already chosen
  const [carrierId, loadingPortId, dischargePortId, freeZoneId] = form.watch(['carrierId', 'loadingPortId', 'dischargePortId', 'freeZoneId']) as (number | string | null | undefined)[];

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {rules.carrierKind && (
        <Combo
          form={form}
          name="carrierId"
          label={air ? 'شركة الطيران' : 'الخط الملاحي'}
          options={pickable(carriers, carrierId).map((c) => ({ value: c.id, label: c.name }))}
        />
      )}
      {rules.route && (
        <>
          <Combo form={form} name="loadingPortId" label={air ? 'مطار الشحن' : 'ميناء الشحن'} options={pickable(loading, loadingPortId).map(portOption)} />
          <Combo form={form} name="dischargePortId" label={air ? 'مطار الوصول' : 'ميناء الوصول'} options={pickable(discharge, dischargePortId).map(portOption)} />
        </>
      )}
      {rules.freeZone && (
        <Combo form={form} name="freeZoneId" label="المنطقة الحرة (المنفذ الجمركي)" options={pickable(freeZones, freeZoneId).map((z) => ({ value: z.id, label: z.name }))} />
      )}
      {rules.reference && (
        <div>
          <TextField
            label={`${rules.reference} (الرقم التعريفي)`}
            dir="ltr"
            inputMode="numeric"
            maxLength={19}
            error={errorAt(form, 'referenceNumber')}
            mark={marks['referenceNumber']} {...register('referenceNumber')}
          />
          {rules.reference === 'ACID' && <AcidMatch form={form} rules={rules} />}
        </div>
      )}
      {rules.masterBill !== 'none' && (
        <>
          <TextField
            label={`${air ? 'MAWB' : 'MB/L'}${rules.masterBill === 'optional' ? ' (اختياري)' : ''}`}
            dir="ltr"
            error={errorAt(form, 'mblNumber')}
            mark={marks['mblNumber']} {...register('mblNumber')}
          />
          <TextField
            label={`${air ? 'HAWB' : 'H/BL'} · البوليصة الأساسية (بيانات العميل)`}
            hint="اختياري: إن لم تكن فالـ MB/L هي الأساسية"
            dir="ltr"
            error={errorAt(form, 'hblNumber')}
            mark={marks['hblNumber']} {...register('hblNumber')}
          />
          <div className="sm:col-span-2">
            <ExtraBillsFields form={form} air={air} />
          </div>
        </>
      )}
      {rules.voyageAndBooking && (
        <>
          <TextField label={air ? 'رقم الرحلة' : 'رقم الرحلة (Voyage)'} dir="ltr" error={errorAt(form, 'voyageNo')} mark={marks['voyageNo']} {...register('voyageNo')} />
          <TextField label="رقم الحجز (Booking)" dir="ltr" error={errorAt(form, 'bookingNo')} mark={marks['bookingNo']} {...register('bookingNo')} />
        </>
      )}
      {withOperation && rules.route && (
        <>
          <TextField label={air ? 'رقم الطائرة / الرحلة (اختياري)' : 'اسم المركب (اختياري)'} error={errorAt(form, 'vesselName')} mark={marks['vesselName']} {...register('vesselName')} />
          <TextField label="تاريخ الوصول المتوقع ETA (اختياري)" type="date" allowFuture error={errorAt(form, 'eta')} mark={marks['eta']} {...register('eta')} />
        </>
      )}
    </div>
  );
}

/**
 * The ACID's first nine digits are the importer's tax number: its factory and client filled
 * in (when the form has none yet, and the user works on that client), or offered.
 */
function AcidMatch({ form, rules }: { form: ShipmentForm; rules: TypeRules }) {
  const [acid, clientId, factoryId] = useWatch({ control: form.control, name: ['referenceNumber', 'clientId', 'factoryId'] });
  const valid = /^\d{19}$/.test(String(acid ?? ''));
  const { data } = useAcidMatch(valid ? String(acid) : null, rules.direction);
  const same = !!data?.found && Number(clientId) === data.clientId && Number(factoryId) === data.factoryId;
  const take = () => {
    if (!data?.found) return;
    form.setValue('clientId', data.clientId as never, { shouldDirty: true });
    form.setValue('factoryId', data.factoryId as never, { shouldDirty: true });
  };
  useEffect(() => {
    if (!data?.found || !data.allowed) return;
    const client = Number(form.getValues('clientId'));
    if (!client) take();
    else if (client === data.clientId && !Number(form.getValues('factoryId'))) form.setValue('factoryId', data.factoryId as never, { shouldDirty: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (!valid || !data) return null;
  if (!data.found)
    return <p className="mt-1 text-xs text-muted">لا يوجد مصنع مسجَّل بالرقم الضريبي {data.taxNumber}: اختر العميل والمصنع يدوياً.</p>;
  if (!data.allowed)
    return (
      <p className="mt-1 text-xs text-danger">
        الـ ACID يخص مصنع «{data.factoryName}» للعميل «{data.clientName}»، وهذا العميل ليس من عملائك في {rules.direction === 'IMPORT' ? 'الاستيراد' : 'التصدير'}: لا يمكنك تسجيل شحنته.
      </p>
    );
  if (same)
    return (
      <p className="mt-1 text-xs text-success">
        ✓ المصنع «{data.factoryName}» · العميل «{data.clientName}» (من الرقم الضريبي {data.taxNumber})
      </p>
    );
  return (
    <p className="mt-1 text-xs text-warning">
      الـ ACID يخص مصنع «{data.factoryName}» للعميل «{data.clientName}».{' '}
      <button type="button" className="focus-ring rounded font-semibold underline" onClick={take}>
        استبدال
      </button>
    </p>
  );
}

/** Bills beyond MB/L and H/BL: another house bill (on the invoices too) or a supplier's own. */
function ExtraBillsFields({ form, air }: { form: ShipmentForm; air: boolean }) {
  const { register, control } = form;
  const bills = useFieldArray({ control, name: 'extraBills' });
  const label = (k: 'HBL' | 'MBL') => (air ? (k === 'HBL' ? 'HAWB' : 'MAWB') : k === 'HBL' ? 'H/BL' : 'M/BL');
  return (
    <div className="space-y-2 rounded-2xl border border-line p-4">
      <div className="flex flex-wrap items-baseline gap-2">
        <b className="text-gold">بوالص إضافية</b>
        <span className="text-xs text-muted">اختياري · لما الشحنة عليها أكتر من بوليصة</span>
      </div>
      {bills.fields.map((f, i) => (
        <div key={f.id} className="grid grid-cols-[8rem_1fr_auto] items-start gap-2">
          <SelectField
            label="النوع"
            options={(['HBL', 'MBL'] as const).map((k) => ({ value: k, label: label(k) }))}
            {...register(`extraBills.${i}.kind`)}
          />
          <TextField label="رقم البوليصة" dir="ltr" error={errorAt(form, `extraBills.${i}.number`)} {...register(`extraBills.${i}.number`)} />
          <button
            type="button"
            onClick={() => bills.remove(i)}
            className="focus-ring mt-7 rounded-lg p-2.5 text-muted hover:bg-danger/10 hover:text-danger"
            aria-label={`حذف البوليصة ${i + 1}`}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      {bills.fields.length < 10 && (
        <button
          type="button"
          onClick={() => bills.append({ kind: 'HBL', number: '' })}
          className="focus-ring w-full rounded-xl border border-dashed border-gold/50 py-2 text-sm font-semibold text-gold hover:bg-gold/5"
        >
          + بوليصة إضافية
        </button>
      )}
      <p className="text-xs text-muted">
        {label('HBL')} إضافية تظهر مع الأساسية في الفاتورة · {label('MBL')} إضافية للشحنة والبحث فقط · أي رقم مسجّل على شحنة أخرى يُرفض
      </p>
    </div>
  );
}

export function ContainerFields({ form, later = false }: { form: ShipmentForm; later?: boolean }) {
  const { register, control } = form;
  const marks = useFieldMarks();
  const containers = useFieldArray({ control, name: 'containers' });
  const loadType = useWatch({ control, name: 'loadType' });
  const rows = useWatch({ control, name: 'containers' }) ?? [];
  const total = rows.reduce((sum, c) => sum + (Number(c?.weight) || 0), 0);
  const lcl = loadType === 'LCL';
  const canAdd = containers.fields.length < (lcl ? 1 : 10);
  // an error on the list itself (not one container) sits on .root inside a field array
  const listError = errorAt(form, 'containers.root') ?? errorAt(form, 'containers');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-48">
          <SelectField
            label="نوع الشحن"
            options={[
              { value: 'FCL', label: 'FCL (حاويات كاملة)' },
              { value: 'LCL', label: 'LCL (مجمّع)' },
            ]}
            error={errorAt(form, 'loadType')}
            mark={marks['loadType']}
            {...register('loadType', {
              onChange: (e: { target: { value: string } }) => {
                // LCL is one LCL container; FCL starts with one 40HQ
                if (e.target.value === 'LCL') containers.replace([{ containerNo: '', type: 'LCL', weight: '' }]);
                else if (e.target.value === 'FCL' && (rows.length === 0 || rows.some((c) => c?.type === 'LCL'))) {
                  containers.replace([{ containerNo: '', type: 'HQ40', weight: '' }]);
                }
              },
            })}
          />
        </div>
        <div className="rounded-xl border border-line bg-surface-2 px-4 py-2.5 text-sm">
          <span className="text-muted">الوزن الكلي: </span>
          <span className="font-bold text-gold">{formatMoney(total)} كجم</span>
          <span className="text-muted"> · {containers.fields.length} حاوية</span>
        </div>
      </div>

      {later && (
        <p className="rounded-xl border border-gold/40 bg-gold/10 px-3 py-2 text-sm text-gold">
          صادر بحري: يمكن التسجيل قبل تخصيص الحاويات. سجّل عددها ونوعها إن عرفتها، وتُكمَّل الأرقام والأوزان من «تعديل بيانات الشحنة» قبل «تم تسليم الحاويات للميناء» وقبل إصدار الفواتير.
        </p>
      )}
      {containers.fields.map((field, i) => (
        <div key={field.id} className="grid items-start gap-3 rounded-xl border border-line p-3 sm:grid-cols-[2rem_1fr_9rem_9rem_auto]">
          <span className="grid size-8 place-items-center rounded-lg bg-gold/10 text-sm font-bold text-gold sm:mt-8">{i + 1}</span>
          <TextField
            label={lcl ? 'رقم الحاوية (اختياري)' : 'رقم الحاوية'}
            dir="ltr"
            placeholder="MSKU1234565"
            maxLength={13}
            error={errorAt(form, `containers.${i}.containerNo`)}
            mark={marks[`containers.${i}.containerNo`]} {...register(`containers.${i}.containerNo`)}
          />
          <SelectField
            label="النوع"
            options={CONTAINER_OPTIONS.map((o) => ({ ...o, disabled: lcl ? o.value !== 'LCL' : o.value === 'LCL' }))}
            error={errorAt(form, `containers.${i}.type`)}
            mark={marks[`containers.${i}.type`]} {...register(`containers.${i}.type`)}
          />
          <TextField
            label="الوزن (كجم)"
            type="number"
            step="0.001"
            min={0}
            dir="ltr"
            error={errorAt(form, `containers.${i}.weight`)}
            mark={marks[`containers.${i}.weight`]} {...register(`containers.${i}.weight`)}
          />
          <div className="sm:mt-8">
            <IconButton label={`إزالة الحاوية ${i + 1}`} tone="danger" onClick={() => containers.remove(i)}>
              <Trash2 className="size-4" />
            </IconButton>
          </div>
        </div>
      ))}
      {listError && (
        <p role="alert" className="text-sm text-danger">
          {listError}
        </p>
      )}
      {!!loadType && canAdd && (
        <Button
          type="button"
          variant="ghost"
          icon={<Plus className="size-4" />}
          onClick={() => containers.append({ containerNo: '', type: lcl ? 'LCL' : 'HQ40', weight: '' })}
        >
          إضافة حاوية
        </Button>
      )}
    </div>
  );
}
