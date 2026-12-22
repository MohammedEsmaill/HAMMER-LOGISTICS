import { ChargesBreakdown } from './BankChargesAmount';
import { personName } from '@/lib/format';
import { CardPaymentDrawer } from './CardDrawers';
import { CollectionDrawer } from './AccountActionDrawers';
import { TransportPaymentDrawer } from '../transport/TransportDrawers';
import { ArrowLeftRight, CalendarDays, Banknote, Building2, CreditCard, FileBarChart, FileText, DollarSign, HandCoins, HardHat, Landmark, Plus, Truck, UserRound, Receipt, RotateCcw, Ship, Stamp, Wallet, type LucideIcon } from 'lucide-react';
import { ClearerPaymentDrawer } from './ClearerLedger';
import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useAuth, useIsTopManager } from '@/auth/auth-context';
import { useListState, usePageSize } from '@/lib/use-list-state';
import type { Permission } from '@/auth/permissions';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { Badge, PageHeader } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/Pagination';
import { MultiSelect } from '@/components/ui/MultiSelect';
import { SearchInput } from '@/components/ui/SearchInput';
import { FilterCard } from '@/components/ui/FilterBar';
import { SelectField } from '@/components/ui/SelectField';
import { formatDate } from '@/lib/format';
import { CURRENCIES, money, STATUS, today, useAccounts, type ApprovalStatus, type Currency } from './api';
import { IssueCustodyDrawer } from './CustodyDrawers';
import { AccountantExpenseDrawer, CardFundingDrawer, ClearerCustodyDrawer, CustomsDutyDrawer, InterestDrawer, InternalTransferDrawer, ShippingLineDrawer, TreasuryTransferDrawer, UsdCashDrawer, type AccountantForm } from './AccountantForms';
import { DUTY_LABEL } from './custody-api';
import { DocumentDrawers, type OpenDocument } from './DocumentDrawers';
import { PartyMovementDrawer } from './PartyDrawers';
import {
  FLOWS,
  JOURNAL_TYPES,
  useJournal,
  useJournalAuthors,
  type Flow,
  type JournalQuery,
  type JournalRow,
  type JournalType,
} from './journal-api';
import { dayTitle, openJournalReport } from './journal-api';
import { JournalArchive } from './JournalArchive';
import { AWAITING_READ, DepositButtons, useAwaitingDeposits } from './DepositActions';
import { FormTabs } from '../shipments/FormTabs';
import { OtherDrawer, TransferDrawer } from './MovementDrawers';
import { AdvanceDrawer, SalaryDrawer } from './PayrollDrawers';
import { usePendingReceipts } from './receipts-api';
import { HistoryButton } from '../audit/HistoryButton';
import { useDirectClearerCustody } from './account-api';

type NewKind = 'TRANSFER' | 'OTHER' | 'EXPENSE' | 'CUSTODY' | 'SALARY' | 'ADVANCE' | 'PARTY' | 'AGENT' | 'WAY_OUT' | 'T_INTERNAL' | 'FEE' | 'PERMIT' | 'CARD' | 'TRUCK' | 'COLLECT' | 'CARD_FUND' | 'DUTY' | AccountantForm;

type Kind = { kind: NewKind; label: string; icon: LucideIcon; any: Permission[] };
const BANK = 'finance.bank.record' as const;

