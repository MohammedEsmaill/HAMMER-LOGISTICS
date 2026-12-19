import { Attachments } from './Attachments';
import { HandCoins, Scale } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { ComboField } from '@/components/ui/ComboField';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { useAction } from '@/lib/mutations';
import { financeKeys, money, STATUS, today, useAccounts } from './api';
import { custodyApi, useFees, type Fee, type FeeAdjustment, type FeePayment, type Statement } from './custody-api';
import { BeneficiaryPicker } from './BeneficiaryPicker';
import { useEditable } from './finance-helpers';
import { SelectField } from '@/components/ui/SelectField';
import { ApprovalTrail } from './MovementDrawers';
import { CorrectionNotice } from './CorrectionNotice';
import { BankPaymentFields, bankPaymentBody, bankPaymentOf, bankPaymentProblems, EMPTY_BANK_PAYMENT, type BankPaymentValue } from './BankPaymentFields';

/** The statement table: مدين / دائن / the balance after each line. */
export function StatementTable({ statement }: { statement: Statement }) {
  const cur = statement.currency;
  const b = Number(statement.totals.balance);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Box label="مدين" value={money(statement.totals.debit, cur)} tone="text-debit" />
        <Box label="دائن" value={money(statement.totals.credit, cur)} tone="text-credit" />
        <Box
          label={b > 0 ? 'رصيد مدين' : b < 0 ? 'مستحقات' : 'الرصيد'}
          value={money(Math.abs(b), cur)}
          tone={b > 0 ? 'text-warning' : b < 0 ? 'text-success' : 'text-gold'}
        />
      </div>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-muted">
            <tr>
              {['التاريخ', 'البيان', 'المرجع', 'مدين', 'دائن', 'الرصيد'].map((h) => (
                <th key={h} className="px-3 py-2 text-start font-medium whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {statement.lines.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <EmptyState compact text="لا توجد حركات" />
                </td>
              </tr>
            )}
            {statement.lines.map((l, i) => (
              <tr key={i} className="border-t border-line">
                <td className="px-3 py-2 whitespace-nowrap">{formatDate(l.date)}</td>
                <td className="px-3 py-2">
                  {l.description}
                  {l.approvalStatus && (
                    <span className="ms-2">
                      <Badge tone={STATUS[l.approvalStatus].tone}>{STATUS[l.approvalStatus].label}</Badge>
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 whitespace-nowrap text-muted">
                  <span dir="ltr">{l.reference}</span> · {l.fileNo}
                </td>
                <td className="px-3 py-2 font-semibold text-debit" dir="ltr">
                  {Number(l.debit) ? money(l.debit) : ''}
                </td>
                <td className="px-3 py-2 font-semibold text-credit" dir="ltr">
                  {Number(l.credit) ? money(l.credit) : ''}
                </td>
                <td className="px-3 py-2 font-bold" dir="ltr">
                  {money(l.balance)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Box({ label, value, tone = '' }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className={`text-lg font-bold ${tone}`} dir="ltr" style={{ textAlign: 'right' }}>
        {value}
      </div>
    </div>
  );
}

/** A clearer's fees per shipment: computed, adjusted, paid, left; pay or adjust from here. */
export function ClearerFeesPanel({ clearerId }: { clearerId: number }) {
  const { can } = useAuth();
  const { data } = useFees({ clearerId });
  const [paying, setPaying] = useState<Fee | null>(null);
  const [adjusting, setAdjusting] = useState<Fee | null>(null);
  if (!data?.items.length) return null;
  return (
    <section className="space-y-2">
      <h3 className="font-semibold text-gold">الأتعاب</h3>
      {data.items.map((f) => (
        <div key={f.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3 text-sm">
          <div className="min-w-40 flex-1">
            <div className="font-semibold">ملف {f.shipment.fileNo}</div>
            <div className="text-xs text-muted">
              {money(f.base)} + {money(f.extraRate)} × {f.containersCount - 1} · عهدة {f.custody.custodyNo}
            </div>
          </div>
          <div>
            الأتعاب <b dir="ltr">{money(f.total)}</b>
          </div>
          <div className="text-success">
            صُرف <b dir="ltr">{money(f.paid)}</b>
          </div>
          {Number(f.offset) > 0 && (
            <div className="text-success" title={f.offsets.map((o) => `${o.custody.custodyNo} (ملف ${o.custody.shipment.fileNo}): ${money(o.amount)}`).join('\n')}>
              خُصم من باقي العهد <b dir="ltr">{money(f.offset)}</b>
            </div>
          )}
          <div className={Number(f.remaining) > 0 ? 'text-warning' : 'text-muted'}>
            الباقي <b dir="ltr">{money(f.remaining)}</b>
          </div>
          {f.status === 'PAID' ? <Badge tone="success">مدفوعة</Badge> : <Badge tone="warning">غير مدفوعة</Badge>}
          {(can('finance.fees.pay') || can('finance.bank.record')) && f.status === 'UNPAID' && Number(f.remaining) > 0 && (
            <Button className="h-9 px-3 text-sm" icon={<HandCoins className="size-4" />} onClick={() => setPaying(f)}>
              صرف
            </Button>
          )}
          {can('finance.fees.adjust') && (
            <Button variant="ghost" className="h-9 px-3 text-sm" icon={<Scale className="size-4" />} onClick={() => setAdjusting(f)}>
              تسوية
            </Button>
          )}
        </div>
      ))}
      <FeePaymentDrawer fee={paying} payment={null} open={!!paying} onClose={() => setPaying(null)} />
      <AdjustFeeDrawer fee={adjusting} onClose={() => setAdjusting(null)} />
    </section>
  );
}

/** Pay a fee installment, or view / edit one (from the approvals screen). */
export function FeePaymentDrawer({ fee, payment, open, onClose }: { fee: Fee | null; payment: FeePayment | null; open: boolean; onClose: () => void }) {
  const { can } = useAuth();
  const cash = can('finance.fees.pay');
  const editable = useEditable(payment, cash ? 'finance.fees.pay' : 'finance.bank.record');
  const { data: accounts = [] } = useAccounts();
  const box = accounts.find((a) => a.type === 'CASH' && a.currency === 'EGP');
  // cash is the treasury's; the accountant pays from a bank only
  const sources = accounts.filter((a) => a.currency === 'EGP' && (a.isActive || a.id === payment?.account.id) && (cash || a.type === 'BANK'));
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
        : custodyApi.payFee({
            feeId: fee!.id,
            amount: Number(amount),
            accountId: Number(accountId),
            beneficiaryId: source?.type === 'BANK' ? Number(beneficiaryId) : undefined,
            ...(source?.type === 'BANK' ? { ...bankPaymentBody(pay), transferRef: pay.reference.trim() } : {}),
            paymentDate: date,
            notes: notes.trim() || undefined,
          }),
    { success: payment ? 'تم حفظ صرف الأتعاب' : 'تم صرف الأتعاب', invalidate: [financeKeys.all] },
  );
  useEffect(() => {
    if (!open) return;
    save.reset();
    setProblem('');
    setAmount(payment?.amount ?? fee?.remaining ?? '');
    setDate(payment?.paymentDate.slice(0, 10) ?? today());
    setNotes(payment?.notes ?? '');
    setAccountId(payment?.account.id ?? (cash ? (box?.id ?? '') : ''));
    setBeneficiaryId(payment?.beneficiary?.id ?? '');
    setPay(bankPaymentOf(payment, payment?.transferRef));
    setPayErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, payment, fee]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!(n > 0) || Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) return setProblem('أدخل مبلغاً صحيحاً');
    if (fee && n > Number(fee.remaining)) return setProblem(`أكبر من الباقي (${money(fee.remaining)})`);
    if (!payment && source && n > Number(source.balance)) return setProblem(`رصيد ${source.name} ${money(source.balance)} فقط`);
    if (!source) return setProblem('اختر الخزنة أو الحساب البنكي');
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
  const who = payment?.fee ?? fee;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={payment ? `صرف أتعاب #${payment.id}` : 'صرف أتعاب'}
      subtitle={who ? `${who.clearer.fullName} · ملف ${who.shipment.fileNo}` : undefined}
      footer={
        editable && (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button form="fee-pay-form" type="submit" loading={save.isPending}>
              {payment ? 'حفظ التعديل' : 'صرف'}
            </Button>
          </div>
        )
      }
    >
      <form id="fee-pay-form" noValidate onSubmit={submit} className="space-y-4">
        {fee && <p className="rounded-xl bg-surface-2 p-3 text-sm">الباقي من الأتعاب: <b dir="ltr">{money(fee.remaining, 'EGP')}</b></p>}
        <fieldset disabled={!editable} className="space-y-4">
          <SelectField
            label="الصرف من"
            options={sources.map((a) => ({ value: a.id, label: `${a.name} · ${money(a.balance, a.currency)}` }))}
            value={accountId}
            onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : '')}
          />
          {source?.type === 'BANK' && who && <BeneficiaryPicker value={beneficiaryId} onChange={setBeneficiaryId} clearer={who.clearer} />}
          {source?.type === 'BANK' && <BankPaymentFields value={pay} onChange={setPay} errors={payErrors} />}
          {/* paid once, the whole remaining */}
          <TextField label="المبلغ (جنيه)" dir="ltr" value={amount} readOnly disabled />
          <TextField label="التاريخ" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
          <TextField label="ملاحظات (اختياري)" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
          {payment && (
            <CorrectionNotice
              changes={accountMoved ? [{ label: 'الصرف من', from: payment.account.name, to: source?.name ?? '' }] : []}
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

/** CEO: raise or lower a fee, with the reason. */
function AdjustFeeDrawer({ fee, onClose }: { fee: Fee | null; onClose: () => void }) {
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [problem, setProblem] = useState('');
  const save = useAction(() => custodyApi.adjustFee({ feeId: fee!.id, amount: Number(amount), notes: notes.trim() }), {
    success: 'تم تسجيل التسوية',
    invalidate: [financeKeys.all],
  });
  useEffect(() => {
    if (!fee) return;
    save.reset();
    setAmount('');
    setNotes('');
    setProblem('');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [fee]);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!n || Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) return setProblem('أدخل مبلغاً (بالسالب للتخفيض)');
    if (fee && Number(fee.total) + n < Number(fee.paid)) return setProblem(`ستصبح الأتعاب أقل مما صُرف (${money(fee.paid)})`);
    if (notes.trim().length < 3) return setProblem('أدخل سبب التسوية');
    setProblem('');
    save.mutateAsync(undefined).then(onClose, () => undefined);
  };
  return (
    <Drawer
      open={!!fee}
      onClose={onClose}
      title="تسوية أتعاب"
      subtitle={fee ? `${fee.clearer.fullName} · ملف ${fee.shipment.fileNo} · الأتعاب الحالية ${money(fee.total)}` : undefined}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="fee-adjust-form" type="submit" loading={save.isPending}>
            تسجيل
          </Button>
        </div>
      }
    >
      <form id="fee-adjust-form" noValidate onSubmit={submit} className="space-y-4">
        <TextField label="المبلغ" type="number" step="0.01" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <TextField label="السبب" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}
        {save.error ? <ErrorBox error={save.error} /> : null}
      </form>
    </Drawer>
  );
}

/** A fee adjustment, read-only (the approvals screen opens it). */
export function FeeAdjustmentDrawer({ adjustment, open, onClose }: { adjustment: FeeAdjustment | null; open: boolean; onClose: () => void }) {
  const { can } = useAuth();
  // the CEO's own adjustment is corrected here (a rejected one goes back to review); the containers' one follows the shipment
  const editable = useEditable(adjustment, 'finance.fees.adjust') && can('finance.fees.adjust') && adjustment?.reason === 'CEO_OVERRIDE';
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [problem, setProblem] = useState('');
  const save = useAction(
    () => custodyApi.updateAdjustment(adjustment!.id, { version: adjustment!.version, amount: Number(amount), notes: notes.trim() }),
    { success: 'تم حفظ التسوية', invalidate: [financeKeys.all] },
  );
  useEffect(() => {
    if (!open || !adjustment) return;
    save.reset();
    setProblem('');
    setAmount(adjustment.amount);
    setNotes(adjustment.notes ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, adjustment]);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^-?\d+(\.\d{1,2})?$/.test(amount.trim()) || Number(amount) === 0) return setProblem('أدخل مبلغاً موجباً أو سالباً (لا يكون صفراً)');
    if (notes.trim().length < 3) return setProblem('اكتب سبب التسوية');
    setProblem('');
    save.mutateAsync(undefined).then(onClose, () => undefined);
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={adjustment ? `تسوية أتعاب #${adjustment.id}` : 'تسوية أتعاب'}
      footer={
        editable && (
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            <Button form="adjustment-form" type="submit" loading={save.isPending}>
              حفظ التعديل
            </Button>
          </div>
        )
      }
    >
      {adjustment && (
        <div className="space-y-4">
          <div className="space-y-2 rounded-xl bg-surface-2 p-4 text-sm">
            <div>
              {adjustment.fee.clearer.fullName} · ملف {adjustment.fee.shipment.fileNo}
            </div>
            {!editable && (
              <>
                <div className="text-lg font-bold" dir="ltr" style={{ textAlign: 'right' }}>
                  {Number(adjustment.amount) > 0 ? '+' : ''}
                  {money(adjustment.amount, 'EGP')}
                </div>
                <div className="text-muted">
                  {adjustment.reason === 'CONTAINERS_CHANGED'
                    ? `تغيّر عدد الحاويات من ${adjustment.containersFrom} إلى ${adjustment.containersTo}`
                    : adjustment.notes}
                </div>
              </>
            )}
          </div>
          {editable && (
            <form id="adjustment-form" noValidate onSubmit={submit} className="space-y-4">
              <TextField
                label="المبلغ (+ زيادة / − تخفيض)"
                dir="ltr"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.-]/g, ''))}
              />
              <TextField label="السبب" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
              {problem && <p className="text-sm text-danger">{problem}</p>}
              {save.error ? <ErrorBox error={save.error} /> : null}
            </form>
          )}
          <ApprovalTrail doc={adjustment} history="FEE_ADJUSTMENT" />
        </div>
      )}
    </Drawer>
  );
}

