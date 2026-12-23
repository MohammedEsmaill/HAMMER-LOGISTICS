import { EntryDate } from './EntryDate';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { PickedShipment } from './CustodyDrawers';
import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ComboField } from '@/components/ui/ComboField';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { SelectField } from '@/components/ui/SelectField';
import { groupedCardOptions } from './card-kinds';
import { TextField } from '@/components/ui/TextField';
import { toastError, useAction } from '@/lib/mutations';
import { useReceiptElsewhere } from './receipt-elsewhere';
import { useClearerOptions } from '../shipments/api';
import { financeKeys, money, today, useAccounts } from './api';
import { cardApi, cardKeys, cardName, useCardItems, useDebitCards, type CardPayment } from './card-api';
import { usePickedShipment, useShipmentSearch } from './custody-api';
import { useEditable } from './finance-helpers';
import { ApprovalTrail } from './MovementDrawers';
import { Attachments, PendingAttachments, uploadPending, type PendingFile } from './Attachments';
import { ReceiptHeldCheck } from './ReceiptHeld';
import { receiptLabel } from './receipts-api';

/** أرضيات, the card's usual item, when it is on the list; the first one otherwise. */
const defaultItem = (items: { id: number; name: string }[]) => (items.find((i) => i.name === 'أرضيات') ?? items[0])?.id ?? '';

/** The saved choice stays shown, even for who cannot list the others (the client accountant). */
const withSaved = (options: { value: number; label: string }[], saved: { value: number; label: string } | null) =>
  saved && !options.some((o) => o.value === saved.value) ? [saved, ...options] : options;

const validAmount = (v: string) => /^\d+(\.\d{1,2})?$/.test(v.trim()) && Number(v) > 0;
const validFee = (v: string) => v.trim() === '' || /^\d+(\.\d{1,2})?$/.test(v.trim());

/**
 * «صرف من الفيزا»: a shipment receipt (أرضيات ...) paid with the visa card. The card
 * goes down by the amount and its commission; both go on the shipment's statement at
 * once (the commission its own line), with no custody to settle.
 */
