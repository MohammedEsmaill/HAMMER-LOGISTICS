import { EntryDate } from '../finance/EntryDate';
import { ChargesSummary } from '../finance/ChargesSummary';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ComboField } from '@/components/ui/ComboField';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { IconButton } from '@/components/ui/misc';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { useAction } from '@/lib/mutations';
import { useReceiptElsewhere } from '../finance/receipt-elsewhere';
import { financeKeys, money, today, useAccounts } from '../finance/api';
import { Attachments, PendingAttachments, uploadPending, type PendingFile } from '../finance/Attachments';
import { BankPaymentFields, bankPaymentBody, bankPaymentOf, bankPaymentProblems, EMPTY_BANK_PAYMENT, type BankPaymentValue } from '../finance/BankPaymentFields';
import { useShipmentSearch } from '../finance/custody-api';
import { accountOptions, useEditable } from '../finance/finance-helpers';
import { ApprovalTrail } from '../finance/MovementDrawers';
import { useLookup } from '../lookups/api';
import { transportApi, transportKeys, useReceiptItems, type TransportClaim, type TransportPayment } from './api';
import { ReceiptHeldCheck } from '@/features/finance/ReceiptHeld';
import { receiptLabel } from '@/features/finance/receipts-api';

const validAmount = (v: string) => /^\d+(\.\d{1,2})?$/.test(v.trim()) && Number(v) > 0;
const validOptional = (v: string) => v.trim() === '' || /^\d+(\.\d{1,2})?$/.test(v.trim());
const digits = (v: string) => v.replace(/[^\d.]/g, '');

type Line = { key: number; itemId: number | ''; quantity: string; unitPrice: string; receiptNo: string; receiptHeld?: boolean };
let lineSeq = 1;

/**
 * «فاتورة مورد النقل», as the office reads it (like the clearer's settlement): النولون (its
 * 14% apart when the supplier's tax invoice includes it), البياتات, and the receipts; the
 * invoice's total comes down with each part until nothing is left. Owed to the supplier;
 * the accountant records, the general auditor reviews, the accounts manager approves.
 */