/** The accountant: every operation, from the bank only. */
const ACCOUNTANT_KINDS: Kind[] = [
  { kind: 'SHIP', label: 'تحويل لخط ملاحي', icon: Ship, any: [BANK] },
  { kind: 'DUTY', label: DUTY_LABEL, icon: Stamp, any: [BANK] },
  { kind: 'CLEARER', label: 'عهدة مستخلص', icon: HardHat, any: [BANK] },
  { kind: 'PERMIT', label: 'عهدة نسخ سماح', icon: FileText, any: ['finance.fees.pay', BANK] },
  { kind: 'EXPENSE' as NewKind, label: 'مصروف عمومي', icon: Receipt, any: [BANK] },
  { kind: 'TRANSFER', label: 'تحويل بين الحسابات', icon: ArrowLeftRight, any: [BANK] },
  { kind: 'INTERNAL', label: 'تحويل داخلي (الجهات)', icon: Building2, any: ['finance.parties.record'] },
  { kind: 'SALARY', label: 'مرتب', icon: Wallet, any: [BANK] },
  { kind: 'ADVANCE', label: 'سلفة', icon: HandCoins, any: [BANK] },
  { kind: 'FEE', label: 'سداد للمستخلص', icon: HardHat, any: ['finance.fees.pay', BANK] },
  { kind: 'CARD', label: 'إيصال فيزا (قبل التصفية)', icon: CreditCard, any: [BANK] },
  { kind: 'CARD_FUND', label: 'تغذية الفيزا', icon: CreditCard, any: [BANK, 'finance.movements.create'] },
  { kind: 'TRUCK', label: 'صرف لمورد النقل', icon: Truck, any: [BANK] },
  { kind: 'COLLECT', label: 'تحصيل من عميل', icon: HandCoins, any: [BANK] },
  { kind: 'INTEREST', label: 'عائد دائن', icon: Landmark, any: [BANK] },
  { kind: 'OTHER', label: 'معاملة أخرى', icon: Banknote, any: [BANK] },
];

/** The treasury manager: his own forms, cash or bank. */
const TREASURY_KINDS: Kind[] = [
  { kind: 'SHIP', label: 'تحويل لخط ملاحي', icon: Ship, any: ['finance.custody.manage'] },
  { kind: 'DUTY', label: DUTY_LABEL, icon: Stamp, any: ['finance.custody.manage'] },
  { kind: 'CLEARER', label: 'عهدة مستخلص', icon: HardHat, any: ['finance.custody.manage'] },
  { kind: 'PERMIT', label: 'عهدة نسخ سماح', icon: FileText, any: ['finance.fees.pay', BANK] },
  { kind: 'AGENT', label: 'عهدة مندوب', icon: UserRound, any: ['finance.custody.manage'] },
  { kind: 'WAY_OUT', label: 'معاملة دولاري (الخزنة)', icon: DollarSign, any: ['finance.custody.manage'] },
  { kind: 'EXPENSE', label: 'مصروف عمومي', icon: Receipt, any: ['finance.expenses.manage'] },
  { kind: 'T_INTERNAL', label: 'تحويل داخلي', icon: Building2, any: ['finance.movements.create'] },
  { kind: 'SALARY', label: 'مرتب', icon: Wallet, any: ['finance.payroll.manage'] },
  { kind: 'ADVANCE', label: 'سلفة', icon: HandCoins, any: ['finance.payroll.manage'] },
  { kind: 'FEE', label: 'سداد للمستخلص', icon: HardHat, any: ['finance.fees.pay', BANK] },
  { kind: 'CARD', label: 'إيصال فيزا (قبل التصفية)', icon: CreditCard, any: ['finance.custody.manage'] },
  { kind: 'CARD_FUND', label: 'تغذية الفيزا', icon: CreditCard, any: [BANK, 'finance.movements.create'] },
  { kind: 'TRUCK', label: 'صرف لمورد النقل', icon: Truck, any: ['finance.custody.manage'] },
];

