import { AlertTriangle, Check } from 'lucide-react';
import { useMayWorkOn } from './may-work-on';
import { useEffect, useRef, useState } from 'react';
import { useAuth, useIsTopManager } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { shipmentsApi, type Shipment, type StageStep } from './api';
import { useShipmentAction } from './use-shipment-action';

const GROUP_PERMISSION = {
  AUTO: 'shipments.stage.operation',
  OPERATION: 'shipments.stage.operation',
  CUSTOMS: 'shipments.stage.customs',
} as const;

/** What an export completes in the stage window before its delivery to the port/airport. */
interface DeliveryDraft {
  packages: string;
  weight: string;
  mawb: string;
  containers: { containerNo: string; type: string; weight: string }[];
}

const draftOf = (s: Shipment): DeliveryDraft => ({
  packages: s.packagesCount ? String(s.packagesCount) : '',
  weight: Number(s.totalWeight) > 0 ? String(Number(s.totalWeight)) : '',
  mawb: s.mblNumber ?? '',
  containers: (s.containers ?? []).map((c) => ({ containerNo: c.containerNo ?? '', type: c.type, weight: Number(c.weight) > 0 ? String(Number(c.weight)) : '' })),
});

/** The fields still to complete, or a message on the first one missing. */
function checkDraft(s: Shipment, d: DeliveryDraft): string | null {
  if (!(Number(d.packages) >= 1)) return 'أدخل عدد الطرود';
  if (s.mode === 'AIR') {
    if (!(Number(d.weight) > 0)) return 'أدخل الوزن الإجمالي';
    if (!d.mawb.trim()) return 'أدخل رقم MAWB';
    return null;
  }
  if (!d.containers.length) return 'لم تُسجَّل حاويات: أضفها من «تعديل بيانات الشحنة»';
  for (const [i, c] of d.containers.entries()) {
    if (s.loadType === 'FCL' && !c.containerNo.trim()) return `أدخل رقم الحاوية ${i + 1}`;
    if (!(Number(c.weight) > 0)) return `أدخل وزن الحاوية ${i + 1}`;
  }
  return null;
}

