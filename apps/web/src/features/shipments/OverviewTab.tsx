import { pickable, useLookup } from '../lookups/api';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMayEdit } from './may-work-on';
import { ArrowLeftRight, ExternalLink, Pencil, UserCog } from 'lucide-react';
import { Badge } from '@/components/ui/misc';
import { etaShift, ownerOf, suggestedLine, trackingLine, trackingLink } from './tracking';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useForm, type FieldErrors } from 'react-hook-form';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { formatDate, formatMoney } from '@/lib/format';
import { useEmployeeOptions } from '../employees/api';
import { ComboField } from '@/components/ui/ComboField';
import { shipmentsApi, useClientOptions, useFactories, type Shipment } from './api';
import { FormTabs } from './FormTabs';
import { CONTAINER_TYPES, partyLabels, REGIMES, SHIPMENT_TYPES } from './rules';
import { errorsByTab, focusFirstInvalid, shipmentSchema, toFormValues, toShipmentInput, type ShipmentFormIn, type ShipmentFormOut } from './shipment-form';
import { BasicFields, ContainerFields, ShippingFields, type FormTab } from './ShipmentFields';
import { dayValue, useShipmentAction } from './use-shipment-action';

export function Info({ label, children, ltr }: { label: string; children: ReactNode; ltr?: boolean }) {
  return (
    <div className="rounded-xl bg-surface-2 px-3 py-2.5">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-0.5 font-semibold break-words ${ltr ? 'text-end' : ''}`} dir={ltr ? 'ltr' : undefined}>
        {children || '—'}
      </div>
    </div>
  );
}

function EditBasicDrawer({ shipment, open, onClose }: { shipment: Shipment; open: boolean; onClose: () => void }) {
  const rules = SHIPMENT_TYPES[shipment.kind];
  const schema = useMemo(() => shipmentSchema(rules), [rules]);
  const form = useForm<ShipmentFormIn, unknown, ShipmentFormOut>({ resolver: zodResolver(schema) });
  const tabs: { key: FormTab; label: string }[] = [
    { key: 'basic', label: 'البيانات الأساسية' },
    { key: 'shipping', label: rules.freeZone ? 'المنطقة الحرة' : 'بيانات الشحن' },
    ...(rules.containers ? [{ key: 'containers' as const, label: 'الحاويات' }] : []),
  ];
  const [tab, setTab] = useState<FormTab>('basic');
  const save = useShipmentAction(
    shipment.id,
    (values: ShipmentFormOut) => {
      // the type never changes; vessel and ETA are the operation tab's
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { direction, mode, vesselName, eta, ...body } = toShipmentInput(rules, values);
      // an optional number left empty is cleared (null), not kept
      const cleared = {
        ...(rules.masterBill !== 'none' ? { hblNumber: body.hblNumber ?? null } : {}),
        ...(rules.voyageAndBooking ? { voyageNo: body.voyageNo ?? null, bookingNo: body.bookingNo ?? null } : {}),
      };
      return shipmentsApi.updateBasic(shipment.id, { ...body, ...cleared, version: shipment.version });
    },
    'تم حفظ بيانات الشحنة',
  );

  useEffect(() => {
    if (!open) return;
    save.reset();
    setTab('basic');
    form.reset(toFormValues(shipment));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open]);

  const onInvalid = (errors: FieldErrors<ShipmentFormIn>) => {
    const { counts } = errorsByTab(errors);
    const target = tabs.find((t) => counts.has(t.key));
    if (!target) return;
    setTab(target.key);
    focusFirstInvalid();
  };
  const errorCounts = errorsByTab(form.formState.errors).counts;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-3xl"
      title={`تعديل بيانات ${shipment.fileNo}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="basic-form" type="submit" loading={save.isPending}>
            حفظ
          </Button>
        </div>
      }
    >
      <form
        id="basic-form"
        noValidate
        className="space-y-5"
        onSubmit={form.handleSubmit((v) => save.mutateAsync(v).then(onClose, () => undefined), onInvalid)}
      >
        <FormTabs tabs={tabs} active={tab} onChange={setTab} errorCounts={errorCounts} layoutId="edit-shipment-tab" />
        {tab === 'basic' && <BasicFields form={form} rules={rules} />}
        {tab === 'shipping' && <ShippingFields form={form} rules={rules} withOperation={false} />}
        {tab === 'containers' && <ContainerFields form={form} later={rules.containersLater} />}
        {save.error ? <ErrorBox error={save.error} /> : null}
      </form>
    </Drawer>
  );
}

