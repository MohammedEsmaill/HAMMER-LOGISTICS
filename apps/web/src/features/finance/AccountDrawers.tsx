import { useEmployeeOptions } from '../employees/api';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDownLeft, ArrowUpRight, Undo2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { useIsCeo } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Switch } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/Pagination';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { useAction } from '@/lib/mutations';
import { useListState, usePageSize } from '@/lib/use-list-state';
import { money as moneyField } from '@/lib/schemas';
import { usePartyOptions } from './parties-api';
import { useClearerOptions } from '../shipments/api';
import { api } from '@/lib/api-client';
import { ReportButton } from '@/components/report/ReportButton';
import { allPages, filterWords, type TableReport } from '@/components/report/table-report';
import { CURRENCIES, financeApi, financeKeys, chargesWords, money, OTHER_KINDS, today, useLedger, type DocType, type Ledger, type LedgerLine, type MoneyAccount } from './api';

const accountNumber = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]{4,34}$/, 'رقم الحساب من 4 إلى 34 حرفاً أو رقماً (يمكن إدخال IBAN)');

const bankSchema = z.object({
  name: z.string().trim().min(2, 'أدخل اسم الحساب').max(100),
  bankName: z.string().trim().min(2, 'أدخل اسم البنك').max(100),
  accountNumber,
  currency: z.enum(['EGP', 'USD']),
  openingBalance: moneyField,
  /** CARD: the company's visa card (the form's choice; the account is the company's) */
  ownership: z.enum(['COMPANY', 'PERSONAL', 'CARD']),
  ownerPartyId: z.preprocess((v) => (v === '' || v === undefined ? undefined : v), z.coerce.number().int().optional()),
  /** فيزا أشخاص: the clearer who carries the card (empty: the company's) */
  holderClearerId: z.preprocess((v) => (v === '' || v === undefined || v === null ? undefined : v), z.coerce.number().int().optional()),
  /** or an employee */
  holderEmployeeId: z.preprocess((v) => (v === '' || v === undefined || v === null ? undefined : v), z.coerce.number().int().optional()),
  /** a card: its balance at or under this tells the accounts staff */
  lowBalanceAlert: z.preprocess((v) => (v === '' || v === undefined || v === null ? undefined : v), z.coerce.number().min(0, 'أدخل حداً صحيحاً').optional()),
  /** a card: funding it above this is refused (empty: no cap) */
  maxBalance: z.preprocess((v) => (v === '' || v === undefined || v === null ? undefined : v), z.coerce.number().positive('أدخل حداً صحيحاً').optional()),
});
/** A cash box has no bank and no account number. */
const cashSchema = bankSchema.extend({ bankName: z.string().optional(), accountNumber: z.string().optional() });
type BankIn = z.input<typeof bankSchema>;
type BankOut = z.output<typeof bankSchema>;

