import { EntryDate } from './EntryDate';
import { ChargesSummary } from './ChargesSummary';
import { useQuery } from '@tanstack/react-query';
import { HandCoins, MessageCircle, Pencil } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth, useIsTopManager } from '@/auth/auth-context';
import { ReportButton } from '@/components/report/ReportButton';
import type { TableReport } from '@/components/report/table-report';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { tableExcelBlob } from '@/components/report/table-excel';
import { toast } from 'sonner';
import { useCompany } from './account-api';
import { ComboField } from '@/components/ui/ComboField';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { useAction } from '@/lib/mutations';
import { useClearerOptions } from '../shipments/api';
import { SearchInput } from '@/components/ui/SearchInput';
import { matchesAny } from '@/lib/search';
import { Attachments } from './Attachments';
import { BankPaymentFields, bankPaymentBody, bankPaymentOf, bankPaymentProblems, EMPTY_BANK_PAYMENT, type BankPaymentValue } from './BankPaymentFields';
import { BeneficiaryPicker } from './BeneficiaryPicker';
import { financeKeys, money, STATUS, today, useAccounts, type ApprovalStatus } from './api';
import { custodyApi, type FeePayment } from './custody-api';
import { useEditable } from './finance-helpers';
import { ApprovalTrail } from './MovementDrawers';
import { CorrectionNotice } from './CorrectionNotice';
import { SettlementDrawer } from './SettlementDrawer';
import { dueTone, sideOf, type ClearerPosition } from './settlement-api';
import type { ClearerTotals } from './custody-api';

/** The clearer's account, as the office's sheet: his balance, his open custodies, the net. */
export interface ClearerStatement {
  /** permitCopiesOnly: works on permit copies only, a custody balance his copies come off */
  holder: { type: 'CLEARER'; id: number; name: string; permitCopiesOnly?: boolean };
  opening: { balance: string; date: string | null };
  position: ClearerPosition;
  operations: { total: number; settled: number };
  totals?: ClearerTotals;
  /** his own screen: settlements and copies still being reviewed (not in his numbers yet) */
  waiting?: number;
  openCustodies: {
    id: number;
    custodyNo: string;
    shipmentId: number;
    fileNo: string;
    client: string;
    amount: string;
    issueDate: string;
    prior: boolean;
    days: number;
  }[];
  lines: {
    date: string;
    kind: 'OPENING' | 'SETTLEMENT' | 'PERMIT_COPY' | 'DEBIT_CARD' | 'PAYMENT';
    description: string;
    detail: string | null;
    reference: string;
    documentId: number | null;
    fileNo: string | null;
    shipmentId: number | null;
    /** له */
    credit: string;
    /** عليه / اتدفعله */
    debit: string;
    balance: string;
    approvalStatus: ApprovalStatus | null;
  }[];
  cards: { id: number; name: string; balance: string; isActive: boolean }[];
}

/** id: a clearer; 'me': the clearer's own account. */
export const useClearerStatement = (id: number | 'me' | null) =>
  useQuery({
    queryKey: ['finance', 'statement', 'clearers', id],
    queryFn: () => api.get<ClearerStatement>(id === 'me' ? '/finance/ledgers/me' : `/finance/ledgers/clearers/${id}`),
    enabled: id !== null,
  });

const abs = (v: string | number) => money(Math.abs(Number(v)), 'EGP');