/** The CEO and the accounts manager: every operation, cash or bank. */
const ALL_KINDS: Kind[] = [
  { kind: 'SHIP', label: 'تحويل لخط ملاحي', icon: Ship, any: ['finance.custody.manage', BANK] },
  { kind: 'DUTY', label: DUTY_LABEL, icon: Stamp, any: ['finance.custody.manage', BANK] },
  { kind: 'CLEARER', label: 'عهدة مستخلص', icon: HardHat, any: ['finance.custody.manage', BANK] },
  { kind: 'PERMIT', label: 'عهدة نسخ سماح', icon: FileText, any: ['finance.fees.pay', BANK] },
  { kind: 'AGENT', label: 'عهدة مندوب', icon: UserRound, any: ['finance.custody.manage'] },
  { kind: 'WAY_OUT', label: 'معاملة دولاري (الخزنة)', icon: DollarSign, any: ['finance.custody.manage'] },
  { kind: 'EXPENSE', label: 'مصروف عمومي', icon: Receipt, any: ['finance.expenses.manage', BANK] },
  { kind: 'T_INTERNAL', label: 'تحويل داخلي', icon: Building2, any: ['finance.movements.create'] },
  { kind: 'SALARY', label: 'مرتب', icon: Wallet, any: ['finance.payroll.manage'] },
  { kind: 'ADVANCE', label: 'سلفة', icon: HandCoins, any: ['finance.payroll.manage'] },
  { kind: 'FEE', label: 'سداد للمستخلص', icon: HardHat, any: ['finance.fees.pay', BANK] },
  { kind: 'CARD', label: 'إيصال فيزا (قبل التصفية)', icon: CreditCard, any: ['finance.custody.manage', BANK] },
  { kind: 'CARD_FUND', label: 'تغذية الفيزا', icon: CreditCard, any: [BANK, 'finance.movements.create'] },
  { kind: 'TRUCK', label: 'صرف لمورد النقل', icon: Truck, any: ['finance.custody.manage', BANK] },
  { kind: 'COLLECT', label: 'تحصيل من عميل', icon: HandCoins, any: ['finance.collections.manage'] },
  { kind: 'INTEREST', label: 'عائد دائن', icon: Landmark, any: ['finance.movements.create', BANK] },
  { kind: 'OTHER', label: 'معاملة أخرى', icon: Banknote, any: ['finance.movements.create'] },
];

const EMPTY: JournalQuery = { page: 1, types: [], accountId: '', currency: '', status: '', flow: '', createdBy: '', search: '' };


