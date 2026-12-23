import { Plus, Trash2 } from 'lucide-react';
import { useReceiptElsewhere } from './receipt-elsewhere';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { IconButton } from '@/components/ui/misc';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { useAction } from '@/lib/mutations';
import { financeKeys, money } from './api';
import { useShipmentExpenseTypes } from './custody-api';
import { ApprovalTrail } from './MovementDrawers';
import { dueTone, settlementApi, sideOf, useSettlementForm, type SettlementForm } from './settlement-api';
import { ReceiptHeldCheck } from './ReceiptHeld';
import { receiptLabel } from './receipts-api';

type Cash = {
  key: number;
  settlementItemId: number | '';
  expenseType: string;
  amount: string;
  receiptNo: string;
  /** «الإيصال الأصلي معي» (left out: held) */
  receiptHeld?: boolean;
};

let seq = 1;
const num = (v: string) => (v.trim() === '' ? 0 : Number(v));
const digits = (v: string) => v.replace(/[^\d.]/g, '');

function initial(form: SettlementForm) {
  const s = form.settlement;
  // a saved settlement, or one given back to correct (rejected, «فك التصفية»)
  if (s && (s.status === 'SAVED' || !s.draft))
    return {
      fee: s.fee,
      cash: s.items.map((i) => ({
        key: seq++,
        settlementItemId: i.settlementItemId ?? ('' as const),
        expenseType: i.expenseType.name,
        amount: i.amount,
        receiptNo: i.receiptNo ?? '',
        receiptHeld: i.receiptHeld ?? true,
      })),
    };
  const d = s?.status === 'DRAFT' ? s.draft : null;
  return {
    fee: form.defaultFee.amount,
    cash: (d?.items ?? []).map((i) => ({
      key: seq++,
      settlementItemId: i.settlementItemId ?? ('' as const),
      expenseType: i.expenseType ?? '',
      amount: i.amount !== undefined ? String(i.amount) : '',
      receiptNo: i.receiptNo ?? '',
    })),
  };
}

/**
 * تصفية العهدة (the office's sheet): the fee, the receipts paid in cash and those paid
 * with the clearer's card, against every custody on the shipment. The difference goes
 * to his balance. The clearer himself writes a draft (no fee) for the accountant.
 */
