import { useEffect, useMemo, useState } from 'react';
import { useMayWorkOn } from './may-work-on';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { pickable, useLookup } from '../lookups/api';
import { shipmentsApi, type Shipment } from './api';
import { Info } from './OverviewTab';
import { CUSTOMS_LABELS, FREE_DAYS_FIELDS, SHIPMENT_TYPES, type CustomsField } from './rules';
import { dayValue, useShipmentAction } from './use-shipment-action';

type Values = Partial<Record<CustomsField, string>>;

const valuesOf = (s: Shipment, fields: readonly CustomsField[]): Values =>
  Object.fromEntries(
    fields.map((f) => {
      if (f === 'certificateNo') return [f, s.certificateNo ?? ''];
      if (f === 'storageYardId') return [f, s.storageYardId ? String(s.storageYardId) : ''];
      if (f === 'declarantId') return [f, s.declarantId ? String(s.declarantId) : ''];
      if (f === 'storageFreeDays' || f === 'demurrageFreeDays') return [f, s[f] == null ? '' : String(s[f])];
      return [f, dayValue(s[f])];
    }),
  );

const isNumber = (f: CustomsField) => FREE_DAYS_FIELDS.includes(f);
const notDate = (f: CustomsField) => f === 'certificateNo' || f === 'storageYardId' || f === 'declarantId' || isNumber(f);

/** The last free day: the start (arrival / delivery to the port) is the first one. */
function lastFreeDay(start: string | undefined, days: string | undefined) {
  if (!start || !days || !/^\d+$/.test(days) || Number(days) < 1) return null;
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Number(days) - 1);
  return d.toISOString().slice(0, 10);
}

/** The day the free days count from: the arrival (import) or the delivery to the port (export). */
const startOf = (values: Values) => values.arrivalDate || values.deliveredToPortDate;

function freeDaysText(f: CustomsField, values: Values) {
  const last = lastFreeDay(startOf(values), values[f]);
  if (!values[f]) return null;
  return `${values[f]} يوم${last ? ` · آخر يوم ${formatDate(last)}` : ''}`;
}