/** The operations of the journal, as one table everywhere (today, a past day). */
export function JournalTable({
  rows,
  loading,
  error,
  empty,
  onOpen,
}: {
  rows: JournalRow[] | undefined;
  loading?: boolean;
  error?: unknown;
  empty: string;
  onOpen: (r: JournalRow) => void;
}) {
  const columns: Column<JournalRow>[] = [
    { header: 'التاريخ', cell: (r) => <span className="whitespace-nowrap">{formatDate(r.operationDate)}</span> },
    {
      header: 'المعاملة',
      cell: (r) => (
        <div className="whitespace-nowrap">
          {/* a transfer to a shipping line (TL…) is kept with the custodies, but is not one */}
          <div className="font-semibold">
            {r.type === 'CUSTODY' && r.ref.startsWith('TL') ? 'تحويل لخط ملاحي' : r.type === 'CUSTODY' && r.ref.startsWith('UD') ? 'معاملة دولاري' : r.type === 'CUSTODY' && r.ref.startsWith('CD') ? DUTY_LABEL : r.type === 'OTHER' && r.ref.startsWith('IR') ? 'عائد دائن' : JOURNAL_TYPES[r.type].label}
          </div>
          <div className="text-xs text-muted" dir="ltr">
            {r.ref}
          </div>
        </div>
      ),
    },
    {
      header: 'البيان',
      cell: (r) => (
        <div className="mx-auto max-w-80 min-w-48">
          {r.counterparty && <div className="font-medium">{r.counterparty}</div>}
          <div className={`line-clamp-2 text-sm text-muted ${r.approvalStatus === 'CANCELLED' && !r.cancelRow ? 'line-through' : ''}`}>{r.description || '—'}</div>
          {r.fileNo && <div className="text-xs text-gold">ملف {r.fileNo}</div>}
        </div>
      ),
    },
    {
      header: 'من ← إلى',
      cell: (r) => (
        <span className="text-sm whitespace-nowrap">
          {r.fromAccount?.name ?? '—'} <span className="text-gold">←</span> {r.toAccount?.name ?? '—'}
        </span>
      ),
    },
    {
      header: 'المبلغ',
      cell: (r) => (
        <div>
          <b dir="ltr" className={`whitespace-nowrap ${r.flow === 'IN' ? 'text-success' : r.flow === 'OUT' ? 'text-danger' : ''}`}>
            {r.flow === 'IN' ? '+' : r.flow === 'OUT' ? '−' : ''}
            {/* what left the account: a transfer's charges are on top of its amount */}
            {money(r.type === 'TRANSFER' ? Number(r.amount) + Number(r.bankCharges ?? 0) : r.amount, r.currency)}
          </b>
          {/* a transfer moved its amount, the charges on top; the others counted them in */}
          <ChargesBreakdown
            paid
            amount={r.type === 'TRANSFER' ? r.amount : Number(r.amount) - Number(r.bankCharges)}
            charges={r.bankCharges}
            onClient={r.chargesOnClient}
            currency={r.currency}
          />
        </div>
      ),
    },
    {
      header: 'الحالة',
      cell: (r) => (
        <div className="flex flex-col items-start gap-1">
          {r.cancelRow ? <Badge tone="danger">رجوع فلوس الإلغاء</Badge> : <Badge tone={STATUS[r.approvalStatus].tone}>{STATUS[r.approvalStatus].label}</Badge>}
          {r.deposit?.status === 'AWAITING' && <Badge tone="warning">بانتظار الإيداع</Badge>}
          {r.deposit?.status === 'BOUNCED' && <Badge tone="danger">ارتد</Badge>}
          {r.deposit?.status === 'DEPOSITED' && r.deposit.byId && r.deposit.date && <Badge tone="success">✓ أُودِع {formatDate(r.deposit.date)}</Badge>}
          {r.deposit && r.deposit.status !== 'BOUNCED' && (
            <DepositButtons
              compact
              doc={{ id: r.id, version: r.deposit.version, text: `${r.counterparty ?? ''} · ${r.description} · ${money(r.amount, r.currency)}` }}
              status={r.deposit.status}
              byId={r.deposit.byId}
            />
          )}
        </div>
      ),
    },
    { header: 'سجّلها', cell: (r) => <span className="text-sm text-muted">{personName(r.createdBy)}</span> },
  ];
  return <DataTable columns={columns} rows={rows} rowKey={(r) => `${r.type}-${r.id}${r.cancelRow ? '-c' : ''}`} loading={loading} error={error} empty={empty} onRowClick={onOpen} />;
}

/**
 * The journal: every money operation of the office, newest first, filtered and paged by
 * the server. The treasury manager records from here; the others read and report.
 */