/** The team's notes (operation and Nafeza), printed at the end of the shipment's sheet. */
function NotesCard({ shipment, readOnly }: { shipment: Shipment; readOnly?: boolean }) {
  const { can } = useAuth();
  const mine = useMayEdit(shipment);
  const editable = !readOnly && can('shipments.notes') && mine;
  const [notes, setNotes] = useState(shipment.notes ?? '');
  useEffect(() => setNotes(shipment.notes ?? ''), [shipment.notes]);
  const save = useShipmentAction(
    shipment.id,
    () => shipmentsApi.updateNotes(shipment.id, { version: shipment.version, notes: notes.trim() || null }),
    'تم حفظ الملاحظات',
  );
  if (!editable && !shipment.notes) return null;
  const changed = notes.trim() !== (shipment.notes ?? '');
  return (
    <section className="space-y-2">
      <h3 className="font-semibold text-gold">ملاحظات</h3>
      {editable ? (
        <>
          <textarea
            rows={3}
            maxLength={2000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="أي ملاحظات تخص الشحنة: طلبات العميل، مشكلات، اتفاقات..."
            className="w-full rounded-xl border border-line bg-surface-2 p-3 outline-none focus:border-gold"
          />
          {save.error ? <ErrorBox error={save.error} /> : null}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted">تظهر في نهاية «طباعة بيانات الشحنة».</span>
            <Button disabled={!changed} loading={save.isPending} onClick={() => save.mutate(undefined)}>
              حفظ
            </Button>
          </div>
        </>
      ) : (
        <p className="whitespace-pre-line rounded-xl bg-surface-2 p-3">{shipment.notes}</p>
      )}
    </section>
  );
}

function OperationCard({ shipment, readOnly }: { shipment: Shipment; readOnly?: boolean }) {
  const { can } = useAuth();
  const mine = useMayEdit(shipment);
  const air = shipment.mode === 'AIR';
  const [vesselName, setVessel] = useState(shipment.vesselName ?? '');
  const [eta, setEta] = useState(dayValue(shipment.eta));
  const [employee, setEmployee] = useState(String(shipment.operationEmployee.id));
  const { data: operations = [] } = useEmployeeOptions('OPERATION', can('shipments.reassign'));
  const save = useShipmentAction(
    shipment.id,
    () => shipmentsApi.updateOperation(shipment.id, { version: shipment.version, vesselName: vesselName.trim() || null, eta: eta || null }),
    'تم حفظ بيانات التشغيل',
  );
  const reassign = useShipmentAction(
    shipment.id,
    () => shipmentsApi.reassign(shipment.id, { version: shipment.version, operationEmployeeId: Number(employee) }),
    'تم تغيير موظف الأوبريشن',
  );

  useEffect(() => {
    setVessel(shipment.vesselName ?? '');
    setEta(dayValue(shipment.eta));
    setEmployee(String(shipment.operationEmployee.id));
  }, [shipment.vesselName, shipment.eta, shipment.operationEmployee.id]);

  const editable = !readOnly && can('shipments.operation.update') && mine;
  const changed = vesselName !== (shipment.vesselName ?? '') || eta !== dayValue(shipment.eta);

  return (
    <section className="space-y-3">
      <h3 className="font-semibold text-gold">التشغيل</h3>
      {editable && shipment.mode !== 'FREE_ZONE' ? (
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <TextField label={air ? 'رقم الطائرة / الرحلة' : 'اسم المركب'} maxLength={100} value={vesselName} onChange={(e) => setVessel(e.target.value)} />
          <TextField label="ETA" type="date" allowFuture value={eta} onChange={(e) => setEta(e.target.value)} />
          <Button disabled={!changed} loading={save.isPending} onClick={() => save.mutate(undefined)}>
            حفظ
          </Button>
        </div>
      ) : (
        shipment.mode !== 'FREE_ZONE' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Info label={air ? 'الطائرة / الرحلة' : 'المركب'}>{shipment.vesselName}</Info>
            <Info label="ETA">{formatDate(shipment.eta)}</Info>
          </div>
        )
      )}
      {save.error ? <ErrorBox error={save.error} /> : null}
      {shipment.mode === 'SEA' && <Tracking shipment={shipment} editable={editable} />}

      {!readOnly && can('shipments.reassign') ? (
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
          <SelectField
            label="موظف الأوبريشن المسؤول"
            options={operations.map((e) => ({ value: e.id, label: e.fullName }))}
            value={employee}
            onChange={(e) => setEmployee(e.target.value)}
          />
          <Button
            variant="ghost"
            icon={<UserCog className="size-4" />}
            disabled={employee === String(shipment.operationEmployee.id)}
            loading={reassign.isPending}
            onClick={() => reassign.mutate(undefined)}
          >
            نقل الشحنة
          </Button>
        </div>
      ) : (
        <Info label="موظف الأوبريشن">{shipment.operationEmployee.fullName}</Info>
      )}
      {reassign.error ? <ErrorBox error={reassign.error} /> : null}
      <TransportSupplierField shipment={shipment} editable={editable} />
    </section>
  );
}