/** The Nafeza tab: the customs fields of this shipment type, saved together. */
export function CustomsTab({ shipment }: { shipment: Shipment }) {
  const { can } = useAuth();
  const mine = useMayWorkOn(shipment);
  const editable = can('shipments.customs.update') && mine;
  // a special-case client's (حالة خاصة): the certificate only
  const all = SHIPMENT_TYPES[shipment.kind].customsFields;
  const fields = useMemo(
    // and the permit's date: its agency commission (جروب واي آوت)
    () => (shipment.client.specialCase ? all.filter((f) => f === 'certificateNo' || f === 'certificateDate' || f === 'deliveryOrderDate') : all),
    [all, shipment.client.specialCase],
  );
  const initial = useMemo(() => valuesOf(shipment, fields), [shipment, fields]);
  const [values, setValues] = useState<Values>(initial);
  const hasInspection = fields.includes('inspectionDate');
  const [noInspection, setNoInspection] = useState(!!shipment.noInspection);
  useEffect(() => setNoInspection(!!shipment.noInspection), [shipment.noInspection]);
  // وصف كشف المعاينة: optional free text, where the type has an inspection
  const [note, setNote] = useState(shipment.inspectionNote ?? '');
  useEffect(() => setNote(shipment.inspectionNote ?? ''), [shipment.inspectionNote]);
  const noteChanged = hasInspection && note.trim() !== (shipment.inspectionNote ?? '');
  const [problem, setProblem] = useState('');
  // the yard whose سماح الحراسة was just filled in, for the hint under the days
  const [filled, setFilled] = useState<string | null>(null);
  useEffect(() => {
    setValues(initial);
    setFilled(null);
  }, [initial]);

  // the yard sits in the Egyptian end of the route: discharge for import, loading for export
  const port = shipment.direction === 'IMPORT' ? shipment.dischargePort : shipment.loadingPort;
  const { data: yards = [] } = useLookup('storage-yards', {
    kind: shipment.mode === 'AIR' ? 'AIR' : 'SEA',
    portId: port?.id,
  });

  const { data: declarants = [] } = useLookup('declarants');

  const changedFields = fields.filter((f) => (values[f] ?? '') !== (initial[f] ?? ''));
  const inspectionChanged = noInspection !== !!shipment.noInspection;
  const changed = [...changedFields, ...(inspectionChanged ? ['noInspection'] : []), ...(noteChanged ? ['inspectionNote'] : [])];
  const save = useShipmentAction(
    shipment.id,
    () => {
      const body: Record<string, unknown> = { version: shipment.version };
      if (inspectionChanged) body.noInspection = noInspection;
      if (noteChanged) body.inspectionNote = note.trim() || null;
      for (const f of changedFields) {
        const v = values[f]?.trim() ?? '';
        body[f] = v === '' ? null : f === 'storageYardId' || f === 'declarantId' || isNumber(f) ? Number(v) : v;
      }
      return shipmentsApi.updateCustoms(shipment.id, body as { version: number });
    },
    'تم حفظ بيانات النافذة',
  );

  const submit = () => {
    const today = new Date().toISOString().slice(0, 10);
    const future = changedFields.find((f) => !notDate(f) && (values[f] ?? '') > today);
    if (future) return setProblem(`${CUSTOMS_LABELS[future]} لا يمكن أن يكون في المستقبل`);
    const badDays = changedFields.find((f) => isNumber(f) && values[f] && !/^\d{1,3}$/.test(values[f]!.trim()));
    if (badDays) return setProblem(`${CUSTOMS_LABELS[badDays]}: رقم أيام من 0 لـ 365`);
    if ((values.certificateNo ?? '').length > 40) return setProblem('رقم الشهادة 40 حرفاً كحد أقصى');
    if (note.trim().length > 1000) return setProblem('وصف كشف المعاينة 1000 حرف كحد أقصى');
    setProblem('');
    save.mutate(undefined);
  };

  if (!editable) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((f) => (
          <Info key={f} label={CUSTOMS_LABELS[f]} ltr={f === 'certificateNo'}>
            {f === 'certificateNo'
              ? shipment.certificateNo
              : f === 'storageYardId'
                ? shipment.storageYard?.name
                : f === 'declarantId'
                  ? shipment.declarant?.name
                  : isNumber(f)
                    ? freeDaysText(f, initial)
                    : formatDate(shipment[f as 'arrivalDate'])}
          </Info>
        ))}
        {hasInspection && shipment.inspectionNote && (
          <div className="sm:col-span-2 lg:col-span-3">
            <Info label="وصف كشف المعاينة">
              <span className="font-normal whitespace-pre-line">{shipment.inspectionNote}</span>
            </Info>
          </div>
        )}
      </div>
    );
  }

  const set = (f: CustomsField) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [f]: e.target.value }));
  // a yard with its own سماح الحراسة fills the storage free days; the user can still change them
  const pickYard = (e: { target: { value: string } }) => {
    const value = e.target.value;
    const days = yards.find((y) => String(y.id) === value)?.storageFreeDays;
    const fill = fields.includes('storageFreeDays') && days != null;
    setValues((v) => ({ ...v, storageYardId: value, ...(fill ? { storageFreeDays: String(days) } : {}) }));
    setFilled(fill ? yards.find((y) => String(y.id) === value)!.name : null);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((f) =>
          f === 'certificateNo' ? (
            <TextField key={f} label={CUSTOMS_LABELS[f]} dir="ltr" maxLength={40} value={values[f] ?? ''} onChange={set(f)} />
          ) : f === 'storageYardId' ? (
            <SelectField
              key={f}
              label={CUSTOMS_LABELS[f]}
              placeholder={port ? `ساحات ${port.name}` : 'اختر الساحة'}
              options={pickable(yards, values[f], initial[f]).map((y) => ({ value: y.id, label: y.name }))}
              value={values[f] ?? ''}
              onChange={pickYard}
            />
          ) : f === 'declarantId' ? (
            <SelectField
              key={f}
              label={CUSTOMS_LABELS[f]}
              placeholder="اختر مقدم البيان"
              options={pickable(declarants, values[f], initial[f]).map((d) => ({ value: d.id, label: d.name }))}
              value={values[f] ?? ''}
              onChange={set(f)}
            />
          ) : isNumber(f) ? (
            <TextField
              key={f}
              label={CUSTOMS_LABELS[f]}
              dir="ltr"
              inputMode="numeric"
              placeholder="عدد الأيام"
              value={values[f] ?? ''}
              onChange={(e) => {
                if (f === 'storageFreeDays') setFilled(null);
                setValues((v) => ({ ...v, [f]: e.target.value.replace(/\D/g, '').slice(0, 3) }));
              }}
              hint={(() => {
                const last = lastFreeDay(startOf(values), values[f]);
                const parts = [
                  last ? `آخر يوم سماح: ${formatDate(last)}` : '',
                  f === 'storageFreeDays' && filled ? `من الساحة «${filled}»` : '',
                ].filter(Boolean);
                return parts.length ? parts.join(' · ') : undefined;
              })()}
            />
          ) : (
            <TextField key={f} label={CUSTOMS_LABELS[f]} type="date" value={values[f] ?? ''} onChange={set(f)} />
          ),
        )}
      </div>
      {hasInspection && (
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-muted">وصف كشف المعاينة (اختياري)</span>
          <textarea
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="ما وُجد في الكشف والمعاينة: العينة، المطابقة، المطلوب …"
            className="w-full rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm leading-relaxed outline-none focus:border-gold"
          />
        </label>
      )}
      {hasInspection && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-[var(--gold)]" checked={noInspection} onChange={(e) => setNoInspection(e.target.checked)} />
          بدون معاينة (تاريخ المعاينة غير مطلوب قبل {shipment.direction === 'IMPORT' ? 'الصرف' : 'الشحن'})
        </label>
      )}
      {problem && (
        <p role="alert" className="text-sm text-danger">
          {problem}
        </p>
      )}
      {save.error ? <ErrorBox error={save.error} /> : null}
      <div className="flex items-center justify-end gap-3">
        {changed.length > 0 && <span className="text-sm text-muted">{changed.length} تعديل غير محفوظ</span>}
        <Button
          variant="ghost"
          disabled={!changed.length}
          onClick={() => {
            setValues(initial);
            setNoInspection(!!shipment.noInspection);
            setNote(shipment.inspectionNote ?? '');
          }}
        >
          تراجع
        </Button>
        <Button disabled={!changed.length} loading={save.isPending} onClick={submit}>
          حفظ
        </Button>
      </div>
    </div>
  );
}
