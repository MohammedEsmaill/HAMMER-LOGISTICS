import { EntryDate } from './EntryDate';
import { CorrectionNotice } from './CorrectionNotice';
import { PartyBoxPicker } from './PartyBoxes';
import { CardElsewhereNote, groupedCardOptions } from './card-kinds';
import { usePartyBoxes } from './parties-api';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { ComboField } from '@/components/ui/ComboField';
import { Drawer } from '@/components/ui/Drawer';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/auth/auth-context';
import { api } from '@/lib/api-client';
import { ApiError } from '@/lib/api-error';
import { toastError, useAction } from '@/lib/mutations';
import { BANK_METHODS, CURRENCIES, financeApi, financeKeys, money, today, useAccounts, type BankPaymentMethod, type MoneyAccount, type OtherMovement } from './api';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { useEditable } from './finance-helpers';
import { ApprovalTrail } from './MovementDrawers';
import { beneficiariesApi, custodyApi, DUTY_LABEL, purposeOptions, useBeneficiaries, usePickedShipment, useShipmentSearch, useTransferPurposes, type Custody } from './custody-api';
import { useClearerCustodyConfirm } from './ClearerCustodyConfirm';
import { officeApi, useExpenseTypes } from './office-api';
import { partiesApi, usePartyOptions, PARTY_KINDS } from './parties-api';
import { ReceiptHeldCheck } from './ReceiptHeld';
import { receiptLabel } from './receipts-api';

/**
 * The accountant's four forms (bank only): a transfer to a shipping line, a clearer's
 * custody, a general expense from the fixed list, and an internal transfer with a
 * sister company or an owner.
 */

export type AccountantForm = 'SHIP' | 'CLEARER' | 'EXPENSE' | 'INTERNAL' | 'INTEREST';

const validAmount = (v: string) => /^\d+(\.\d{1,2})?$/.test(v.trim()) && Number(v) > 0;
const REF = /^[A-Za-z0-9/-]{1,40}$/;

const bankOptions = (banks: MoneyAccount[]) => banks.map((a) => ({ value: a.id, label: `${a.name} · ${money(a.balance, a.currency)}` }));