export default function JournalPage() {
  const { can, canAny } = useAuth();
  const salaryData = canAny('finance.payroll.manage', 'finance.approve');
  // a link may open a closed day: /journal?tab=archive&day=2026-11-14
  const [params] = useSearchParams();
  const [view, setView] = useState<'today' | 'archive'>(params.get('tab') === 'archive' ? 'archive' : 'today');
  // the original receipts not received yet: whoever records operations, and the managers
  const recorder = canAny('finance.review', 'finance.manager_approve', 'finance.approve', 'finance.approved.edit', 'finance.edit.approved', 'finance.movements.create', 'finance.bank.record', 'finance.custody.manage', 'finance.custody.settle', 'finance.expenses.manage');
  const { data: pendingReceipts } = usePendingReceipts(recorder);
  const { data: deposits = [] } = useAwaitingDeposits(canAny(...AWAITING_READ));
  const [pageSize, setPageSize] = usePageSize();
  // the filters live in the address; the types as a comma list
  const [list, setList] = useListState(
    {
      page: 1,
      types: '',
      accountId: '' as number | '',
      currency: '' as Currency | '',
      status: '' as ApprovalStatus | '',
      flow: '' as Flow | '',
      createdBy: '' as number | '',
      search: '',
    },
    { numbers: ['accountId', 'createdBy'] },
  );
  const q: JournalQuery = { ...list, types: list.types ? (list.types.split(',') as JournalType[]) : [] };
  const day = today();
  // today's journal: only what happened today; a search looks in every day
  const searching = !!q.search;
  const { data, isLoading, error } = useJournal({ ...q, from: searching ? undefined : day, to: searching ? undefined : day, pageSize });
  const { data: accounts = [] } = useAccounts();
  const { data: authors = [] } = useJournalAuthors();
  const [open, setOpen] = useState<OpenDocument | null>(null);
  const [picker, setPicker] = useState(false);
  const [creating, setCreating] = useState<NewKind | null>(null);
  const set = (patch: Partial<JournalQuery>) =>
    setList({ ...patch, ...(patch.types ? { types: patch.types.join(',') } : {}) } as Partial<typeof list>);
  // the accountant records from the bank only
  const accountant = can('finance.bank.record') && !can('finance.movements.create') && !can('finance.custody.manage') && !can('finance.expenses.manage');
  // the CEO and the accounts manager (who approves last): everything; the treasury manager: his own forms
  const isTop = useIsTopManager();
  const everything = isTop || can('finance.approve');
  const treasury = can('finance.custody.manage') && !everything;
  // a clearer's custody straight from finance only when the CEO allows it (else «طلب عهدة»)
  const direct = useDirectClearerCustody();
  const newKinds = (accountant ? ACCOUNTANT_KINDS : treasury ? TREASURY_KINDS : ALL_KINDS).filter((k) => k.any.some((p) => can(p)) && (direct || k.kind !== 'CLEARER'));
  const typeOptions = (Object.keys(JOURNAL_TYPES) as JournalType[])
    .filter((t) => salaryData || !JOURNAL_TYPES[t].restricted)
    .map((t) => ({ value: t, label: JOURNAL_TYPES[t].label }));
  const filtered = JSON.stringify({ ...q, page: 1 }) !== JSON.stringify(EMPTY);


  // the old link to the receipts tab (alerts already sent): its own page now
  if (params.get('tab') === 'receipts') return <Navigate to="/pending?tab=receipts" replace />;

  return (
    <>
      <PageHeader
        title="اليوميات"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" icon={<FileBarChart className="size-4" />} onClick={() => openJournalReport(day, day, q)}>
              تقرير اليوم
            </Button>
            {newKinds.length > 0 && (
              <Button className="page-primary" icon={<Plus className="size-4" />} onClick={() => setPicker(true)}>
                معاملة جديدة
              </Button>
            )}
          </div>
        }
      />

      <div className="mb-4">
        <FormTabs
          tabs={[
            { key: 'today', label: 'يومية اليوم' },
            { key: 'archive', label: 'سجل اليوميات' },
          ]}
          active={view}
          onChange={setView}
          layoutId="journal-view"
        />
      </div>

      {/* what waits in «الحركات المعلقة»: a note here, the actions there */}
      {(deposits.length > 0 || (recorder && !!pendingReceipts?.length)) && (
        <Link to={deposits.length ? '/pending' : '/pending?tab=receipts'} className="card mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 p-3 text-sm hover:border-gold/50">
          {deposits.length > 0 && (
            <span className="flex items-center gap-2">
              <Landmark className="size-4 text-warning" />
              <span>
                <b>{deposits.length}</b> {deposits.length === 1 ? 'إيداع بانتظار التأكيد' : 'إيداعات بانتظار التأكيد'}
              </span>
            </span>
          )}
          {recorder && !!pendingReceipts?.length && (
            <span className="flex items-center gap-2">
              <Receipt className="size-4 text-warning" />
              <span>
                <b>{pendingReceipts.length}</b> {pendingReceipts.length === 1 ? 'إيصال أصلي لم يُستلم بعد' : 'إيصالات أصلية لم تُستلم بعد'}
              </span>
            </span>
          )}
          <span className="ms-auto text-gold">الحركات المعلقة ←</span>
        </Link>
      )}

      {view === 'archive' ? (
        <JournalArchive onOpen={setOpen} initialDay={params.get('day')} />
      ) : (
        <>
      <div className="card mb-4 flex flex-wrap items-center gap-3 p-4">
        <CalendarDays className="size-5 text-gold" />
        {searching ? (
          <span className="text-lg font-bold">نتائج البحث عن «{q.search}» في كل الأيام</span>
        ) : (
          <>
            <span className="text-lg font-bold">يومية {dayTitle(day)}</span>
            <Badge tone="success">مفتوحة</Badge>
            <span className="flex-1" />
            <HistoryButton kind="JOURNAL_DAY" id={day} title={`يومية ${dayTitle(day)}`} />
          </>
        )}
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        {(data?.totals.length ? data.totals : []).map((t) => (
          <div key={t.currency} className="card grid grid-cols-3 gap-2 p-4">
            <div>
              <div className="text-xs text-muted">وارد ({CURRENCIES[t.currency].label})</div>
              <div className="font-bold text-success" dir="ltr" style={{ textAlign: 'right' }}>
                {money(t.in, t.currency)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">منصرف</div>
              <div className="font-bold text-danger" dir="ltr" style={{ textAlign: 'right' }}>
                {money(t.out, t.currency)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">عدد المعاملات</div>
              <div className="font-bold">{t.count}</div>
            </div>
          </div>
        ))}
      </div>

      <FilterCard
        search={<SearchInput value={q.search ?? ''} onChange={(search) => set({ search })} placeholder="بحث بالاسم، رقم العملية، رقم الملف، المبلغ، الخزنة أو البنك، أو من سجّلها..." />}
        active={[(q.types ?? []).length, q.accountId, q.currency, q.flow, q.status, q.createdBy].filter(Boolean).length}
      >
        <div className="flex flex-wrap items-end gap-3">
          <MultiSelect
            label="فلترة حسب"
            className="w-72"
            options={typeOptions}
            value={q.types ?? []}
            onChange={(types) => set({ types })}
          />
          {filtered && (
            <Button variant="ghost" icon={<RotateCcw className="size-4" />} onClick={() => setList({ ...EMPTY, types: '' })}>
              مسح الفلاتر
            </Button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <SelectField
            label="الخزنة / الحساب"
            placeholder="الكل"
            options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            value={q.accountId}
            onChange={(e) => set({ accountId: e.target.value ? Number(e.target.value) : '' })}
          />
          <SelectField
            label="العملة"
            placeholder="الكل"
            options={Object.entries(CURRENCIES).map(([value, c]) => ({ value, label: c.label }))}
            value={q.currency}
            onChange={(e) => set({ currency: e.target.value as Currency | '' })}
          />
          <SelectField
            label="وارد / منصرف"
            placeholder="الكل"
            options={Object.entries(FLOWS).map(([value, f]) => ({ value, label: f.label }))}
            value={q.flow}
            onChange={(e) => set({ flow: e.target.value as Flow | '' })}
          />
          <SelectField
            label="الحالة"
            placeholder="كل الحالات"
            options={Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }))}
            value={q.status}
            onChange={(e) => set({ status: e.target.value as ApprovalStatus | '' })}
          />
          <SelectField
            label="سجّلها"
            placeholder="الكل"
            options={authors.map((a) => ({ value: a.id, label: personName(a) }))}
            value={q.createdBy}
            onChange={(e) => set({ createdBy: e.target.value ? Number(e.target.value) : '' })}
          />
        </div>
      </FilterCard>

      <JournalTable
        rows={data?.items}
        loading={isLoading}
        error={error}
        empty={filtered ? 'لا توجد معاملات مطابقة لهذا الفلتر' : 'لا توجد معاملات اليوم بعد'}
        onOpen={(r) => setOpen({ type: r.type, id: r.id })}
      />
      <div className="mt-4">
        <Pagination page={q.page} pageSize={pageSize} total={data?.total ?? 0} onChange={(page) => set({ page })} onPageSizeChange={(n) => (setPageSize(n), set({ page: 1 }))} />
      </div>
        </>
      )}

      <Drawer open={picker} onClose={() => setPicker(false)} title="معاملة جديدة">
        <div className="grid gap-3">
          {newKinds.map(({ kind, label, icon: Icon }) => (
            <button
              key={kind}
              type="button"
              onClick={() => {
                setPicker(false);
                setCreating(kind);
              }}
              className="card focus-ring flex items-center gap-3 p-4 text-start transition-colors hover:border-gold/50"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-gold/10 text-gold">
                <Icon className="size-5" />
              </span>
              <span className="font-bold">{label}</span>
            </button>
          ))}
        </div>
      </Drawer>

      <TransferDrawer transfer={null} open={creating === 'TRANSFER'} onClose={() => setCreating(null)} />
      <OtherDrawer movement={null} open={creating === 'OTHER'} onClose={() => setCreating(null)} />

      <ShippingLineDrawer open={creating === 'SHIP'} onClose={() => setCreating(null)} />
      <CustomsDutyDrawer open={creating === 'DUTY'} onClose={() => setCreating(null)} />
      <InterestDrawer open={creating === 'INTEREST'} onClose={() => setCreating(null)} />
      <ClearerCustodyDrawer open={creating === 'CLEARER'} onClose={() => setCreating(null)} cash={treasury || everything} />
      {/* the fixed list for everyone; cash too for who pays from the cash box */}
      <AccountantExpenseDrawer open={creating === 'EXPENSE'} onClose={() => setCreating(null)} cash={can('finance.expenses.manage')} />
      <IssueCustodyDrawer open={creating === 'AGENT'} onClose={() => setCreating(null)} holder="AGENT" title="عهدة مندوب" />
      <UsdCashDrawer open={creating === 'WAY_OUT'} onClose={() => setCreating(null)} />
      <TreasuryTransferDrawer open={creating === 'T_INTERNAL'} onClose={() => setCreating(null)} />
      <CardFundingDrawer open={creating === 'CARD_FUND'} onClose={() => setCreating(null)} />
      <ClearerPaymentDrawer payment={null} open={creating === 'FEE'} onClose={() => setCreating(null)} />
      <ClearerPaymentDrawer payment={null} kind="CUSTODY" open={creating === 'PERMIT'} onClose={() => setCreating(null)} />
      <CardPaymentDrawer payment={null} open={creating === 'CARD'} onClose={() => setCreating(null)} />
      <TransportPaymentDrawer payment={null} open={creating === 'TRUCK'} onClose={() => setCreating(null)} />
      <CollectionDrawer collection={null} open={creating === 'COLLECT'} onClose={() => setCreating(null)} />
      <InternalTransferDrawer open={creating === 'INTERNAL'} onClose={() => setCreating(null)} />
      <IssueCustodyDrawer open={creating === 'CUSTODY'} onClose={() => setCreating(null)} />
      <SalaryDrawer salary={null} open={creating === 'SALARY'} onClose={() => setCreating(null)} />
      <AdvanceDrawer advance={null} open={creating === 'ADVANCE'} onClose={() => setCreating(null)} />
      <PartyMovementDrawer movement={null} open={creating === 'PARTY'} onClose={() => setCreating(null)} />
      <DocumentDrawers open={open} onClose={() => setOpen(null)} />
    </>
  );
}