export function CardPaymentDrawer({
  payment,
  open,
  onClose,
  forShipment,
}: {
  payment: CardPayment | null;
  open: boolean;
  onClose: () => void;
  /** opened from a shipment's account: that shipment and its clearer, no search */
  forShipment?: PickedShipment;
}) {
  const { can } = useAuth();
  const editable = useEditable(payment, can('finance.custody.manage') ? 'finance.custody.manage' : 'finance.bank.record');
  const { data: accounts = [] } = useAccounts();
  const allCards = accounts.filter((a) => a.type === 'CARD' && (a.isActive || a.id === payment?.account?.id));
  // a clearer's own debit card: its value is minus its id (no money of ours moves)
  const { data: debitCards = [] } = useDebitCards(open);
  const { data: items = [] } = useCardItems(open);
  const { data: clearers = [] } = useClearerOptions();
  const [search, setSearch] = useState('');
  const { data: shipments } = useShipmentSearch(search);
  const [cardId, setCardId] = useState<number | ''>('');
  const [shipmentId, setShipmentId] = useState<number | ''>('');
  const [clearerId, setClearerId] = useState<number | ''>('');
  const [itemId, setItemId] = useState<number | ''>('');
  const [amount, setAmount] = useState('');
  const [commission, setCommission] = useState('');
  const [reference, setReference] = useState('');
  const [receiptHeld, setReceiptHeld] = useState(true);
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState(false);
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [newItem, setNewItem] = useState('');
  const qc = useQueryClient();
  const picked = usePickedShipment(shipments?.items, shipmentId);
  const shipment = forShipment ?? picked;
  // any card pays: the clearer's own first, another clearer's (or an employee's) marked
  const isOwn = (c: (typeof allCards)[number]) => !!clearerId && c.holderClearer?.id === clearerId;
  const cards = [...allCards].sort((a, b) => Number(isOwn(b)) - Number(isOwn(a)));
  const holderOf = (c: (typeof allCards)[number]) => c.holderClearer?.fullName ?? c.holderEmployee?.fullName;
  const card = cards.find((c) => c.id === cardId);
  const debit = typeof cardId === 'number' && cardId < 0 ? debitCards.find((d) => d.id === -cardId) : undefined;
  const [askNoRef, setAskNoRef] = useState(false);
  const [askDebit, setAskDebit] = useState(false);
  const total = (Number(amount) || 0) + (Number(commission) || 0);
  const savedCard = payment ? (payment.account ? payment.account.id : -(payment.debitCard?.id ?? 0)) : '';
  // what the debit card's owner holds of ours, before and after this receipt (his own receipt being edited: back in first)
  const ownTotal = payment && !payment.account && payment.debitCard?.id === debit?.id ? Number(payment.amount) + Number(payment.commission) : 0;
  const heldBefore = debit ? Number(debit.position.net) + ownTotal : 0;
  const heldAfter = heldBefore - total;

  const elsewhere = useReceiptElsewhere();
  // a receipt recorded on the wrong shipment or card is moved here (both shipments open)
  const moved = !!payment && shipmentId !== '' && shipmentId !== payment.shipment.id;
  const cardChanged = !!payment && cardId !== '' && cardId !== savedCard;
  const save = useAction(
    () => elsewhere.guard((confirmReceiptElsewhere) =>
      payment
        ? cardApi.update(payment.id, {
            version: payment.version,
            accountId: cardChanged && Number(cardId) > 0 ? Number(cardId) : undefined,
            debitCardId: cardChanged && Number(cardId) < 0 ? -Number(cardId) : undefined,
            shipmentId: moved ? Number(shipmentId) : undefined,
            clearerId: clearerId ? Number(clearerId) : undefined,
            expenseTypeId: itemId ? Number(itemId) : undefined,
            amount: Number(amount),
            commission: Number(commission) || 0,
            reference: reference.trim() || undefined,
            receiptHeld,
            paymentDate: date,
            notes: notes.trim() || null,
            confirmReceiptElsewhere,
          })
        : cardApi.create({
            accountId: Number(cardId) > 0 ? Number(cardId) : undefined,
            debitCardId: Number(cardId) < 0 ? -Number(cardId) : undefined,
            shipmentId: Number(shipmentId),
            clearerId: clearerId ? Number(clearerId) : undefined,
            expenseTypeId: Number(itemId),
            amount: Number(amount),
            commission: Number(commission) || 0,
            reference: reference.trim() || undefined,
            receiptHeld,
            paymentDate: date,
            notes: notes.trim() || undefined,
            confirmReceiptElsewhere,
          })),
    { success: payment ? 'تم حفظ إيصال الفيزا' : 'تم تسجيل إيصال الفيزا', invalidate: [financeKeys.all, ['shipments']] },
  );

  useEffect(() => {
    if (!open) return;
    save.reset();
    setProblems({});
    setSearch('');
    setAdding(false);
    setNewItem('');
    setFiles([]);
    setCardId(payment ? savedCard : cards.length === 1 ? cards[0].id : '');
    setShipmentId(payment?.shipment.id ?? forShipment?.id ?? '');
    setClearerId(payment?.clearer.id ?? '');
    setItemId(payment?.expenseType.id ?? defaultItem(items));
    setAmount(payment?.amount ?? '');
    setCommission(payment && Number(payment.commission) ? payment.commission : '');
    setReference(payment?.reference ?? '');
    setReceiptHeld(payment?.receiptHeld ?? true);
    setDate(payment?.paymentDate.slice(0, 10) ?? today());
    setNotes(payment?.notes ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, payment]);

  // the shipment's clearer, unless another was picked
  useEffect(() => {
    if ((!payment || moved) && shipment?.clearer) setClearerId(shipment.clearer.id);
  }, [shipment, payment, moved]);
  useEffect(() => {
    if (open && !payment && itemId === '' && items.length) setItemId(defaultItem(items));
  }, [open, payment, items, itemId]);

  const addItem = async () => {
    if (newItem.trim().length < 2) return;
    try {
      const item = await cardApi.addItem(newItem.trim());
      await qc.invalidateQueries({ queryKey: cardKeys.items });
      setItemId(item.id);
      setAdding(false);
      setNewItem('');
    } catch (e) {
      toastError(e);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    if (!payment && !cardId) p.card = 'اختر الفيزا';
    if (!payment && !shipmentId) p.shipment = 'اختر الشحنة';
    if (!clearerId && !payment) p.clearer = 'اختر المستخلص';
    if (!itemId) p.item = 'اختر البند';
    if (!validAmount(amount)) p.amount = 'أدخل مبلغاً صحيحاً';
    if (!validFee(commission)) p.commission = 'أدخل عمولة صحيحة';
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    if ((!payment || cardChanged) && card && total > Number(card.balance)) p.amount = `رصيد الفيزا ${money(card.balance, 'EGP')} غير كافٍ`;
    setProblems(p);
    if (Object.keys(p).length) return;
    if (files.some((f) => f.name.trim().length < 2)) return setProblems({ files: 'أدخل اسم كل مرفق' });
    // a clearer's debit card: who it is on, said before saving
    if (debit && (!payment || cardChanged || Number(amount) !== Number(payment.amount) || Number(commission || 0) !== Number(payment.commission))) return setAskDebit(true);
    afterDebit();
  };
  const afterDebit = () => {
    // awaited, its number is written when the original comes: nothing to ask
    if (receiptHeld && !reference.trim()) return setAskNoRef(true);
    persist().catch(() => undefined);
  };
  const persist = () =>
    save.mutateAsync(undefined).then(async (saved) => {
      if (!payment && files.length) await uploadPending('CARD', saved.id, files);
      onClose();
    });
  // the card goes with the clearer: a card of another clearer is dropped; one card, picked
  useEffect(() => {
    if (payment) return;
    if (typeof cardId === 'number' && cardId > 0 && !cards.some((c) => c.id === cardId)) setCardId(cards.length === 1 ? cards[0].id : '');
    else if (!cardId && cards.length === 1) setCardId(cards[0].id);
  }, [clearerId, cards, cardId, payment]);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={payment ? `إيصال فيزا VC-${payment.id}` : 'إيصال فيزا'}
      subtitle={payment ? `${payment.shipment.client.name} · ملف ${payment.shipment.fileNo}` : undefined}
      footer={
        editable && (
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm text-muted">
              {debit ? 'على حساب المستخلص' : 'من الفيزا'}: <b className="text-ink" dir="ltr">{money(total, 'EGP')}</b>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={onClose}>
                إلغاء
              </Button>
              <Button form="card-form" type="submit" loading={save.isPending}>
                {payment ? 'حفظ التعديل' : 'تسجيل'}
              </Button>
            </div>
          </div>
        )
      }
    >
      <form id="card-form" noValidate onSubmit={submit} className="space-y-4">
        <fieldset disabled={!editable} className="space-y-4">
          {payment && !editable ? (
            <div className="rounded-xl bg-surface-2 p-3 text-sm">
              {cardName(payment)} · ملف <b dir="ltr">{payment.shipment.fileNo}</b>
              {payment.shipment.certificateNo && <> · شهادة <span dir="ltr">{payment.shipment.certificateNo}</span></>}
            </div>
          ) : (
            <>
              <SelectField
                label="الفيزا"
                placeholder={cards.length ? 'اختر...' : 'لا توجد فيزا: أضفها من الخزن والحسابات'}
                options={[
                  ...groupedCardOptions(
                    cards,
                    (c) => `${c.name}${holderOf(c) ? ` · ${holderOf(c)}` : ''} · ${money(c.balance, 'EGP')}${clearerId && c.holderClearer && !isOwn(c) ? ' · مستخلص آخر' : ''}`,
                    ['CLEARER', 'EMPLOYEE', 'OTHER'],
                  ),
                  ...(debitCards.length ? [{ value: 'h:DEBIT', label: '— فيزا debit المستخلصين —', disabled: true }] : []),
                  ...debitCards.map((d) => ({
                    value: -d.id,
                    label: `${d.clearer?.fullName ?? d.name} · debit${d.accountNumber ? ` ${d.accountNumber.slice(-4)}` : ''}${d.clearer?.permitCopiesOnly ? ' · نسخ السماح' : ''}`,
                  })),
                  ...(payment?.debitCard && !debitCards.some((d) => d.id === payment.debitCard!.id)
                    ? [{ value: -payment.debitCard.id, label: `${cardName(payment)}` }]
                    : []),
                ]}
                value={cardId}
                error={problems.card}
                onChange={(e) => setCardId(e.target.value ? Number(e.target.value) : '')}
              />
              {debit && (
                <p role="status" className="rounded-xl border border-violet-300 bg-violet-50 p-3 text-sm leading-7 text-violet-900">
                  <b>من حساب المستخلص {debit.clearer?.fullName}</b> (ليس من فيزا الشركة).
                  <br />
                  {heldBefore > 0 ? (
                    <>
                      عهده المفتوحة معنا: <b dir="ltr">{money(heldBefore, 'EGP')}</b> · بعد الإيصال {heldAfter >= 0 ? 'يتبقى معه' : 'نصبح مدينين له بـ'}:{' '}
                      <b dir="ltr">{money(Math.abs(heldAfter), 'EGP')}</b>
                    </>
                  ) : (
                    <>
                      ليس عليه عهد مفتوحة{heldBefore < 0 ? <> (له عندنا <b dir="ltr">{money(-heldBefore, 'EGP')}</b>)</> : null}: يُضاف الإيصال لمستحقاته
                      {total > 0 && (
                        <>
                          {' '}
                          فتصبح <b dir="ltr">{money(-heldAfter, 'EGP')}</b>
                        </>
                      )}
                    </>
                  )}
                </p>
              )}
              {forShipment && !payment ? (
                <p className="rounded-xl bg-surface-2 p-3 text-sm">
                  ملف <b dir="ltr">{forShipment.fileNo}</b> · {forShipment.client.name}
                </p>
              ) : (
                <ComboField
                  label="الشحنة"
                  placeholder="رقم الشهادة أو البوليصة أو الملف أو العميل"
                  options={withSaved(
                    (shipments?.items ?? []).map((s) => ({ value: s.id, label: `${s.fileNo} · ${s.client.name} · ${s.commodity}` })),
                    payment && { value: payment.shipment.id, label: `${payment.shipment.fileNo} · ${payment.shipment.client.name}` },
                  )}
                  value={shipmentId}
                  onChange={(v) => setShipmentId(v === '' ? '' : Number(v))}
                  onQueryChange={setSearch}
                  error={problems.shipment}
                />
              )}
              {(moved || cardChanged) && (
                <p className="rounded-xl border border-gold/40 bg-gold/10 p-3 text-sm">
                  {moved && (
                    <>
                      يُنقل الإيصال من ملف <b dir="ltr">{payment!.shipment.fileNo}</b> إلى الشحنة المختارة، ويخرج من تصفية الشحنة القديمة.{' '}
                    </>
                  )}
                  {cardChanged && <>يُرد المبلغ إلى {cardName(payment!)} ويُخصم من الفيزا المختارة. </>}
                  يعود الإيصال للمراجعة بعد الحفظ.
                </p>
              )}
            </>
          )}
          {(!forShipment || moved) && (
          <SelectField
            label="المستخلص الذي دفع"
            options={withSaved(clearers.map((c) => ({ value: c.id, label: c.fullName })), payment && { value: payment.clearer.id, label: payment.clearer.fullName })}
            value={clearerId}
            error={problems.clearer}
            onChange={(e) => setClearerId(e.target.value ? Number(e.target.value) : '')}
          />
          )}
          <SelectField
            label="البند"
            options={withSaved(items.map((i) => ({ value: i.id, label: i.name })), payment && { value: payment.expenseType.id, label: payment.expenseType.name })}
            value={itemId}
            error={problems.item}
            onChange={(e) => setItemId(e.target.value ? Number(e.target.value) : '')}
          />
          {editable &&
            can('finance.custody.manage') &&
            (adding ? (
              <div className="flex items-end gap-2">
                <TextField label="بند جديد" className="flex-1" value={newItem} onChange={(e) => setNewItem(e.target.value)} />
                <Button type="button" variant="ghost" onClick={addItem}>
                  إضافة
                </Button>
              </div>
            ) : (
              <button type="button" className="-mt-2 flex items-center gap-1 text-sm text-gold hover:underline" onClick={() => setAdding(true)}>
                <Plus className="size-4" /> بند جديد
              </button>
            ))}
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="المبلغ" dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
            <TextField label="العمولة" dir="ltr" inputMode="decimal" placeholder="0" value={commission} error={problems.commission} onChange={(e) => setCommission(e.target.value.replace(/[^\d.]/g, ''))} />
            <div>
              <TextField label={receiptLabel(receiptHeld, 'رقم الإيصال / العملية')} dir="ltr" value={reference} error={problems.reference} onChange={(e) => setReference(e.target.value)} />
              <ReceiptHeldCheck held={receiptHeld} onChange={setReceiptHeld} />
            </div>
            <EntryDate label="التاريخ" type="date" editing={!!payment} max={today()} value={date} error={problems.date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <TextField label="ملاحظات (الغرض)" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
        </fieldset>
        {save.error ? <ErrorBox error={save.error} /> : null}
        {payment ? <Attachments type="CARD" id={payment.id} editable={editable} /> : <PendingAttachments value={files} onChange={setFiles} />}
        {problems.files && <p className="text-sm text-danger">{problems.files}</p>}
        {payment && <ApprovalTrail doc={payment} history="CARD" />}
      </form>
      <ConfirmDialog
        open={askDebit}
        title="إيصال من فيزا debit مستخلص"
        message={
          debit ? (
            <div className="space-y-1 text-start leading-7">
              <p>
                ستحاسب هذا الإيصال من فيزا debit المستخلص <b>{debit.clearer?.fullName}</b>
                {shipment?.clearer && debit.clearer && shipment.clearer.id !== debit.clearer.id ? '، وهو ليس مستخلص الشحنة' : ''}.
              </p>
              <p>
                • يتحمّله العميل: <b dir="ltr">{money(total, 'EGP')}</b>
                {shipment ? (
                  <>
                    {' '}
                    على كشف <span dir="ltr">{shipment.fileNo}</span>
                  </>
                ) : null}
              </p>
              {heldBefore > 0 ? (
                <p>
                  • يُخصم من عهده المفتوحة: <b dir="ltr">{money(heldBefore, 'EGP')}</b> ← <b dir="ltr">{money(Math.max(heldAfter, 0), 'EGP')}</b>
                  {heldAfter < 0 && (
                    <>
                      ، والباقي <b dir="ltr">{money(-heldAfter, 'EGP')}</b> لمستحقاته عندنا
                    </>
                  )}
                </p>
              ) : (
                <p>
                  • ليس عليه عهد مفتوحة: يُضاف <b dir="ltr">{money(total, 'EGP')}</b> لمستحقاته عندنا (له)
                </p>
              )}
            </div>
          ) : (
            ''
          )
        }
        confirmLabel="تأكيد"
        danger={false}
        onConfirm={async () => {
          setAskDebit(false);
          afterDebit();
        }}
        onClose={() => setAskDebit(false)}
      />
      <ConfirmDialog
        open={askNoRef}
        title="إيصال بدون رقم"
        message="لم تُدخل رقم الإيصال. هل تريد التسجيل بدونه؟"
        confirmLabel="سجّل"
        danger={false}
        onConfirm={persist}
        onClose={() => setAskNoRef(false)}
      />
      {elsewhere.dialog}
    </Drawer>
  );
}