/**
 * «التتبّع»: everything on the line of the bill (or, for a forwarder's bill, the line
 * named as carrying it), with the bill and each box; the boxes' owners shown, never
 * deciding. The ETA's last change and who wrote it.
 */
function Tracking({ shipment, editable }: { shipment: Shipment; editable: boolean }) {
  const { data: carriers = [] } = useLookup('carriers', { kind: 'SEA' });
  const line = trackingLine(shipment);
  const forwarder = !!shipment.carrier?.isForwarder;
  const boxes = shipment.containers.filter((c) => c.containerNo);
  const suggested = forwarder && !shipment.trackingCarrier ? suggestedLine(boxes.map((c) => c.containerNo), carriers) : null;
  const shift = shipment.arrivalDate ? null : etaShift(shipment.eta, shipment.etaPrevious);
  const nameOf = (u: Shipment['etaUpdatedBy']) => (u ? (u.employee?.fullName ?? u.clearer?.fullName ?? u.displayName) : null);
  const etaBy = nameOf(shipment.etaUpdatedBy);
  const lineBy = nameOf(shipment.trackingCarrierBy);
  const pick = useShipmentAction(
    shipment.id,
    (trackingCarrierId: number | null) => shipmentsApi.updateOperation(shipment.id, { version: shipment.version, trackingCarrierId }),
    'تم حفظ الخط الناقل',
  );
  // a forwarder's own bill (HB/L) is not on any line's page: the master bill only
  const bill = shipment.mblNumber ?? (forwarder ? null : shipment.hblNumber);
  if (!line && !forwarder && !shift && !etaBy) return null;

  const go = (no: string, solid = false) =>
    line?.trackingUrl ? (
      <a
        href={trackingLink(line.trackingUrl, no)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => void navigator.clipboard?.writeText(no).catch(() => undefined)}
        className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ${solid ? 'gold-fill' : 'border border-gold/40 bg-surface text-gold hover:bg-gold/10'}`}
      >
        <ExternalLink className="size-4" /> تتبّع على موقع {line.name}
      </a>
    ) : line ? (
      <span className="text-xs text-muted">لا يوجد رابط تتبّع لـ {line.name} (يُضاف من القوائم الثابتة ← الخطوط)</span>
    ) : (
      <span className="text-xs text-muted">اختر الخط الناقل أولاً</span>
    );

  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">التتبّع</span>
        {forwarder ? (
          <Badge tone="muted">
            {line ? `الخط الناقل: ${line.name} · ` : ''}البوليصة مع وكيل شحن: {shipment.carrier!.name}
          </Badge>
        ) : (
          line && <Badge tone="muted">على خط البوليصة: {line.name}</Badge>
        )}
        {shipment.arrivalDate ? (
          <Badge tone="success">وصلت {formatDate(shipment.arrivalDate)}</Badge>
        ) : (
          shift && (
            <Badge tone={shift.late ? 'warning' : 'info'}>
              {shift.text} · كان {formatDate(shipment.etaPrevious)}
            </Badge>
          )
        )}
      </div>

      {forwarder && editable && (
        <SelectField
          label="الخط الناقل الفعلي (اختياري)"
          placeholder="لم يُحدَّد"
          options={pickable(carriers, shipment.trackingCarrier?.id).filter((c) => !c.isForwarder).map((c) => ({ value: c.id, label: c.name }))}
          value={shipment.trackingCarrier?.id ?? ''}
          disabled={pick.isPending}
          onChange={(e) => pick.mutate(e.target.value ? Number(e.target.value) : null)}
        />
      )}
      {suggested && editable && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-gold/50 bg-gold/5 px-3 py-2 text-sm">
          <span>
            الحاويات مسجّلة باسم <b>{suggested.name}</b>: هل هو الخط الناقل؟
          </span>
          <Button className="h-9" loading={pick.isPending} onClick={() => pick.mutate(suggested.id)}>
            اعتمد {suggested.name}
          </Button>
        </div>
      )}
      {pick.error ? <ErrorBox error={pick.error} /> : null}

      {bill && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2">
          <span className="text-sm">
            بوليصة الخط <b dir="ltr">{bill}</b>
          </span>
          {go(bill, true)}
        </div>
      )}
      {boxes.map((c) => {
        const owner = ownerOf(c.containerNo);
        const tag = owner && 'lessor' in owner ? 'شركة تأجير' : owner && owner.line !== line?.name ? `ملك ${owner.line}` : null;
        return (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2">
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <b dir="ltr">{c.containerNo}</b>
              {tag && <span className="rounded border border-line px-1.5 text-xs text-muted">{tag}</span>}
            </span>
            {go(c.containerNo!)}
          </div>
        );
      })}

      {(etaBy || (forwarder && lineBy)) && (
        <div className="flex flex-wrap gap-x-4 text-xs text-muted">
          {etaBy && shipment.etaUpdatedAt && (
            <span>
              آخر ETA كتبه {etaBy} · {formatDate(shipment.etaUpdatedAt)}
            </span>
          )}
          {forwarder && lineBy && shipment.trackingCarrierAt && (
            <span>
              اختار الخط الناقل {lineBy} · {formatDate(shipment.trackingCarrierAt)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** مورد النقل: from the rules (القوائم الثابتة), or picked by hand for this shipment. */
function TransportSupplierField({ shipment, editable }: { shipment: Shipment; editable: boolean }) {
  const { data: suppliers = [] } = useLookup('transport-suppliers');
  const set = useShipmentAction(
    shipment.id,
    (transportSupplierId: number | null) => shipmentsApi.updateOperation(shipment.id, { version: shipment.version, transportSupplierId }),
    'تم تغيير مورد النقل',
  );
  const current = shipment.transportSupplier;
  if (!editable)
    return (
      <Info label="مورد النقل">
        {current ? `${current.name}${current.byRule ? ' (تلقائي)' : ''}` : '—'}
      </Info>
    );
  return (
    <div className="space-y-1">
      <SelectField
        label="مورد النقل"
        placeholder={current?.byRule ? `تلقائي: ${current.name}` : 'تلقائي (من القوانين)'}
        options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
        value={shipment.transportSupplierId ?? ''}
        disabled={set.isPending}
        onChange={(e) => set.mutate(e.target.value ? Number(e.target.value) : null)}
      />
      {!current && <p className="text-xs text-warning">لا توجد قاعدة تحدد مورداً لهذه الشحنة: اختر مورداً</p>}
    </div>
  );
}

/**
 * «نقل لعميل آخر» (financial relations, the CEO): the client and the factory only; its collections go with it, both accounts worked out again.
 */
function MoveClientDrawer({ shipment, open, onClose }: { shipment: Shipment; open: boolean; onClose: () => void }) {
  const [clientId, setClientId] = useState<number | ''>('');
  const [factoryId, setFactoryId] = useState<number | ''>('');
  const { data: clients = [] } = useClientOptions(shipment.direction, open);
  const { data: factories = [] } = useFactories(clientId || undefined);
  const save = useShipmentAction(
    shipment.id,
    () => shipmentsApi.updateBasic(shipment.id, { version: shipment.version, clientId: Number(clientId), factoryId: Number(factoryId) }),
    'نُقلت الشحنة إلى العميل الجديد',
  );
  useEffect(() => {
    if (!open) return;
    setClientId('');
    setFactoryId('');
    save.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open]);
  useEffect(() => {
    if (factories.length === 1) setFactoryId(factories[0].id);
  }, [factories]);
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="نقل الشحنة لعميل آخر"
      subtitle={`${shipment.fileNo} · ${shipment.client.name}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button disabled={!clientId || !factoryId} loading={save.isPending} onClick={() => save.mutateAsync(undefined).then(onClose, () => undefined)}>
            نقل الشحنة
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {save.error ? <ErrorBox error={save.error} /> : null}
        <ComboField
          label="العميل الجديد"
          options={clients.filter((c) => c.id !== shipment.client.id).map((c) => ({ value: c.id, label: c.name }))}
          value={clientId}
          onChange={(v) => (setClientId(v === '' ? '' : Number(v)), setFactoryId(''))}
        />
        <SelectField
          label="المصنع"
          options={factories.map((f) => ({ value: f.id, label: f.name }))}
          value={factoryId}
          disabled={!clientId}
          onChange={(e) => setFactoryId(e.target.value ? Number(e.target.value) : '')}
        />
        <p className="rounded-xl border border-warning/30 bg-warning/5 p-3 text-sm text-warning">
          تنتقل مع الشحنة تحصيلاتها المسجلة عليها، ويُعاد حساب حساب العميلين. وما حُصّل عليها من تحصيلات تشمل شحنات أخرى يبقى على حساب العميل القديم. وإذا كانت عليها فواتير سارية فأعد فتح حسابها أولاً.
        </p>
      </div>
    </Drawer>
  );
}