export const clearerStatementReport = (st: ClearerStatement): TableReport => ({
  title: `كشف حساب المستخلص ${st.holder.name}`,
  filters: [],
  summary: st.holder.permitCopiesOnly
    ? [
        // a permit-copy clearer: his custodies, his copies, and what is left either way
        { label: 'إجمالي العهد المصروفة', value: money(st.totals?.custodies ?? 0, 'EGP') },
        { label: `نسخ السماح المصفّاة (${st.totals?.copiesCount ?? 0})`, value: money(st.totals?.copies ?? 0, 'EGP') },
        Number(st.position.balance) <= 0
          ? { label: 'رصيد العهدة المتبقي معه', value: abs(st.position.balance) }
          : { label: 'مستحقات له', value: abs(st.position.balance) },
      ]
    : [
        {
          label: `إجمالي العهد المفتوحة (${st.position.openCount})`,
          value: money(st.position.openTotal, 'EGP'),
        },
        {
          label: 'المستحقات',
          value: `${money(st.position.balance, 'EGP')} ${sideOf(st.position.balance)}`,
        },
      ],
  signatures: true,
  sections: [
    {
      title: 'الحركات',
      columns: [
        { header: 'التاريخ', kind: 'date' },
        { header: 'البيان', width: 34 },
        { header: 'المرجع', width: 13 },
        { header: 'دائن', kind: 'money' },
        { header: 'مدين', kind: 'money' },
        { header: st.holder.permitCopiesOnly ? 'الرصيد' : 'المستحقات', kind: 'money' },
      ],
      rows: st.lines.map((l) => [l.date, [l.description, l.detail].filter(Boolean).join(' · '), l.reference, Number(l.credit) || null, Number(l.debit) || null, l.balance]),
      empty: 'لا توجد حركات بعد',
    },
    {
      title: 'العهد المفتوحة',
      columns: [
        { header: 'العهدة', width: 12 },
        { header: 'الملف', width: 12 },
        { header: 'العميل', width: 24 },
        { header: 'التاريخ', kind: 'date' },
        { header: 'أيام', kind: 'number' },
        { header: 'المبلغ', kind: 'money' },
      ],
      rows: st.openCustodies.map((c) => [`${c.custodyNo}${c.prior ? ' (سابقة)' : ''}`, c.fileNo, c.client, c.issueDate, c.days, c.amount]),
      totals: [['الإجمالي', '', '', null, null, st.position.openTotal]],
      empty: 'لا توجد عهد مفتوحة',
    },
  ],
});

