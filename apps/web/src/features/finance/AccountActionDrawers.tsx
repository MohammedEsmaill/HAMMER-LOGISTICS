import { EntryDate } from './EntryDate';
import { Attachments } from './Attachments';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ComboField } from '@/components/ui/ComboField';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, IconButton } from '@/components/ui/misc';
import { formatDate } from '@/lib/format';
import { DepositButtons } from './DepositActions';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { ApiError } from '@/lib/api-error';
import { useAction } from '@/lib/mutations';
import { accountApi, accountKeys, useClientLedger, type ClientAccount, type Collection, type CollectionMethod, type ShipmentAccountView } from './account-api';
import { useClientOptions } from '../shipments/api';
import { CURRENCIES, financeKeys, money, today, useAccounts, type Currency } from './api';
import { useBankOnly, useEditable } from './finance-helpers';
import { ApprovalTrail } from './MovementDrawers';

const ok = (v: string) => v !== '' && Number(v) >= 0 && Math.abs(Number(v) * 100 - Math.round(Number(v) * 100)) < 1e-6;

/** "إنهاء": the CLEARANCE from the quote (+ lines), dates, customer ref; warns about a missing certificate. */
export function FinishDrawer({ view, open, onClose }: { view: ShipmentAccountView; open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [lines, setLines] = useState<{ description: string; quantity: string; unitPrice: string }[]>([]);
  // the quote off (company settings): the CLEARANCE typed here, the quote as a suggestion
  const typed = !view.quoteClearance;
  const suggested = Number(view.clearanceQuote.amount) > 0 ? String(Number(view.clearanceQuote.amount)) : '';
  const [clearanceAmount, setClearanceAmount] = useState(suggested);
  const [clearanceText, setClearanceText] = useState('CLEARANCE');
  const [invoiceDate, setInvoiceDate] = useState(today());
  const [valueDate, setValueDate] = useState(today());
  const [customerRef, setCustomerRef] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [confirmStage, setConfirmStage] = useState(false);
  // the clearer's settlement first, or «من غير تصفية» (no clearer expenses on it)
  const needsSettlement = !view.settlement && !view.account.noSettlement;
  const draftOnly = view.settlement?.status === 'DRAFT';
  const [noSettlement, setNoSettlement] = useState(false);
  const early = !view.release.released;
  const [problem, setProblem] = useState('');
  // the TRUCKING invoice: shown when the shipment was trucked (a supplier invoice)
  const t = view.trucking;
  const trucked = t.claims > 0;
  const suggestedTrucking = Number(t.suggested) > 0 ? String(Number(t.suggested)) : '';
  const [trucking, setTrucking] = useState(trucked);
  const [truckingAmount, setTruckingAmount] = useState(suggestedTrucking);
  const noCertificate = !view.shipment.certificateNo;
  const save = useAction(
    () =>
      accountApi.finish(view.shipment.id, {
        version: view.account.version,
        ...(typed ? { clearanceAmount: Number(clearanceAmount), clearanceDescription: clearanceText.trim() || 'CLEARANCE' } : {}),
        clearanceLines: lines.map((l) => ({ description: l.description.trim(), quantity: Number(l.quantity), unitPrice: Number(l.unitPrice) })),
        invoiceDate,
        valueDate,
        customerRef: customerRef.trim() || undefined,
        confirmNoCertificate: confirm,
        confirmEarlyStage: confirmStage,
        noSettlement: needsSettlement && noSettlement ? true : undefined,
        truckingAmount: trucking ? Number(truckingAmount || 0) : 0,
      }),
    { success: 'تم إغلاق حساب الشحنة وإصدار الفواتير', invalidate: [financeKeys.all] },
  );
  useEffect(() => {
    if (!open) return;
    save.reset();
    setLines([]);
    setClearanceAmount(suggested);
    setClearanceText('CLEARANCE');
    setInvoiceDate(today());
    setValueDate(today());
    setCustomerRef('');
    setConfirm(false);
    setConfirmStage(false);
    setNoSettlement(false);
    setProblem('');
    setTrucking(trucked);
    setTruckingAmount(suggestedTrucking);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open]);

  const truckingSub = trucking ? Number(truckingAmount || 0) : 0;
  const truckingVat = view.withVat ? Math.round(truckingSub * 14) / 100 : 0;
  const clearance = lines.reduce((t, l) => t + Number(l.quantity || 0) * Number(l.unitPrice || 0), typed ? Number(clearanceAmount || 0) : Number(view.clearanceQuote.amount));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (view.openCustodies.length) return setProblem(`هناك عهد لم تُصفَّ بعد: ${view.openCustodies.join('، ')}`);
    if (draftOnly) return setProblem('هناك تصفية من المستخلص بانتظار المراجعة: احفظها أولاً');
    if (needsSettlement && !noSettlement) return setProblem('لم تُصفَّ الشحنة بعد: صفّها أولاً، أو حدّد «بدون تصفية»');
    if (typed && !(Number(clearanceAmount) > 0 && ok(clearanceAmount))) return setProblem('أدخل مبلغ التخليص (CLEARANCE)');
    if (trucking && !ok(truckingAmount || '0')) return setProblem('أدخل مبلغ النقل بشكل صحيح');
    if (lines.some((l) => l.description.trim().length < 2 || !(Number(l.quantity) > 0) || !ok(l.unitPrice))) return setProblem('أكمل بيانات سطور الفاتورة');
    if (invoiceDate > today()) return setProblem('تاريخ الفاتورة لا يمكن أن يكون في المستقبل');
    if (noCertificate && !confirm) return setProblem('أكّد رغبتك في المتابعة بدون رقم شهادة');
    if (early && !confirmStage) return setProblem(`أكّد رغبتك في إصدار الفواتير رغم أن الشحنة لم تصل بعد إلى «${view.release.finalStage}»`);
    setProblem('');
    save.mutateAsync(undefined).then(
      (v) => {
        queryClient.setQueryData(accountKeys.one(view.shipment.id), v);
        onClose();
      },
      (err) => {
        if (err instanceof ApiError && err.status === 409) void queryClient.invalidateQueries({ queryKey: accountKeys.one(view.shipment.id) });
      },
    );
  };
  const vat = view.withVat ? Math.round(clearance * 10) / 100 : 0;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-2xl"
      title={`إصدار فواتير ${view.shipment.fileNo}`}
      subtitle="بعد الإصدار تنتقل الفواتير إلى المراجع العام، ثم يُنهي مدير الحسابات الشحنة. يبدأ التحصيل بعد الإنهاء."
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="finish-form" type="submit" loading={save.isPending}>
            إصدار الفواتير
          </Button>
        </div>
      }
    >
      <form id="finish-form" noValidate onSubmit={submit} className="space-y-5">
        {(['EGP', 'USD'] as Currency[]).map((c) =>
          Number(view.draft[c].total) > 0 ? (
            <p key={c} className="rounded-xl bg-surface-2 p-3 text-sm">
              STATEMENT {CURRENCIES[c].label}: <b dir="ltr">{money(view.draft[c].total, c)}</b> ·{' '}
              {view.draft[c].lines.filter((l) => !l.excluded).length} بند
            </p>
          ) : null,
        )}
        <section className="space-y-3">
          <h3 className="font-semibold text-gold">فاتورة CLEARANCE</h3>
          {typed ? (
            <div className="space-y-1">
              <div className="grid gap-2 sm:grid-cols-[1fr_10rem]">
                <TextField label="الوصف" dir="ltr" value={clearanceText} onChange={(e) => setClearanceText(e.target.value)} />
                <TextField label="المبلغ" type="number" min="0.01" step="0.01" dir="ltr" value={clearanceAmount} onChange={(e) => setClearanceAmount(e.target.value)} />
              </div>
              {suggested && <p className="text-xs text-muted">المقترح من كوتيشن المصنع: {money(view.clearanceQuote.amount, 'EGP')}</p>}
            </div>
          ) : (
            <div className="flex justify-between rounded-xl border border-line p-3 text-sm">
              <span>
                CLEARANCE <span className="text-muted">({money(view.clearanceQuote.base)} + {money(view.clearanceQuote.extra)} × {view.clearanceQuote.containers - 1})</span>
              </span>
              <b dir="ltr">{money(view.clearanceQuote.amount, 'EGP')}</b>
            </div>
          )}
          {lines.map((l, i) => (
            <div key={i} className="grid items-start gap-2 sm:grid-cols-[1fr_6rem_8rem_auto]">
              <TextField label="الوصف" value={l.description} onChange={(e) => setLines((x) => x.map((y, j) => (j === i ? { ...y, description: e.target.value } : y)))} />
              <TextField label="الكمية" type="number" min="0.01" step="0.01" dir="ltr" value={l.quantity} onChange={(e) => setLines((x) => x.map((y, j) => (j === i ? { ...y, quantity: e.target.value } : y)))} />
              <TextField label="السعر" type="number" min="0" step="0.01" dir="ltr" value={l.unitPrice} onChange={(e) => setLines((x) => x.map((y, j) => (j === i ? { ...y, unitPrice: e.target.value } : y)))} />
              <div className="sm:mt-8">
                <IconButton label="حذف السطر" tone="danger" onClick={() => setLines((x) => x.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
            </div>
          ))}
          <Button type="button" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setLines((x) => [...x, { description: '', quantity: '1', unitPrice: '' }])}>
            سطر
          </Button>
          <div className="space-y-1 rounded-xl border border-gold/30 bg-gold/5 p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">SubTotal</span>
              <span dir="ltr">{money(clearance)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">{view.withVat ? 'VAT 10%' : 'VAT (بدون ضريبة)'}</span>
              <span dir="ltr">{money(vat)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>الإجمالي</span>
              <span dir="ltr" className="text-gold">
                {money(clearance + vat, 'EGP')}
              </span>
            </div>
          </div>
        </section>
        {trucking ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gold">فاتورة TRUCKING (HT)</h3>
              {!trucked && (
                <button type="button" className="text-sm text-muted hover:text-danger" onClick={() => setTrucking(false)}>
                  بدون فاتورة نقل
                </button>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <TextField label="سعر النقل (TRUCKING)" type="number" min="0" step="0.01" dir="ltr" value={truckingAmount} onChange={(e) => setTruckingAmount(e.target.value)} />
            </div>
            {t.claims > 0 && (
              <p className="text-xs text-muted">
                المقترح: فواتير المورد {money(t.cost)} + 15% = {money(t.suggested, 'EGP')}
              </p>
            )}
            {t.atFactory > 0 && <p className="text-xs text-warning">هناك {t.atFactory} حاوية ما زالت داخل المصنع</p>}
            <div className="space-y-1 rounded-xl border border-gold/30 bg-gold/5 p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">SubTotal</span>
                <span dir="ltr">{money(truckingSub)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">{view.withVat ? 'VAT 14%' : 'VAT (بدون ضريبة)'}</span>
                <span dir="ltr">{money(truckingVat)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>الإجمالي</span>
                <span dir="ltr" className="text-gold">
                  {money(truckingSub + truckingVat, 'EGP')}
                </span>
              </div>
            </div>
          </section>
        ) : (
          <Button type="button" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setTrucking(true)}>
            فاتورة نقل (TRUCKING)
          </Button>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Invoice Date" type="date" max={today()} value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
          <TextField label="Value Date" type="date" value={valueDate} onChange={(e) => setValueDate(e.target.value)} />
          <TextField label="Customer Ref (اختياري)" dir="ltr" value={customerRef} onChange={(e) => setCustomerRef(e.target.value)} />
        </div>
        {needsSettlement && (
          <label className="flex cursor-pointer gap-3 rounded-xl bg-warning/10 p-3 text-sm text-warning">
            <input type="checkbox" checked={noSettlement} onChange={(e) => setNoSettlement(e.target.checked)} className="mt-1 accent-[var(--gold)]" />
            <span>
              <AlertTriangle className="me-1 inline size-4" />
              لم تُصفَّ الشحنة. حدّد «بدون تصفية» إذا لم تكن عليها مصاريف مستخلص.
            </span>
          </label>
        )}
        {noCertificate && (
          <label className="flex cursor-pointer gap-3 rounded-xl bg-warning/10 p-3 text-sm text-warning">
            <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} className="mt-1 accent-[var(--gold)]" />
            <span>
              <AlertTriangle className="me-1 inline size-4" />
              رقم الشهادة غير مسجل في تاب النافذة، لذا سيأخذ الـ STATEMENT رقم الملف {view.shipment.fileNo}. أكّد رغبتك في المتابعة.
            </span>
          </label>
        )}
        {early && (
          <label className="flex cursor-pointer gap-3 rounded-xl bg-warning/10 p-3 text-sm text-warning">
            <input type="checkbox" checked={confirmStage} onChange={(e) => setConfirmStage(e.target.checked)} className="mt-1 accent-[var(--gold)]" />
            <span>
              <AlertTriangle className="me-1 inline size-4" />
              الشحنة ما زالت في مرحلة «{view.release.stage}» ولم تصل إلى «{view.release.finalStage}». أكّد رغبتك في إصدار الفواتير.
            </span>
          </label>
        )}
        {problem && <p className="text-sm text-danger">{problem}</p>}
        {save.error ? <ErrorBox error={save.error} /> : null}
      </form>
    </Drawer>
  );
}

export function ReopenDrawer({ view, open, onClose }: { view: ShipmentAccountView; open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState('');
  const save = useAction(() => accountApi.reopen(view.shipment.id, { version: view.account.version, reason: reason.trim() }), {
    success: 'تم فتح حساب الشحنة وإلغاء الفواتير',
    invalidate: [financeKeys.all],
  });
  useEffect(() => {
    if (!open) return;
    save.reset();
    setReason('');
    setProblem('');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open]);
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="إعادة فتح حساب الشحنة"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button
            variant="danger"
            loading={save.isPending}
            onClick={() => {
              if (reason.trim().length < 3) return setProblem('أدخل سبب إعادة الفتح');
              setProblem('');
              save.mutateAsync(undefined).then((v) => {
                queryClient.setQueryData(accountKeys.one(view.shipment.id), v);
                onClose();
              }, () => undefined);
            }}
          >
            إعادة فتح
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <TextField label="السبب" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} error={problem || undefined} />
        {save.error ? <ErrorBox error={save.error} /> : null}
      </div>
    </Drawer>
  );
}

/**
 * A payment from the client on its account (from the client's ledger, or the journal
 * with the client picked): it pays the oldest first, and more than is owed waits as paid
 * in advance. Or view / edit one.
 */
export function CollectionDrawer({
  client,
  collection,
  open,
  onClose,
}: {
  client?: { id: number; name: string; accounts: ClientAccount[] };
  collection: Collection | null;
  open: boolean;
  onClose: () => void;
}) {
  const editable = useEditable(collection, 'finance.collections.manage');
  const { data: accounts = [] } = useAccounts(open);
  const [clientId, setClientId] = useState<number | ''>('');
  const { data: clients = [] } = useClientOptions();
  // the picked client's account: what it owes in each currency
  const { data: ledger } = useClientLedger(client || collection ? null : clientId || null);
  const owner = client ?? (ledger ? { id: ledger.client.id, name: ledger.client.name, accounts: ledger.currencies } : undefined);
  const [currency, setCurrency] = useState<Currency>('EGP');
  const bankOnly = useBankOnly('finance.collections.manage');
  const [method, setMethod] = useState<CollectionMethod>('CASH');
  const [deposited, setDeposited] = useState(false);
  const [chequeNo, setChequeNo] = useState('');
  const [chequeDue, setChequeDue] = useState('');
  const [bankId, setBankId] = useState<number | ''>('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [problem, setProblem] = useState('');
  const dueOf = (c: Currency) => Math.max(Number(owner?.accounts.find((a) => a.currency === c)?.summary.balance ?? 0), 0);
  const ahead = !collection && Number(amount) > dueOf(currency) && !!owner;
  const banks = accounts.filter((a) => a.type === 'BANK' && a.isActive && a.currency === currency);
  const save = useAction(
    () =>
      collection
        ? accountApi.updateCollection(collection.id, {
            version: collection.version,
            amount: Number(amount),
            collectionDate: date,
            reference: reference.trim() || null,
            notes: notes.trim() || null,
            ...(collection.method === 'CHEQUE' ? { chequeNo: chequeNo.trim() || null, chequeDueDate: chequeDue || null } : {}),
          })
        : accountApi.collect({
            clientId: client?.id ?? Number(clientId),
            currency,
            amount: Number(amount),
            method,
            bankAccountId: method !== 'CASH' ? Number(bankId) : undefined,
            collectionDate: date,
            reference: reference.trim() || undefined,
            notes: notes.trim() || undefined,
            ...(method !== 'CASH' ? { deposited } : {}),
            ...(method === 'CHEQUE' ? { chequeNo: chequeNo.trim(), chequeDueDate: chequeDue || undefined } : {}),
          }),
    { success: collection ? 'تم حفظ التحصيل' : 'تم تسجيل التحصيل', invalidate: [financeKeys.all] },
  );
  useEffect(() => {
    if (!open) return;
    save.reset();
    setProblem('');
    const owing = client?.accounts.find((a) => Number(a.summary.balance) > 0);
    setClientId('');
    setCurrency(collection?.currency ?? owing?.currency ?? 'EGP');
    setMethod(collection?.method ?? (bankOnly ? 'TRANSFER' : 'CASH'));
    setBankId('');
    setAmount(collection?.amount ?? owing?.summary.balance ?? '');
    setDate(collection?.collectionDate.slice(0, 10) ?? today());
    setReference(collection?.reference ?? '');
    setNotes(collection?.notes ?? '');
    setDeposited(false);
    setChequeNo(collection?.chequeNo ?? '');
    setChequeDue(collection?.chequeDueDate?.slice(0, 10) ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, collection]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!collection && !client && !clientId) return setProblem('اختر العميل');
    if (!(n > 0) || !ok(amount)) return setProblem('أدخل مبلغاً صحيحاً');
    if (!collection && method !== 'CASH' && !bankId) return setProblem('اختر الحساب البنكي المستلم');
    if (method === 'CHEQUE' && !chequeNo.trim() && !collection) return setProblem('اكتب رقم الشيك');
    if (!date || date > today()) return setProblem('التاريخ مطلوب، ولا يجوز أن يكون في المستقبل');
    setProblem('');
    save.mutateAsync(undefined).then(onClose, () => undefined);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={collection ? `تحصيل #${collection.id}` : 'تحصيل من العميل'}
      subtitle={
        collection
          ? `${collection.client?.name ?? ''} · ${collection.shipment ? `ملف ${collection.shipment.fileNo}` : 'على الحساب'}`
          : client?.name
      }
      footer={
        editable && (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button form="collection-form" type="submit" loading={save.isPending}>
              {collection ? 'حفظ التعديل' : 'تسجيل'}
            </Button>
          </div>
        )
      }
    >
      {collection && collection.method !== 'CASH' && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-line p-3 text-sm">
          {collection.depositStatus === 'AWAITING' && <Badge tone="warning">بانتظار الإيداع</Badge>}
          {collection.depositStatus === 'BOUNCED' && (
            <Badge tone="danger">ارتد{collection.bounceReason ? `: ${collection.bounceReason}` : ''}</Badge>
          )}
          {collection.depositStatus === 'DEPOSITED' && (
            <Badge tone="success">✓ أُودِع{collection.depositDate ? ` ${formatDate(collection.depositDate)}` : ''}</Badge>
          )}
          <span className="flex-1" />
          {collection.depositStatus !== 'BOUNCED' && (
            <DepositButtons
              compact
              doc={{ id: collection.id, version: collection.version, text: `${collection.client?.name ?? ''} · ${money(collection.amount, collection.currency)}` }}
              status={collection.depositStatus}
              byId={collection.depositedById}
            />
          )}
        </div>
      )}
      <form id="collection-form" noValidate onSubmit={submit} className="space-y-4">
        <fieldset disabled={!editable} className="space-y-4">
          {!collection && (
            <>
              {!client && (
                <ComboField
                  label="العميل"
                  options={clients.map((c) => ({ value: c.id, label: c.name }))}
                  value={clientId}
                  onChange={(v) => setClientId(v === '' ? '' : Number(v))}
                />
              )}
              <SelectField
                label="العملة"
                options={(['EGP', 'USD'] as Currency[]).map((c) => ({
                  value: c,
                  label: owner ? `${CURRENCIES[c].label} · المستحق ${money(dueOf(c), c)}` : CURRENCIES[c].label,
                }))}
                value={currency}
                onChange={(e) => setCurrency(e.target.value as Currency)}
              />
              <SelectField
                label="الطريقة"
                options={[
                  ...(bankOnly ? [] : [{ value: 'CASH', label: 'كاش (للخزنة)' }]),
                  { value: 'TRANSFER', label: 'تحويل بنكي' },
                  { value: 'CHEQUE', label: 'إيداع شيك' },
                ]}
                value={method}
                onChange={(e) => setMethod(e.target.value as CollectionMethod)}
              />
              {method !== 'CASH' && (
                <SelectField
                  label="الحساب البنكي"
                  options={banks.map((b) => ({ value: b.id, label: b.name }))}
                  value={bankId}
                  onChange={(e) => setBankId(e.target.value ? Number(e.target.value) : '')}
                />
              )}
            </>
          )}
          <TextField label={`المبلغ (${CURRENCIES[collection?.currency ?? currency].label})`} type="number" step="0.01" min="0.01" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} />
          {ahead && <p className="-mt-2 text-xs text-muted">الزيادة عن المستحق ({money(Number(amount) - dueOf(currency), currency)}) ستبقى دفعة مقدمة على حساب العميل</p>}
          <EntryDate label="التاريخ" type="date" editing={!!collection} max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          {(collection ? collection.method : method) === 'CHEQUE' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="رقم الشيك" dir="ltr" value={chequeNo} maxLength={30} onChange={(e) => setChequeNo(e.target.value)} />
              <TextField label="تاريخ استحقاق الشيك" type="date" value={chequeDue} onChange={(e) => setChequeDue(e.target.value)} />
            </div>
          )}
          <TextField label="المرجع (اختياري)" dir="ltr" value={reference} onChange={(e) => setReference(e.target.value)} />
          {!collection && method !== 'CASH' && (
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-3 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--gold)]" checked={deposited} onChange={(e) => setDeposited(e.target.checked)} />
              <b>أُودِع في الحساب</b>
            </label>
          )}
          <TextField label="ملاحظات (إذا كان هناك خصم فاكتبه هنا)" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
        </fieldset>
        {problem && <p className="text-sm text-danger">{problem}</p>}
        {save.error ? <ErrorBox error={save.error} /> : null}
        {collection && <Attachments type="COLLECTION" id={collection.id} />}
        {collection && <ApprovalTrail doc={collection} />}
      </form>
    </Drawer>
  );
}