/** readOnly: for the accounts (حسابات الشحنات), the data to read with no editing. */
export function OverviewTab({ shipment, readOnly }: { shipment: Shipment; readOnly?: boolean }) {
  const { can: canDo } = useAuth();
  const mine = useMayEdit(shipment);
  // SCAN alone edits the shipments it registered only
  const can = (p: Parameters<typeof canDo>[0]) => !readOnly && canDo(p) && (p !== 'shipments.basic.update' || mine);
  const [editing, setEditing] = useState(false);
  const [moving, setMoving] = useState(false);
  // another client, with the collections: financial relations and the CEO
  const mayMove = !readOnly && canDo('shipments.client.move');
  const rules = SHIPMENT_TYPES[shipment.kind];
  const labels = partyLabels(shipment.direction);
  const air = shipment.mode === 'AIR';

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gold">البيانات الأساسية</h3>
          <div className="flex gap-2">
            {can('shipments.basic.update') && (
              <Button variant="ghost" className="h-9 px-3 text-sm" icon={<Pencil className="size-4" />} onClick={() => setEditing(true)}>
                تعديل
              </Button>
            )}
            {mayMove && (
              <Button variant="ghost" className="h-9 px-3 text-sm" icon={<ArrowLeftRight className="size-4" />} onClick={() => setMoving(true)}>
                نقل لعميل آخر
              </Button>
            )}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Info label="العميل">{shipment.client.name}</Info>
          <Info label="المصنع">{shipment.factory.name}</Info>
          <Info label="المستخلص">{shipment.clearer.fullName}</Info>
          <Info label={labels.foreignParty}>{shipment.foreignPartyName}</Info>
          <Info label={labels.country}>{shipment.country.nameAr}</Info>
          <Info label={labels.consignee}>{shipment.consignee}</Info>
          <Info label="نوع البضاعة">{shipment.commodity}</Info>
          {rules.customsRegime && <Info label="النظام الجمركي">{shipment.customsRegime && REGIMES[shipment.customsRegime]}</Info>}
          <Info label="تاريخ الإخطار">{formatDate(shipment.notificationDate)}</Info>
          <Info label="عدد الطرود">{shipment.packagesCount ?? '—'}</Info>
          <Info label="الوزن الكلي">{Number(shipment.totalWeight) > 0 ? `${formatMoney(shipment.totalWeight)} كجم` : "—"}</Info>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="font-semibold text-gold">{rules.freeZone ? 'المنطقة الحرة' : 'بيانات الشحن'}</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rules.carrierKind && <Info label={air ? 'شركة الطيران' : 'الخط الملاحي'}>{shipment.carrier?.name}</Info>}
          {rules.route && (
            <>
              <Info label={air ? 'مطار الشحن' : 'ميناء الشحن'}>{shipment.loadingPort?.name}</Info>
              <Info label={air ? 'مطار الوصول' : 'ميناء الوصول'}>{shipment.dischargePort?.name}</Info>
            </>
          )}
          {rules.freeZone && <Info label="المنطقة الحرة">{shipment.freeZone?.name}</Info>}
          {rules.reference && (
            <Info label={rules.reference} ltr>
              {shipment.referenceNumber}
            </Info>
          )}
          {rules.masterBill !== 'none' && (
            <>
              <Info label={air ? 'MAWB' : 'MB/L'} ltr>
                {shipment.mblNumber}
              </Info>
              <Info label={air ? 'HAWB · الأساسية' : 'H/BL · الأساسية'} ltr>
                {shipment.hblDisplay}
              </Info>
              {(shipment.extraBills ?? []).map((b) => (
                <Info key={b.number} label={`${air ? (b.kind === 'HBL' ? 'HAWB' : 'MAWB') : b.kind === 'HBL' ? 'H/BL' : 'M/BL'} إضافية`} ltr>
                  {b.number}
                </Info>
              ))}
            </>
          )}
          {rules.voyageAndBooking && (
            <>
              <Info label="رقم الرحلة" ltr>
                {shipment.voyageNo}
              </Info>
              <Info label="رقم الحجز" ltr>
                {shipment.bookingNo}
              </Info>
            </>
          )}
        </div>
      </section>

      {rules.containers && (
        <section className="space-y-3">
          <h3 className="font-semibold text-gold">
            الحاويات · {shipment.loadType} · {shipment.containers.length}
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {shipment.containers.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
                <span className="grid size-7 place-items-center rounded-lg bg-gold/10 text-xs font-bold text-gold">{c.seq}</span>
                <span dir="ltr" className="flex-1 text-end font-semibold tracking-wider">
                  {c.containerNo ?? '—'}
                </span>
                <span className="rounded-md bg-surface-2 px-2 py-0.5 text-xs">{CONTAINER_TYPES[c.type]}</span>
                <span className="text-sm text-muted">{formatMoney(c.weight)} كجم</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <OperationCard shipment={shipment} readOnly={readOnly} />
      <NotesCard shipment={shipment} readOnly={readOnly} />
      {can('shipments.basic.update') && <EditBasicDrawer shipment={shipment} open={editing} onClose={() => setEditing(false)} />}
      {mayMove && <MoveClientDrawer shipment={shipment} open={moving} onClose={() => setMoving(false)} />}
    </div>
  );
}
