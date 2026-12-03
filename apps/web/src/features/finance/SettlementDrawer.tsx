import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
import { settlementApi, sideOf, useSettlementForm, type SettlementForm } from './settlement-api';

type Cash = {
  key: number;
  settlementItemId: number | '';
  expenseType: string;
  amount: string;
  receiptNo: string;
};
type Card = {
  key: number;
  id?: number;
  accountId: number | '';
  expenseType: string;
  amount: string;
  commission: string;
  receiptNo: string;
};

let seq = 1;
const num = (v: string) => (v.trim() === '' ? 0 : Number(v));
const digits = (v: string) => v.replace(/[^\d.]/g, '');

function initial(form: SettlementForm) {
  const s = form.settlement;
  if (s?.status === 'SAVED')
    return {
      fee: s.fee,
      cash: s.items.map((i) => ({
        key: seq++,
        settlementItemId: i.settlementItemId ?? ('' as const),
        expenseType: i.expenseType.name,
        amount: i.amount,
        receiptNo: i.receiptNo ?? '',
      })),
      cards: form.cardPayments
        .filter((c) => c.settlementId === s.id)
        .map((c) => ({
          key: seq++,
          id: c.id,
          accountId: c.account.id,
          expenseType: c.expenseType.name,
          amount: c.amount,
          commission: c.commission,
          receiptNo: c.reference ?? '',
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
    cards: (d?.cards ?? []).map((c) => ({
      key: seq++,
      accountId: c.accountId,
      expenseType: c.expenseType,
      amount: String(c.amount),
      commission: c.commission !== undefined ? String(c.commission) : '',
      receiptNo: c.receiptNo ?? '',
    })),
  };
}

/**
 * تصفية الشحنة (the office's sheet): the fee, the receipts paid in cash and those paid
 * with the clearer's card, against every custody on the shipment. The difference goes
 * to his balance. The clearer himself writes a draft (no fee) for the accountant.
 */
export function SettlementDrawer({ shipmentId, onClose, asClearer = false }: { shipmentId: number | null; onClose: () => void; asClearer?: boolean }) {
  const { data: form, isLoading, error } = useSettlementForm(shipmentId);
  const { data: types = [] } = useShipmentExpenseTypes();
  const [fee, setFee] = useState('');
  const [cash, setCash] = useState<Cash[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [problem, setProblem] = useState('');
  const [askNoReceipt, setAskNoReceipt] = useState(0);

  useEffect(() => {
    if (!form) return;
    const i = initial(form);
    setFee(i.fee);
    setCash(i.cash);
    setCards(i.cards);
    setProblem('');
  }, [form]);

  const items = form?.settlementItems ?? [];
  const priceOf = (c: Cash) => {
    const fixed = items.find((i) => i.id === c.settlementItemId);
    if (!fixed) return num(c.amount);
    return Number(fixed.price) * (fixed.perContainer ? (form?.shipment.containers ?? 1) : 1);
  };
  const saved = form?.settlement?.status === 'SAVED' ? form.settlement : null;
  const custodies = (form?.custodies ?? []).filter((c) => c.status === 'OPEN' || (saved && c.settlementId === saved.id));
  const custodyTotal = custodies.reduce((s, c) => s + Number(c.amount), 0);
  const cashTotal = cash.reduce((s, c) => s + priceOf(c), 0);
  const earlierCards = (form?.cardPayments ?? []).filter((c) => !saved || c.settlementId !== saved.id).filter((c) => c.settlementId === null);
  const cardTotal = cards.reduce((s, c) => s + num(c.amount) + num(c.commission), 0) + earlierCards.reduce((s, c) => s + Number(c.amount) + Number(c.commission), 0);
  const feeValue = asClearer ? 0 : num(fee);
  const difference = feeValue + cashTotal - custodyTotal;
  const balanceBefore = Number(form?.position.balance ?? 0) - Number(saved?.difference ?? 0);
  const missing = useMemo(() => cash.filter((c) => !c.receiptNo.trim()).length + cards.filter((c) => !c.receiptNo.trim()).length, [cash, cards]);

  const body = (confirmNoReceipt: boolean) => ({
    shipmentId: shipmentId!,
    version: form?.settlement?.version,
    fee: feeValue,
    confirmNoReceipt,
    items: cash.map((c) =>
      c.settlementItemId
        ? {
            settlementItemId: c.settlementItemId,
            receiptNo: c.receiptNo.trim() || undefined,
          }
        : {
            expenseType: c.expenseType.trim(),
            amount: num(c.amount),
            receiptNo: c.receiptNo.trim() || undefined,
          },
    ),
    cards: cards.map((c) => ({
      id: c.id,
      accountId: Number(c.accountId),
      expenseType: c.expenseType.trim(),
      amount: num(c.amount),
      commission: num(c.commission),
      receiptNo: c.receiptNo.trim() || undefined,
    })),
  });
  const save = useAction(
    (confirmNoReceipt: boolean) =>
      asClearer
        ? settlementApi.draft({
            shipmentId: shipmentId!,
            items: body(true).items,
            cards: body(true).cards,
          })
        : settlementApi.save(body(confirmNoReceipt)),
    {
      success: asClearer ? 'اتبعتت التصفية للمحاسب' : 'اتحفظت التصفية',
      invalidate: [financeKeys.all],
    },
  );

  const submit = () => {
    if (!asClearer && fee.trim() === '') return setProblem('اكتب فئة المستخلص (أو صفر)');
    for (const [i, c] of cash.entries()) {
      if (!c.settlementItemId && (c.expenseType.trim().length < 2 || !(num(c.amount) > 0))) return setProblem(`الإيصال النقدي ${i + 1}: اكتب البند والمبلغ`);
    }
    for (const [i, c] of cards.entries()) {
      if (!c.accountId || c.expenseType.trim().length < 2 || !(num(c.amount) > 0)) return setProblem(`إيصال الفيزا ${i + 1}: اختار الكارت واكتب البند والمبلغ`);
    }
    setProblem('');
    if (missing && !asClearer) return setAskNoReceipt(missing);
    save.mutateAsync(true).then(onClose, () => undefined);
  };

  const setCashAt = (key: number, patch: Partial<Cash>) => setCash((l) => l.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  const setCardAt = (key: number, patch: Partial<Card>) => setCards((l) => l.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  const listId = 'settlement-types';

  return (
    <Drawer
      open={shipmentId !== null}
      onClose={onClose}
      width="max-w-4xl"
      title={form ? `${asClearer ? 'تصفيتي' : 'تصفية الشحنة'} · ${form.shipment.fileNo}` : 'تصفية الشحنة'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button loading={save.isPending} onClick={submit} disabled={!form}>
            {asClearer ? 'ابعت للمحاسب' : saved ? 'حفظ التعديل' : 'حفظ التصفية'}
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
          {form.settlement?.status === 'DRAFT' && !asClearer && <p className="rounded-xl bg-gold/10 p-3 text-sm text-gold">التصفية دي كتبها المستخلص: راجعها وعدّل وبعدين احفظ.</p>}

          <section className="space-y-2">
            <h3 className="font-semibold text-gold">العُهد على الشحنة ({custodies.length})</h3>
            {custodies.length === 0 ? (
              <p className="rounded-xl bg-surface-2 p-3 text-sm">مفيش عهدة على الشحنة دي: المستخلص صرف من فلوسه، والتصفية كلها هتتزود على رصيده.</p>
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
            {!asClearer && (
              <div className="grid items-end gap-3 rounded-xl border border-gold/40 bg-gold/5 p-3 sm:grid-cols-[2fr_1fr]">
                <div>
                  <b>فئة المستخلص</b>
                  <div className="text-xs text-muted">
                    من جدول الأتعاب: {money(form.defaultFee.base, 'EGP')}
                    {Number(form.defaultFee.extraRate) > 0 && form.defaultFee.containers > 1
                      ? ` + ${money(form.defaultFee.extraRate, 'EGP')} × ${form.defaultFee.containers - 1}`
                      : ''}{' '}
                    · مش بتروح على حساب العميل
                  </div>
                </div>
                <TextField label="الفئة" dir="ltr" inputMode="decimal" value={fee} onChange={(e) => setFee(digits(e.target.value))} />
              </div>
            )}

            <div className="text-sm font-semibold">إيصالات نقدي (من العهدة أو من فلوس المستخلص)</div>
            <datalist id={listId}>
              {types.map((t) => (
                <option key={t.id} value={t.name} />
              ))}
            </datalist>
            {cash.map((c, i) => (
              <div key={c.key} className="grid items-end gap-2 sm:grid-cols-[1.2fr_1.2fr_1fr_1fr_auto]">
                <SelectField
                  label={i === 0 ? 'بند ثابت' : undefined}
                  placeholder="بند حر"
                  options={items.map((it) => ({
                    value: it.id,
                    label: `${it.name} · ${money(it.price, 'EGP')}${it.perContainer ? ' للحاوية' : ''}`,
                  }))}
                  value={c.settlementItemId}
                  onChange={(e) =>
                    setCashAt(c.key, {
                      settlementItemId: e.target.value ? Number(e.target.value) : '',
                    })
                  }
                />
                {c.settlementItemId ? (
                  <TextField label={i === 0 ? 'البند' : undefined} value={items.find((it) => it.id === c.settlementItemId)?.name ?? ''} disabled />
                ) : (
                  <TextField label={i === 0 ? 'البند' : undefined} list={listId} value={c.expenseType} onChange={(e) => setCashAt(c.key, { expenseType: e.target.value })} />
                )}
                <TextField
                  label={i === 0 ? 'المبلغ' : undefined}
                  dir="ltr"
                  inputMode="decimal"
                  value={c.settlementItemId ? String(priceOf(c)) : c.amount}
                  disabled={!!c.settlementItemId}
                  onChange={(e) => setCashAt(c.key, { amount: digits(e.target.value) })}
                />
                <TextField label={i === 0 ? 'رقم الإيصال' : undefined} dir="ltr" value={c.receiptNo} onChange={(e) => setCashAt(c.key, { receiptNo: e.target.value })} />
                <IconButton label="شيل الإيصال" onClick={() => setCash((l) => l.filter((x) => x.key !== c.key))}>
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

            <div className="pt-2 text-sm font-semibold">إيصالات فيزا (من كارت المستخلص · مش داخلة في الفرق)</div>
            {earlierCards.length > 0 && (
              <div className="space-y-1 rounded-xl bg-surface-2 p-3 text-sm">
                <div className="text-xs text-muted">متسجلة على الشحنة قبل التصفية:</div>
                {earlierCards.map((c) => (
                  <div key={c.id} className="flex flex-wrap justify-between gap-2">
                    <span>
                      {c.expenseType.name} · {c.account.name} {c.reference ? `· ${c.reference}` : ''}
                    </span>
                    <b dir="ltr">
                      {money(c.amount, 'EGP')}
                      {Number(c.commission) ? ` + ${money(c.commission, 'EGP')}` : ''}
                    </b>
                  </div>
                ))}
              </div>
            )}
            {form.cards.length === 0 && cards.length === 0 ? (
              <p className="text-sm text-muted">المستخلص ملوش كارت فيزا.</p>
            ) : (
              cards.map((c, i) => (
                <div key={c.key} className="grid items-end gap-2 sm:grid-cols-[1.2fr_1.2fr_1fr_0.8fr_1fr_auto]">
                  <SelectField
                    label={i === 0 ? 'الكارت' : undefined}
                    placeholder="اختار الكارت"
                    options={form.cards.map((k) => ({
                      value: k.id,
                      label: `${k.name} · ${money(k.balance, 'EGP')}`,
                    }))}
                    value={c.accountId}
                    onChange={(e) =>
                      setCardAt(c.key, {
                        accountId: e.target.value ? Number(e.target.value) : '',
                      })
                    }
                  />
                  <TextField label={i === 0 ? 'البند' : undefined} list={listId} value={c.expenseType} onChange={(e) => setCardAt(c.key, { expenseType: e.target.value })} />
                  <TextField
                    label={i === 0 ? 'المبلغ' : undefined}
                    dir="ltr"
                    inputMode="decimal"
                    value={c.amount}
                    onChange={(e) => setCardAt(c.key, { amount: digits(e.target.value) })}
                  />
                  <TextField
                    label={i === 0 ? 'العمولة البنكية' : undefined}
                    dir="ltr"
                    inputMode="decimal"
                    value={c.commission}
                    onChange={(e) => setCardAt(c.key, { commission: digits(e.target.value) })}
                  />
                  <TextField label={i === 0 ? 'رقم الإيصال' : undefined} dir="ltr" value={c.receiptNo} onChange={(e) => setCardAt(c.key, { receiptNo: e.target.value })} />
                  <IconButton label="شيل الإيصال" onClick={() => setCards((l) => l.filter((x) => x.key !== c.key))}>
                    <Trash2 className="size-4" />
                  </IconButton>
                </div>
              ))
            )}
            {form.cards.length > 0 && (
              <button
                type="button"
                className="flex items-center gap-1 text-sm text-gold hover:underline"
                onClick={() =>
                  setCards((l) => [
                    ...l,
                    {
                      key: seq++,
                      accountId: form.cards.length === 1 ? form.cards[0].id : '',
                      expenseType: '',
                      amount: '',
                      commission: '',
                      receiptNo: '',
                    },
                  ])
                }
              >
                <Plus className="size-4" /> إيصال فيزا
              </button>
            )}
          </section>

          <section className="grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-4">
            <Figure label="قيمة التصفية (نقدي)" value={feeValue + cashTotal} hint={asClearer ? 'من غير الفئة' : 'الفئة + النقدي'} />
            <Figure label="مدفوع بالفيزا" value={cardTotal} hint="مش داخل في الفرق" muted />
            <Figure label="عهد الشحنة" value={custodyTotal} />
            {asClearer ? (
              <div className="grid place-items-center rounded-xl bg-surface-2 p-3 text-center text-xs text-muted">الفئة والفرق بيحسبهم المحاسب لما يحفظ التصفية</div>
            ) : (
              <Figure
                label="الفرق"
                value={difference}
                hint={difference >= 0 ? 'صرف أكتر ← يتزود على رصيده' : 'معاه زيادة ← يتخصم من رصيده'}
                tone={difference >= 0 ? 'text-success' : 'text-gold'}
              />
            )}
            {!asClearer && (
              <div className="text-sm sm:col-span-4">
                رصيد المستخلص: <b dir="ltr">{money(Math.abs(balanceBefore), 'EGP')}</b> {sideOf(balanceBefore)} ← بعد التصفية{' '}
                <b dir="ltr" className="text-gold">
                  {money(Math.abs(balanceBefore + difference), 'EGP')}
                </b>{' '}
                {sideOf(balanceBefore + difference)}
              </div>
            )}
          </section>

          {problem && <p className="text-sm text-danger">{problem}</p>}
          {save.error ? <ErrorBox error={save.error} /> : null}
          {saved && !asClearer && (
            <>
              <p className="text-xs text-muted">
                {saved.settlementNo} · {formatDate(saved.settlementDate)}
              </p>
              <ApprovalTrail doc={saved} />
            </>
          )}
        </div>
      )}
      <ConfirmDialog
        open={askNoReceipt > 0}
        title="إيصالات من غير رقم"
        message={`فيه ${askNoReceipt} إيصال من غير رقم. تحفظ كده؟`}
        confirmLabel="احفظ"
        danger={false}
        onConfirm={() => save.mutateAsync(true).then(onClose)}
        onClose={() => setAskNoReceipt(0)}
      />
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