/** "صرف أتعاب" from the journal: the shipments whose clearer custody is settled and fee not paid yet. */
export function PickFeeDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, isLoading } = useFees({ unpaid: true }, open);
  const [feeId, setFeeId] = useState<number | ''>('');
  const [paying, setPaying] = useState<Fee | null>(null);
  useEffect(() => {
    if (open) setFeeId('');
  }, [open]);
  const fees = data?.items ?? [];
  return (
    <>
      <Drawer open={open && !paying} onClose={onClose} title="صرف أتعاب">
        <div className="space-y-4">
          <ComboField
            label="الشحنة"
            placeholder={isLoading ? 'جارٍ التحميل...' : 'اختر الشحنة'}
            options={fees.map((f) => ({ value: f.id, label: `${f.shipment.fileNo} · ${f.clearer.fullName} · الباقي ${money(f.remaining, 'EGP')}` }))}
            value={feeId}
            onChange={(v) => {
              const fee = fees.find((f) => f.id === Number(v));
              setFeeId(v === '' ? '' : Number(v));
              if (fee) setPaying(fee);
            }}
            empty="لا توجد أتعاب بانتظار الصرف"
          />
          {!isLoading && fees.length === 0 && <p className="text-sm text-muted">لا توجد شحنات صُفّيت عهدتها ولم تُصرف أتعابها بعد.</p>}
        </div>
      </Drawer>
      <FeePaymentDrawer
        fee={paying}
        payment={null}
        open={!!paying}
        onClose={() => {
          setPaying(null);
          onClose();
        }}
      />
    </>
  );
}
