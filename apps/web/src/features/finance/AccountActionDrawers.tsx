import { EntryDate } from './EntryDate';
import { Attachments } from './Attachments';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useIsCeo } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ComboField } from '@/components/ui/ComboField';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { formatDate } from '@/lib/format';
import { DepositButtons } from './DepositActions';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { ApiError } from '@/lib/api-error';
import { useAction } from '@/lib/mutations';
import { accountApi, accountKeys, BILLING_SYSTEM_LABEL, INVOICE_TYPES, useClientLedger, useIssuingCompanies, type ClientAccount, type Collection, type OpenInvoice, type CollectionMethod, type ShipmentAccountView } from './account-api';
import { useClientOptions } from '../shipments/api';
import { CURRENCIES, financeKeys, money, today, useAccounts, type Currency } from './api';
import { useBankOnly, useEditable } from './finance-helpers';
import { ApprovalTrail } from './MovementDrawers';
import { CorrectionNotice, type Correction } from './CorrectionNotice';

const ok = (v: string) => v !== '' && Number(v) >= 0 && Math.abs(Number(v) * 100 - Math.round(Number(v) * 100)) < 1e-6;

/**
 * "إصدار الفواتير": the invoices as the client statement places its lines (each with its
 * VAT), the dates, the customer ref and the tax the client withholds on the TRUCKING;
 * warns about a missing certificate or an early stage.
 */