export function ClaimDrawer({
  claim,
  shipment,
  open,
  onClose,
}: {
  claim: TransportClaim | null;
  /** a new one from the shipment's transport tab */
  shipment?: { id: number; fileNo: string; supplierId?: number; containers?: number };
  open: boolean;
  onClose: () => void;
}) {
  const { can } = useAuth();
  const editable = useEditable(claim, can('finance.custody.manage') ? 'finance.custody.manage' : 'finance.bank.record');
  const { data: suppliers = [] } = useLookup('transport-suppliers');
  const { data: receiptItems = [] } = useReceiptItems(open);
  const [search, setSearch] = useState('');
  const { data: shipments } = useShipmentSearch(search);
  const [shipmentId, setShipmentId] = useState<number | ''>('');
  const [supplierId, setSupplierId] = useState<number | ''>('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [date, setDate] = useState(today());
  const [total, setTotal] = useState('');
  const [amount, setAmount] = useState('');
  const [vatIncluded, setVatIncluded] = useState(false);
  const [taxInvoiceNo, setTaxInvoiceNo] = useState('');
  const [demurrage, setDemurrage] = useState('');
  const [demurrageCount, setDemurrageCount] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [problems, setProblems] = useState<Record<string, string>>({});

  const n = (v: string) => Number(v) || 0;
  const lineAmount = (l: Line) => Math.round(n(l.quantity) * n(l.unitPrice) * 100) / 100;
  const itemsTotal = lines.reduce((t, l) => t + lineAmount(l), 0);
  const parts = n(amount) + n(demurrage) + itemsTotal;
  const remaining = Math.round((n(total) - parts) * 100) / 100;
  const net = vatIncluded ? Math.round((n(amount) / 1.14) * 100) / 100 : n(amount);
  const options = receiptItems.filter((i) => i.isActive || lines.some((l) => l.itemId === i.id));
  const isTip = (l: Line) => receiptItems.some((i) => i.id === l.itemId && i.notBillable);

  const body = () => ({
    supplierId: supplierId ? Number(supplierId) : undefined,
    invoiceNo: invoiceNo.trim(),
    invoiceDate: date,
    amount: n(amount),
    freightVatIncluded: vatIncluded,
    taxInvoiceNo: taxInvoiceNo.trim() || null,
    demurrage: n(demurrage),
    demurrageCount: demurrageCount ? Number(demurrageCount) : null,
    items: lines.map((l) => ({ itemId: Number(l.itemId), quantity: Number(l.quantity), unitPrice: n(l.unitPrice), receiptNo: l.receiptNo.trim() || undefined, receiptHeld: isTip(l) ? undefined : (l.receiptHeld ?? true) })),
    total: n(total),
  });
  const elsewhere = useReceiptElsewhere();
  const save = useAction(
    () => elsewhere.guard((confirmReceiptElsewhere) =>
      claim
        ? transportApi.updateClaim(claim.id, { version: claim.version, ...body(), notes: notes.trim() || null, confirmReceiptElsewhere })
        : transportApi.createClaim({ shipmentId: Number(shipmentId), ...body(), notes: notes.trim() || undefined, confirmReceiptElsewhere })),
    { success: claim ? 'تم حفظ فاتورة المورد' : 'تم تسجيل فاتورة المورد', invalidate: [financeKeys.all, transportKeys.all, ['shipment-accounts']] },
  );

  useEffect(() => {
    if (!open) return;
    save.reset();
    setProblems({});
    setSearch('');
    setFiles([]);
    setShipmentId(claim?.shipment?.id ?? shipment?.id ?? '');
    setSupplierId(claim?.supplier.id ?? shipment?.supplierId ?? '');
    setInvoiceNo(claim?.invoiceNo ?? '');
    setDate(claim?.invoiceDate.slice(0, 10) ?? today());
    setAmount(claim && Number(claim.amount) ? claim.amount : '');
    setVatIncluded(claim?.freightVatIncluded ?? false);
    setTaxInvoiceNo(claim?.taxInvoiceNo ?? '');
    setDemurrage(claim && Number(claim.demurrage) ? claim.demurrage : '');
    setDemurrageCount(claim?.demurrageCount ? String(claim.demurrageCount) : '');
    setLines(
      (claim?.items ?? []).map((i) => ({ key: lineSeq++, itemId: i.item.id, quantity: String(i.quantity), unitPrice: i.unitPrice, receiptNo: i.receiptNo ?? '', receiptHeld: i.receiptHeld ?? true })),
    );
    setTotal(claim ? String(Number(claim.amount) + Number(claim.demurrage) + Number(claim.itemsTotal)) : '');
    setNotes(claim?.notes ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, claim]);

  const setLine = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    if (!claim && !shipmentId) p.shipment = 'اختر الشحنة';
    if (!supplierId) p.supplier = 'اختر مورد النقل';
    if (!invoiceNo.trim()) p.invoiceNo = 'أدخل رقم فاتورة المورد';
    if (!validAmount(total)) p.total = 'أدخل إجمالي فاتورة المورد';
    if (!validOptional(amount)) p.amount = 'أدخل مبلغاً صحيحاً';
    if (!validOptional(demurrage)) p.demurrage = 'أدخل مبلغاً صحيحاً';
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    for (const [i, l] of lines.entries())
      if (!l.itemId || !(Number(l.quantity) >= 1) || !validOptional(l.unitPrice) || !l.unitPrice) p.lines = `الإيصال ${i + 1}: اختر البند وأدخل الكمية والسعر`;
    if (!p.total && Math.abs(remaining) > 0.004) p.remaining = `المتبقي من إجمالي الفاتورة ${money(remaining, 'EGP')}: يجب أن يساوي صفراً`;
    if (files.some((f) => f.name.trim().length < 2)) p.files = 'أدخل اسماً لكل مرفق';
    setProblems(p);
    if (Object.keys(p).length) return;
    save
      .mutateAsync(undefined)
      .then(async (saved) => {
        if (!claim && files.length) await uploadPending('TRANSPORT_CLAIM', saved.id, files);
        onClose();
      })
      .catch(() => undefined);
  };

  const fileNo = claim?.shipment?.fileNo ?? shipment?.fileNo;
  const step = (no: number, title: string, badge: string) => (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <span className="grid size-6 place-items-center rounded-full border border-gold text-xs font-bold text-gold">{no}</span>
      <b>{title}</b>
      <span className="rounded-full border border-line px-2 py-0.5 text-xs text-muted">{badge}</span>
    </div>
  );
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-3xl"
      title={claim ? `فاتورة مورد النقل ${claim.invoiceNo}` : 'فاتورة مورد النقل'}
      subtitle={fileNo ? `ملف ${fileNo}` : undefined}
      footer={
        editable && (
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm text-muted">
              مستحق للمورد: <b className="text-ink" dir="ltr">{money(parts, 'EGP')}</b>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={onClose}>
                إلغاء
              </Button>
              <Button form="claim-form" type="submit" loading={save.isPending}>
                {claim ? 'حفظ التعديل' : 'تسجيل'}
              </Button>
            </div>
          </div>
        )
      }
    >
      <form id="claim-form" noValidate onSubmit={submit} className="space-y-4">
        <fieldset disabled={!editable} className="space-y-4">
          {!claim && !shipment && (
            <ComboField
              label="الشحنة"
              placeholder="رقم الشهادة أو البوليصة أو الملف أو العميل"
              options={(shipments?.items ?? []).map((s) => ({ value: s.id, label: `${s.fileNo} · ${s.client.name} · ${s.commodity}` }))}
              value={shipmentId}
              onChange={(v) => setShipmentId(v === '' ? '' : Number(v))}
              onQueryChange={setSearch}
              error={problems.shipment}
            />
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <SelectField
              label="مورد النقل"
              options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
              value={supplierId}
              error={problems.supplier}
              onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : '')}
            />
            <TextField label="رقم فاتورة المورد" dir="ltr" value={invoiceNo} error={problems.invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} />
            <TextField label="تاريخ الفاتورة" type="date" max={today()} value={date} error={problems.date} onChange={(e) => setDate(e.target.value)} />
          </div>

          <div className="grid items-end gap-3 rounded-xl border border-line p-3 sm:grid-cols-[2fr_1fr]">
            <TextField label="إجمالي فاتورة المورد" dir="ltr" inputMode="decimal" value={total} error={problems.total} onChange={(e) => setTotal(digits(e.target.value))} />
            <div>
              <div className="text-xs text-muted">المتبقي</div>
              <b dir="ltr" className={`text-xl ${total.trim() === '' ? 'text-muted' : Math.abs(remaining) <= 0.004 ? 'text-success' : 'text-danger'}`}>
                {money(remaining, 'EGP')}
              </b>
            </div>
          </div>

          <section className="rounded-xl border border-gold/40 bg-gold/5 p-3">
            {step(1, 'النولون', 'فاتورة TRUCKING')}
            <div className="grid items-end gap-3 sm:grid-cols-3">
              <TextField label="النولون" dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(digits(e.target.value))} />
              <TextField label="رقم الفاتورة الضريبية" dir="ltr" value={taxInvoiceNo} onChange={(e) => setTaxInvoiceNo(e.target.value)} />
              <label className="flex h-12 items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 text-sm">
                <input type="checkbox" className="size-4 accent-[var(--gold)]" checked={vatIncluded} onChange={(e) => setVatIncluded(e.target.checked)} />
                شامل ضريبة 14%
              </label>
            </div>
            {vatIncluded && n(amount) > 0 && (
              <p className="mt-2 text-xs text-muted">
                غير شامل الضريبة <b dir="ltr">{money(net, 'EGP')}</b> + ضريبة <b dir="ltr">{money(n(amount) - net, 'EGP')}</b>
              </p>
            )}
          </section>

          <section className="rounded-xl border border-line p-3">
            {step(2, 'البياتات', 'فاتورة STATEMENT · بدون ضريبة · بدون رقم إيصال')}
            <div className="grid gap-3 sm:grid-cols-3">
              <TextField label="عدد البياتات" dir="ltr" inputMode="numeric" value={demurrageCount} onChange={(e) => setDemurrageCount(e.target.value.replace(/\D/g, ''))} />
              <TextField label="المبلغ" dir="ltr" inputMode="decimal" value={demurrage} error={problems.demurrage} onChange={(e) => setDemurrage(digits(e.target.value))} />
            </div>
          </section>

          <section className="space-y-2 rounded-xl border border-line p-3">
            {step(3, 'بنود التصفية', 'فاتورة STATEMENT · بسعر البند')}
            {lines.map((l) => (
              <div key={l.key} className="grid items-end gap-2 sm:grid-cols-[1.4fr_0.6fr_0.9fr_0.9fr_auto]">
                <SelectField
                  label={isTip(l) ? 'البند · لا يُحمَّل على العميل' : 'البند'}
                  options={options.map((i) => ({ value: i.id, label: i.name }))}
                  value={l.itemId}
                  onChange={(e) => {
                    const id = e.target.value ? Number(e.target.value) : '';
                    // an item with a fixed price (the container weight): its price, × the containers
                    const fixed = receiptItems.find((i) => i.id === id && i.price);
                    setLine(l.key, {
                      itemId: id,
                      ...(fixed && !l.unitPrice ? { unitPrice: String(Number(fixed.price)), ...(fixed.perContainer && shipment?.containers ? { quantity: String(shipment.containers) } : {}) } : {}),
                    });
                  }}
                />
                <TextField label="الكمية" dir="ltr" inputMode="numeric" value={l.quantity} onChange={(e) => setLine(l.key, { quantity: e.target.value.replace(/\D/g, '') })} />
                <TextField label="السعر" dir="ltr" inputMode="decimal" value={l.unitPrice} onChange={(e) => setLine(l.key, { unitPrice: digits(e.target.value) })} />
                <div>
                  <TextField label={isTip(l) ? 'رقم الإيصال' : receiptLabel(l.receiptHeld ?? true)} dir="ltr" value={l.receiptNo} placeholder={isTip(l) ? 'بدون رقم' : ''} onChange={(e) => setLine(l.key, { receiptNo: e.target.value })} />
                  {!isTip(l) && <ReceiptHeldCheck compact held={l.receiptHeld ?? true} onChange={(held) => setLine(l.key, { receiptHeld: held })} />}
                </div>
                <IconButton label="حذف الإيصال" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
            ))}
            <button
              type="button"
              className="flex items-center gap-1 text-sm text-gold hover:underline"
              onClick={() => setLines((ls) => [...ls, { key: lineSeq++, itemId: '', quantity: '1', unitPrice: '', receiptNo: '' }])}
            >
              <Plus className="size-4" /> إيصال
            </button>
            {lines.length > 0 && (
              <p className="text-xs text-muted">
                إجمالي البنود <b dir="ltr">{money(itemsTotal, 'EGP')}</b>
              </p>
            )}
            {problems.lines && <p className="text-sm text-danger">{problems.lines}</p>}
          </section>

          <TextField label="ملاحظات" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
        </fieldset>
        {problems.remaining && <p className="text-sm text-danger">{problems.remaining}</p>}
        {save.error ? <ErrorBox error={save.error} /> : null}
        {claim ? <Attachments type="TRANSPORT_CLAIM" id={claim.id} editable={editable} /> : <PendingAttachments value={files} onChange={setFiles} />}
        {problems.files && <p className="text-sm text-danger">{problems.files}</p>}
        {claim && <ApprovalTrail doc={claim} history="TRANSPORT_CLAIM" />}
      </form>
      {elsewhere.dialog}
    </Drawer>
  );
}

