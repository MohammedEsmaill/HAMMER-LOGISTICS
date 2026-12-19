import { EntryDate } from './EntryDate';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useReceiptElsewhere } from './receipt-elsewhere';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { useAction } from '@/lib/mutations';
import { useClearerOptions } from '../shipments/api';
import { financeKeys, money, today } from './api';
import type { PickedShipment } from './CustodyDrawers';
import { useEditable } from './finance-helpers';
import { useClearerStatement } from './ClearerLedger';
import { ApprovalTrail } from './MovementDrawers';
import { PERMIT_COPY_PRICE, PERMIT_COPY_TIP, permitApi, type PermitCopy } from './permit-api';
import { ReceiptHeldCheck } from './ReceiptHeld';
import { CorrectionNotice } from './CorrectionNotice';
import { ComboField } from '@/components/ui/ComboField';
import { useShipmentSearch } from './custody-api';
import { receiptLabel } from './receipts-api';

const validAmount = (v: string) => /^\d+(\.\d{1,2})?$/.test(v.trim()) && Number(v) > 0;
const validTip = (v: string) => v.trim() === '' || /^\d+(\.\d{1,2})?$/.test(v.trim());

/**
 * نسخة السماح on a temporary-admission shipment: the clearer who got it (عمرو by default),
 * the receipt, the copy's price (billed to the client) and the tip (ours). Both go on the
 * clearer's dues.
 */