export function FinishDrawer({ view, open, onClose }: { view: ShipmentAccountView; open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [invoiceDate, setInvoiceDate] = useState(today());
  const [valueDate, setValueDate] = useState(today());
  const [customerRef, setCustomerRef] = useState('');
  const [wht, setWht] = useState('');
  // the company they go out in the name of: the factory's, changeable for this time only
  const { data: issuers = [] } = useIssuingCompanies();
  const [issuer, setIssuer] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [confirmStage, setConfirmStage] = useState(false);
  // original receipts still awaited: no invoices, unless the CEO confirms
  const isCeo = useIsCeo();
  const awaited = view.pendingReceipts ?? [];
  const [confirmReceipts, setConfirmReceipts] = useState(false);
  // the clearer's settlement first, or «من غير تصفية» (no clearer expenses on it)
  // a special-case client's (حالة خاصة) has none: «بدون تصفية» on its own
  const needsSettlement = !view.settlement && !view.account.noSettlement && !view.shipment.client.specialCase;
  const draftOnly = view.settlement?.status === 'DRAFT';
  const [noSettlement, setNoSettlement] = useState(false);
  const early = !view.release.released;
  const [problem, setProblem] = useState('');
  const noCertificate = !view.shipment.certificateNo;
  const invoices = (['EGP', 'USD'] as Currency[]).flatMap((c) => (view.draft[c].invoices ?? []).map((i) => ({ ...i, currency: c })));
  const trucking = invoices.find((i) => i.type === 'TRUCKING');
  const needsPrice = (view.draft.EGP.pricing ?? []).some((p) => p.needsPrice);
  const save = useAction(
    () =>
      accountApi.finish(view.shipment.id, {
        version: view.account.version,
        invoiceDate,
        valueDate,
        customerRef: customerRef.trim() || undefined,
        confirmNoCertificate: confirm,
        confirmEarlyStage: confirmStage,
        confirmPendingReceipts: awaited.length && confirmReceipts ? true : undefined,
        noSettlement: needsSettlement && noSettlement ? true : undefined,
        truckingWht: trucking && Number(wht) > 0 ? Number(wht) : undefined,
        issuingCompanyId: issuer ? Number(issuer) : undefined,
      }),
    { success: 'تم إصدار الفواتير وإرسالها للمراجعة', invalidate: [financeKeys.all] },
  );
  useEffect(() => {
    if (!open) return;
    save.reset();
    setInvoiceDate(today());
    setValueDate(today());
    setCustomerRef('');
    setWht('');
    setIssuer(view.issuingCompanyId ? String(view.issuingCompanyId) : '');
    setConfirm(false);
    setConfirmStage(false);
    setConfirmReceipts(false);
    setNoSettlement(false);
    setProblem('');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (view.openCustodies.length) return setProblem(`هناك عهد لم تُصفَّ بعد: ${view.openCustodies.join('، ')}`);
    if (awaited.length && !isCeo) return setProblem('على الشحنة إيصالات أصلية لم تُستلم بعد: استلمها من «الحركات المعلقة» أولاً');
    if (awaited.length && !confirmReceipts) return setProblem('أكّد رغبتك في إصدار الفواتير رغم الإيصالات التي لم تُستلم');
    if (draftOnly) return setProblem('هناك تصفية من المستخلص بانتظار المراجعة: احفظها أولاً');
    if (needsSettlement && !noSettlement) return setProblem('لم تُصفَّ الشحنة بعد: صفّها أولاً، أو حدّد «بدون تصفية»');
    if (needsPrice) return setProblem('أدخل سعر CLEARANCE في كشف العميل أولاً');
    if (!invoices.length) return setProblem('لا توجد بنود في كشف العميل لإصدار فواتير بها');
    if (wht && !ok(wht)) return setProblem('أدخل الـ W.H.T بشكل صحيح');
    if (trucking && Number(wht) > Number(trucking.total)) return setProblem('الـ W.H.T أكبر من فاتورة النقل');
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
  const egp = invoices.filter((i) => i.currency === 'EGP').reduce((t, i) => t + Number(i.total), 0) - (Number(wht) || 0);
  const usd = invoices.filter((i) => i.currency === 'USD').reduce((t, i) => t + Number(i.total), 0);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-3xl"
      title={`إصدار فواتير ${view.shipment.fileNo}`}
      subtitle={`نظام الفوترة: ${BILLING_SYSTEM_LABEL[view.billingSystem]}. بعد الإصدار تنتقل الفواتير إلى المراجع العام، ثم يُنهي مدير الحسابات الشحنة.`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="finish-form" type="submit" loading={save.isPending}>
            إصدار وإرسال للمراجعة
          </Button>
        </div>
      }
    >
      <form id="finish-form" noValidate onSubmit={submit} className="space-y-5">
        {issuers.length > 1 && (
          <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
            <SelectField
              label="تُصدَر باسم"
              options={issuers.map((c) => ({ value: c.id, label: c.name }))}
              value={issuer}
              onChange={(e) => setIssuer(e.target.value)}
            />
            {issuer && Number(issuer) === view.issuingCompanyId && <Badge tone="gold">الشركة المُعتادة للمصنع</Badge>}
          </div>
        )}
        {view.tripsMissingDates.length > 0 && (
          <p className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>
              تواريخ النقل ناقصة للحاويات: <span dir="ltr">{view.tripsMissingDates.join('، ')}</span>. تُقفَل التواريخ مع إصدار الفواتير، وسيصل تنبيه لموظف التشغيل.
            </span>
          </p>
        )}
        {awaited.length > 0 && (
          <div className="space-y-2 rounded-xl border border-danger/40 bg-danger/10 px-3 py-2.5 text-sm text-danger">
            <p className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {awaited.length === 1 ? 'لا تصدر الفواتير: على الشحنة إيصال أصلي لم يُستلم بعد' : `لا تصدر الفواتير: على الشحنة ${awaited.length} إيصالات أصلية لم تُستلم بعد`}
            </p>
            <ul className="ms-6 list-disc space-y-0.5">
              {awaited.map((r, i) => (
                <li key={i}>
                  {r.what}
                  {r.receiptNo ? (
                    <>
                      {' · '}
                      <bdi dir="ltr" className="font-semibold">
                        {r.receiptNo}
                      </bdi>
                    </>
                  ) : (
                    ' · بدون رقم بعد'
                  )}
                </li>
              ))}
            </ul>
            <p>
              <Link to="/pending?tab=receipts" className="font-semibold text-gold underline underline-offset-4">
                استلمها من «الحركات المعلقة»
              </Link>
            </p>
            {isCeo && (
              <label className="flex cursor-pointer gap-3 rounded-lg bg-warning/10 p-2.5 text-warning">
                <input type="checkbox" checked={confirmReceipts} onChange={(e) => setConfirmReceipts(e.target.checked)} className="mt-1 accent-[var(--gold)]" />
                <span>بصفتك المدير التنفيذي: أصدر الفواتير رغم ذلك (يُسجَّل في السجل)</span>
              </label>
            )}
          </div>
        )}
        {view.shipment.direction === 'EXPORT' && view.billingSystem !== 'NON_TAX' && (
          <p className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm text-muted">شحنة صادر: الفواتير بدون ضريبة.</p>
        )}
        <div className="grid gap-4 sm:grid-cols-4">
          <TextField label="Invoice Date" type="date" max={today()} value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
          <TextField label="Value Date" type="date" value={valueDate} onChange={(e) => setValueDate(e.target.value)} />
          <TextField label="Customer Ref (اختياري)" dir="ltr" value={customerRef} onChange={(e) => setCustomerRef(e.target.value)} />
          {trucking && <TextField label="W.H.T على TRUCKING" type="number" min="0" step="0.01" dir="ltr" value={wht} onChange={(e) => setWht(e.target.value)} />}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {invoices.map((i) => (
            <div key={`${i.type}-${i.currency}`} className={`space-y-1 rounded-2xl border bg-surface-2 p-4 text-sm ${i.type === 'PRICE_STATEMENT' ? 'border-gold/50' : 'border-line'}`}>
              <div className="flex items-baseline justify-between gap-2">
                <b className="text-base">{INVOICE_TYPES[i.type].label}</b>
                <span className="text-xs text-muted">
                  {i.lines} {i.lines === 1 ? 'بند' : 'بنود'}
                  {i.currency !== 'EGP' ? ` · ${CURRENCIES[i.currency].label}` : ''}
                </span>
              </div>
              <div className="flex justify-between text-muted">
                <span>القيمة</span>
                <span dir="ltr" className="text-ink">
                  {money(i.subtotal, i.currency)}
                </span>
              </div>
              <div className="flex justify-between text-muted">
                <span>{Number(i.vatRate) > 0 ? `ضريبة ${Number(i.vatRate)}%` : 'الضريبة'}</span>
                <span dir="ltr" className="text-ink">
                  {money(i.vat, i.currency)}
                </span>
              </div>
              {i.type === 'TRUCKING' && Number(wht) > 0 && (
                <div className="flex justify-between text-muted">
                  <span>W.H.T</span>
                  <span dir="ltr" className="text-ink">
                    − {money(wht, 'EGP')}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-line pt-2 font-bold">
                <span>الإجمالي</span>
                <span dir="ltr" className="text-gold">
                  {money(Number(i.total) - (i.type === 'TRUCKING' ? Number(wht) || 0 : 0), i.currency)}
                </span>
              </div>
            </div>
          ))}
        </div>
        {invoices.length > 0 && (
          <p className="rounded-xl border border-dashed border-gold/40 bg-gold/5 p-3 text-sm text-gold">
            يُضاف إلى حساب العميل بعد الاعتماد: <b dir="ltr">{money(egp, 'EGP')}</b>
            {usd > 0 && (
              <>
                {' '}
                + <b dir="ltr">{money(usd, 'USD')}</b>
              </>
            )}
          </p>
        )}
        {needsPrice && <p className="text-sm text-warning">أدخل سعر CLEARANCE في كشف العميل قبل الإصدار.</p>}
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
  preselectShipmentId,
}: {
  client?: { id: number; name: string; accounts: ClientAccount[] };
  /** opened from a shipment: its invoices chosen to start with */
  preselectShipmentId?: number;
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
  // on chosen invoices (of one shipment or several): paid first, the rest on the account
  const [chosen, setChosen] = useState(false);
  const [picks, setPicks] = useState<Record<number, string>>({});
  // an edit may correct the client, the method or the bank account (reversed and posted again)
  const fixable = !!collection && editable && collection.depositStatus !== 'BOUNCED';
  const clientMoved = !!collection && clientId !== '' && clientId !== (collection.client?.id ?? collection.clientId);
  const payerId = client?.id ?? (clientId || null) ?? collection?.client?.id ?? collection?.clientId ?? null;
  const { data: openInvoices = [] } = useQuery({
    queryKey: [...financeKeys.all, 'open-invoices', payerId],
    queryFn: () => accountApi.openInvoices(payerId!),
    enabled: open && chosen && !!payerId && (!collection || editable),
  });
  // an edit keeps what it had chosen, even once paid in full
  const kept: OpenInvoice[] = (clientMoved ? [] : (collection?.targets ?? []))
    .filter((t) => !openInvoices.some((i) => i.id === t.invoiceId))
    .map((t) => ({
      id: t.invoiceId,
      type: '' as OpenInvoice['type'],
      invoiceNo: t.invoice.taxSerial ?? t.invoice.invoiceNo,
      currency: collection!.currency,
      invoiceDate: '',
      total: t.amount,
      remaining: t.amount,
      shipment: t.shipment,
    }));
  const owed = [...kept, ...openInvoices].filter((i) => i.currency === currency);
  const shipments = [...new Map(owed.map((i) => [i.shipment.id, i.shipment])).values()];
  const picked = Object.entries(picks).filter(([id]) => owed.some((i) => i.id === Number(id)));
  // an edit that moves it to other invoices (of the same client): the money is not refunded
  const before = (collection?.targets ?? []).map((t) => `${t.invoiceId}:${Number(t.amount)}`).sort().join();
  const retargeted =
    !!collection && (clientMoved || (chosen ? picked.map(([id, v]) => `${id}:${Number(v)}`).sort().join() : '') !== before);
  const pickedTotal = picked.reduce((t, [, v]) => t + (Number(v) || 0), 0);
  const toggle = (ids: number[], on: boolean) =>
    setPicks((p) => {
      const next = { ...p };
      for (const id of ids) {
        if (on) next[id] = next[id] ?? String(Number(owed.find((i) => i.id === id)?.remaining ?? 0));
        else delete next[id];
      }
      return next;
    });
  // opened from a shipment: its invoices picked, the amount what is left on them
  useEffect(() => {
    if (!open || !preselectShipmentId || !owed.length || Object.keys(picks).length) return;
    const mine = owed.filter((i) => i.shipment.id === preselectShipmentId);
    if (!mine.length) return;
    setPicks(Object.fromEntries(mine.map((i) => [i.id, String(Number(i.remaining))])));
    setAmount(String(Math.round(mine.reduce((t, i) => t + Number(i.remaining), 0) * 100) / 100));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once the invoices are in
  }, [open, preselectShipmentId, owed.length]);
  const dueOf = (c: Currency) => Math.max(Number(owner?.accounts.find((a) => a.currency === c)?.summary.balance ?? 0), 0);
  const ahead = !collection && Number(amount) > dueOf(currency) && !!owner;
  const banks = accounts.filter((a) => a.type === 'BANK' && (a.isActive || a.id === collection?.accountId) && a.currency === currency);
  const methodLabel: Record<CollectionMethod, string> = { CASH: 'كاش (للخزنة)', TRANSFER: 'تحويل بنكي', CHEQUE: 'إيداع شيك' };
  const methodMoved = !!collection && method !== collection.method;
  const bankMoved = !!collection && method !== 'CASH' && bankId !== '' && bankId !== collection.accountId;
  const corrections: Correction[] = !collection
    ? []
    : [
        ...(clientMoved ? [{ label: 'العميل', from: collection.client?.name ?? '', to: clients.find((c) => c.id === clientId)?.name ?? '' }] : []),
        ...(methodMoved ? [{ label: 'الطريقة', from: methodLabel[collection.method], to: methodLabel[method] }] : []),
        ...(bankMoved || (methodMoved && (method === 'CASH' || collection.method === 'CASH'))
          ? [{ label: 'الحساب المستلم', from: collection.account.name, to: method === 'CASH' ? 'الخزنة' : (accounts.find((a) => a.id === bankId)?.name ?? '—') }]
          : []),
      ];
  const save = useAction(
    () =>
      collection
        ? accountApi.updateCollection(collection.id, {
            version: collection.version,
            ...(clientMoved ? { clientId: Number(clientId) } : {}),
            ...(methodMoved ? { method } : {}),
            ...(method !== 'CASH' && (bankMoved || methodMoved) ? { bankAccountId: Number(bankId) } : {}),
            amount: Number(amount),
            collectionDate: date,
            reference: reference.trim() || null,
            notes: notes.trim() || null,
            ...(retargeted ? { targets: chosen ? picked.map(([id, v]) => ({ invoiceId: Number(id), amount: Number(v) })) : [] } : {}),
            ...(method === 'CHEQUE' ? { chequeNo: chequeNo.trim() || null, chequeDueDate: chequeDue || null } : {}),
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
            ...(chosen && picked.length ? { targets: picked.map(([id, v]) => ({ invoiceId: Number(id), amount: Number(v) })) } : {}),
          }),
    { success: collection ? 'تم حفظ التحصيل' : 'تم تسجيل التحصيل', invalidate: [financeKeys.all] },
  );
  useEffect(() => {
    if (!open) return;
    save.reset();
    setProblem('');
    const owing = client?.accounts.find((a) => Number(a.summary.balance) > 0);
    setClientId(collection?.client?.id ?? collection?.clientId ?? '');
    setCurrency(collection?.currency ?? owing?.currency ?? 'EGP');
    setMethod(collection?.method ?? (bankOnly ? 'TRANSFER' : 'CASH'));
    setBankId(collection && collection.method !== 'CASH' ? collection.accountId : '');
    setAmount(collection?.amount ?? owing?.summary.balance ?? '');
    setDate(collection?.collectionDate.slice(0, 10) ?? today());
    setReference(collection?.reference ?? '');
    setNotes(collection?.notes ?? '');
    setDeposited(false);
    setChequeNo(collection?.chequeNo ?? '');
    setChequeDue(collection?.chequeDueDate?.slice(0, 10) ?? '');
    setChosen(!!preselectShipmentId);
    setPicks(Object.fromEntries((collection?.targets ?? []).map((t) => [t.invoiceId, String(Number(t.amount))])));
    if (collection) setChosen(!!collection.targets?.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, collection]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!collection && !client && !clientId) return setProblem('اختر العميل');
    if (!(n > 0) || !ok(amount)) return setProblem('أدخل مبلغاً صحيحاً');
    if (method !== 'CASH' && !bankId) return setProblem('اختر الحساب البنكي المستلم');
    if (method === 'CHEQUE' && !chequeNo.trim()) return setProblem('اكتب رقم الشيك');
    if (chosen && (!collection || retargeted)) {
      if (!picked.length) return setProblem('اختر الفواتير التي يُحصَّل عليها');
      if (picked.some(([, v]) => !(Number(v) > 0) || !ok(v))) return setProblem('أدخل مبلغ كل فاتورة مختارة');
      if (pickedTotal > n + 1e-6) return setProblem('الموزَّع على الفواتير أكبر من مبلغ التحصيل');
    }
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
          <DepositButtons
            compact
            doc={{ id: collection.id, version: collection.version, text: `${collection.client?.name ?? ''} · ${money(collection.amount, collection.currency)}` }}
            status={collection.depositStatus}
            byId={collection.depositedById}
          />
        </div>
      )}
      <form id="collection-form" noValidate onSubmit={submit} className="space-y-4">
        <fieldset disabled={!editable} className="space-y-4">
          {fixable && (
            <>
              <ComboField
                label="العميل"
                options={clients.map((c) => ({ value: c.id, label: c.name }))}
                value={clientId}
                onChange={(v) => {
                  setClientId(v === '' ? '' : Number(v));
                  setPicks({});
                  setChosen(false);
                }}
              />
              <SelectField
                label="الطريقة"
                options={(['CASH', 'TRANSFER', 'CHEQUE'] as CollectionMethod[])
                  .filter((m) => m !== 'CASH' || !bankOnly || collection.method === 'CASH')
                  .map((m) => ({ value: m, label: methodLabel[m] }))}
                value={method}
                onChange={(e) => setMethod(e.target.value as CollectionMethod)}
              />
              {method !== 'CASH' && (
                <SelectField
                  label="الحساب البنكي المستلم"
                  options={banks.map((b) => ({ value: b.id, label: b.name }))}
                  value={bankId}
                  onChange={(e) => setBankId(e.target.value ? Number(e.target.value) : '')}
                />
              )}
            </>
          )}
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
          {retargeted && !clientMoved && (
            <p className="rounded-xl border border-warning/30 bg-warning/5 p-2 text-xs text-warning">
              يُرفع التحصيل من فواتيره السابقة ويُخصم من المختارة لنفس العميل، ولا يُرد المبلغ. يعود التحصيل للمراجعة.
            </p>
          )}
          {ahead && <p className="-mt-2 text-xs text-muted">الزيادة عن المستحق ({money(Number(amount) - dueOf(currency), currency)}) ستبقى دفعة مقدمة على حساب العميل</p>}
          {(!collection || (editable && collection.depositStatus !== 'BOUNCED')) && (
            <div className="space-y-2">
              <span className="block text-sm text-muted">يُحصَّل على</span>
              <div className="inline-flex gap-1 rounded-xl border border-line bg-surface-2 p-1 text-sm">
                {[
                  [false, 'الحساب (الأقدم أولاً)'],
                  [true, 'فواتير وشحنات محددة'],
                ].map(([on, label]) => (
                  <button
                    key={String(on)}
                    type="button"
                    onClick={() => setChosen(on as boolean)}
                    className={`rounded-lg px-3 py-1.5 ${chosen === on ? 'border border-gold/50 bg-gold/15 font-semibold text-gold' : 'text-muted'}`}
                  >
                    {label as string}
                  </button>
                ))}
              </div>
              {chosen &&
                (!payerId ? (
                  <p className="text-xs text-muted">اختر العميل أولاً</p>
                ) : !owed.length ? (
                  <p className="text-xs text-muted">لا توجد فواتير مستحقة بهذه العملة</p>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-line">
                    <table className="w-full text-sm">
                      <thead className="bg-surface-2 text-muted">
                        <tr>
                          <th className="w-8" />
                          <th className="px-2 py-2 text-start font-medium">الفاتورة</th>
                          <th className="px-2 py-2 text-start font-medium">المتبقي</th>
                          <th className="px-2 py-2 text-start font-medium">يُحصَّل منه</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shipments.map((sh) => {
                          const ids = owed.filter((i) => i.shipment.id === sh.id).map((i) => i.id);
                          const all = ids.every((id) => picks[id] !== undefined);
                          return [
                            <tr key={`s${sh.id}`} className="border-t border-line bg-surface-2/60">
                              <td className="px-2 py-1.5">
                                <input type="checkbox" aria-label={`الشحنة ${sh.fileNo} كلها`} checked={all} onChange={(e) => toggle(ids, e.target.checked)} className="accent-[var(--gold)]" />
                              </td>
                              <td colSpan={3} className="px-2 py-1.5 font-semibold">
                                {sh.fileNo} <span className="text-xs font-normal text-muted">· الشحنة كلها</span>
                              </td>
                            </tr>,
                            ...owed
                              .filter((i) => i.shipment.id === sh.id)
                              .map((i) => (
                                <tr key={i.id} className="border-t border-line">
                                  <td className="px-2 py-1.5">
                                    <input type="checkbox" aria-label={i.invoiceNo} checked={picks[i.id] !== undefined} onChange={(e) => toggle([i.id], e.target.checked)} className="accent-[var(--gold)]" />
                                  </td>
                                  <td className="px-2 py-1.5" dir="ltr" style={{ textAlign: 'right' }}>
                                    {i.type === 'PRICE_STATEMENT' ? 'بيان سعر' : `${i.type} ${i.invoiceNo}`}
                                  </td>
                                  <td className="px-2 py-1.5" dir="ltr">
                                    {money(i.remaining)}
                                  </td>
                                  <td className="w-32 px-2 py-1.5">
                                    {picks[i.id] !== undefined && (
                                      <input
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        dir="ltr"
                                        aria-label={`يُحصَّل من ${i.invoiceNo}`}
                                        value={picks[i.id]}
                                        onChange={(e) => setPicks((p) => ({ ...p, [i.id]: e.target.value }))}
                                        className="h-8 w-full rounded-lg border border-line bg-surface px-2 text-sm outline-none focus:border-gold"
                                      />
                                    )}
                                  </td>
                                </tr>
                              )),
                          ];
                        })}
                      </tbody>
                    </table>
                    <p className={`border-t border-line px-3 py-2 text-xs ${pickedTotal > Number(amount || 0) + 1e-6 ? 'text-danger' : 'text-muted'}`}>
                      الموزَّع <b dir="ltr">{money(pickedTotal, currency)}</b> · الباقي من المبلغ{' '}
                      <b dir="ltr">{money(Math.max(Number(amount || 0) - pickedTotal, 0), currency)}</b> يُسدِّد الأقدم على حساب العميل
                    </p>
                  </div>
                ))}
            </div>
          )}
          <EntryDate label="التاريخ" type="date" editing={!!collection} max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          {method === 'CHEQUE' && (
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
          <CorrectionNotice
            changes={corrections}
            posts={(bankMoved || methodMoved || clientMoved) && (collection?.depositStatus === 'DEPOSITED' || method === 'CASH')}
            notes={[
              ...(clientMoved
                ? [
                    `يرجع المبلغ على حساب ${collection?.client?.name ?? 'العميل القديم'} ويُخصم من حساب ${clients.find((c) => c.id === clientId)?.name ?? 'العميل الصحيح'}`,
                    'يُلغى التوزيع على فواتير العميل القديم، واختر فواتير العميل الصحيح إن لزم',
                  ]
                : []),
              ...(methodMoved && method === 'CASH' && collection?.depositStatus === 'AWAITING' ? ['يدخل المبلغ الخزنة الآن بتاريخ التحصيل'] : []),
              ...(collection?.depositStatus === 'AWAITING' && method !== 'CASH' ? ['لم يُودَع بعد: لا قيد الآن، ويُقيَّد على الحساب الصحيح عند تأكيد الإيداع'] : []),
            ]}
          />
        </fieldset>
        {problem && <p className="text-sm text-danger">{problem}</p>}
        {save.error ? <ErrorBox error={save.error} /> : null}
        {collection && <Attachments type="COLLECTION" id={collection.id} />}
        {collection && <ApprovalTrail doc={collection} history="COLLECTION" />}
      </form>
    </Drawer>
  );
}