/** CEO: a new bank account, or an edit of any account (cash boxes: name and opening balance). */
export function AccountDrawer({ account, open, onClose }: { account: MoneyAccount | null; open: boolean; onClose: () => void }) {
  const isCash = account?.type === 'CASH';
  const { register, handleSubmit, reset, control, setError, setValue, formState } = useForm<BankIn, unknown, BankOut>({
    resolver: zodResolver(isCash ? cashSchema : bankSchema) as never,
  });
  const ownership = useWatch({ control, name: 'ownership' });
  const personal = (account?.ownership ?? ownership) === 'PERSONAL';
  const isCard = account ? account.type === 'CARD' : ownership === 'CARD';
  useEffect(() => {
    if (isCard && !account) setValue('currency', 'EGP');
  }, [isCard, account, setValue]);
  // who only sets the accounts up (the moderator) sees no figures: the opening balance stays as it is
  const noFigures = !!account && account.openingBalance === null;
  const isCeo = useIsCeo();
  const { data: parties = [] } = usePartyOptions(open && !account);
  const owners = parties.filter((p) => p.kind === 'OWNER');
  const { data: clearers = [] } = useClearerOptions();
  const { data: employees = [] } = useEmployeeOptions(undefined, open);
  // whose name a card is in: a clearer or an employee (or the company's own)
  const [holderKind, setHolderKind] = useState<'CLEARER' | 'EMPLOYEE'>('CLEARER');
  // a personal account has no opening balance: the hidden field holds 0
  useEffect(() => {
    if (personal || noFigures) setValue('openingBalance', 0 as unknown as BankIn['openingBalance']);
  }, [personal, noFigures, setValue]);
  const [active, setActive] = useState(true);
  const save = useAction(
    (f: BankOut) => {
      if (!account) {
        return financeApi.createBank({
          ...f,
          ownership: f.ownership === 'PERSONAL' ? 'PERSONAL' : 'COMPANY',
          card: f.ownership === 'CARD' || undefined,
          openingBalance: f.ownership === 'PERSONAL' ? 0 : f.openingBalance,
          ownerPartyId: f.ownership === 'PERSONAL' ? f.ownerPartyId : undefined,
          holderClearerId: f.ownership === 'CARD' && holderKind === 'CLEARER' ? f.holderClearerId : undefined,
          holderEmployeeId: f.ownership === 'CARD' && holderKind === 'EMPLOYEE' ? f.holderEmployeeId : undefined,
          lowBalanceAlert: f.ownership === 'CARD' ? f.lowBalanceAlert : undefined,
          maxBalance: f.ownership === 'CARD' ? f.maxBalance : undefined,
        });
      }
      const opening = !noFigures && Number(f.openingBalance) !== Number(account.openingBalance) ? f.openingBalance : undefined;
      return financeApi.updateAccount(account.id, {
        name: f.name,
        ...(isCash ? {} : { bankName: f.bankName, accountNumber: f.accountNumber }),
        openingBalance: opening,
        ...(isCash ? {} : { isActive: active }),
        ...(account.type === 'CARD'
          ? {
              holderClearerId: holderKind === 'CLEARER' ? (f.holderClearerId ?? null) : null,
              holderEmployeeId: holderKind === 'EMPLOYEE' ? (f.holderEmployeeId ?? null) : null,
              ...(f.lowBalanceAlert !== undefined && Number(f.lowBalanceAlert) !== Number(account.lowBalanceAlert) ? { lowBalanceAlert: f.lowBalanceAlert } : {}),
              ...((f.maxBalance ?? null) !== (account.maxBalance == null ? null : Number(account.maxBalance)) ? { maxBalance: f.maxBalance ?? null } : {}),
            }
          : {}),
      });
    },
    { success: account ? 'تم حفظ الحساب' : 'تمت إضافة الحساب البنكي', invalidate: [financeKeys.all] },
  );

  useEffect(() => {
    if (!open) return;
    save.reset();
    setActive(account?.isActive ?? true);
    reset({
      name: account?.name ?? '',
      bankName: account?.bankName ?? '',
      accountNumber: account?.accountNumber ?? '',
      currency: account?.currency ?? 'EGP',
      openingBalance: account?.openingBalance ?? (account ? 0 : ''),
      ownership: account?.ownership ?? 'COMPANY',
      ownerPartyId: account?.ownerParty?.id ?? '',
      holderClearerId: account?.holderClearer?.id ?? '',
      holderEmployeeId: account?.holderEmployee?.id ?? '',
      lowBalanceAlert: account?.lowBalanceAlert !== undefined ? Number(account.lowBalanceAlert) : 100000,
      maxBalance: account?.maxBalance != null ? Number(account.maxBalance) : '',
    } as unknown as BankIn);
    setHolderKind(account?.holderEmployee ? 'EMPLOYEE' : 'CLEARER');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when the drawer opens
  }, [open, account]);

  const e = formState.errors;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={account ? `تعديل ${account.name}` : personal ? 'حساب شخصي لمالك' : isCard ? 'فيزا جديدة' : 'حساب بنكي جديد'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="account-form" type="submit" loading={save.isPending}>
            حفظ
          </Button>
        </div>
      }
    >
      <form
        id="account-form"
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((f) => {
          if (!account && f.ownership === 'PERSONAL' && !f.ownerPartyId) return setError('ownerPartyId', { message: 'اختر المالك' });
          return save.mutateAsync(f).then(onClose, () => undefined);
        })}
      >
        {!account && (
          <>
            <SelectField
              label="نوع الحساب"
              options={[
                { value: 'COMPANY', label: 'حساب الشركة' },
                { value: 'CARD', label: 'فيزا (إيصالات الشحنات)' },
                { value: 'PERSONAL', label: 'حساب شخصي لمالك (قناة دفع)' },
              ]}
              {...register('ownership')}
            />
            {personal && (
              <>
                <SelectField
                  label="المالك"
                  placeholder={owners.length ? 'اختر...' : 'أضف المالك أولاً من الحسابات الداخلية'}
                  options={owners.map((p) => ({ value: p.id, label: p.name }))}
                  error={e.ownerPartyId?.message}
                  {...register('ownerPartyId')}
                />
                <p className="-mt-2 text-xs text-muted">يظهر في الحساب الشخصي الداخل والخارج فقط، وليس له رصيد ولا يدخل في إجمالي الخزن.</p>
              </>
            )}
          </>
        )}
        <TextField label="اسم الحساب" placeholder="البنك الأهلي - جنيه" error={e.name?.message} {...register('name')} />
        {!isCash && (
          <>
            <TextField label="اسم البنك" error={e.bankName?.message} {...register('bankName')} />
            <TextField label={isCard ? 'رقم الفيزا (آخر 4 أرقام)' : 'رقم الحساب / IBAN'} dir="ltr" error={e.accountNumber?.message} {...register('accountNumber')} />
            <SelectField
              label="العملة"
              disabled={!!account || isCard}
              title={account ? 'لا يمكن تغيير العملة' : undefined}
              options={Object.entries(CURRENCIES).map(([value, c]) => ({ value, label: c.label }))}
              {...register('currency')}
            />
          </>
        )}
        {isCard && (
          <>
            <div>
              <div className="mb-1.5 text-sm font-medium text-muted">صاحب الكارت</div>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1" role="radiogroup">
                {(
                  [
                    ['CLEARER', 'مستخلص'],
                    ['EMPLOYEE', 'موظف'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={holderKind === k}
                    onClick={() => setHolderKind(k)}
                    className={`focus-ring rounded-lg px-3 py-2 text-sm font-semibold ${holderKind === k ? 'gold-fill' : 'text-muted hover:text-ink'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {holderKind === 'CLEARER' ? (
              <SelectField
                label="المستخلص"
                placeholder="كارت الشركة (ليس باسم أحد)"
                options={clearers.map((c) => ({ value: c.id, label: c.fullName }))}
                {...register('holderClearerId')}
              />
            ) : (
              <SelectField
                label="الموظف"
                placeholder="اختر الموظف"
                options={employees.map((x) => ({ value: x.id, label: x.fullName }))}
                {...register('holderEmployeeId')}
              />
            )}
            <TextField
              label="تنبيه عند وصول الرصيد إلى"
              type="number"
              step="0.01"
              min={0}
              dir="ltr"
              hint="عند وصول رصيد الكارت إلى هذا الحد أو أقل، يصل تنبيه لمدير الحسابات والمحاسب والخزينة والمراجع العام، مرة واحدة حتى يُغذّى"
              error={e.lowBalanceAlert?.message}
              {...register('lowBalanceAlert')}
            />
            <TextField
              label="الحد الأقصى للرصيد (اختياري)"
              type="number"
              step="0.01"
              min={0}
              dir="ltr"
              hint="لا تُقبل تغذية تجعل الرصيد أكبر من هذا الحد، إلا بتأكيد المدير التنفيذي. يحدد أقصى خسارة لو فُقد الكارت"
              error={e.maxBalance?.message}
              {...register('maxBalance')}
            />
          </>
        )}
        {!personal && !noFigures && (
          <TextField
            label="الرصيد الافتتاحي"
            type="number"
            step="0.01"
            min={0}
            dir="ltr"
            hint={account ? (isCeo ? 'إذا كانت على الحساب حركات: يتغير رصيده وكل الأرصدة بعد كل حركة بنفس الفرق' : 'يُعدّل قبل أول حركة فقط، وبعدها يعدّله المدير التنفيذي') : undefined}
            error={e.openingBalance?.message}
            {...register('openingBalance')}
          />
        )}
        {account && !isCash && (
          <div className="flex items-center justify-between rounded-xl border border-line p-3">
            <div>
              <div className="font-semibold">الحساب نشط</div>
            </div>
            <Switch checked={active} onChange={setActive} label="الحساب نشط" />
          </div>
        )}
        {save.error ? <ErrorBox error={save.error} /> : null}
      </form>
    </Drawer>
  );
}

/** The amount, and under it what it is made of when the bank's charges are in it. */
function AmountWithCharges({ l, tone }: { l: LedgerLine; tone: string }) {
  const charges = Number(l.bankCharges);
  return (
    <div dir="ltr">
      <span className={tone}>{money(l.amount)}</span>
      {charges > 0 && (
        <div className="text-xs text-muted">
          {money(Number(l.amount) - charges)} + {money(charges)}
        </div>
      )}
    </div>
  );
}

/** A bank's charges line of its own, with whose it is when a shipment's transfer's. */
function ChargesBadge({ l }: { l: LedgerLine }) {
  const onClient = l.custody?.chargesOnClient;
  return (
    <>
      <span className="me-1 rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-xs font-semibold text-gold">🏦 عمولة البنك</span>
      {l.custody && onClient !== undefined && (
        <span className={`me-1 rounded-full px-2 py-0.5 text-xs font-semibold ${onClient ? 'bg-gold/15 text-gold' : 'bg-surface-2 text-muted'}`}>{onClient ? 'على العميل' : 'على الشركة'}</span>
      )}
    </>
  );
}

function describe(l: LedgerLine): string {
  if (l.transfer) {
    const t = l.transfer;
    return `${l.direction === 'IN' ? `من ${t.fromAccount.name}` : `إلى ${t.toAccount.name}`}${t.chequeNo ? ` · شيك ${t.chequeNo}` : ''}`;
  }
  if (l.otherMovement) return `${OTHER_KINDS[l.otherMovement.kind]} · ${l.otherMovement.reason}`;
  if (l.salary) return `${l.salary.employee.fullName} · ${l.salary.salaryMonth.slice(0, 7)}`;
  if (l.advance) return l.advance.employee.fullName;
  if (l.custody) return `${l.custody.custodyNo} · ملف ${l.custody.shipment.fileNo}`;
  if (l.collection) return `${l.collection.client.name} · ${l.collection.shipment ? `ملف ${l.collection.shipment.fileNo}` : 'على الحساب'}`;
  if (l.cardPayment) return `${l.cardPayment.expenseType.name} · ملف ${l.cardPayment.shipment.fileNo}${l.cardPayment.reference ? ` · إيصال ${l.cardPayment.reference}` : ''}`;
  if (l.assetTransaction) {
    const t = l.assetTransaction;
    return `${t.kind === 'SALE' ? 'بيع' : 'شراء'} ${t.asset.name} (${t.asset.assetNo})${t.party ? ` · ${t.party}` : ''}`;
  }
  if (l.transportPayment) return `صرف لمورد النقل · ${l.transportPayment.supplier.name}${l.transportPayment.reference ? ` · ${l.transportPayment.reference}` : ''}`;
  if (l.feePayment) {
    const p = l.feePayment;
    // a payment on a shipment's fee, or straight to the clearer (on his balance, or a custody)
    if (p.fee) return `أتعاب ${p.fee.clearer.fullName} · ملف ${p.fee.shipment.fileNo}`;
    return `${p.kind === 'CUSTODY' ? 'صرف عهدة' : 'سداد'} للمستخلص ${p.clearer?.fullName ?? ''}`;
  }
  if (l.partyMovement) return `${l.partyMovement.party.name}${l.partyMovement.payee ? ` · ${l.partyMovement.payee}` : ''}`;
  if (l.expense) return `${l.expense.expenseType.name} · ${l.expense.payee} · إيصال ${l.expense.receiptNo}`;
  return l.sourceLabel;
}

/** The document a statement line came from. */
export const lineDocument = (l: LedgerLine) => ({
  type: (l.source === 'CARD_PAYMENT' ? 'CARD' : l.source === 'TRANSPORT_PAYMENT' ? 'TRANSPORT' : l.source) as DocType,
  id: (l.transfer?.id ?? l.otherMovement?.id ?? l.salary?.id ?? l.advance?.id ?? l.expense?.id ?? l.custody?.id ?? l.feePayment?.id ?? l.collection?.id ?? l.partyMovement?.id ?? l.cardPayment?.id ?? l.transportPayment?.id ?? l.assetTransaction?.id)!,
});

/** The account statement: every line with its running balance, by period, page by page. */
/** The first day of this month (or the one before) to its last day, as yyyy-mm-dd. */
function monthRange(back: 0 | 1) {
  const now = today();
  const [y, m] = now.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 - back, 1));
  const last = new Date(Date.UTC(y, m - back, 0));
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(first), to: back ? iso(last) : now };
}

const PERIODS = [
  { key: 'today', label: 'اليوم', range: () => ({ from: today(), to: today() }) },
  { key: 'month', label: 'الشهر الحالي', range: () => monthRange(0) },
] as const;

const DIRECTIONS = [
  { key: '', label: 'الكل' },
  { key: 'IN', label: 'وارد' },
  { key: 'OUT', label: 'منصرف' },
] as const;

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`focus-ring h-9 rounded-full border px-4 text-sm transition-colors ${
        on ? 'border-gold/40 bg-gold/15 font-semibold text-gold' : 'border-line text-muted hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

function StatCard({ label, value, tone, hint }: { label: string; value: React.ReactNode; tone?: string; hint?: React.ReactNode }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-1 text-lg font-bold whitespace-nowrap sm:text-xl ${tone ?? ''}`} dir="ltr">
        {value}
      </div>
      {hint && <div className="mt-0.5 text-xs font-semibold text-gold">{hint}</div>}
    </div>
  );
}

export function AccountStatement({ account, onOpenLine }: { account: MoneyAccount; onOpenLine?: (l: LedgerLine) => void }) {
  const [pageSize, setPageSize] = usePageSize();
  const [{ from, to, direction, page }, setList] = useListState({ from: '', to: '', direction: '' as '' | 'IN' | 'OUT', page: 1 });
  const { data, isLoading, error } = useLedger(account.id, { from: from || undefined, to: to || undefined, page, direction: direction || undefined, pageSize });
  const setRange = (r: { from: string; to: string }) => setList(r);
  const setDirection = (d: '' | 'IN' | 'OUT') => setList({ direction: d });
  const setPage = (p: number) => setList({ page: p });
  const cur = account.currency;
  const period = PERIODS.find((p) => {
    const r = p.range();
    return r.from === from && r.to === to;
  })?.key;
  const setFrom = (v: string) => setList({ from: v });
  const setTo = (v: string) => setList({ to: v });
  // a lost card: a line dated after the day the bank was told
  const lostDay = account.lostAt ? new Date(account.lostAt).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }) : null;
  const afterReport = (l: LedgerLine) => !!lostDay && l.movementDate.slice(0, 10) > lostDay;

  const report = async (): Promise<TableReport> => {
    const q = { from: from || undefined, to: to || undefined, direction: direction || undefined };
    let totals: Ledger['totals'] = { in: '0', out: '0', count: 0 };
    const { items, truncated } = await allPages(async (p, size) => {
      const res = await api.get<Ledger>(`/finance/accounts/${account.id}/movements`, { ...q, page: p, pageSize: size });
      totals = res.totals;
      return res;
    });
    const personal = account.ownership === 'PERSONAL';
    return {
      title: `كشف حركة ${account.name} - ${CURRENCIES[cur].label}`,
      filters: filterWords([
        ['من', from],
        ['إلى', to],
        ['الحركة', direction && (direction === 'IN' ? 'وارد' : 'منصرف')],
      ]),
      summary: [
        { label: 'وارد الفترة', value: money(totals.in, cur) },
        { label: 'منصرف الفترة', value: money(totals.out, cur) },
        { label: 'عدد الحركات', value: String(totals.count) },
        ...(personal ? [] : [{ label: 'الرصيد الحالي', value: money(account.balance, cur) }]),
      ],
      truncated,
      signatures: true,
      sections: [
        {
          columns: [
            { header: 'التاريخ', kind: 'date' },
            { header: 'البيان', width: 46 },
            { header: 'وارد', kind: 'money' },
            { header: 'منصرف', kind: 'money' },
            ...(personal ? [] : [{ header: 'الرصيد', kind: 'money' as const }]),
          ],
          rows: items.map((l) => [
            l.movementDate,
            [`${l.reversalOfId ? 'قيد عكسي · ' : ''}${l.chargeOfId ? 'عمولة البنك · ' : ''}${l.sourceLabel} #${lineDocument(l).id} · ${describe(l)}`, l.chargeOfId ? '' : chargesWords(l)]
              .filter(Boolean)
              .join(' · '),
            l.direction === 'IN' ? l.amount : null,
            l.direction === 'OUT' ? l.amount : null,
            ...(personal ? [] : [l.balanceAfter]),
          ]),
          totals: [['', Number(totals.bankCharges) > 0 ? `الإجمالي · منها عمولات البنك ${money(totals.bankCharges, cur)}` : 'الإجمالي', totals.in, totals.out, ...(personal ? [] : [null])]],
          empty: 'لا توجد حركات في هذه الفترة',
        },
      ],
    };
  };

  const columns: Column<LedgerLine>[] = [
    {
      header: 'التاريخ',
      cell: (l) => (
        <span className="whitespace-nowrap">
          {formatDate(l.movementDate)}
          {/* a lost card: the lines after the bank was told are the bank's to answer for */}
          {afterReport(l) && <span className="ms-1 rounded-full bg-danger/10 px-2 py-0.5 text-xs font-semibold text-danger">بعد البلاغ</span>}
        </span>
      ),
    },
    {
      header: 'البيان',
      cell: (l) => (
        <div className="flex items-start gap-2">
          {l.reversalOfId ? (
            <Undo2 className="mt-0.5 size-4 shrink-0 text-warning" />
          ) : l.direction === 'IN' ? (
            <ArrowDownLeft className="mt-0.5 size-4 shrink-0 text-success" />
          ) : (
            <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-danger" />
          )}
          <div className="min-w-0">
            <div className="text-sm">
              {l.reversalOfId && <span className="text-warning">قيد عكسي · </span>}
              {l.chargeOfId && <ChargesBadge l={l} />}
              {l.sourceLabel} #{lineDocument(l).id}
            </div>
            <div className="truncate text-xs text-muted">{describe(l)}</div>
            {Number(l.bankCharges) > 0 && (
              <div className="text-xs font-semibold text-gold">
                🏦 منها عمولة البنك <span dir="ltr">{money(l.bankCharges)}</span>
              </div>
            )}
          </div>
        </div>
      ),
    },
    { header: 'وارد', cell: (l) => (l.direction === 'IN' ? <AmountWithCharges l={l} tone="text-success" /> : '') },
    { header: 'منصرف', cell: (l) => (l.direction === 'OUT' ? <AmountWithCharges l={l} tone="text-danger" /> : '') },
    // a personal account is a payment channel: no running balance
    ...(account.ownership === 'PERSONAL' ? [] : [{ header: 'الرصيد', cell: (l: LedgerLine) => <b dir="ltr">{money(l.balanceAfter)}</b> }]),
  ];

  return (
    <div className="space-y-4">
      {/* the current balance is in the page header above */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="وارد الفترة" value={money(data?.totals.in, cur)} tone="text-success" />
        <StatCard
          label="منصرف الفترة"
          value={money(data?.totals.out, cur)}
          tone="text-danger"
          hint={Number(data?.totals.bankCharges) > 0 ? <>🏦 منها عمولات البنك <span dir="ltr">{money(data?.totals.bankCharges, cur)}</span></> : undefined}
        />
        <StatCard label="عدد الحركات" value={data?.totals.count ?? 0} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <Chip key={p.key} on={period === p.key} onClick={() => setRange(p.range())}>
            {p.label}
          </Chip>
        ))}
        <span className="mx-1 h-6 w-px bg-line" aria-hidden />
        {DIRECTIONS.map((d) => (
          <Chip key={d.key} on={direction === d.key} onClick={() => setDirection(d.key)}>
            {d.label}
          </Chip>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <TextField label="من" type="date" className="w-44" value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField label="إلى" type="date" className="w-44" value={to} onChange={(e) => setTo(e.target.value)} />
        <div className="flex-1" />
        <ReportButton build={report} />
      </div>
      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(l) => l.id}
        loading={isLoading}
        error={error}
        empty={direction ? `لا يوجد ${direction === 'IN' ? 'وارد' : 'منصرف'} في هذه الفترة` : 'لا توجد حركات في هذه الفترة'}
        onRowClick={onOpenLine}
      />
      <Pagination page={page} pageSize={pageSize} total={data?.total ?? 0} onChange={setPage} onPageSizeChange={(n) => (setPageSize(n), setPage(1))} />
    </div>
  );
}