/** «صرف لمورد النقل»: out of a cash box or a bank, against what the supplier is owed. */
export function TransportPaymentDrawer({
  payment,
  supplier,
  open,
  onClose,
}: {
  payment: TransportPayment | null;
  /** a new one from the supplier's statement */
  supplier?: { id: number; balance?: string };
  open: boolean;
  onClose: () => void;
}) {
  const { can } = useAuth();
  const editable = useEditable(payment, can('finance.custody.manage') ? 'finance.custody.manage' : 'finance.bank.record');
  const { data: accounts = [] } = useAccounts();
  const { data: suppliers = [] } = useLookup('transport-suppliers');
  // cash is the treasury manager's; banks the accountant's too
  const payable = accounts.filter(
    (a) => a.currency === 'EGP' && a.ownership === 'COMPANY' && (a.type === 'BANK' || (a.type === 'CASH' && can('finance.custody.manage'))),
  );
  const [supplierId, setSupplierId] = useState<number | ''>('');
  const [accountId, setAccountId] = useState<number | ''>('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [bank, setBank] = useState<BankPaymentValue>(EMPTY_BANK_PAYMENT);
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const account = accounts.find((a) => a.id === (payment?.account.id ?? accountId));
  const byBank = account?.type === 'BANK';

  const save = useAction(
    () =>
      payment
        ? transportApi.updatePayment(payment.id, {
            version: payment.version,
            amount: Number(amount),
            paymentDate: date,
            ...(byBank ? { ...bankPaymentBody(bank), reference: bank.reference.trim() } : {}),
            notes: notes.trim() || null,
          })
        : transportApi.createPayment({
            supplierId: Number(supplierId),
            accountId: Number(accountId),
            amount: Number(amount),
            paymentDate: date,
            ...(byBank ? { ...bankPaymentBody(bank), reference: bank.reference.trim() } : {}),
            notes: notes.trim() || undefined,
          }),
    { success: payment ? 'تم حفظ الصرف' : 'تم تسجيل الصرف لمورد النقل', invalidate: [financeKeys.all, transportKeys.all] },
  );

  useEffect(() => {
    if (!open) return;
    save.reset();
    setProblems({});
    setFiles([]);
    setSupplierId(payment?.supplier.id ?? supplier?.id ?? '');
    setAccountId(payment?.account.id ?? '');
    setAmount(payment?.amount ?? (supplier?.balance && Number(supplier.balance) > 0 ? supplier.balance : ''));
    setDate(payment?.paymentDate.slice(0, 10) ?? today());
    setNotes(payment?.notes ?? '');
    setBank(payment ? bankPaymentOf(payment, payment.reference) : EMPTY_BANK_PAYMENT);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, payment]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    if (!supplierId) p.supplier = 'اختر مورد النقل';
    if (!payment && !accountId) p.account = 'اختر الخزنة أو البنك';
    if (!validAmount(amount)) p.amount = 'أدخل مبلغاً صحيحاً';
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    if (!payment && account?.type === 'CASH' && Number(amount) > Number(account.balance)) p.amount = `رصيد ${account.name} ${money(account.balance)} فقط`;
    if (byBank) Object.assign(p, bankPaymentProblems(bank));
    if (files.some((f) => f.name.trim().length < 2)) p.files = 'أدخل اسم كل مرفق';
    setProblems(p);
    if (Object.keys(p).length) return;
    save
      .mutateAsync(undefined)
      .then(async (saved) => {
        if (!payment && files.length) await uploadPending('TRANSPORT', saved.id, files);
        onClose();
      })
      .catch(() => undefined);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={payment ? `صرف لمورد النقل TP-${payment.id}` : 'صرف لمورد النقل'}
      subtitle={payment ? payment.supplier.name : undefined}
      footer={
        editable && (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button form="transport-payment-form" type="submit" loading={save.isPending}>
              {payment ? 'حفظ التعديل' : 'تسجيل'}
            </Button>
          </div>
        )
      }
    >
      <form id="transport-payment-form" noValidate onSubmit={submit} className="space-y-4">
        {payment && <ChargesSummary amount={payment.amount} charges={payment.bankCharges} />}
        <fieldset disabled={!editable} className="space-y-4">
          <SelectField
            label="مورد النقل"
            disabled={!!payment}
            options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
            value={supplierId}
            error={problems.supplier}
            onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : '')}
          />
          <SelectField
            label="من"
            disabled={!!payment}
            options={accountOptions(payment && account ? [account] : payable, payment?.account.id)}
            value={payment?.account.id ?? accountId}
            error={problems.account}
            onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : '')}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="المبلغ" dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(digits(e.target.value))} />
            <EntryDate label="التاريخ" type="date" editing={!!payment} max={today()} value={date} error={problems.date} onChange={(e) => setDate(e.target.value)} />
          </div>
          {byBank && <BankPaymentFields value={bank} onChange={setBank} errors={problems} />}
          <TextField label="ملاحظات" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
        </fieldset>
        {save.error ? <ErrorBox error={save.error} /> : null}
        {payment ? <Attachments type="TRANSPORT" id={payment.id} editable={editable} /> : <PendingAttachments value={files} onChange={setFiles} />}
        {problems.files && <p className="text-sm text-danger">{problems.files}</p>}
        {payment && <ApprovalTrail doc={payment} history="TRANSPORT" />}
      </form>
    </Drawer>
  );
}