export function SettlementDrawer({ shipmentId, onClose }: { shipmentId: number | null; onClose: () => void }) {
  const { data: form, isLoading, error } = useSettlementForm(shipmentId);
  const { data: types = [] } = useShipmentExpenseTypes();
  const [fee, setFee] = useState('');
  const [total, setTotal] = useState('');
  const [cash, setCash] = useState<Cash[]>([]);
  const [problem, setProblem] = useState('');
  const [askNoReceipt, setAskNoReceipt] = useState(0);
  // an item on more receipts than the containers: asked, then remembered for the save
  const [askOver, setAskOver] = useState('');
  const [overOk, setOverOk] = useState(false);

  useEffect(() => {
    if (!form) return;
    const i = initial(form);
    setFee(i.fee);
    // a closed settlement opens balanced; a new one waits for the sheet's total
    setTotal(form.settlement && (form.settlement.status === 'SAVED' || !form.settlement.draft) ? String(Math.round((Number(i.fee) + i.cash.reduce((t, c) => t + Number(c.amount || 0), 0)) * 100) / 100) : '');
    setCash(i.cash);
    setProblem('');
  }, [form]);

  const items = form?.settlementItems ?? [];
  const containers = form?.shipment.containers ?? 1;
  /** The lines of a listed item: one receipt per container when it is repeated. */
  const countOf = (id: number | '') => (id ? cash.filter((c) => c.settlementItemId === id).length : 0);
  /**
   * A listed item's price on this shipment (× the containers for a per-container item on
   * one line; one container on each line when repeated): a suggestion, the accountant types
   * the real one.
   */
  const listPrice = (id: number | '', count = countOf(id)) => {
    const fixed = items.find((i) => i.id === id);
    return fixed ? Number(fixed.price) * (fixed.perContainer && count <= 1 ? containers : 1) : 0;
  };
  const priceOf = (c: Cash) => (c.amount === '' && c.settlementItemId ? listPrice(c.settlementItemId) : num(c.amount));
  const saved = form?.settlement?.status === 'SAVED' ? form.settlement : null;
  const custodies = (form?.custodies ?? []).filter((c) => c.status === 'OPEN' || (saved && c.settlementId === saved.id));
  const custodyTotal = custodies.reduce((s, c) => s + Number(c.amount), 0);
  const cashTotal = cash.reduce((s, c) => s + priceOf(c), 0);
  const feeValue = num(fee);
  // قيمة التسوية: the total on the clearer's sheet; the fee and every cash receipt come off it
  const remaining = Math.round((num(total) - feeValue - cashTotal) * 100) / 100;
  const difference = feeValue + cashTotal - custodyTotal;
  const balanceBefore = Number(form?.position.balance ?? 0) - Number(saved?.difference ?? 0);
  // إكراميات and the like: off the client's statement, and no receipt
  const offStatement = (c: Cash) => {
    const name = c.settlementItemId ? items.find((it) => it.id === c.settlementItemId)?.name : c.expenseType.trim();
    return types.some((t) => t.notBillable && t.name === name);
  };
  // a customs offer has no receipt; a receipt from the list must have its number
  const kindOf = (c: Cash) => (c.settlementItemId ? items.find((it) => it.id === c.settlementItemId)?.kind : undefined);
  const noNumber = (c: Cash) => offStatement(c) || kindOf(c) === 'OFFER';
  // a receipt awaited (not with the accountant) has its number written when it comes
  const missing = cash.filter((c) => !c.receiptNo.trim() && !noNumber(c) && (c.receiptHeld ?? true)).length;

  const body = (confirmNoReceipt: boolean, confirmOverContainers: boolean) => ({
    shipmentId: shipmentId!,
    version: form?.settlement?.version,
    fee: feeValue,
    confirmNoReceipt,
    confirmOverContainers,
    items: cash.map((c) =>
      c.settlementItemId
        ? {
            settlementItemId: c.settlementItemId,
            amount: priceOf(c),
            receiptNo: noNumber(c) ? undefined : c.receiptNo.trim() || undefined,
            receiptHeld: noNumber(c) ? undefined : (c.receiptHeld ?? true),
          }
        : {
            expenseType: c.expenseType.trim(),
            amount: num(c.amount),
            receiptNo: offStatement(c) ? undefined : c.receiptNo.trim() || undefined,
            receiptHeld: offStatement(c) ? undefined : (c.receiptHeld ?? true),
          },
    ),
  });
  const elsewhere = useReceiptElsewhere();
  const save = useAction(
    ({ noReceipt, over }: { noReceipt: boolean; over: boolean }) =>
      elsewhere.guard((confirmReceiptElsewhere) =>
        settlementApi.save({ ...body(noReceipt, over), confirmReceiptElsewhere }).then(() => undefined),
      ),
    {
      success: saved ? 'تم حفظ تعديل التصفية' : 'تم إغلاق تصفية العهدة',
      invalidate: [financeKeys.all],
    },
  );

  const submit = () => {
    if (fee.trim() === '') return setProblem('أدخل فئة المستخلص (أو صفر)');
    for (const [i, c] of cash.entries()) {
      if (!c.settlementItemId && (c.expenseType.trim().length < 2 || !(num(c.amount) > 0))) return setProblem(`الإيصال النقدي ${i + 1}: أدخل البند والمبلغ`);
      if (c.settlementItemId && !(priceOf(c) > 0)) return setProblem(`الإيصال النقدي ${i + 1}: أدخل المبلغ`);
      if (kindOf(c) === 'RECEIPT' && !c.receiptNo.trim() && (c.receiptHeld ?? true)) return setProblem(`الإيصال النقدي ${i + 1}: أدخل رقم الإيصال`);
    }
    if (total.trim() === '') return setProblem('أدخل قيمة التسوية الموجودة في ورقة المستخلص');
    if (Math.abs(remaining) > 0.004) return setProblem(`المتبقي من قيمة التسوية ${money(remaining, 'EGP')}: يجب أن يساوي صفراً قبل الإغلاق`);
    // a customs offer has no number to tell two apart: once on the shipment
    const ids = [...new Set(cash.map((c) => c.settlementItemId).filter((id): id is number => !!id))];
    const offer = ids.find((id) => items.find((it) => it.id === id)?.kind === 'OFFER' && countOf(id) > 1);
    if (offer) return setProblem(`«${items.find((it) => it.id === offer)?.name}» عرض رقابي ويُسجّل مرة واحدة على الشحنة`);
    setProblem('');
    const over = ids.filter((id) => countOf(id) > containers);
    if (over.length) {
      const names = over.map((id) => `«${items.find((it) => it.id === id)?.name}» ${countOf(id)} مرات`).join('، ');
      return setAskOver(`${names}، والشحنة ${containers} حاوية فقط. هل هذا صحيح؟`);
    }
    proceed(false);
  };
  const proceed = (over: boolean) => {
    setOverOk(over);
    if (missing) return setAskNoReceipt(missing);
    save.mutateAsync({ noReceipt: true, over }).then(onClose, () => undefined);
  };

  const setCashAt = (key: number, patch: Partial<Cash>) => setCash((l) => l.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  const listId = 'settlement-types';

  return (
    <Drawer
      open={shipmentId !== null}
      onClose={onClose}
      width="max-w-4xl"
      title={form ? `تصفية العهدة · ${form.shipment.fileNo}` : 'تصفية العهدة'}
      subtitle={form && custodies.length === 0 ? 'مدفوعة مقدماً من المستخلص' : undefined}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={save.isPending} onClick={submit} disabled={!form}>
            {saved ? 'حفظ التعديل' : 'قفل التصفية'}
          </Button>
        </div>
      }
    >
      {isLoading || !form ? (
        error ? (
          <ErrorBox error={error} />
        ) : (
          <div className="h-40 rounded-2xl shimmer" />
        )
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-muted">
            {form.shipment.client.name} · {form.shipment.clearer.fullName}
            {form.shipment.customsRegime ? ` · ${form.shipment.customsRegime === 'TEMPORARY' ? 'سماح مؤقت' : 'نهائي'}` : ''} · {form.shipment.containers} حاوية
          </p>

          <section className="space-y-2">
            <h3 className="font-semibold text-gold">العُهد على الشحنة ({custodies.length})</h3>
            {custodies.length === 0 ? (
              <p className="text-sm text-muted">لا يوجد</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-3">
                {custodies.map((c) => (
                  <div key={c.id} className="rounded-xl border border-line bg-surface-2 p-3">
                    <div className="flex justify-between text-sm">
                      <b>{c.custodyNo}</b>
                      <span className="text-muted">{formatDate(c.issueDate)}</span>
                    </div>
                    <div className="mt-1 text-lg font-bold" dir="ltr" style={{ textAlign: 'right' }}>
                      {money(c.amount, 'EGP')}
                    </div>
                    {c.prior && <div className="text-xs text-muted">عهدة سابقة</div>}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h3 className="font-semibold text-gold">بنود التصفية</h3>
            <div className="grid items-end gap-3 rounded-xl border border-line bg-surface-2 p-3 sm:grid-cols-2">
              <TextField label="قيمة التسوية" dir="ltr" inputMode="decimal" value={total} onChange={(e) => setTotal(digits(e.target.value))} />
              <div className="pb-1">
                <div className="text-xs text-muted">الباقي</div>
                <b dir="ltr" className={`text-xl ${total.trim() === '' ? 'text-muted' : Math.abs(remaining) <= 0.004 ? 'text-success' : 'text-danger'}`}>
                  {money(remaining, 'EGP')}
                </b>
              </div>
            </div>
            {(
              <div className="grid items-end gap-3 rounded-xl border border-gold/40 bg-gold/5 p-3 sm:grid-cols-[2fr_1fr]">
                <b>فئة المستخلص</b>
                <TextField label="الفئة" dir="ltr" inputMode="decimal" value={fee} onChange={(e) => setFee(digits(e.target.value))} />
              </div>
            )}

            <div className="text-sm font-semibold">إيصالات نقدي</div>
            <datalist id={listId}>
              {/* a stopped item is not suggested for new lines */}
              {types.filter((t) => t.isActive !== false).map((t) => (
                <option key={t.id} value={t.name} />
              ))}
            </datalist>
            {cash.map((c) => (
              <div key={c.key} className="grid items-end gap-2 sm:grid-cols-[1.2fr_1.2fr_1fr_1fr_auto]">
                <SelectField
                  label='بند من القائمة'
                  placeholder="بند حر"
                  options={items.map((it) => ({
                    value: it.id,
                    label: `${it.kind === 'OFFER' ? 'عرض' : 'إيصال'} · ${it.name} · ${money(it.price, 'EGP')}${it.perContainer ? ' للحاوية' : ''}`,
                  }))}
                  value={c.settlementItemId}
                  onChange={(e) => {
                    const id = e.target.value ? Number(e.target.value) : '';
                    const count = countOf(id) + 1;
                    setCash((l) =>
                      l.map((o) =>
                        o.key === c.key
                          ? // the list price to start with; the accountant changes it to what was paid
                            { ...o, settlementItemId: id, amount: id ? String(listPrice(id, count)) : '' }
                          : // repeated now: the other lines still at the whole price become one container
                            id && o.settlementItemId === id && num(o.amount) === listPrice(id, 1) && count === 2
                            ? { ...o, amount: String(listPrice(id, count)) }
                            : o,
                      ),
                    );
                  }}
                />
                {c.settlementItemId ? (
                  <TextField
                    label={
                      offStatement(c)
                        ? 'البند · لا يُحمَّل على العميل'
                        : countOf(c.settlementItemId) > 1
                          ? countOf(c.settlementItemId) <= containers
                            ? `البند · ${countOf(c.settlementItemId)} من ${containers} حاوية`
                            : `البند · ${countOf(c.settlementItemId)} إيصالات والشحنة ${containers} حاوية`
                          : 'البند'
                    }
                    value={items.find((it) => it.id === c.settlementItemId)?.name ?? ''}
                    disabled
                  />
                ) : (
                  <TextField label={offStatement(c) ? 'البند · لا يُحمَّل على العميل' : 'البند'} list={listId} value={c.expenseType} onChange={(e) => setCashAt(c.key, { expenseType: e.target.value })} />
                )}
                <TextField
                  label={c.settlementItemId ? `المبلغ (المقترح ${money(listPrice(c.settlementItemId), 'EGP')})` : 'المبلغ'}
                  dir="ltr"
                  inputMode="decimal"
                  value={c.amount === '' && c.settlementItemId ? String(listPrice(c.settlementItemId)) : c.amount}
                  onChange={(e) => setCashAt(c.key, { amount: digits(e.target.value) })}
                />
                {noNumber(c) ? (
                  <TextField label="رقم الإيصال" value="" placeholder={kindOf(c) === 'OFFER' ? 'عرض · بدون رقم' : 'بدون رقم'} disabled />
                ) : (
                  <div>
                    <TextField label={receiptLabel(c.receiptHeld ?? true)} dir="ltr" value={c.receiptNo} onChange={(e) => setCashAt(c.key, { receiptNo: e.target.value })} />
                    {<ReceiptHeldCheck compact held={c.receiptHeld ?? true} onChange={(held) => setCashAt(c.key, { receiptHeld: held })} />}
                  </div>
                )}
                <IconButton label="حذف الإيصال" onClick={() => setCash((l) => l.filter((x) => x.key !== c.key))}>
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
            ))}
            <button
              type="button"
              className="flex items-center gap-1 text-sm text-gold hover:underline"
              onClick={() =>
                setCash((l) => [
                  ...l,
                  {
                    key: seq++,
                    settlementItemId: '',
                    expenseType: '',
                    amount: '',
                    receiptNo: '',
                  },
                ])
              }
            >
              <Plus className="size-4" /> إيصال نقدي
            </button>

          </section>

          <section className="grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-3">
            <Figure label="الفئة + النقدي" value={feeValue + cashTotal} />
            <Figure label="عهد الشحنة" value={custodyTotal} />
            <Figure
              label="الفرق"
              value={difference}
              hint={sideOf(difference)}
              tone={dueTone(difference)}
            />
            {(
              <div className="text-sm sm:col-span-3">
                المستحقات: <b dir="ltr" className={dueTone(balanceBefore)}>{money(balanceBefore, 'EGP')}</b> ← بعد التصفية{' '}
                <b dir="ltr" className={dueTone(balanceBefore + difference)}>
                  {money(balanceBefore + difference, 'EGP')}
                </b>{' '}
                {sideOf(balanceBefore + difference)}
              </div>
            )}
          </section>

          {problem && <p className="text-sm text-danger">{problem}</p>}
          {save.error ? <ErrorBox error={save.error} /> : null}
          {saved && (
            <>
              <p className="text-xs text-muted">
                {saved.settlementNo} · {formatDate(saved.settlementDate)}
              </p>
              <ApprovalTrail doc={saved} history="SETTLEMENT" />
            </>
          )}
        </div>
      )}
      <ConfirmDialog
        open={askNoReceipt > 0}
        title="إيصالات بدون رقم"
        message={`هناك ${askNoReceipt} إيصال بدون رقم. هل تريد الحفظ؟`}
        confirmLabel="احفظ"
        danger={false}
        onConfirm={() => save.mutateAsync({ noReceipt: true, over: overOk }).then(onClose)}
        onClose={() => setAskNoReceipt(0)}
      />
      <ConfirmDialog
        open={!!askOver}
        title="إيصالات أكثر من عدد الحاويات"
        message={askOver}
        confirmLabel="نعم، متابعة"
        danger={false}
        onConfirm={async () => {
          setAskOver('');
          proceed(true);
        }}
        onClose={() => setAskOver('')}
      />
      {elsewhere.dialog}
    </Drawer>
  );
}

function Figure({ label, value, hint, tone, muted }: { label: string; value: number; hint?: string; tone?: string; muted?: boolean }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3 text-center">
      <div className="text-xs text-muted">{label}</div>
      <div className={`text-lg font-bold ${tone ?? ''} ${muted ? 'text-muted' : ''}`} dir="ltr">
        {money(value, 'EGP')}
      </div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}