function Segment<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-1 rounded-xl bg-surface-2 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }} role="radiogroup">
      {options.map(([k, label]) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={value === k}
          onClick={() => onChange(k)}
          className={`focus-ring rounded-lg px-3 py-2 text-sm font-semibold ${value === k ? 'gold-fill' : 'text-muted hover:text-ink'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-sm font-medium text-muted">{label}</div>
      {children}
    </div>
  );
}

function Shell({ open, title, onClose, saving, submitLabel, children, formId, readOnly = false }: { open: boolean; title: string; onClose: () => void; saving: boolean; submitLabel: string; children: ReactNode; formId: string; readOnly?: boolean }) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-xl"
      title={title}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          {!readOnly && (
            <Button form={formId} type="submit" loading={saving}>
              {submitLabel}
            </Button>
          )}
        </div>
      }
    >
      {children}
    </Drawer>
  );
}

/** The bank side of a payment: the account, transfer or cheque, its reference, the charges. */
function BankFields({
  banks,
  accountId,
  setAccountId,
  method,
  setMethod,
  reference,
  setReference,
  charges,
  setCharges,
  problems,
  accountLabel = 'حُوِّل من',
  withCharges = true,
  transferOnly = false,
  noReference = false,
  chargesLabel = 'عمولة البنك',
  onClient,
  setOnClient,
}: {
  banks: MoneyAccount[];
  accountId: number | '';
  setAccountId: (v: number | '') => void;
  method: BankPaymentMethod;
  setMethod: (m: BankPaymentMethod) => void;
  reference: string;
  setReference: (v: string) => void;
  charges?: string;
  setCharges?: (v: string) => void;
  problems: Record<string, string>;
  accountLabel?: string;
  withCharges?: boolean;
  /** paid by bank transfer only (a shipping line takes no cheques) */
  transferOnly?: boolean;
  /** known by another number (a shipping line's receipt): no reference asked */
  noReference?: boolean;
  chargesLabel?: string;
  /** a shipping-line transfer: the charges billed to the client with the receipt, or the company's */
  onClient?: boolean;
  setOnClient?: (v: boolean) => void;
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          label={accountLabel}
          placeholder="اختر الحساب البنكي"
          options={bankOptions(banks)}
          value={accountId}
          error={problems.account}
          onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : '')}
        />
        <Field label="طريقة الدفع">
          {transferOnly ? (
            <div className="flex h-12 items-center rounded-xl border border-line bg-surface-2 px-3 text-sm">{BANK_METHODS.TRANSFER}</div>
          ) : (
          <Segment
            value={method}
            options={Object.entries(BANK_METHODS).map(([k, v]) => [k as BankPaymentMethod, v])}
            onChange={(m) => {
              setMethod(m);
              // a cheque has no bank charges; a transfer no number
              if (m === 'CHEQUE') setCharges?.('');
              else setReference('');
            }}
          />
          )}
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {!noReference && method === 'CHEQUE' && <TextField label="رقم الشيك (اختياري)" dir="ltr" value={reference} error={problems.reference} onChange={(e) => setReference(e.target.value)} />}
        {withCharges && setCharges && method !== 'CHEQUE' && (
          <TextField label={chargesLabel} dir="ltr" inputMode="decimal" value={charges} error={problems.charges} onChange={(e) => setCharges(e.target.value.replace(/[^\d.]/g, ''))} />
        )}
        {setOnClient && withCharges && method !== 'CHEQUE' && (
          <label className="flex cursor-pointer items-start gap-2 self-end rounded-xl border border-line bg-surface-2 p-3 text-sm">
            <input type="checkbox" checked={!!onClient} onChange={(e) => setOnClient(e.target.checked)} className="mt-0.5 size-4 accent-[var(--gold)]" />
            <span>
              <b>العمولة على العميل</b>
              <span className="block text-xs text-muted">{onClient ? 'تُضاف على نفس رقم الإيصال في كشف العميل' : 'تُحسب على الشركة في «المصاريف البنكية»'}</span>
            </span>
          </label>
        )}
      </div>
    </>
  );
}

function bankProblems(p: Record<string, string>, account: MoneyAccount | undefined, reference: string, amount: string, charges = '') {
  if (!account) p.account = 'اختر الحساب البنكي';
  if (reference.trim() && !REF.test(reference.trim())) p.reference = 'رقم الشيك حروف وأرقام فقط';
  if (charges && !/^\d+(\.\d{1,2})?$/.test(charges)) p.charges = 'مبلغ غير صحيح';
  if (!validAmount(amount)) p.amount = 'أدخل مبلغاً صحيحاً';
  else if (account && Number(amount) + Number(charges || 0) > Number(account.balance)) p.amount = `رصيد ${account.name} ${money(account.balance)} فقط`;
}

const egpBox = (accounts: MoneyAccount[]) => accounts.find((a) => a.type === 'CASH' && a.currency === 'EGP' && a.isActive);

function cashProblems(p: Record<string, string>, box: MoneyAccount | undefined, amount: string) {
  if (!box) p.amount = 'خزنة الجنيه غير موجودة';
  else if (!validAmount(amount)) p.amount = 'أدخل مبلغاً صحيحاً';
  else if (Number(amount) > Number(box.balance)) p.amount = `رصيد ${box.name} ${money(box.balance)} فقط`;
}

/** Cash from the cash box, or by bank. */
function PaySegment({ byBank, onChange }: { byBank: boolean; onChange: (v: boolean) => void }) {
  return (
    <Field label="طريقة الصرف">
      <Segment
        value={byBank ? 'BANK' : 'CASH'}
        options={[
          ['CASH', 'نقدي'],
          ['BANK', 'تحويل بنكي'],
        ]}
        onChange={(v) => onChange(v === 'BANK')}
      />
    </Field>
  );
}

function CashFields({ box, amount, setAmount, date, setDate, notes, setNotes, problems }: { box: MoneyAccount | undefined; amount: string; setAmount: (v: string) => void; date: string; setDate: (v: string) => void; notes: string; setNotes: (v: string) => void; problems: Record<string, string> }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="المبلغ" dir="ltr" inputMode="decimal" value={amount} error={problems.amount} hint={box ? `${box.name} · ${money(box.balance, box.currency)}` : undefined} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
        <EntryDate label="التاريخ" type="date" value={date} max={today()} error={problems.date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <TextField label="ملاحظات" value={notes} onChange={(e) => setNotes(e.target.value)} />
    </>
  );
}

/** A list kept by name only (the shipping agencies, their representatives), searched, added on the spot. */
function NameOnlyPicker({
  open,
  kind,
  label,
  placeholder,
  nameLabel,
  addLabel,
  value,
  onChange,
  error,
}: {
  open: boolean;
  kind: 'SHIPPING_AGENCY' | 'AGENCY_REP';
  label: string;
  placeholder: string;
  nameLabel: string;
  addLabel: string;
  value: number | '';
  onChange: (v: number | '') => void;
  error?: string;
}) {
  const queryClient = useQueryClient();
  const { data: rows = [] } = useBeneficiaries({ kind }, open);
  // the agencies' representative: his visa (the transfer goes to it, he pays the line with it)
  const rep = kind === 'AGENCY_REP';
  const [adding, setAdding] = useState<'new' | 'card' | false>(false);
  const [name, setName] = useState('');
  const [bank, setBank] = useState('');
  const [card, setCard] = useState('');
  const [problem, setProblem] = useState('');
  const picked = rows.find((b) => b.id === value);
  useEffect(() => {
    if (!open) return;
    setAdding(false);
    setName('');
    setBank('');
    setCard('');
    setProblem('');
  }, [open]);
  const reset = () => {
    setAdding(false);
    setName('');
    setBank('');
    setCard('');
    setProblem('');
  };
  const add = async () => {
    if (adding === 'new' && name.trim().length < 2) return setProblem(`أدخل ${nameLabel}`);
    const withCard = rep && (bank.trim() || card.trim());
    if (withCard || adding === 'card') {
      if (bank.trim().length < 2) return setProblem('أدخل اسم البنك');
      if (!/^[A-Za-z0-9 -]{4,34}$/.test(card.trim())) return setProblem('رقم الكارت: من 4 إلى 34 رقماً');
    }
    try {
      const visa = withCard || adding === 'card' ? { bankName: bank.trim(), accountNumber: card.trim(), debitCard: true } : {};
      if (adding === 'card' && picked) {
        await beneficiariesApi.update(picked.id, visa);
      } else {
        const created = await beneficiariesApi.create({ kind, name: name.trim(), ...visa });
        onChange(created.id);
      }
      await queryClient.invalidateQueries({ queryKey: ['finance', 'beneficiaries'] });
      reset();
    } catch (e) {
      toastError(e);
    }
  };
  return (
    <div className="space-y-2">
      <ComboField
        label={label}
        placeholder={placeholder}
        options={rows.map((b) => ({
          value: b.id,
          label: b.bankName ? `${b.name} · ${rep && b.debitCard ? '💳 ' : ''}${b.bankName} ${b.accountNumber ?? ''}` : b.name,
        }))}
        value={value}
        onChange={(v) => onChange(v === '' ? '' : Number(v))}
        error={error}
      />
      {adding ? (
        <div className="space-y-2 rounded-xl border border-dashed border-gold/40 p-3">
          {adding === 'new' && <TextField label={nameLabel} value={name} onChange={(e) => setName(e.target.value)} />}
          {rep && (
            <div className="grid gap-2 sm:grid-cols-2">
              <TextField label={adding === 'card' ? 'بنك الفيزا' : 'بنك الفيزا (اختياري)'} value={bank} onChange={(e) => setBank(e.target.value)} />
              <TextField label={adding === 'card' ? 'رقم الكارت' : 'رقم الكارت (اختياري)'} dir="ltr" value={card} onChange={(e) => setCard(e.target.value)} />
            </div>
          )}
          {problem && <p className="text-xs text-danger">{problem}</p>}
          <div className="flex gap-2">
            <Button type="button" onClick={add}>
              {adding === 'card' ? 'حفظ الفيزا' : 'إضافة'}
            </Button>
            <Button type="button" variant="ghost" onClick={reset}>
              رجوع
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-4">
          <button type="button" className="flex items-center gap-1 text-sm text-gold hover:underline" onClick={() => setAdding('new')}>
            <Plus className="size-4" /> {addLabel}
          </button>
          {rep && picked && !picked.debitCard && (
            <button type="button" className="flex items-center gap-1 text-sm text-gold hover:underline" onClick={() => setAdding('card')}>
              💳 أضف فيزا {picked.name}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** 1 · A transfer to a shipping line: a bank transfer on the agency's receipt, by bank or the representative's visa. */
export function ShippingLineDrawer({ open, onClose, custody }: { open: boolean; onClose: () => void; custody?: Custody | null }) {
  const { data: accounts = [] } = useAccounts();
  const editing = !!custody;
  // an edit may correct the bank it was paid from (same currency); its own balance counts what it paid
  const banks = accounts
    .filter(
      (a) =>
        a.type === 'BANK' &&
        a.ownership === 'COMPANY' &&
        (editing ? a.id === custody.sourceAccount.id || (a.isActive && a.currency === custody.currency) : a.isActive),
    )
    .map((a) => (editing && a.id === custody.sourceAccount.id ? { ...a, balance: String(Number(a.balance) + Number(custody.amount) + Number(custody.bankCharges ?? 0)) } : a));
  const [search, setSearch] = useState('');
  const { data: shipments } = useShipmentSearch(search);
  const [shipmentId, setShipmentId] = useState<number | ''>('');
  const [beneficiaryId, setBeneficiaryId] = useState<number | ''>('');
  const [purpose, setPurpose] = useState('');
  const { data: purposes } = useTransferPurposes();
  // a long list is picked from a menu, a short one from buttons
  const lineOptions = purposeOptions(purposes, 'forShippingLine', custody?.purposeId ?? undefined);
  const [accountId, setAccountId] = useState<number | ''>('');
  const [method, setMethod] = useState<BankPaymentMethod>('TRANSFER');
  const [reference, setReference] = useState('');
  const [receiptNo, setReceiptNo] = useState('');
  const [receiptHeld, setReceiptHeld] = useState(true);
  const [amount, setAmount] = useState('');
  const [charges, setCharges] = useState('');
  const [onClient, setOnClient] = useState(true);
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  // paid by bank to the agency, or through the agencies' representative's visa
  const [viaRep, setViaRep] = useState(false);
  const [repId, setRepId] = useState<number | ''>('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  // the shipment is billed already: the transfer goes on a supplementary STATEMENT, confirmed
  const [billed, setBilled] = useState<string | null>(null);
  const [confirmBilled, setConfirmBilled] = useState(false);
  const account = banks.find((a) => a.id === accountId);

  useEffect(() => {
    if (!open) return;
    setShipmentId(custody?.shipment.id ?? '');
    setBeneficiaryId(custody?.beneficiary?.id ?? '');
    setPurpose(custody?.purposeId ? String(custody.purposeId) : '');
    setAccountId(custody?.sourceAccount.id ?? '');
    setMethod('TRANSFER');
    setReference('');
    setReceiptNo(custody?.items?.[0]?.receiptNo ?? '');
    setReceiptHeld(custody?.items?.[0]?.receiptHeld ?? true);
    setAmount(custody ? String(Number(custody.amount)) : '');
    setCharges(custody && Number(custody.bankCharges ?? 0) > 0 ? String(Number(custody.bankCharges)) : '');
    setOnClient(custody?.chargesOnClient ?? true);
    setDate(custody?.issueDate.slice(0, 10) ?? today());
    setNotes(custody?.notes ?? '');
    setViaRep(!!custody?.rep);
    setRepId(custody?.rep?.id ?? '');
    setProblems({});
    setBilled(null);
    setConfirmBilled(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open]);

  const save = useAction(
    () =>
      custody
        ? custodyApi.updateIssue(custody.id, {
            version: custody.version,
            shipmentId: Number(shipmentId),
            ...(accountId !== custody.sourceAccount.id ? { bankAccountId: Number(accountId), paymentMethod: 'TRANSFER' as const } : {}),
            beneficiaryId: Number(beneficiaryId),
            repId: viaRep ? Number(repId) : null,
            purposeId: Number(purpose),
            receiptNo: receiptNo.trim() || undefined,
            receiptHeld,
            bankCharges: Number(charges || 0),
            chargesOnClient: onClient,
            amount: Number(amount),
            ...(date !== custody.issueDate.slice(0, 10) ? { issueDate: date } : {}),
            notes: notes.trim() || null,
          })
        : custodyApi.issue({
        shipmentId: Number(shipmentId),
        holderType: 'BANK_TRANSFER',
        confirmBilled: confirmBilled || undefined,
        purposeId: Number(purpose),
        bankAccountId: Number(accountId),
        beneficiaryId: Number(beneficiaryId),
        paymentMethod: 'TRANSFER',
        repId: viaRep ? Number(repId) : undefined,
        receiptNo: receiptNo.trim() || undefined,
        receiptHeld,
        bankCharges: Number(charges || 0),
        chargesOnClient: onClient,
        amount: Number(amount),
        issueDate: date,
        notes: notes.trim() || undefined,
      }),
    { success: editing ? 'تم حفظ التعديل' : 'تم تسجيل التحويل', invalidate: [financeKeys.all] },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    if (!shipmentId) p.shipment = 'اختر الشحنة';
    if (!beneficiaryId) p.beneficiary = 'اختر التوكيل';
    if (viaRep && !repId) p.rep = 'اختر المندوب';
    if (!purpose) p.purpose = 'اختر الغرض';
    bankProblems(p, account, 'NONE', amount, charges);
    if ((receiptHeld || receiptNo.trim()) && !/^[0-9]+(-[0-9]+)*$/.test(receiptNo.trim())) p.receiptNo = 'رقم الإيصال أرقام وشرطة فقط (مثل 861-26)';
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    if (billed && !confirmBilled) p.billed = 'أكّد إصدار الفاتورة الاستكمالية للمتابعة';
    // its supplementary invoice goes out at once: the original receipt must be in hand
    if (billed && !receiptHeld) p.receiptNo = 'صدرت فواتير هذه الشحنة: لا يُسجَّل عليها تحويل إلا والإيصال الأصلي معك';
    setProblems(p);
    if (Object.keys(p).length === 0)
      save.mutateAsync(undefined).then(onClose, (err) => {
        if (err instanceof ApiError && err.status === 409) setBilled(err.message);
        else toastError(err);
      });
  };

  return (
    <Shell open={open} onClose={onClose} title={editing ? `تعديل التحويل ${custody.custodyNo}` : 'تحويل لخط ملاحي'} saving={save.isPending} submitLabel={editing ? 'احفظ التعديل' : 'سجّل التحويل'} formId="ship-form">
      <form id="ship-form" noValidate onSubmit={submit} className="space-y-4">
        <ComboField
          label="الشحنة"
          placeholder="رقم الملف أو البوليصة أو العميل"
          options={[
            ...(custody && !shipments?.items.some((s) => s.id === custody.shipment.id)
              ? [{ value: custody.shipment.id, label: `${custody.shipment.fileNo} · ${custody.shipment.client.name}` }]
              : []),
            ...(shipments?.items ?? []).map((s) => ({ value: s.id, label: `${s.fileNo} · ${s.client.name}` })),
          ]}
          value={shipmentId}
          onChange={(v) => {
            setShipmentId(v === '' ? '' : Number(v));
            setBilled(null);
            setConfirmBilled(false);
          }}
          onQueryChange={setSearch}
          error={problems.shipment}
        />
        {billed && (
          <label className="flex cursor-pointer gap-3 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
            <input type="checkbox" checked={confirmBilled} onChange={(e) => setConfirmBilled(e.target.checked)} className="mt-1 accent-[var(--gold)]" />
            <span>
              <AlertTriangle className="me-1 inline size-4" />
              {billed}
              <span className="mt-1 block text-xs text-muted">يُبلَّغ المراجع العام ومدير الحسابات ومحاسب العميل ومدير العلاقات المالية.</span>
              {problems.billed && <span className="mt-1 block text-xs text-danger">{problems.billed}</span>}
            </span>
          </label>
        )}
        <NameOnlyPicker
          open={open}
          kind="SHIPPING_AGENCY"
          label="الخط الملاحي / التوكيل المستفيد"
          placeholder="اختر التوكيل"
          nameLabel="اسم التوكيل"
          addLabel="توكيل جديد"
          value={beneficiaryId}
          onChange={setBeneficiaryId}
          error={problems.beneficiary}
        />
        {lineOptions.length > 6 ? (
          <SelectField
            label="الغرض"
            placeholder="اختر الغرض"
            options={lineOptions.map((p) => ({ value: String(p.id), label: p.name }))}
            value={purpose}
            error={problems.purpose}
            onChange={(e) => setPurpose(e.target.value)}
          />
        ) : (
          <Field label="الغرض">
            <Segment<string> value={purpose} options={lineOptions.map((p) => [String(p.id), p.name] as [string, string])} onChange={setPurpose} />
            {problems.purpose && <p className="mt-1 text-xs text-danger">{problems.purpose}</p>}
          </Field>
        )}
        <Field label="طريقة السداد">
          <Segment<'BANK' | 'REP'>
            value={viaRep ? 'REP' : 'BANK'}
            options={[
              ['BANK', 'تحويل بنكي للتوكيل'],
              ['REP', 'فيزا مندوب التوكيلات'],
            ]}
            onChange={(v) => setViaRep(v === 'REP')}
          />
        </Field>
        {viaRep && (
          <NameOnlyPicker
            open={open}
            kind="AGENCY_REP"
            label="المندوب"
            placeholder="اختر المندوب"
            nameLabel="اسم المندوب"
            addLabel="مندوب جديد"
            value={repId}
            onChange={setRepId}
            error={problems.rep}
          />
        )}
        <BankFields
          banks={banks}
          accountId={accountId}
          setAccountId={setAccountId}
          method={method}
          setMethod={setMethod}
          reference={reference}
          setReference={setReference}
          charges={charges}
          setCharges={setCharges}
          chargesLabel="عمولة البنك"
          onClient={onClient}
          setOnClient={setOnClient}
          problems={problems}
          transferOnly
          noReference
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label={`المبلغ${account ? ` (${CURRENCIES[account.currency].label})` : ''}`} dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
          <div>
            <TextField label={receiptLabel(receiptHeld)} dir="ltr" placeholder="861-26" value={receiptNo} error={problems.receiptNo} onChange={(e) => setReceiptNo(e.target.value)} />
            <ReceiptHeldCheck held={receiptHeld} onChange={setReceiptHeld} />
          </div>
          <EntryDate editing={editing} label="التاريخ" type="date" value={date} max={today()} error={problems.date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <TextField label="ملاحظات" value={notes} onChange={(e) => setNotes(e.target.value)} />
        {custody && (
          <CorrectionNotice
            changes={accountId && accountId !== custody.sourceAccount.id ? [{ label: 'حُوِّل من', from: custody.sourceAccount.name, to: account?.name ?? '' }] : []}
            notes={[`يرجع المبلغ والعمولة إلى ${custody.sourceAccount.name} ويُخصمان من ${account?.name ?? ''}`]}
          />
        )}
      </form>
    </Shell>
  );
}

/**
 * «رسوم مدفوعة»: the customs duties paid on the single window, once per
 * shipment, from the EGP cash box or by bank transfer: on the shipment's costs at once (no
 * settlement), and on the client's statement unless the company bears them.
 */
export function CustomsDutyDrawer({ open, onClose, custody }: { open: boolean; onClose: () => void; custody?: Custody | null }) {
  const { data: accounts = [] } = useAccounts();
  const { can } = useAuth();
  const editing = !!custody;
  // the treasury manager pays from the cash box too; the accountant from the bank only
  const mayCash = can('finance.custody.manage');
  const back = (a: MoneyAccount) =>
    editing && a.id === custody.sourceAccount.id ? { ...a, balance: String(Number(a.balance) + Number(custody.amount) + Number(custody.bankCharges ?? 0)) } : a;
  const banks = accounts.filter((a) => a.type === 'BANK' && a.ownership === 'COMPANY' && a.currency === 'EGP' && (a.isActive || a.id === custody?.sourceAccount.id)).map(back);
  const box = accounts.filter((a) => a.type === 'CASH' && a.currency === 'EGP' && a.isActive).map(back)[0];
  const [search, setSearch] = useState('');
  const { data: shipments } = useShipmentSearch(search);
  const [shipmentId, setShipmentId] = useState<number | ''>('');
  const [byBank, setByBank] = useState(true);
  const [accountId, setAccountId] = useState<number | ''>('');
  const [method, setMethod] = useState<BankPaymentMethod>('TRANSFER');
  const [reference, setReference] = useState('');
  const [charges, setCharges] = useState('');
  const [onClient, setOnClient] = useState(true);
  const [onStatement, setOnStatement] = useState(true);
  const [receiptNo, setReceiptNo] = useState('');
  const [receiptHeld, setReceiptHeld] = useState(true);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const account = banks.find((a) => a.id === accountId);

  useEffect(() => {
    if (!open) return;
    const paidByBank = custody ? custody.sourceAccount.type === 'BANK' : true;
    setShipmentId(custody?.shipment.id ?? '');
    setByBank(paidByBank || !mayCash);
    setAccountId(custody && paidByBank ? custody.sourceAccount.id : '');
    setMethod('TRANSFER');
    setReference(custody?.transferRef ?? '');
    setCharges(custody && Number(custody.bankCharges ?? 0) > 0 ? String(Number(custody.bankCharges)) : '');
    setOnClient(custody?.chargesOnClient ?? true);
    setOnStatement(!custody?.items?.[0]?.notBillable);
    setReceiptNo(custody?.items?.[0]?.receiptNo ?? '');
    setReceiptHeld(custody?.items?.[0]?.receiptHeld ?? true);
    setAmount(custody ? String(Number(custody.amount)) : '');
    setDate(custody?.issueDate.slice(0, 10) ?? today());
    setNotes(custody?.notes ?? '');
    setProblems({});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open]);

  const bankPart = byBank
    ? { bankAccountId: Number(accountId), paymentMethod: 'TRANSFER' as const, transferRef: reference.trim() || undefined, bankCharges: Number(charges || 0), chargesOnClient: onClient }
    : {};
  const save = useAction(
    () =>
      custody
        ? custodyApi.updateIssue(custody.id, {
            version: custody.version,
            shipmentId: Number(shipmentId),
            ...(byBank ? bankPart : { bankAccountId: null }),
            receiptNo: receiptNo.trim() || undefined,
            receiptHeld,
            onStatement,
            amount: Number(amount),
            ...(date !== custody.issueDate.slice(0, 10) ? { issueDate: date } : {}),
            notes: notes.trim() || null,
          })
        : custodyApi.issue({
            shipmentId: Number(shipmentId),
            holderType: 'CUSTOMS_DUTY',
            ...bankPart,
            receiptNo: receiptNo.trim() || undefined,
            receiptHeld,
            onStatement,
            amount: Number(amount),
            issueDate: date,
            notes: notes.trim() || undefined,
          }),
    { success: editing ? 'تم حفظ التعديل' : `تم تسجيل ${DUTY_LABEL}`, invalidate: [financeKeys.all] },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    if (!shipmentId) p.shipment = 'اختر الشحنة';
    if (byBank) bankProblems(p, account, '', amount, charges);
    else cashProblems(p, box, amount);
    if ((receiptHeld || receiptNo.trim()) && !/^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/.test(receiptNo.trim())) p.receiptNo = 'اكتب رقم سداد النافذة (حروف وأرقام وشرطة فقط)';
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    setProblems(p);
    if (Object.keys(p).length === 0) save.mutateAsync(undefined).then(onClose, toastError);
  };

  return (
    <Shell open={open} onClose={onClose} title={editing ? `تعديل ${custody.custodyNo}` : DUTY_LABEL} saving={save.isPending} submitLabel={editing ? 'احفظ التعديل' : 'سجّل السداد'} formId="duty-form">
      <form id="duty-form" noValidate onSubmit={submit} className="space-y-4">
        <ComboField
          label="الشحنة"
          placeholder="رقم الملف أو البوليصة أو العميل"
          options={[
            ...(custody && !shipments?.items.some((s) => s.id === custody.shipment.id)
              ? [{ value: custody.shipment.id, label: `${custody.shipment.fileNo} · ${custody.shipment.client.name}` }]
              : []),
            ...(shipments?.items ?? []).map((s) => ({ value: s.id, label: `${s.fileNo} · ${s.client.name}` })),
          ]}
          value={shipmentId}
          onChange={(v) => setShipmentId(v === '' ? '' : Number(v))}
          onQueryChange={setSearch}
          error={problems.shipment}
        />
        {mayCash && (
          <Field label="من حساب">
            <Segment<'CASH' | 'BANK'>
              value={byBank ? 'BANK' : 'CASH'}
              options={[
                ['CASH', box?.name ?? 'الخزنة'],
                ['BANK', 'البنك'],
              ]}
              onChange={(v) => setByBank(v === 'BANK')}
            />
          </Field>
        )}
        {byBank && (
          <BankFields
            banks={banks}
            accountId={accountId}
            setAccountId={setAccountId}
            method={method}
            setMethod={setMethod}
            reference={reference}
            setReference={setReference}
            charges={charges}
            setCharges={setCharges}
            onClient={onClient}
            setOnClient={setOnClient}
            problems={problems}
            transferOnly
          />
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="المبلغ"
            dir="ltr"
            inputMode="decimal"
            value={amount}
            error={problems.amount}
            hint={!byBank && box ? `${box.name} · ${money(box.balance, box.currency)}` : undefined}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
          />
          <div>
            <TextField label={receiptHeld ? 'رقم سداد النافذة' : 'رقم سداد النافذة (اختياري)'} dir="ltr" value={receiptNo} error={problems.receiptNo} onChange={(e) => setReceiptNo(e.target.value)} />
            <ReceiptHeldCheck held={receiptHeld} onChange={setReceiptHeld} />
          </div>
          <EntryDate editing={editing} label="التاريخ" type="date" value={date} max={today()} error={problems.date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-line bg-surface-2 p-3 text-sm">
          <input type="checkbox" checked={onStatement} onChange={(e) => setOnStatement(e.target.checked)} className="mt-0.5 size-4 accent-[var(--gold)]" />
          <span>
            <b>تُحمَّل على العميل في الكشف</b>
            <span className="block text-xs text-muted">{onStatement ? `تظهر في كشف العميل بند «${DUTY_LABEL}»` : 'تبقى في تكاليف الشحنة فقط، ولا تظهر في كشف العميل'}</span>
          </span>
        </label>
        <TextField label="ملاحظات" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <p className="rounded-xl border border-success/30 bg-success/10 p-3 text-xs text-success">تُسجَّل مباشرة في تكاليف الشحنة بدون تصفية، ومرة واحدة فقط على الشحنة.</p>
        {custody && accountId !== '' && byBank && accountId !== custody.sourceAccount.id && (
          <CorrectionNotice
            changes={[{ label: 'دُفعت من', from: custody.sourceAccount.name, to: account?.name ?? '' }]}
            notes={[`يرجع المبلغ إلى ${custody.sourceAccount.name} ويُخصم من ${account?.name ?? ''}`]}
          />
        )}
      </form>
    </Shell>
  );
}

/**
 * «معاملة دولاري (الخزنة)»: a spend from the USD cash box on a shipment (on its account at
 * once, no settlement), or the box fed by a cheque from a USD bank account.
 */
export function UsdCashDrawer({ open, onClose, custody }: { open: boolean; onClose: () => void; custody?: Custody | null }) {
  const { data: accounts = [] } = useAccounts();
  const editing = !!custody;
  const box = accounts.find((a) => a.type === 'CASH' && a.currency === 'USD' && a.isActive);
  const banks = accounts.filter((a) => a.type === 'BANK' && a.ownership === 'COMPANY' && a.isActive && a.currency === 'USD');
  const [kind, setKind] = useState<'SPEND' | 'FUND'>('SPEND');
  const [search, setSearch] = useState('');
  const { data: shipments } = useShipmentSearch(search);
  const [shipmentId, setShipmentId] = useState<number | ''>('');
  const [purpose, setPurpose] = useState('');
  const { data: purposes } = useTransferPurposes();
  const [amount, setAmount] = useState('');
  const [receiptNo, setReceiptNo] = useState('');
  const [receiptHeld, setReceiptHeld] = useState(true);
  const [bankId, setBankId] = useState<number | ''>('');
  const [chequeNo, setChequeNo] = useState('');
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const bank = banks.find((b) => b.id === bankId);
  // an edit: the box's balance counts what this spend took already
  const boxBalance = box ? Number(box.balance) + (custody ? Number(custody.amount) : 0) : 0;

  useEffect(() => {
    if (!open) return;
    setKind('SPEND');
    setShipmentId(custody?.shipment.id ?? '');
    setPurpose(custody?.purposeId ? String(custody.purposeId) : '');
    setAmount(custody ? String(Number(custody.amount)) : '');
    setReceiptNo(custody?.items?.[0]?.receiptNo ?? '');
    setReceiptHeld(custody?.items?.[0]?.receiptHeld ?? true);
    setBankId('');
    setChequeNo('');
    setDate(custody?.issueDate.slice(0, 10) ?? today());
    setNotes(custody?.notes ?? '');
    setProblems({});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open]);

  const save = useAction(
    (): Promise<unknown> =>
      kind === 'FUND'
        ? financeApi.createTransfer({
            fromAccountId: Number(bankId),
            toAccountId: box!.id,
            amount: Number(amount),
            paymentMethod: 'CHEQUE',
            chequeNo: chequeNo.trim() || null,
            transferDate: date,
            notes: notes.trim() || null,
          })
        : custody
          ? custodyApi.updateIssue(custody.id, {
              version: custody.version,
              shipmentId: Number(shipmentId),
              purposeId: Number(purpose),
              receiptNo: receiptNo.trim() || undefined,
              receiptHeld,
              amount: Number(amount),
              ...(date !== custody.issueDate.slice(0, 10) ? { issueDate: date } : {}),
              notes: notes.trim() || null,
            })
          : custodyApi.issue({
              shipmentId: Number(shipmentId),
              holderType: 'WAY_OUT',
              purposeId: Number(purpose),
              receiptNo: receiptNo.trim() || undefined,
              receiptHeld,
              amount: Number(amount),
              issueDate: date,
              notes: notes.trim() || undefined,
            }),
    { success: kind === 'FUND' ? 'تم تسجيل التغذية' : editing ? 'تم حفظ التعديل' : 'تم تسجيل الصرف', invalidate: [financeKeys.all] },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    const value = Number(amount);
    if (!(value > 0)) p.amount = 'أدخل المبلغ';
    if (kind === 'SPEND') {
      if (!shipmentId) p.shipment = 'اختر الشحنة';
      if (!purpose) p.purpose = 'اختر الغرض';
      if ((receiptHeld || receiptNo.trim()) && !/^[0-9]+(-[0-9]+)*$/.test(receiptNo.trim())) p.receiptNo = 'رقم الإيصال أرقام وشرطة فقط (مثل 861-26)';
      if (!p.amount && value > boxBalance) p.amount = `المبلغ أكبر من رصيد الخزنة (${money(boxBalance, 'USD')})`;
    } else {
      if (!bankId) p.bank = 'اختر الحساب المغذّي';
      else if (!p.amount && bank && value > Number(bank.balance)) p.amount = `المبلغ أكبر من رصيد الحساب (${money(bank.balance, 'USD')})`;
      if (chequeNo.trim() && !/^[A-Za-z0-9-]{1,30}$/.test(chequeNo.trim())) p.chequeNo = 'رقم الشيك حروف وأرقام فقط';
      if (!box) p.bank = 'خزنة الدولار غير موجودة';
    }
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    setProblems(p);
    if (Object.keys(p).length === 0) save.mutateAsync(undefined).then(onClose, toastError);
  };

  return (
    <Shell
      open={open}
      onClose={onClose}
      title={editing ? `تعديل ${custody.custodyNo}` : 'معاملة دولاري (الخزنة)'}
      saving={save.isPending}
      submitLabel={editing ? 'احفظ التعديل' : 'سجّل'}
      formId="usd-form"
    >
      <form id="usd-form" noValidate onSubmit={submit} className="space-y-4">
        {!editing && (
          <Field label="النوع">
            <Segment
              value={kind}
              options={[
                ['SPEND', 'صرف'],
                ['FUND', 'تغذية'],
              ]}
              onChange={(k) => {
                setKind(k);
                setProblems({});
              }}
            />
          </Field>
        )}
        {kind === 'SPEND' ? (
          <>
            <ComboField
              label="الشحنة"
              placeholder="رقم الملف أو البوليصة أو العميل"
              options={[
                ...(custody && !shipments?.items.some((s) => s.id === custody.shipment.id)
                  ? [{ value: custody.shipment.id, label: `${custody.shipment.fileNo} · ${custody.shipment.client.name}` }]
                  : []),
                ...(shipments?.items ?? []).map((s) => ({ value: s.id, label: `${s.fileNo} · ${s.client.name}` })),
              ]}
              value={shipmentId}
              onChange={(v) => setShipmentId(v === '' ? '' : Number(v))}
              onQueryChange={setSearch}
              error={problems.shipment}
            />
            <SelectField
              label="الغرض"
              placeholder="اختر الغرض"
              options={purposeOptions(purposes, 'forUsd', custody?.purposeId ?? undefined).map((p) => ({ value: String(p.id), label: p.name }))}
              value={purpose}
              error={problems.purpose}
              onChange={(e) => setPurpose(e.target.value)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <TextField label="المبلغ ($)" dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
                {box && (
                  <p className="mt-1 text-xs text-muted">
                    رصيد الخزنة <b className="text-success">{money(boxBalance, 'USD')}</b>
                  </p>
                )}
              </div>
              <TextField label={receiptLabel(receiptHeld)} dir="ltr" placeholder="861-26" value={receiptNo} error={problems.receiptNo} onChange={(e) => setReceiptNo(e.target.value)} />
            </div>
            <ReceiptHeldCheck held={receiptHeld} onChange={setReceiptHeld} />
          </>
        ) : (
          <>
            <div>
              <SelectField
                label="الحساب المغذّي"
                placeholder={banks.length ? 'اختر الحساب' : 'لا توجد حسابات بنكية بالدولار'}
                options={banks.map((b) => ({ value: b.id, label: b.name }))}
                value={bankId}
                error={problems.bank}
                onChange={(e) => setBankId(e.target.value ? Number(e.target.value) : '')}
              />
              {bank && (
                <p className="mt-1 text-xs text-muted">
                  الرصيد <b className="text-success">{money(bank.balance, 'USD')}</b>
                </p>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="قيمة التغذية ($)" dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
              <TextField label="رقم الشيك" dir="ltr" placeholder="اختياري" value={chequeNo} error={problems.chequeNo} onChange={(e) => setChequeNo(e.target.value)} />
            </div>
          </>
        )}
        <EntryDate editing={editing} label="التاريخ" type="date" value={date} max={today()} error={problems.date} onChange={(e) => setDate(e.target.value)} />
        <TextField label="ملاحظات" placeholder="اختياري" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </form>
    </Shell>
  );
}

/** 2 · A clearer's custody, by bank into one of his own saved accounts (the treasury manager: or cash). */
export function ClearerCustodyDrawer({ open, onClose, cash = false }: { open: boolean; onClose: () => void; cash?: boolean }) {
  const { data: accounts = [] } = useAccounts();
  const banks = accounts.filter((a) => a.type === 'BANK' && a.ownership === 'COMPANY' && a.isActive && a.currency === 'EGP');
  const box = egpBox(accounts);
  const [byBank, setByBank] = useState(!cash);
  const [search, setSearch] = useState('');
  const { data: shipments } = useShipmentSearch(search);
  const [shipmentId, setShipmentId] = useState<number | ''>('');
  const shipment = usePickedShipment(shipments?.items, shipmentId);
  const clearer = shipment?.clearer ?? null;
  const { data: clearerAccounts = [], isFetching: loadingAccounts } = useBeneficiaries({ clearerId: clearer?.id }, !!clearer);
  const clearerConfirm = useClearerCustodyConfirm();
  const [beneficiaryId, setBeneficiaryId] = useState<number | ''>('');
  const [accountId, setAccountId] = useState<number | ''>('');
  const [method, setMethod] = useState<BankPaymentMethod>('TRANSFER');
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [charges, setCharges] = useState('');
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const account = banks.find((a) => a.id === accountId);
  const noAccount = byBank && !!clearer && !loadingAccounts && clearerAccounts.length === 0;

  useEffect(() => {
    if (!open) return;
    setByBank(!cash);
    setShipmentId('');
    setBeneficiaryId('');
    setAccountId('');
    setMethod('TRANSFER');
    setReference('');
    setAmount('');
    setCharges('');
    setDate(today());
    setNotes('');
    setProblems({});
  }, [open]);
  useEffect(() => setBeneficiaryId(''), [shipmentId]);

  const save = useAction(
    (confirmed: boolean) =>
      custodyApi.issue({
        shipmentId: Number(shipmentId),
        holderType: 'CLEARER',
        confirmed,
        ...(byBank
          ? { bankAccountId: Number(accountId), beneficiaryId: Number(beneficiaryId), paymentMethod: method, transferRef: reference.trim(), bankCharges: Number(charges || 0) }
          : {}),
        amount: Number(amount),
        issueDate: date,
        notes: notes.trim() || undefined,
      }),
    { success: 'تم صرف العهدة', invalidate: [financeKeys.all] },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    if (!shipmentId) p.shipment = 'اختر الشحنة';
    if (byBank) {
      if (noAccount) p.beneficiary = 'لا يوجد حساب بنكي مسجل للمستخلص';
      else if (!beneficiaryId) p.beneficiary = 'اختر حساب المستخلص';
      bankProblems(p, account, reference, amount, charges);
    } else cashProblems(p, box, amount);
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    setProblems(p);
    if (Object.keys(p).length > 0) return;
    clearerConfirm.run(Number(shipmentId), (confirmed) => save.mutateAsync(confirmed).then(onClose)).then(
      (refused) => refused && setProblems({ shipment: refused }),
      () => undefined,
    );
  };

  return (
    <Shell open={open} onClose={onClose} title="عهدة مستخلص" saving={save.isPending} submitLabel="صرف العهدة" formId="clearer-form">
      <form id="clearer-form" noValidate onSubmit={submit} className="space-y-4">
        <ComboField
          label="الشحنة"
          placeholder="رقم الملف أو البوليصة أو العميل"
          options={(shipments?.items ?? []).map((s) => ({ value: s.id, label: `${s.fileNo} · ${s.client.name}` }))}
          value={shipmentId}
          onChange={(v) => setShipmentId(v === '' ? '' : Number(v))}
          onQueryChange={setSearch}
          error={problems.shipment}
        />
        {clearerConfirm.dialog}
        <TextField label="المستخلص" value={clearer?.fullName ?? ''} readOnly disabled />
        {cash && <PaySegment byBank={byBank} onChange={setByBank} />}
        {!byBank ? (
          <CashFields box={box} amount={amount} setAmount={setAmount} date={date} setDate={setDate} notes={notes} setNotes={setNotes} problems={problems} />
        ) : noAccount ? (
          <div className="flex gap-2 rounded-xl bg-danger/10 p-3 text-sm text-danger">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" /> لا يوجد حساب بنكي مسجل للمستخلص
          </div>
        ) : (
          <SelectField
            label="لحساب المستخلص"
            placeholder={clearer ? 'اختر الحساب' : 'اختر الشحنة أولاً'}
            disabled={!clearer}
            options={clearerAccounts.map((b) => ({ value: b.id, label: `${b.bankName} · ${b.accountNumber}` }))}
            value={beneficiaryId}
            error={problems.beneficiary}
            onChange={(e) => setBeneficiaryId(e.target.value ? Number(e.target.value) : '')}
          />
        )}
        {byBank && !noAccount && (
          <>
            <BankFields
              banks={banks}
              accountId={accountId}
              setAccountId={setAccountId}
              method={method}
              setMethod={setMethod}
              reference={reference}
              setReference={setReference}
              charges={charges}
              setCharges={setCharges}
              problems={problems}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="المبلغ" dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
              <EntryDate label="التاريخ" type="date" value={date} max={today()} error={problems.date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <TextField label="ملاحظات" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </>
        )}
      </form>
    </Shell>
  );
}

/** 3 · A general expense: an item from the fixed list, paid from a bank (the treasury manager: or cash). */
export function AccountantExpenseDrawer({ open, onClose, cash = false }: { open: boolean; onClose: () => void; cash?: boolean }) {
  const { data: accounts = [] } = useAccounts();
  const banks = accounts.filter((a) => a.type === 'BANK' && a.ownership === 'COMPANY' && a.isActive && a.currency === 'EGP');
  const box = egpBox(accounts);
  // a visa too: an employee's is for general expenses, a clearer's is allowed and said so
  const cards = accounts.filter((a) => a.type === 'CARD' && a.isActive && a.currency === 'EGP');
  const [via, setVia] = useState<'CASH' | 'BANK' | 'CARD'>(cash ? 'CASH' : 'BANK');
  const byBank = via === 'BANK';
  const [cardId, setCardId] = useState<number | ''>('');
  const card = cards.find((a) => a.id === cardId);
  const { data: types = [] } = useExpenseTypes();
  const [typeId, setTypeId] = useState<number | ''>('');
  // a new item on the list, from here (the treasury manager)
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const mayAdd = can('finance.expenses.manage') || can('lookups.manage');
  const [adding, setAdding] = useState(false);
  const [newItem, setNewItem] = useState<{ name: string }>({ name: '' });
  const [addProblem, setAddProblem] = useState('');
  const addItem = async () => {
    if (newItem.name.trim().length < 2) return setAddProblem('أدخل اسم البند');
    try {
      const created = await api.post<{ id: number }>('/finance/expenses/types', { name: newItem.name.trim() });
      await queryClient.invalidateQueries({ queryKey: ['finance', 'expense-types'] });
      setTypeId(created.id);
      setAdding(false);
      setNewItem({ name: '' });
      setAddProblem('');
    } catch (e) {
      toastError(e);
    }
  };
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState<number | ''>('');
  const [method, setMethod] = useState<BankPaymentMethod>('TRANSFER');
  const [reference, setReference] = useState('');
  const [charges, setCharges] = useState('');
  const [receiptNo, setReceiptNo] = useState('');
  const [receiptHeld, setReceiptHeld] = useState(true);
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const account = banks.find((a) => a.id === accountId);
  const type = types.find((t) => t.id === typeId);
  // «يحتاج إيصال»: until an item is picked, as if it did
  const needsReceipt = type?.requiresReceipt !== false;
  // grouped under their main item
  const sorted = [...types].sort((a, b) => a.name.localeCompare(b.name, 'ar'));

  useEffect(() => {
    if (!open) return;
    setVia(cash ? 'CASH' : 'BANK');
    setCardId('');
    setAdding(false);
    setAddProblem('');
    setTypeId('');
    setAmount('');
    setAccountId('');
    setMethod('TRANSFER');
    setReference('');
    setCharges('');
    setReceiptNo('');
    setReceiptHeld(true);
    setDate(today());
    setNotes('');
    setProblems({});
  }, [open]);

  const save = useAction(
    () =>
      officeApi.createExpense({
        expenseType: type!.name,
        amount: Number(amount),
        ...(byBank
          ? { accountId: Number(accountId), paymentMethod: method, reference: reference.trim(), bankCharges: Number(charges || 0) }
          : via === 'CARD'
            ? { accountId: Number(cardId) }
            : { accountId: box!.id }),
        receiptNo: receiptNo.trim() || undefined,
        receiptHeld: needsReceipt ? receiptHeld : true,
        expenseDate: date,
        notes: notes.trim() || undefined,
      }),
    { success: 'تم تسجيل المصروف', invalidate: [financeKeys.all] },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    if (!type) p.type = 'اختر البند';
    if (byBank) bankProblems(p, account, reference, amount, charges);
    else if (via === 'CARD') {
      if (!card) p.card = 'اختر الفيزا';
      if (!validAmount(amount)) p.amount = 'أدخل مبلغاً صحيحاً';
      else if (card && Number(amount) > Number(card.balance)) p.amount = `رصيد ${card.name} ${money(card.balance)} فقط`;
    } else cashProblems(p, box, amount);
    // an item with no receipt: the number only if written
    if (((needsReceipt && receiptHeld) || receiptNo.trim()) && !/^[A-Za-z0-9/-]{1,30}$/.test(receiptNo.trim())) p.receipt = 'رقم الإيصال (حروف وأرقام)';
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    setProblems(p);
    if (Object.keys(p).length === 0) save.mutateAsync(undefined).then(onClose, () => undefined);
  };

  return (
    <Shell open={open} onClose={onClose} title="مصروف عمومي" saving={save.isPending} submitLabel="صرف" formId="expense-form">
      <form id="expense-form" noValidate onSubmit={submit} className="space-y-4">
        <ComboField
          label="البند"
          placeholder="اختر البند"
          options={sorted.map((t) => ({ value: t.id, label: t.name }))}
          value={typeId}
          onChange={(v) => setTypeId(v === '' ? '' : Number(v))}
          error={problems.type}
        />
        {type && (
          <p className="-mt-2 text-xs">
            {needsReceipt ? <span className="text-gold">يحتاج إيصال: رقم الإيصال إجباري</span> : <span className="text-muted">لا يحتاج إيصالاً</span>}
          </p>
        )}
        {mayAdd &&
          (adding ? (
            <div className="space-y-2 rounded-xl border border-dashed border-gold/40 p-3">
              <TextField label="اسم البند" value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} />
              {addProblem && <p className="text-xs text-danger">{addProblem}</p>}
              <div className="flex gap-2">
                <Button type="button" onClick={addItem}>
                  إضافة
                </Button>
                <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
                  رجوع
                </Button>
              </div>
            </div>
          ) : (
            <button type="button" className="flex items-center gap-1 text-sm text-gold hover:underline" onClick={() => setAdding(true)}>
              <Plus className="size-4" /> بند جديد
            </button>
          ))}
        <TextField label="المبلغ" dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
        {(cash || cards.length > 0) && (
          <Field label="طريقة الصرف">
            <Segment<'CASH' | 'BANK' | 'CARD'>
              value={via}
              options={[...(cash ? [['CASH', 'نقدي'] as ['CASH', string]] : []), ['BANK', 'تحويل بنكي'], ...(cards.length ? [['CARD', 'فيزا'] as ['CARD', string]] : [])]}
              onChange={setVia}
            />
          </Field>
        )}
        {via === 'CARD' ? (
          <>
            <SelectField
              label="الفيزا"
              options={groupedCardOptions(cards, (c) => `${c.name}${c.holderEmployee || c.holderClearer ? ` · ${(c.holderEmployee ?? c.holderClearer)!.fullName}` : ''} · ${money(c.balance, 'EGP')}`, ['EMPLOYEE', 'CLEARER', 'OTHER'])}
              value={cardId}
              error={problems.card}
              onChange={(e) => setCardId(e.target.value ? Number(e.target.value) : '')}
            />
            <CardElsewhereNote account={card} />
          </>
        ) : !byBank ? (
          box && <div className="text-sm text-muted">من {box.name} · رصيد {money(box.balance, box.currency)}</div>
        ) : (
        <BankFields
          banks={banks}
          accountId={accountId}
          setAccountId={setAccountId}
          method={method}
          setMethod={setMethod}
          reference={reference}
          setReference={setReference}
          charges={charges}
          setCharges={setCharges}
          problems={problems}
          accountLabel="دُفع من"
        />
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            {needsReceipt ? (
              <>
                <TextField label={receiptLabel(receiptHeld)} dir="ltr" value={receiptNo} error={problems.receipt} onChange={(e) => setReceiptNo(e.target.value)} />
                <ReceiptHeldCheck held={receiptHeld} onChange={setReceiptHeld} />
              </>
            ) : (
              <>
                <TextField label="رقم الإيصال (اختياري)" dir="ltr" value={receiptNo} error={problems.receipt} onChange={(e) => setReceiptNo(e.target.value)} />
                <p className="mt-1.5 text-xs text-muted">«{type!.name}» لا يحتاج إيصالاً: لا يدخل الحركات المعلقة</p>
              </>
            )}
          </div>
          <EntryDate label="التاريخ" type="date" value={date} max={today()} error={problems.date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <TextField label="ملاحظات" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </form>
    </Shell>
  );
}

/** 4 · An internal transfer: funding from a party into our bank, or a payment from our bank into the party's account. */
export function InternalTransferDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: accounts = [] } = useAccounts();
  const banks = accounts.filter((a) => a.type === 'BANK' && a.ownership === 'COMPANY' && a.isActive);
  const { data: parties = [] } = usePartyOptions(open);
  const [partyId, setPartyId] = useState<number | ''>('');
  const [kind, setKind] = useState<'FUNDING' | 'PAYMENT'>('FUNDING');
  const { data: partyAccounts = [], isFetching } = useBeneficiaries({ partyId: partyId || undefined }, !!partyId && kind === 'PAYMENT');
  const [beneficiaryId, setBeneficiaryId] = useState<number | ''>('');
  // a sister company's own box on the other side
  const [boxId, setBoxId] = useState<number | ''>('');
  const sister = parties.find((p) => p.id === partyId)?.kind === 'SISTER_COMPANY';
  const [accountId, setAccountId] = useState<number | ''>('');
  const [method, setMethod] = useState<BankPaymentMethod>('TRANSFER');
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const account = banks.find((a) => a.id === accountId);
  const { data: partyBoxes = [] } = usePartyBoxes(sister ? Number(partyId) : null);
  // paid into its box, a sister company needs no bank account of its own
  const noAccount = kind === 'PAYMENT' && !!partyId && !isFetching && partyAccounts.length === 0 && partyBoxes.length === 0;

  useEffect(() => {
    if (!open) return;
    setPartyId('');
    setKind('FUNDING');
    setBeneficiaryId('');
    setBoxId('');
    setAccountId('');
    setMethod('TRANSFER');
    setReference('');
    setAmount('');
    setDate(today());
    setNotes('');
    setProblems({});
  }, [open]);
  useEffect(() => setBeneficiaryId(''), [partyId, kind]);

  const save = useAction(
    () =>
      partiesApi.createMovement({
        partyId: Number(partyId),
        kind,
        accountId: Number(accountId),
        amount: Number(amount),
        paymentMethod: method,
        reference: reference.trim(),
        ...(kind === 'PAYMENT' && beneficiaryId ? { beneficiaryId: Number(beneficiaryId) } : {}),
        ...(sister && boxId ? { boxId: Number(boxId) } : {}),
        movementDate: date,
        notes: notes.trim() || undefined,
      }),
    { success: 'تم تسجيل التحويل', invalidate: [financeKeys.all] },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    if (!partyId) p.party = 'اختر الجهة';
    if (kind === 'PAYMENT') {
      if (noAccount) p.beneficiary = 'لا يوجد حساب بنكي مسجل للجهة';
      else if (!beneficiaryId && !boxId) p.beneficiary = 'اختر حساب الجهة';
    }
    if (kind === 'PAYMENT') bankProblems(p, account, reference, amount);
    else {
      if (!account) p.account = 'اختر الحساب البنكي';
      if (reference.trim() && !REF.test(reference.trim())) p.reference = 'رقم الشيك حروف وأرقام فقط';
      if (!validAmount(amount)) p.amount = 'أدخل مبلغاً صحيحاً';
    }
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    setProblems(p);
    if (Object.keys(p).length === 0) save.mutateAsync(undefined).then(onClose, () => undefined);
  };

  return (
    <Shell open={open} onClose={onClose} title="تحويل داخلي" saving={save.isPending} submitLabel="تسجيل" formId="internal-form">
      <form id="internal-form" noValidate onSubmit={submit} className="space-y-4">
        <SelectField
          label="الجهة"
          placeholder="اختر الجهة"
          options={parties.map((p) => ({ value: p.id, label: `${p.name} · ${PARTY_KINDS[p.kind]}` }))}
          value={partyId}
          error={problems.party}
          onChange={(e) => setPartyId(e.target.value ? Number(e.target.value) : '')}
        />
        <Field label="النوع">
          <Segment
            value={kind}
            options={[
              ['FUNDING', 'تغذية'],
              ['PAYMENT', 'صرف'],
            ]}
            onChange={setKind}
          />
        </Field>
        {sister && <PartyBoxPicker partyId={Number(partyId)} kind={kind} currency={account?.currency} value={boxId} onChange={setBoxId} />}
        {kind === 'PAYMENT' &&
          !boxId &&
          (noAccount || (!isFetching && partyAccounts.length === 0) ? (
            <div className="flex gap-2 rounded-xl bg-danger/10 p-3 text-sm text-danger">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {noAccount ? 'لا يوجد حساب بنكي مسجل للجهة' : 'لا يوجد حساب بنكي مسجل للجهة: اختر خزنة الشركة'}
            </div>
          ) : (
            <SelectField
              label="لحساب"
              placeholder={partyId ? 'اختر حساب الجهة' : 'اختر الجهة أولاً'}
              disabled={!partyId}
              options={partyAccounts.map((b) => ({ value: b.id, label: `${b.name} · ${b.bankName} ${b.accountNumber}` }))}
              value={beneficiaryId}
              error={problems.beneficiary}
              onChange={(e) => setBeneficiaryId(e.target.value ? Number(e.target.value) : '')}
            />
          ))}
        {!noAccount && (
          <>
            <BankFields
              banks={banks}
              accountId={accountId}
              setAccountId={setAccountId}
              method={method}
              setMethod={setMethod}
              reference={reference}
              setReference={setReference}
              problems={problems}
              accountLabel={kind === 'FUNDING' ? 'أُضيفت إلى' : 'صُرفت من'}
              withCharges={false}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label={`المبلغ${account ? ` (${CURRENCIES[account.currency].label})` : ''}`} dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
              <EntryDate label="التاريخ" type="date" value={date} max={today()} error={problems.date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <TextField label="ملاحظات" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </>
        )}
      </form>
    </Shell>
  );
}

type Between = 'ASSETS' | 'SISTER_COMPANY' | 'OWNER';

/**
 * The treasury manager's internal transfer: between the company's own cash boxes and
 * banks, or funding from / a payment to a sister company or an owner. Same currency
 * on both sides.
 */
export function TreasuryTransferDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: all = [] } = useAccounts();
  const accounts = all.filter((a) => a.ownership === 'COMPANY' && a.isActive);
  const { data: parties = [] } = usePartyOptions(open);
  const [between, setBetween] = useState<Between>('ASSETS');
  const [partyId, setPartyId] = useState<number | ''>('');
  const [kind, setKind] = useState<'FUNDING' | 'PAYMENT'>('FUNDING');
  const [accountId, setAccountId] = useState<number | ''>('');
  const [toId, setToId] = useState<number | ''>('');
  const [target, setTarget] = useState('');
  // a sister company's own box on the other side
  const [boxId, setBoxId] = useState<number | ''>('');
  const [method, setMethod] = useState<BankPaymentMethod>('TRANSFER');
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [charges, setCharges] = useState('');
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const account = accounts.find((a) => a.id === accountId);
  const isBank = account?.type === 'BANK';
  const paying = between === 'ASSETS' || kind === 'PAYMENT';
  const { data: partyAccounts = [] } = useBeneficiaries({ partyId: partyId || undefined }, !!partyId && kind === 'PAYMENT');
  // where a payment goes: the party's bank accounts, and an owner's personal accounts, in the paying account's currency
  const targets = [
    ...partyAccounts.filter((b) => b.currency === account?.currency).map((b) => ({ value: `B:${b.id}`, label: `${b.bankName} · ${b.accountNumber}` })),
    ...(between === 'OWNER'
      ? all
          .filter((a) => a.ownership === 'PERSONAL' && a.isActive && a.ownerParty?.id === partyId && a.currency === account?.currency)
          .map((a) => ({ value: `P:${a.id}`, label: `${a.name}${a.bankName ? ` · ${a.bankName}` : ''}` }))
      : []),
  ];
  const toChoices = accounts.filter((a) => a.id !== accountId && a.currency === account?.currency);

  useEffect(() => {
    if (!open) return;
    setBetween('ASSETS');
    setPartyId('');
    setKind('FUNDING');
    setAccountId('');
    setToId('');
    setTarget('');
    setBoxId('');
    setMethod('TRANSFER');
    setReference('');
    setAmount('');
    setCharges('');
    setDate(today());
    setNotes('');
    setProblems({});
  }, [open]);
  useEffect(() => {
    setPartyId('');
    setTarget('');
  }, [between]);
  useEffect(() => setTarget(''), [partyId, kind, accountId]);
  useEffect(() => setToId(''), [accountId]);

  const bank = isBank ? { paymentMethod: method, reference: reference.trim(), bankCharges: paying ? Number(charges || 0) : 0 } : {};
  const save = useAction(
    async (): Promise<unknown> => {
      if (between === 'ASSETS')
        return financeApi.createTransfer({
          fromAccountId: Number(accountId),
          toAccountId: Number(toId),
          amount: Number(amount),
          ...(isBank ? { paymentMethod: method, chequeNo: reference.trim(), bankCharges: Number(charges || 0) } : {}),
          transferDate: date,
          notes: notes.trim() || undefined,
        });
      const [t, id] = target.split(':');
      return partiesApi.createMovement({
        partyId: Number(partyId),
        kind,
        accountId: Number(accountId),
        amount: Number(amount),
        ...bank,
        ...(kind === 'PAYMENT' && t === 'B' ? { beneficiaryId: Number(id) } : {}),
        ...(kind === 'PAYMENT' && t === 'P' ? { personalAccountId: Number(id) } : {}),
        ...(between === 'SISTER_COMPANY' && boxId ? { boxId: Number(boxId) } : {}),
        movementDate: date,
        notes: notes.trim() || undefined,
      });
    },
    { success: 'تم تسجيل التحويل', invalidate: [financeKeys.all] },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    if (between !== 'ASSETS' && !partyId) p.party = 'اختر الجهة';
    if (!account) p.account = 'اختر الخزنة أو الحساب';
    if (between === 'ASSETS' && !toId) p.to = 'اختر الحساب المستلم';
    if (between !== 'ASSETS' && kind === 'PAYMENT' && isBank && !target && !boxId) p.target = targets.length ? 'اختر الحساب' : 'لا يوجد حساب بنفس العملة';
    if (isBank && reference.trim() && !REF.test(reference.trim())) p.reference = 'رقم الشيك حروف وأرقام فقط';
    if (charges && !/^\d+(\.\d{1,2})?$/.test(charges)) p.charges = 'مبلغ غير صحيح';
    if (!validAmount(amount)) p.amount = 'أدخل مبلغاً صحيحاً';
    else if (paying && account && Number(amount) + Number(charges || 0) > Number(account.balance)) p.amount = `رصيد ${account.name} ${money(account.balance)} فقط`;
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    setProblems(p);
    if (Object.keys(p).length === 0) save.mutateAsync(undefined).then(onClose, () => undefined);
  };

  const options = (list: MoneyAccount[]) => list.map((a) => ({ value: a.id, label: `${a.name} · ${money(a.balance, a.currency)}` }));
  return (
    <Shell open={open} onClose={onClose} title="تحويل داخلي" saving={save.isPending} submitLabel="تسجيل" formId="treasury-transfer-form">
      <form id="treasury-transfer-form" noValidate onSubmit={submit} className="space-y-4">
        <Field label="بين">
          <Segment<Between>
            value={between}
            options={[
              ['ASSETS', 'أصول الشركة'],
              ['SISTER_COMPANY', 'شركة شقيقة'],
              ['OWNER', 'مالك'],
            ]}
            onChange={setBetween}
          />
        </Field>
        {between !== 'ASSETS' && (
          <>
            <SelectField
              label={between === 'OWNER' ? 'المالك' : 'الشركة'}
              placeholder="اختر"
              options={parties.filter((p) => p.kind === between).map((p) => ({ value: p.id, label: p.name }))}
              value={partyId}
              error={problems.party}
              onChange={(e) => setPartyId(e.target.value ? Number(e.target.value) : '')}
            />
            <Field label="النوع">
              <Segment
                value={kind}
                options={[
                  ['FUNDING', 'تغذية'],
                  ['PAYMENT', 'صرف'],
                ]}
                onChange={setKind}
              />
            </Field>
          </>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label={between === 'ASSETS' ? 'من' : kind === 'FUNDING' ? 'أُضيفت إلى' : 'صُرفت من'}
            placeholder="اختر"
            options={options(accounts)}
            value={accountId}
            error={problems.account}
            onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : '')}
          />
          {between === 'ASSETS' ? (
            <SelectField
              label="إلى"
              placeholder={account ? 'اختر' : 'اختر "من" أولاً'}
              disabled={!account}
              options={options(toChoices)}
              value={toId}
              error={problems.to}
              onChange={(e) => setToId(e.target.value ? Number(e.target.value) : '')}
            />
          ) : (
            kind === 'PAYMENT' &&
            isBank &&
            !boxId && (
              <SelectField
                label="لحساب"
                placeholder={partyId ? 'اختر' : 'اختر الجهة أولاً'}
                disabled={!partyId}
                options={targets}
                value={target}
                error={problems.target}
                onChange={(e) => setTarget(e.target.value)}
              />
            )
          )}
        </div>
        {between === 'SISTER_COMPANY' && partyId && (
          <PartyBoxPicker partyId={Number(partyId)} kind={kind} currency={account?.currency} value={boxId} onChange={setBoxId} />
        )}
        {isBank && (
          <>
            <Field label="طريقة الدفع">
              <Segment
                value={method}
                options={Object.entries(BANK_METHODS).map(([k, v]) => [k as BankPaymentMethod, v])}
                onChange={(m) => {
                  setMethod(m);
                  if (m === 'CHEQUE') setCharges('');
                  else setReference('');
                }}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              {method === 'CHEQUE' && <TextField label="رقم الشيك (اختياري)" dir="ltr" value={reference} error={problems.reference} onChange={(e) => setReference(e.target.value)} />}
              {paying && method !== 'CHEQUE' && <TextField label="عمولة البنك" dir="ltr" inputMode="decimal" value={charges} error={problems.charges} onChange={(e) => setCharges(e.target.value.replace(/[^\d.]/g, ''))} />}
            </div>
          </>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label={`المبلغ${account ? ` (${CURRENCIES[account.currency].label})` : ''}`} dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
          <EntryDate label="التاريخ" type="date" value={date} max={today()} error={problems.date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <TextField label="ملاحظات" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </form>
    </Shell>
  );
}

/** عائد دائن: a bank's interest (the owners'): in on the bank, or out to an owner's account. */
export function InterestDrawer({ open, onClose, movement = null }: { open: boolean; onClose: () => void; movement?: OtherMovement | null }) {
  const { data: accounts = [] } = useAccounts();
  const banks = accounts.filter((a) => a.type === 'BANK' && a.ownership === 'COMPANY' && (a.isActive || a.id === movement?.account.id));
  const { data: partyAccounts = [] } = useBeneficiaries({ kind: 'PARTY' }, open);
  const owners = partyAccounts.filter((b) => b.party?.kind === 'OWNER' && b.isActive);
  const editable = useEditable(movement);
  const [direction, setDirection] = useState<'IN' | 'OUT'>('IN');
  const [accountId, setAccountId] = useState<number | ''>('');
  const [beneficiaryId, setBeneficiaryId] = useState<number | ''>('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [problems, setProblems] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setDirection(movement?.direction ?? 'IN');
    setAccountId(movement?.account.id ?? '');
    setBeneficiaryId(movement?.beneficiary?.id ?? '');
    setAmount(movement ? String(Number(movement.amount)) : '');
    setDate(movement?.movementDate.slice(0, 10) ?? today());
    setProblems({});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, movement?.id, movement?.version]);

  const save = useAction(
    () =>
      movement
        ? financeApi.updateOther(movement.id, {
            version: movement.version,
            amount: Number(amount),
            ...(direction === 'OUT' ? { beneficiaryId: Number(beneficiaryId) } : {}),
            ...(date !== movement.movementDate.slice(0, 10) ? { movementDate: date } : {}),
          })
        : financeApi.createOther({
            accountId: Number(accountId),
            kind: 'INTEREST',
            direction,
            amount: Number(amount),
            beneficiaryId: direction === 'OUT' ? Number(beneficiaryId) : undefined,
            movementDate: date,
          }),
    { success: movement ? 'تم حفظ التعديل' : 'تم تسجيل العائد الدائن', invalidate: [financeKeys.all] },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    if (!accountId) p.account = 'اختر الحساب البنكي';
    if (direction === 'OUT' && !beneficiaryId) p.owner = 'اختر حساب المالك';
    if (!validAmount(amount)) p.amount = 'أدخل مبلغاً صحيحاً';
    setProblems(p);
    if (Object.keys(p).length === 0) save.mutateAsync(undefined).then(onClose, () => undefined);
  };

  return (
    <Shell
      open={open}
      onClose={onClose}
      title={movement ? `عائد دائن IR-${movement.id}` : 'عائد دائن'}
      saving={save.isPending}
      submitLabel={movement ? 'احفظ التعديل' : 'سجّل'}
      formId="interest-form"
      readOnly={!!movement && !editable}
    >
      <form id="interest-form" noValidate onSubmit={submit} className="space-y-4">
        <fieldset disabled={!!movement && !editable} className="space-y-4">
          {movement ? (
            <div className="rounded-xl bg-surface-2 p-3 text-sm font-semibold">{direction === 'IN' ? 'وارد' : 'منصرف'}</div>
          ) : (
            <Segment<'IN' | 'OUT'>
              value={direction}
              options={[
                ['IN', 'وارد'],
                ['OUT', 'منصرف'],
              ]}
              onChange={setDirection}
            />
          )}
          <SelectField
            label={direction === 'IN' ? 'الحساب البنكي' : 'من'}
            placeholder="اختر الحساب البنكي"
            options={bankOptions(banks)}
            value={accountId}
            disabled={!!movement}
            error={problems.account}
            onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : '')}
          />
          {direction === 'OUT' && (
            <SelectField
              label="إلى حساب المالك"
              placeholder="اختر حساب المالك"
              options={owners.map((b) => ({ value: b.id, label: `${b.party?.name ?? b.name}${b.bankName ? ` · ${b.bankName}` : ''}` }))}
              value={beneficiaryId}
              error={problems.owner}
              onChange={(e) => setBeneficiaryId(e.target.value ? Number(e.target.value) : '')}
            />
          )}
          <TextField label="المبلغ" dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
          <EntryDate editing={!!movement} label="التاريخ" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
        </fieldset>
        {save.error ? <ErrorBox error={save.error} /> : null}
        {movement && <ApprovalTrail doc={movement} history="OTHER" />}
      </form>
    </Shell>
  );
}

/**
 * «تغذية الفيزا»: a visa card funded from an EGP bank (transfer or cheque). The card's
 * balance shows, and its alert line: under it, the accounts staff were told to fund it.
 */
export function CardFundingDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: all = [] } = useAccounts();
  const cards = all.filter((a) => a.type === 'CARD' && a.isActive);
  const banks = all.filter((a) => a.type === 'BANK' && a.ownership === 'COMPANY' && a.isActive && a.currency === 'EGP');
  const [cardId, setCardId] = useState<number | ''>('');
  const [bankId, setBankId] = useState<number | ''>('');
  const [method, setMethod] = useState<BankPaymentMethod>('TRANSFER');
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [charges, setCharges] = useState('');
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const card = cards.find((c) => c.id === cardId);
  const bank = banks.find((b) => b.id === bankId);
  const holder = card?.holderClearer?.fullName ?? card?.holderEmployee?.fullName;
  const low = card && Number(card.balance) <= Number(card.lowBalanceAlert ?? 0);

  useEffect(() => {
    if (!open) return;
    setCardId('');
    setBankId('');
    setMethod('TRANSFER');
    setReference('');
    setAmount('');
    setCharges('');
    setDate(today());
    setNotes('');
    setProblems({});
  }, [open]);

  const save = useAction(
    () =>
      financeApi.createTransfer({
        fromAccountId: Number(bankId),
        toAccountId: Number(cardId),
        amount: Number(amount),
        paymentMethod: method,
        chequeNo: reference.trim(),
        bankCharges: Number(charges || 0),
        transferDate: date,
        notes: notes.trim() || `تغذية ${card?.name ?? 'الفيزا'}`,
      }),
    { success: 'تم تسجيل تغذية الفيزا', invalidate: [financeKeys.all] },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    if (!card) p.card = 'اختر الكارت';
    bankProblems(p, bank, reference, amount, charges);
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    setProblems(p);
    if (Object.keys(p).length === 0) save.mutateAsync(undefined).then(onClose, () => undefined);
  };

  return (
    <Shell open={open} onClose={onClose} title="تغذية الفيزا" saving={save.isPending} submitLabel="سجّل التغذية" formId="card-funding-form">
      <form id="card-funding-form" noValidate onSubmit={submit} className="space-y-4">
        <SelectField
          label="الكارت"
          placeholder={cards.length ? 'اختر الكارت' : 'لا توجد فيزا: أضفها من الخزن والحسابات'}
          options={cards.map((c) => {
            const who = c.holderClearer?.fullName ?? c.holderEmployee?.fullName;
            return { value: c.id, label: `${c.name}${who ? ` · ${who}` : ''}` };
          })}
          value={cardId}
          error={problems.card}
          onChange={(e) => setCardId(e.target.value ? Number(e.target.value) : '')}
        />
        {card && (
          <p className={`rounded-xl border px-3 py-2 text-sm ${low ? 'border-warning/40 bg-warning/10 text-warning' : 'border-line bg-surface-2 text-muted'}`}>
            رصيد الكارت <b dir="ltr">{money(card.balance, 'EGP')}</b>
            {holder && ` · ${holder}`}
            {card.lowBalanceAlert && ` · حد التنبيه ${money(card.lowBalanceAlert, 'EGP')}`}
            {card.maxBalance != null && ` · الحد الأقصى ${money(card.maxBalance, 'EGP')}`}
          </p>
        )}
        {card?.maxBalance != null && Number(amount) > 0 && Number(card.balance) + Number(amount) > Number(card.maxBalance) && (
          <p className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            الرصيد بعد التغذية <b dir="ltr">{money(Number(card.balance) + Number(amount), 'EGP')}</b> أكبر من الحد الأقصى للفيزا. أقصى تغذية مسموحة:{' '}
            <b dir="ltr">{money(Math.max(0, Number(card.maxBalance) - Number(card.balance)), 'EGP')}</b>. فوق الحد يحتاج تأكيد المدير التنفيذي.
          </p>
        )}
        <BankFields
          banks={banks}
          accountId={bankId}
          setAccountId={setBankId}
          method={method}
          setMethod={setMethod}
          reference={reference}
          setReference={setReference}
          charges={charges}
          setCharges={setCharges}
          problems={problems}
        />
        <TextField label="المبلغ" dir="ltr" inputMode="decimal" value={amount} error={problems.amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
        <EntryDate label="التاريخ" type="date" max={today()} value={date} error={problems.date} onChange={(e) => setDate(e.target.value)} />
        <TextField label="ملاحظات" placeholder="اختياري" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </form>
    </Shell>
  );
}

/** عمولات التوكيلات: pays the chosen permits of one group, a general expense on «عمولات». */
export function CommissionPayDrawer({
  open,
  onClose,
  groupName,
  ids,
  amount,
  cash = false,
}: {
  open: boolean;
  onClose: () => void;
  groupName: string;
  ids: number[];
  amount: number;
  cash?: boolean;
}) {
  const { data: accounts = [] } = useAccounts();
  const banks = accounts.filter((a) => a.type === 'BANK' && a.ownership === 'COMPANY' && a.isActive && a.currency === 'EGP');
  const box = egpBox(accounts);
  const [byBank, setByBank] = useState(!cash);
  const [accountId, setAccountId] = useState<number | ''>('');
  const [method, setMethod] = useState<BankPaymentMethod>('TRANSFER');
  const [reference, setReference] = useState('');
  const [charges, setCharges] = useState('');
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const account = banks.find((a) => a.id === accountId);

  useEffect(() => {
    if (!open) return;
    setByBank(!cash);
    setAccountId('');
    setMethod('TRANSFER');
    setReference('');
    setCharges('');
    setDate(today());
    setNotes('');
    setProblems({});
  }, [open, cash]);

  const save = useAction(
    () =>
      api.post('/finance/agency-commissions/pay', {
        ids,
        ...(byBank ? { accountId: Number(accountId), paymentMethod: method, reference: reference.trim() || undefined, bankCharges: Number(charges || 0) } : {}),
        expenseDate: date,
        notes: notes.trim() || undefined,
      }),
    { success: 'تم صرف العمولة', invalidate: [financeKeys.all, ['finance', 'agency-commissions']] },
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p: Record<string, string> = {};
    const total = String(amount);
    if (byBank) bankProblems(p, account, reference, total, charges);
    else cashProblems(p, box, total);
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    setProblems(p);
    if (Object.keys(p).length === 0) save.mutateAsync(undefined).then(onClose, () => undefined);
  };

  return (
    <Shell open={open} onClose={onClose} title={`صرف عمولة · ${groupName}`} saving={save.isPending} submitLabel="صرف" formId="commission-form">
      <form id="commission-form" noValidate onSubmit={submit} className="space-y-4">
        <div className="rounded-xl border border-line bg-surface-2 p-3">
          <div className="text-xs text-muted">المبلغ</div>
          <b className="text-xl text-gold" dir="ltr">
            {money(amount)}
          </b>
          <span className="ms-2 text-sm text-muted">{ids.length} إذن</span>
          {problems.amount && <p className="mt-1 text-sm text-danger">{problems.amount}</p>}
        </div>
        {cash && <PaySegment byBank={byBank} onChange={setByBank} />}
        {byBank ? (
          <BankFields
            banks={banks}
            accountId={accountId}
            setAccountId={setAccountId}
            method={method}
            setMethod={setMethod}
            reference={reference}
            setReference={setReference}
            charges={charges}
            setCharges={setCharges}
            problems={problems}
            accountLabel="دُفع من"
          />
        ) : (
          box && <div className="text-sm text-muted">من {box.name} · رصيد {money(box.balance, box.currency)}</div>
        )}
        <EntryDate label="التاريخ" type="date" value={date} max={today()} error={problems.date} onChange={(e) => setDate(e.target.value)} />
        <TextField label="ملاحظات (اختياري)" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <p className="text-xs text-muted">
          يُسجَّل «مصروف عمومي» على بند «عمولات» باسم {groupName}، ويمر بالاعتماد كأي مصروف. وإذا أُلغي المصروف تعود الأذونات مستحقة.
        </p>
      </form>
    </Shell>
  );
}