/** «رصيد سابق»: owed to the supplier from before the system (+), or paid to it in advance (−). */
export function OpeningDrawer({
  supplier,
  open,
  onClose,
}: {
  supplier: { id: number; name: string; openingBalance: string; openingDate: string | null };
  open: boolean;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [problem, setProblem] = useState('');
  const save = useAction(
    () => transportApi.setOpening(supplier.id, { openingBalance: Number(amount || 0), openingDate: Number(amount) ? date : undefined }),
    { success: 'تم تسجيل الرصيد السابق', invalidate: [transportKeys.all] },
  );
  useEffect(() => {
    if (!open) return;
    save.reset();
    setProblem('');
    setAmount(Number(supplier.openingBalance) ? supplier.openingBalance : '');
    setDate(supplier.openingDate?.slice(0, 10) ?? today());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open]);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^-?\d+(\.\d{1,2})?$/.test(amount.trim() || '0')) return setProblem('أدخل مبلغاً صحيحاً');
    if (!date || date > today()) return setProblem('التاريخ مطلوب، ولا يجوز أن يكون في المستقبل');
    setProblem('');
    save.mutateAsync(undefined).then(onClose, () => undefined);
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="رصيد سابق"
      subtitle={supplier.name}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="opening-form" type="submit" loading={save.isPending}>
            حفظ
          </Button>
        </div>
      }
    >
      <form id="opening-form" noValidate onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="المبلغ (بالسالب إذا كان مدفوعاً مقدماً)" dir="ltr" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.-]/g, ''))} />
          <TextField label="الرصيد في يوم" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        {problem && <p className="text-sm text-danger">{problem}</p>}
        {save.error ? <ErrorBox error={save.error} /> : null}
      </form>
    </Drawer>
  );
}