export function PermitCopyDrawer({
  copy,
  open,
  onClose,
  forShipment,
  defaultClearerId,
}: {
  copy: PermitCopy | null;
  open: boolean;
  onClose: () => void;
  forShipment?: PickedShipment;
  /** the clearer of the last copy anywhere */
  defaultClearerId?: number | null;
}) {
  const editable = useEditable(copy, 'finance.custody.manage');
  const { data: clearers = [] } = useClearerOptions();
  const [clearerId, setClearerId] = useState<number | ''>('');
  const [reference, setReference] = useState('');
  const [receiptHeld, setReceiptHeld] = useState(true);
  const [amount, setAmount] = useState('');
  const [tip, setTip] = useState('');
  const [date, setDate] = useState(today());
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState(false);
  // an edit may correct the shipment (temporary admission, its account open)
  const [search, setSearch] = useState('');
  const { data: found } = useShipmentSearch(search);
  const [shipmentId, setShipmentId] = useState<number | ''>('');
  const shipmentMoved = !!copy && !!shipmentId && shipmentId !== copy.shipment.id;
  const pickedShipment = found?.items.find((s) => s.id === shipmentId);

  useEffect(() => {
    if (!open) return;
    setProblems({});
    setClearerId(copy?.clearer.id ?? defaultClearerId ?? '');
    setShipmentId(copy?.shipment.id ?? '');
    setSearch('');
    setReference(copy?.reference ?? '');
    setReceiptHeld(copy?.receiptHeld ?? true);
    setAmount(copy?.amount ?? String(PERMIT_COPY_PRICE));
    setTip(copy ? (Number(copy.tip) ? copy.tip : '') : String(PERMIT_COPY_TIP));
    setDate(copy?.copyDate.slice(0, 10) ?? today());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, copy]);

  const elsewhere = useReceiptElsewhere();
  const save = useAction(
    () => elsewhere.guard((confirmReceiptElsewhere) =>
      copy
        ? permitApi.update(copy.id, {
            version: copy.version,
            ...(shipmentMoved ? { shipmentId: Number(shipmentId) } : {}),
            clearerId: clearerId ? Number(clearerId) : undefined,
            amount: Number(amount),
            tip: Number(tip) || 0,
            reference: reference.trim() || null,
            receiptHeld,
            copyDate: date,
            confirmReceiptElsewhere,
          })
        : permitApi.create({
            shipmentId: forShipment!.id,
            clearerId: Number(clearerId),
            amount: Number(amount),
            tip: Number(tip) || 0,
            reference: reference.trim() || undefined,
            receiptHeld,
            copyDate: date,
            confirmReceiptElsewhere,
          })),
    { success: copy ? 'تم حفظ نسخة السماح' : 'تم تسجيل نسخة السماح', invalidate: [financeKeys.all] },
  );
  const remove = useAction(() => permitApi.remove(copy!.id, copy!.version), { success: 'تم حذف نسخة السماح', invalidate: [financeKeys.all] });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    if (!clearerId) p.clearer = 'اختر المستخلص';
    if (receiptHeld && !reference.trim()) p.reference = 'أدخل رقم الإيصال';
    if (!validAmount(amount)) p.amount = 'أدخل قيمة صحيحة';
    if (!validTip(tip)) p.tip = 'أدخل إكرامية صحيحة';
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    setProblems(p);
    if (Object.keys(p).length) return;
    save.mutateAsync(undefined).then(onClose, () => undefined);
  };

  const shipment = copy?.shipment ?? forShipment;
  const total = (Number(amount) || 0) + (Number(tip) || 0);
  // a permit-copy clearer: the copy comes off his custody balance
  const picked = clearers.find((c) => c.id === clearerId);
  const permit = !!picked?.permitCopiesOnly;
  const { data: st } = useClearerStatement(open && permit && clearerId ? clearerId : null);
  // his balance below zero is the custody he holds; an edited copy is in it already
  const held = st ? -Number(st.position.balance) + (copy ? Number(copy.amount) + Number(copy.tip) : 0) : null;
  const left = held === null ? null : held - total;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={copy ? `نسخة سماح PC-${copy.id}` : 'نسخة سماح'}
      subtitle={shipment ? `${shipment.client.name} · ملف ${shipment.fileNo}` : undefined}
      footer={
        editable && (
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm text-muted">
              {permit ? 'من رصيد العهدة' : 'على مستحقات المستخلص'}: <b className="text-ink" dir="ltr">{money(total, 'EGP')}</b>
            </div>
            <div className="flex gap-2">
              {copy && copy.approvalStatus !== 'APPROVED' && (
                <Button variant="ghost" className="text-danger" onClick={() => setDeleting(true)}>
                  مسح
                </Button>
              )}
              <Button variant="ghost" onClick={onClose}>
                إلغاء
              </Button>
              <Button form="permit-form" type="submit" loading={save.isPending}>
                {copy ? 'حفظ التعديل' : 'تسجيل'}
              </Button>
            </div>
          </div>
        )
      }
    >
      <form id="permit-form" noValidate onSubmit={submit} className="space-y-4">
        <fieldset disabled={!editable} className="space-y-4">
          {copy && editable && (
            <ComboField
              label="الشحنة"
              placeholder="أدخل رقم الملف أو البوليصة"
              options={[
                { value: copy.shipment.id, label: `${copy.shipment.fileNo} · ${copy.shipment.client.name}` },
                ...(found?.items ?? []).filter((s) => s.id !== copy.shipment.id).map((s) => ({ value: s.id, label: `${s.fileNo} · ${s.client.name}` })),
              ]}
              value={shipmentId}
              onChange={(v) => setShipmentId(v === '' ? '' : Number(v))}
              onQueryChange={setSearch}
            />
          )}
          {copy && (
            <CorrectionNotice
              changes={shipmentMoved ? [{ label: 'الشحنة', from: copy.shipment.fileNo, to: pickedShipment?.fileNo ?? '' }] : []}
              posts={false}
              notes={['تُرفع نسخة السماح من حساب الشحنة القديمة وتُحسب على الشحنة الصحيحة (سماح مؤقت وحسابها مفتوح)']}
            />
          )}
          <SelectField
            label="المستخلص"
            options={[
              ...clearers.map((c) => ({ value: c.id, label: c.fullName })),
              ...(copy && !clearers.some((c) => c.id === copy.clearer.id) ? [{ value: copy.clearer.id, label: copy.clearer.fullName }] : []),
            ]}
            value={clearerId}
            error={problems.clearer}
            onChange={(e) => setClearerId(e.target.value ? Number(e.target.value) : '')}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <TextField label={receiptLabel(receiptHeld)} dir="ltr" value={reference} error={problems.reference} onChange={(e) => setReference(e.target.value)} />
              <ReceiptHeldCheck held={receiptHeld} onChange={setReceiptHeld} />
            </div>
            <EntryDate label="التاريخ" type="date" editing={!!copy} max={today()} value={date} error={problems.date} onChange={(e) => setDate(e.target.value)} />
            <TextField label="قيمة النسخة" dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
            <TextField label="الإكرامية" dir="ltr" inputMode="decimal" value={tip} error={problems.tip} onChange={(e) => setTip(e.target.value.replace(/[^\d.]/g, ''))} />
          </div>
          {permit && held !== null && left !== null && (
            <p className="rounded-xl border border-warning/40 bg-warning/5 p-3 text-sm">
              تُخصم من رصيد عهدة {picked?.fullName}: <b dir="ltr">{money(Math.max(0, held), 'EGP')}</b> ← <b dir="ltr">{money(Math.max(0, left), 'EGP')}</b>
              {left < 0 && <span className="block text-xs text-danger">النسخة أكبر من رصيد العهدة: يُضاف {money(-left, 'EGP')} إلى مستحقاته</span>}
            </p>
          )}
        </fieldset>
        {save.error ? <ErrorBox error={save.error} /> : null}
        {remove.error ? <ErrorBox error={remove.error} /> : null}
        {copy && <ApprovalTrail doc={copy} history="PERMIT_COPY" />}
      </form>
      <ConfirmDialog
        open={deleting}
        title="مسح نسخة السماح"
        message="ستُحذف النسخة وتُزال من مستحقات المستخلص وكشف العميل."
        confirmLabel="مسح"
        onConfirm={() => remove.mutateAsync(undefined).then(onClose)}
        onClose={() => setDeleting(false)}
      />
      {elsewhere.dialog}
    </Drawer>
  );
}