/** The three numbers and the two tables; the office adds the buttons. */
export function ClearerStatementView({ st, office = false }: { st: ClearerStatement; office?: boolean }) {
  const { can } = useAuth();
  const top = useIsTopManager();
  const [settling, setSettling] = useState<number | null>(null);
  const [paying, setPaying] = useState<false | 'PAYMENT' | 'CUSTODY'>(false);
  // the lines by file, settlement, receipt or payment number, the description or the amount
  const [search, setSearch] = useState('');
  const shownLines = search ? st.lines.filter((l) => matchesAny([l.description, l.detail, l.reference, l.fileNo, l.credit, l.debit], search)) : st.lines;
  const permit = !!st.holder.permitCopiesOnly;
  const [opening, setOpening] = useState(false);
  const [sending, setSending] = useState(false);
  const { user } = useAuth();
  const { data: company } = useCompany();
  // the same Excel as «تقرير», sent with a summary to the clearer's own WhatsApp
  const sendStatement = async () => {
    const file = await tableExcelBlob(clearerStatementReport(st), company!, user?.name || user?.email || '');
    const form = new FormData();
    form.append('file', file, 'statement.xlsx');
    const res = await api.upload<{ sentTo: string }>(`/finance/ledgers/clearers/${st.holder.id}/whatsapp`, form);
    toast.success(`تم إرسال الكشف إلى ${res.sentTo}`);
  };
  const mayPay = can('finance.fees.pay') || can('finance.bank.record');
  const b = Number(st.position.balance);

  const lineCols: Column<ClearerStatement['lines'][number]>[] = [
    {
      header: 'التاريخ',
      cell: (l) => <span className="whitespace-nowrap">{formatDate(l.date)}</span>,
    },
    {
      header: 'البيان',
      cell: (l) => (
        <div>
          <div className="font-semibold">{l.description}</div>
          {l.detail && <div className="text-xs text-muted">{l.detail}</div>}
        </div>
      ),
    },
    {
      header: 'المرجع',
      cell: (l) => <span dir="ltr" className="whitespace-nowrap">{l.reference || '—'}</span>,
    },
    {
      header: 'دائن',
      cell: (l) =>
        Number(l.credit) ? (
          <b className="text-success" dir="ltr">
            {money(l.credit, 'EGP')}
          </b>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      header: 'مدين',
      cell: (l) =>
        Number(l.debit) ? (
          <b className="text-danger" dir="ltr">
            {money(l.debit, 'EGP')}
          </b>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      header: permit ? 'الرصيد' : 'المستحقات',
      cell: (l) => (
        <span className="whitespace-nowrap">
          <b dir="ltr" className={dueTone(l.balance)}>{money(l.balance, 'EGP')}</b>
        </span>
      ),
    },
    {
      header: 'الحالة',
      cell: (l) => (l.approvalStatus ? <Badge tone={STATUS[l.approvalStatus].tone}>{STATUS[l.approvalStatus].label}</Badge> : null),
    },
  ];
  const openCols: Column<ClearerStatement['openCustodies'][number]>[] = [
    {
      header: 'العهدة',
      cell: (c) => (
        <span>
          <b>{c.custodyNo}</b> {c.prior && <Badge tone="muted">سابقة</Badge>}
        </span>
      ),
    },
    { header: 'الملف', cell: (c) => <span dir="ltr">{c.fileNo}</span> },
    { header: 'العميل', cell: (c) => c.client },
    {
      header: 'التاريخ',
      cell: (c) => <span className="whitespace-nowrap">{formatDate(c.issueDate)}</span>,
    },
    {
      header: 'منذ',
      cell: (c) => <span className={c.days > 30 ? 'font-semibold text-warning' : ''}>{c.days} يوم</span>,
    },
    {
      header: 'المبلغ',
      cell: (c) => <b dir="ltr">{money(c.amount, 'EGP')}</b>,
    },
  ];

  return (
    <div className="space-y-5">
      {!!st.waiting && (
        <p className="rounded-xl bg-surface-2 p-3 text-sm text-muted">{`هناك ${st.waiting} تصفية قيد المراجعة: ستظهر هنا وتُحتسب في مستحقاتك فور اعتمادها.`}</p>
      )}
      {permit ? (
        // a permit-copy clearer: his custodies make a balance his copies come off
        <div className="grid gap-3 sm:grid-cols-3">
          <Figure label="إجمالي العهد المصروفة" value={money(st.totals?.custodies ?? 0, 'EGP')} />
          <Figure label={`نسخ السماح المصفّاة (${st.totals?.copiesCount ?? 0})`} value={money(st.totals?.copies ?? 0, 'EGP')} hint="النسخ والإكراميات" />
          {b <= 0 ? (
            <Figure label="رصيد العهدة المتبقي معه" value={abs(b)} hint="عليه للشركة" tone="text-success" />
          ) : (
            <Figure label="مستحقات له" value={abs(b)} hint="تجاوزت النسخ العهد: تُصرف له من «سداد مستحقات»" tone="text-danger" />
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Figure label={`إجمالي العهد المفتوحة (${st.position.openCount})`} value={money(st.position.openTotal, 'EGP')} hint="لم تُصفَّ بعد" />
          <Figure label="المستحقات" value={money(b, 'EGP')} hint={sideOf(b)} tone={dueTone(b)} />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <span>
          {permit ? <span className="me-2 rounded-full border border-gold/40 px-2 py-0.5 text-xs text-gold">نسخ السماح</span> : null}
          {st.operations.total} شحنة · {st.operations.settled} تمت تصفيتها
          {Number(st.opening.balance) !== 0 &&
            ` · رصيد افتتاحي ${abs(st.opening.balance)} ${sideOf(st.opening.balance)}${st.opening.date ? ` (${formatDate(st.opening.date)})` : ''}`}
        </span>
        {office && (
          <div className="flex gap-2">
            {top && (
              <Button variant="ghost" className="h-9 px-3 text-sm" onClick={() => setOpening(true)}>
                <Pencil className="size-4" /> الرصيد الافتتاحي
              </Button>
            )}
            <Button variant="ghost" className="h-9 px-3 text-sm" onClick={() => setSending(true)}>
              <MessageCircle className="size-4" /> أرسل الكشف على واتساب
            </Button>
            {mayPay && permit && (
              <Button className="h-9 px-3 text-sm" onClick={() => setPaying('CUSTODY')}>
                <HandCoins className="size-4" /> صرف عهدة
              </Button>
            )}
            {mayPay && (
              <Button variant={permit ? 'ghost' : 'primary'} className="h-9 px-3 text-sm" onClick={() => setPaying('PAYMENT')}>
                <HandCoins className="size-4" /> {permit ? 'سداد مستحقات' : 'سداد للمستخلص'}
              </Button>
            )}
          </div>
        )}
        <ConfirmDialog
          open={sending}
          title="كشف الحساب على واتساب"
          message={`سيُرسل إلى ${st.holder.name} على واتساب: ملخص حسابه (العهد المفتوحة والمستحقات وآخر حركاته) وملف Excel بالكشف كاملاً.`}
          confirmLabel="ابعت"
          danger={false}
          onConfirm={sendStatement}
          onClose={() => setSending(false)}
        />
      </div>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-gold">الحركات</h3>
          <div className="flex flex-wrap items-center gap-3">
            {search && (
              <span className="rounded-full border border-line px-3 py-1 text-xs text-muted">
                الحركات المطابقة: {shownLines.length} · دائن {money(shownLines.reduce((t, l) => t + Number(l.credit), 0), 'EGP')} · مدين{' '}
                {money(shownLines.reduce((t, l) => t + Number(l.debit), 0), 'EGP')}
              </span>
            )}
            <SearchInput value={search} onChange={setSearch} placeholder="رقم الملف أو التصفية أو الإيصال أو السداد أو البيان" />
          </div>
        </div>
        <DataTable
          columns={lineCols}
          rows={shownLines}
          rowKey={(l) => `${l.kind}-${l.documentId ?? 0}-${l.date}`}
          empty={search ? 'لا توجد حركات مطابقة للبحث' : 'لا توجد حركات بعد'}
          onRowClick={office ? (l) => l.kind === 'SETTLEMENT' && l.shipmentId && setSettling(l.shipmentId) : undefined}
        />
      </section>

      {/* a permit-copy clearer's custodies are on no shipment: they are in the balance */}
      {!permit && (
        <section className="space-y-2">
          <h3 className="font-semibold text-gold">العهد المفتوحة</h3>
          <DataTable columns={openCols} rows={st.openCustodies} rowKey={(c) => c.id} empty="لا توجد عهد مفتوحة" onRowClick={office ? (c) => setSettling(c.shipmentId) : undefined} />
        </section>
      )}

      {st.cards.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold text-gold">كروت الفيزا</h3>
          <div className="grid gap-2 sm:grid-cols-3">
            {st.cards.map((c) => (
              <div key={c.id} className="rounded-xl border border-line bg-surface-2 p-3">
                <div className="text-sm">{c.name}</div>
                <b dir="ltr">{money(c.balance, 'EGP')}</b>
                {!c.isActive && <span className="ms-2 text-xs text-muted">موقوف</span>}
              </div>
            ))}
          </div>
        </section>
      )}

      {office && (
        <>
          <SettlementDrawer shipmentId={settling} onClose={() => setSettling(null)} />
          <ClearerPaymentDrawer clearer={{ id: st.holder.id, fullName: st.holder.name }} payment={null} kind={paying || 'PAYMENT'} open={!!paying} onClose={() => setPaying(false)} />
          <OpeningDrawer st={st} open={opening} onClose={() => setOpening(false)} />
        </>
      )}
    </div>
  );
}

function Figure({ label, value, hint, tone = '' }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className={`text-xl font-bold ${tone}`} dir="ltr" style={{ textAlign: 'right' }}>
        {value}
      </div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

/** CEO: the balance carried from the sheet (له + / عليه −). */
function OpeningDrawer({ st, open, onClose }: { st: ClearerStatement; open: boolean; onClose: () => void }) {
  const [amount, setAmount] = useState('');
  const [side, setSide] = useState<'له' | 'عليه'>('له');
  const [date, setDate] = useState(today());
  const [problem, setProblem] = useState('');
  useEffect(() => {
    if (!open) return;
    const v = Number(st.opening.balance);
    setAmount(v ? String(Math.abs(v)) : '');
    setSide(v < 0 ? 'عليه' : 'له');
    setDate(st.opening.date?.slice(0, 10) ?? today());
    setProblem('');
  }, [open, st]);
  const save = useAction(
    () =>
      api.patch(`/clearers/${st.holder.id}/opening`, {
        openingBalance: (side === 'عليه' ? -1 : 1) * Number(amount || 0),
        openingDate: date,
      }),
    { success: 'تم حفظ الرصيد الافتتاحي', invalidate: [financeKeys.all] },
  );
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`الرصيد الافتتاحي · ${st.holder.name}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button
            loading={save.isPending}
            onClick={() => {
              if (amount && !/^\d+(\.\d{1,2})?$/.test(amount)) return setProblem('أدخل مبلغاً صحيحاً');
              save.mutateAsync(undefined).then(onClose, () => undefined);
            }}
          >
            حفظ
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="rounded-xl bg-surface-2 p-3 text-sm">رصيده من الشيت قبل النظام. تُسجَّل العهد التي معه حالياً تلقائياً كـ «عهدة سابقة» على شحناتها.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="المبلغ" dir="ltr" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} error={problem} />
          <SelectField
            label="الرصيد"
            options={[
              { value: 'له', label: 'دائن (مستحق للمستخلص)' },
              { value: 'عليه', label: 'مدين (مستحق للشركة)' },
            ]}
            value={side}
            onChange={(e) => setSide(e.target.value as 'له' | 'عليه')}
          />
        </div>
        <TextField label="بتاريخ" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
        {save.error ? <ErrorBox error={save.error} /> : null}
      </div>
    </Drawer>
  );
}

/** «سداد للمستخلص»: a lump sum off his balance, from cash or a bank (to his account). */
export function ClearerPaymentDrawer({
  clearer,
  payment,
  kind: asked = 'PAYMENT',
  open,
  onClose,
}: {
  clearer?: { id: number; fullName: string };
  payment: FeePayment | null;
  /** CUSTODY: a permit-copy clearer's custody (his copies come off it) */
  kind?: 'PAYMENT' | 'CUSTODY';
  open: boolean;
  onClose: () => void;
}) {
  const { can } = useAuth();
  const kind = payment?.kind ?? asked;
  const custody = kind === 'CUSTODY';
  const cash = can('finance.fees.pay');
  const editable = useEditable(payment, cash ? 'finance.fees.pay' : 'finance.bank.record');
  const { data: accounts = [] } = useAccounts();
  const { data: clearers = [] } = useClearerOptions();
  const box = accounts.find((a) => a.type === 'CASH' && a.currency === 'EGP');
  const sources = accounts.filter(
    (a) => a.currency === 'EGP' && a.type !== 'CARD' && a.ownership === 'COMPANY' && (a.isActive || a.id === payment?.account.id) && (cash || a.type === 'BANK'),
  );
  const [clearerId, setClearerId] = useState<number | ''>('');
  const who = payment?.clearer ?? clearer ?? clearers.find((c) => c.id === clearerId);
  const { data: st } = useClearerStatement(open && who ? who.id : null);
  const [accountId, setAccountId] = useState<number | ''>('');
  const [beneficiaryId, setBeneficiaryId] = useState<number | ''>('');
  const [pay, setPay] = useState<BankPaymentValue>(EMPTY_BANK_PAYMENT);
  const [payErrors, setPayErrors] = useState<Partial<Record<keyof BankPaymentValue, string>>>({});
  const source = accounts.find((a) => a.id === accountId);
  // an edit may correct the account it was paid from (reversed and posted again)
  const accountMoved = !!payment && !!accountId && accountId !== payment.account.id;
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const [problem, setProblem] = useState('');
  const save = useAction(
    () =>
      payment
        ? custodyApi.updateFeePayment(payment.id, {
            version: payment.version,
            ...(accountMoved ? { accountId: Number(accountId) } : {}),
            ...(source?.type === 'BANK' && beneficiaryId && beneficiaryId !== payment.beneficiary?.id ? { beneficiaryId: Number(beneficiaryId) } : {}),
            amount: Number(amount),
            paymentDate: date,
            notes: notes.trim() || null,
            ...(source?.type === 'BANK' ? { ...bankPaymentBody(pay), transferRef: pay.reference.trim() } : {}),
          })
        : custodyApi.payClearer({
            kind,
            clearerId: who!.id,
            amount: Number(amount),
            accountId: Number(accountId),
            beneficiaryId: source?.type === 'BANK' ? Number(beneficiaryId) : undefined,
            ...(source?.type === 'BANK' ? { ...bankPaymentBody(pay), transferRef: pay.reference.trim() } : {}),
            paymentDate: date,
            notes: notes.trim() || undefined,
          }),
    {
      success: payment ? 'تم حفظ التعديل' : custody ? 'تم تسجيل العهدة' : 'تم تسجيل السداد للمستخلص',
      invalidate: [financeKeys.all],
    },
  );
  useEffect(() => {
    if (!open) return;
    save.reset();
    setProblem('');
    setClearerId('');
    setAmount(payment?.amount ?? '');
    setDate(payment?.paymentDate.slice(0, 10) ?? today());
    setNotes(payment?.notes ?? '');
    setAccountId(payment?.account.id ?? (cash ? (box?.id ?? '') : ''));
    setBeneficiaryId(payment?.beneficiary?.id ?? '');
    setPay(bankPaymentOf(payment, payment?.transferRef));
    setPayErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, payment]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!who) return setProblem('اختر المستخلص');
    if (!(n > 0) || !/^\d+(\.\d{1,2})?$/.test(amount)) return setProblem('أدخل مبلغاً صحيحاً');
    if (!source) return setProblem('اختر الخزنة أو الحساب البنكي');
    if (!payment && n > Number(source.balance)) return setProblem(`رصيد ${source.name} ${money(source.balance)} فقط`);
    if (source.type === 'BANK' && !beneficiaryId) return setProblem('اختر حساب المستخلص الذي ستحوّل إليه');
    if (source.type === 'BANK') {
      const p = bankPaymentProblems(pay);
      setPayErrors(p);
      if (Object.keys(p).length) return setProblem('أكمل بيانات الدفع من البنك');
    }
    if (!date || date > today()) return setProblem('التاريخ مطلوب، ولا يجوز أن يكون في المستقبل');
    setProblem('');
    save.mutateAsync(undefined).then(onClose, () => undefined);
  };
  const balance = st ? Number(st.position.balance) : null;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={custody ? (payment ? `عهدة نسخ سماح FP-${payment.id}` : 'صرف عهدة نسخ سماح') : payment ? `سداد للمستخلص FP-${payment.id}` : 'سداد للمستخلص'}
      subtitle={who?.fullName}
      footer={
        editable && (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button form="clearer-pay-form" type="submit" loading={save.isPending}>
              {payment ? 'حفظ التعديل' : custody ? 'صرف العهدة' : 'سداد'}
            </Button>
          </div>
        )
      }
    >
      <form id="clearer-pay-form" noValidate onSubmit={submit} className="space-y-4">
        {payment && <ChargesSummary amount={payment.amount} charges={payment.bankCharges} />}
        <fieldset disabled={!editable} className="space-y-4">
          {!payment && !clearer && (
            <ComboField
              label="المستخلص"
              // a permit-copy custody is for the permit-copy clearers only
              options={clearers
                .filter((c) => !custody || c.permitCopiesOnly)
                .map((c) => ({
                  value: c.id,
                  label: c.fullName,
                }))}
              value={clearerId}
              onChange={(v) => setClearerId(v === '' ? '' : Number(v))}
            />
          )}
          {balance !== null && custody && (
            // his custody balance: what he holds of ours (his balance below zero)
            <p className="rounded-xl bg-surface-2 p-3 text-sm">
              رصيد العهدة: <b dir="ltr">{money(Math.max(0, -balance), 'EGP')}</b>
              {!payment && Number(amount) > 0 && (
                <>
                  {' '}
                  ← بعد العهدة <b dir="ltr">{money(Math.max(0, Number(amount) - balance), 'EGP')}</b>
                </>
              )}
              {balance > 0 && <span className="block text-xs text-muted">له مستحقات {money(balance, 'EGP')}: تُخصم من العهدة أولاً</span>}
            </p>
          )}
          {balance !== null && !custody && (
            <p className="rounded-xl bg-surface-2 p-3 text-sm">
              المستحقات: <b dir="ltr" className={dueTone(balance)}>{money(balance, 'EGP')}</b>
              {!payment && Number(amount) > 0 && (
                <>
                  {' '}
                  ← بعد السداد <b dir="ltr" className={dueTone(balance - Number(amount))}>{money(balance - Number(amount), 'EGP')}</b>
                </>
              )}
            </p>
          )}
          <SelectField
            label="من"
            options={sources.map((a) => ({
              value: a.id,
              label: `${a.name} · ${money(a.balance, a.currency)}`,
            }))}
            value={accountId}
            onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : '')}
          />
          {source?.type === 'BANK' && who && <BeneficiaryPicker value={beneficiaryId} onChange={setBeneficiaryId} clearer={who} />}
          {source?.type === 'BANK' && <BankPaymentFields value={pay} onChange={setPay} errors={payErrors} />}
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="المبلغ (جنيه)" dir="ltr" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
            <EntryDate label="التاريخ" type="date" editing={!!payment} max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <TextField label="ملاحظات (اختياري)" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
          {payment && (
            <CorrectionNotice
              changes={accountMoved ? [{ label: 'من', from: payment.account.name, to: source?.name ?? '' }] : []}
              notes={[`يرجع المبلغ إلى ${payment.account.name} ويُخصم من ${source?.name ?? ''}`]}
            />
          )}
        </fieldset>
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}
        {save.error ? <ErrorBox error={save.error} /> : null}
        {payment && <Attachments type="FEE_PAYMENT" id={payment.id} />}
        {payment && <ApprovalTrail doc={payment} history="FEE_PAYMENT" />}
      </form>
    </Drawer>
  );
}


type ReportKind = 'open' | 'dues' | 'settlements' | 'cards' | 'items';
/** now: no period */
const NOW: ReportKind[] = ['open', 'dues'];
const REPORTS: Record<ReportKind, string> = {
  open: 'العهد المفتوحة',
  dues: 'تصفية المستحقات',
  settlements: 'تصفيات الفترة',
  cards: 'مصروفات الفيزا',
  items: 'بنود التصفية',
};
type Row = Record<string, string | number | boolean | null>;

/** The clearers' reports: pick one, a period and a clearer, then print or Excel. */
export function ClearerReports() {
  const { data: clearers = [] } = useClearerOptions();
  const [kind, setKind] = useState<ReportKind>('open');
  const [from, setFrom] = useState(today().slice(0, 8) + '01');
  const [to, setTo] = useState(today());
  const [clearerId, setClearerId] = useState<number | ''>('');
  const clearer = clearers.find((c) => c.id === clearerId);

  const build = async (): Promise<TableReport> => {
    const rows = await api.get<Row[]>(`/finance/ledgers/clearer-reports/${kind}`, {
      ...(NOW.includes(kind) ? {} : { from, to }),
      ...(clearerId ? { clearerId } : {}),
    });
    const n = (k: string) => rows.reduce((t, r) => t + Number(r[k] ?? 0), 0);
    const filters = [...(NOW.includes(kind) ? [] : [`من ${formatDate(from)} إلى ${formatDate(to)}`]), ...(clearer ? [`المستخلص: ${clearer.fullName}`] : [])];
    const base = { title: REPORTS[kind], filters, signatures: true };
    if (kind === 'open')
      return {
        ...base,
        summary: [{ label: `${rows.length} عهدة`, value: money(n('amount'), 'EGP') }],
        sections: [
          {
            columns: [
              { header: 'المستخلص', width: 20 },
              { header: 'العهدة', width: 14 },
              { header: 'الملف', width: 12 },
              { header: 'العميل', width: 22 },
              { header: 'التاريخ', kind: 'date' },
              { header: 'أيام', kind: 'number' },
              { header: 'المبلغ', kind: 'money' },
            ],
            rows: rows.map((r) => [r.clearer, `${r.custodyNo}${r.prior ? ' (سابقة)' : ''}`, r.fileNo, r.client, r.issueDate, r.days, r.amount] as never),
            totals: [['الإجمالي', '', '', '', null, null, n('amount')]],
            empty: 'لا توجد عهد مفتوحة',
          },
        ],
      };
    if (kind === 'dues')
      return {
        ...base,
        filters: [`حتى ${formatDate(today())}`, ...filters],
        summary: [
          { label: 'مستحقات العمليات المصفّاة', value: money(n('settledDues'), 'EGP') },
          { label: 'المسدد', value: money(n('paid'), 'EGP') },
          { label: 'المستحقات', value: money(n('balance'), 'EGP') },
          { label: 'عمليات مفتوحة', value: String(n('open')) },
        ],
        sections: [
          {
            columns: [
              { header: 'المستخلص', width: 20 },
              { header: 'العمليات', kind: 'number' },
              { header: 'المصفّاة', kind: 'number' },
              { header: 'المفتوحة', kind: 'number' },
              { header: 'نسبة التصفية', width: 10 },
              { header: 'العهد المفتوحة', kind: 'money' },
              { header: 'الرصيد الافتتاحي', kind: 'money' },
              { header: 'مستحقات المصفّاة', kind: 'money' },
              { header: 'المسدد', kind: 'money' },
              { header: 'المستحقات', kind: 'money' },
              { header: 'آخر سداد', kind: 'date' },
              { header: 'الموقف', width: 8 },
            ],
            rows: rows.map(
              (r) =>
                [r.clearer, r.operations, r.settled, r.open, r.ratio === null ? '—' : `${r.ratio}%`, r.openTotal, r.opening, r.settledDues, r.paid, r.balance, r.lastPaid, r.side] as never,
            ),
            totals: [['الإجمالي', n('operations'), n('settled'), n('open'), '', n('openTotal'), n('opening'), n('settledDues'), n('paid'), n('balance'), null, '']],
            empty: 'لا يوجد مستخلصون لهم حركات',
          },
        ],
      };
    if (kind === 'settlements')
      return {
        ...base,
        sections: [
          {
            columns: [
              { header: 'التاريخ', kind: 'date' },
              { header: 'التصفية', width: 12 },
              { header: 'المستخلص', width: 18 },
              { header: 'الملف', width: 12 },
              { header: 'الفئة', kind: 'money' },
              { header: 'نقدي', kind: 'money' },
              { header: 'فيزا', kind: 'money' },
              { header: 'العهد', kind: 'money' },
              { header: 'الفرق (+ له)', kind: 'money' },
            ],
            rows: rows.map((r) => [r.date, r.settlementNo, r.clearer, r.fileNo, r.fee, r.cashTotal, r.cardTotal, r.custodyTotal, r.difference] as never),
            totals: [['', 'الإجمالي', '', '', n('fee'), n('cashTotal'), n('cardTotal'), n('custodyTotal'), n('difference')]],
            empty: 'لا توجد تصفيات في الفترة',
          },
        ],
      };
    if (kind === 'cards')
      return {
        ...base,
        sections: [
          {
            columns: [
              { header: 'التاريخ', kind: 'date' },
              { header: 'الكارت', width: 18 },
              { header: 'المستخلص', width: 18 },
              { header: 'الملف', width: 12 },
              { header: 'البند', width: 16 },
              { header: 'الإيصال', width: 12 },
              { header: 'المبلغ', kind: 'money' },
              { header: 'العمولة', kind: 'money' },
            ],
            rows: rows.map((r) => [r.date, r.card, r.clearer, r.fileNo, r.item, r.reference, r.amount, r.commission] as never),
            totals: [['', 'الإجمالي', '', '', '', '', n('amount'), n('commission')]],
            empty: 'لا توجد مصروفات فيزا في الفترة',
          },
        ],
      };
    return {
      ...base,
      sections: [
        {
          columns: [
            { header: 'البند', width: 30 },
            { header: 'عدد الإيصالات', kind: 'number' },
            { header: 'الإجمالي', kind: 'money' },
          ],
          rows: rows.map((r) => [r.item, r.count, r.total] as never),
          totals: [['الإجمالي', n('count'), n('total')]],
          empty: 'لا توجد بنود في الفترة',
        },
      ],
    };
  };

  return (
    <div className="card mt-4 grid items-end gap-3 p-4 sm:grid-cols-[1.2fr_1fr_1fr_1.2fr_auto]">
      <SelectField
        label="تقرير"
        options={Object.entries(REPORTS).map(([value, label]) => ({
          value,
          label,
        }))}
        value={kind}
        onChange={(e) => setKind(e.target.value as ReportKind)}
      />
      <TextField label="من" type="date" value={from} disabled={NOW.includes(kind)} onChange={(e) => setFrom(e.target.value)} />
      <TextField label="إلى" type="date" value={to} disabled={NOW.includes(kind)} onChange={(e) => setTo(e.target.value)} />
      <SelectField
        label="المستخلص"
        placeholder="الكل"
        options={clearers.map((c) => ({ value: c.id, label: c.fullName }))}
        value={clearerId}
        onChange={(e) => setClearerId(e.target.value ? Number(e.target.value) : '')}
      />
      <ReportButton build={build} />
    </div>
  );
}