function DeliveryFields({ shipment, draft, onChange }: { shipment: Shipment; draft: DeliveryDraft; onChange: (d: DeliveryDraft) => void }) {
  const air = shipment.mode === 'AIR';
  const set = (patch: Partial<DeliveryDraft>) => onChange({ ...draft, ...patch });
  const setContainer = (i: number, patch: Partial<DeliveryDraft['containers'][number]>) =>
    set({ containers: draft.containers.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm">
        <p className="mb-1 flex items-center gap-1.5 font-bold text-warning">
          <AlertTriangle className="size-4" /> لا تُسجَّل المرحلة قبل إكمال:
        </p>
        <ul className="list-inside list-disc text-ink/80">
          {shipment.deliveryMissing!.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextField label="عدد الطرود" type="number" min={1} dir="ltr" value={draft.packages} onChange={(e) => set({ packages: e.target.value })} />
        {air && <TextField label="الوزن الإجمالي (كجم)" type="number" step="0.001" min={0} dir="ltr" value={draft.weight} onChange={(e) => set({ weight: e.target.value })} />}
      </div>
      {air && <TextField label="رقم MAWB" dir="ltr" value={draft.mawb} onChange={(e) => set({ mawb: e.target.value })} />}
      {!air && draft.containers.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">الحاويات</p>
          {draft.containers.map((c, i) => (
            <div key={i} className="grid grid-cols-[1.5rem_1fr_1fr] items-end gap-2">
              <span className="pb-3 text-center text-sm text-muted">{i + 1}</span>
              <TextField label={`رقم الحاوية (${c.type})`} dir="ltr" value={c.containerNo} onChange={(e) => setContainer(i, { containerNo: e.target.value.toUpperCase() })} />
              <TextField label="الوزن (كجم)" type="number" step="0.001" min={0} dir="ltr" value={c.weight} onChange={(e) => setContainer(i, { weight: e.target.value })} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

function MoveDrawer({ shipment, target, onClose }: { shipment: Shipment; target: StageStep | null; onClose: () => void }) {
  const current = shipment.stages.findIndex((s) => s.stage === shipment.currentStage);
  const backward = !!target && shipment.stages.findIndex((s) => s.stage === target.stage) < current;
  const to = target?.stage ?? '';
  const [occurredAt, setOccurredAt] = useState('');
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState('');
  // the last stage (تم الصرف / تم الشحن) wants the Nafeza tab complete; the CEO may move it anyway
  const isTop = useIsTopManager();
  const last = shipment.direction === 'IMPORT' ? 'CLEARED' : 'SHIPPED';
  const [override, setOverride] = useState(false);
  // an export delivered to the port/airport: what it still lacks, completed here first
  const delivery = !backward && to === 'DELIVERED_TO_PORT' && (shipment.deliveryMissing?.length ?? 0) > 0;
  const [draft, setDraft] = useState<DeliveryDraft>(() => draftOf(shipment));
  const move = useShipmentAction(shipment.id, async () => {
    let version = shipment.version;
    if (delivery) {
      const air = shipment.mode === 'AIR';
      const saved = await shipmentsApi.updateDelivery(shipment.id, {
        version,
        packagesCount: Number(draft.packages),
        ...(air
          ? { totalWeight: Number(draft.weight), mblNumber: draft.mawb.trim() }
          : {
              containers: draft.containers.map((c) => ({
                containerNo: c.containerNo.trim() || undefined,
                type: c.type,
                weight: Number(c.weight),
              })),
            }),
      });
      version = saved.version;
    }
    return shipmentsApi.moveStage(shipment.id, {
      version,
      to,
      occurredAt: occurredAt ? new Date(occurredAt).toISOString() : undefined,
      reason: reason.trim() || undefined,
      override: override || undefined,
    });
  });
  const resetRef = useRef(move.reset);
  resetRef.current = move.reset;

  useEffect(() => {
    if (!target) return;
    setOccurredAt('');
    setReason('');
    setProblem('');
    setOverride(false);
    setDraft(draftOf(shipment));
    resetRef.current();
    // the draft is taken from the shipment when the window opens, not on each refresh
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  const label = shipment.stages.find((s) => s.stage === to)?.label;
  const submit = () => {
    if (occurredAt && new Date(occurredAt) > new Date()) return setProblem('لا يمكن أن يكون التاريخ في المستقبل');
    if (override && reason.trim().length < 3) return setProblem('أدخل سبب النقل رغم البيانات الناقصة');
    if (delivery) {
      const missing = checkDraft(shipment, draft);
      if (missing) return setProblem(missing);
    }
    setProblem('');
    move.mutateAsync(undefined).then(onClose, () => undefined);
  };

  return (
    <Drawer
      open={!!target}
      onClose={onClose}
      title={backward ? `الرجوع إلى «${target?.label}»` : `نقل الشحنة إلى «${target?.label}»`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={move.isPending} variant={backward ? 'danger' : 'primary'} onClick={submit}>
            {backward ? 'رجوع' : delivery ? 'حفظ وتسجيل المرحلة' : 'تأكيد'}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {label && (
          <p className="rounded-xl bg-surface-2 p-3 text-sm">
            من <b>{shipment.stageLabel}</b> إلى <b className="text-gold">{label}</b>
          </p>
        )}
        {delivery && <DeliveryFields shipment={shipment} draft={draft} onChange={setDraft} />}
        <TextField
          label="تاريخ الحدوث (اختياري)"
          type="datetime-local"
          max={nowLocal()}
          value={occurredAt}
          onChange={(e) => setOccurredAt(e.target.value)}
        />
        {isTop && !backward && to === last && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--gold)]" checked={override} onChange={(e) => setOverride(e.target.checked)} />
            انقل حتى لو كانت بيانات النافذة ناقصة (أدخل السبب)
          </label>
        )}
        <TextField
          label={backward ? 'السبب (يُفضّل إدخاله)' : override ? 'السبب' : 'ملاحظة (اختياري)'}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}
        {move.error ? <ErrorBox error={move.error} /> : null}
      </div>
    </Drawer>
  );
}

/**
 * "The shipment's current stage" at the top of the Nafeza tab: one list of the stages
 * of this shipment type. Forward one stage at a time, back to any earlier one; each
 * user only gets the stages they may set.
 */
export function StageSelect({ shipment }: { shipment: Shipment }) {
  const { can } = useAuth();
  const mine = useMayWorkOn(shipment);
  const [target, setTarget] = useState<StageStep | null>(null);
  const current = shipment.stages.findIndex((s) => s.stage === shipment.currentStage);
  const next = shipment.stages[current + 1];
  const finished = !next;
  const allowed = (s: StageStep, i: number) => mine && i !== current && i <= current + 1 && can(GROUP_PERMISSION[s.group]);
  const movable = shipment.stages.some(allowed);
  // a special-case client's (حالة خاصة): no stages, «تم الصرف» by hand (or by its transport), or back
  const special = !!shipment.client.specialCase;
  const released = shipment.stages.find((s) => s.stage === (shipment.direction === 'EXPORT' ? 'SHIPPED' : 'CLEARED'));
  const registered = shipment.stages[0];
  const isReleased = released?.stage === shipment.currentStage;
  const specialTarget = isReleased ? registered : released;

  if (special)
    return (
      <section className="space-y-3 rounded-2xl border border-gold/30 bg-gold/5 p-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-sm text-muted">الحالة · عميل حالة خاصة (بدون مراحل تشغيل)</div>
            <div className="mt-1 flex items-center gap-2 text-xl font-bold text-gold">
              {isReleased && <Check className="size-5 text-success" />}
              {shipment.stageLabel}
            </div>
          </div>
          {mine && specialTarget && can(GROUP_PERMISSION[specialTarget.group]) && (
            <Button variant={isReleased ? 'ghost' : 'primary'} onClick={() => setTarget(specialTarget)}>
              {isReleased ? `رجوع إلى «${registered.label}»` : specialTarget.label}
            </Button>
          )}
        </div>
        <MoveDrawer shipment={shipment} target={target} onClose={() => setTarget(null)} />
      </section>
    );

  return (
    <section className="space-y-3 rounded-2xl border border-gold/30 bg-gold/5 p-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="min-w-48 flex-1">
          <div className="text-sm text-muted">المرحلة الحالية للشحنة</div>
          <div className="mt-1 flex items-center gap-2 text-xl font-bold text-gold">
            {finished && <Check className="size-5 text-success" />}
            {shipment.stageLabel}
          </div>
          <div className="mt-1 text-xs text-muted">
            المرحلة {current + 1} من {shipment.stages.length}
            {next && ` · التالية: ${next.label}`}
          </div>
        </div>
        {movable && (
          <div className="w-full sm:w-72">
            <SelectField
              label="تغيير المرحلة"
              placeholder="اختر المرحلة"
              value=""
              options={shipment.stages.map((s, i) => ({
                value: s.stage,
                label: i < current ? `${s.label} (رجوع)` : i === current ? `${s.label} (الحالية)` : s.label,
                disabled: !allowed(s, i),
              }))}
              onChange={(e) => setTarget(shipment.stages.find((s) => s.stage === e.target.value) ?? null)}
            />
          </div>
        )}
      </div>
      <MoveDrawer shipment={shipment} target={target} onClose={() => setTarget(null)} />
    </section>
  );
}
