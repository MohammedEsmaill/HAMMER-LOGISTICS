import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { FormTabs } from '../shipments/FormTabs';
import { PageHeader } from '@/components/ui/misc';
import { SearchInput } from '@/components/ui/SearchInput';
import { FilterBar } from '@/components/ui/FilterBar';
import { useIsPhone } from '@/lib/use-media';
import { SelectField } from '@/components/ui/SelectField';
import { formatDate } from '@/lib/format';
import { HistoryButton } from '../audit/HistoryButton';
import { CURRENCIES, money, type Currency } from './api';
import { AWAITING_READ, DepositButtons, useAwaitingDeposits, type AwaitingDeposit } from './DepositActions';
import { PendingReceiptsTable } from './PendingReceipts';
import { CustodyRequestsTable } from './CustodyRequests';
import { useWaitingCustodyRequests } from './custody-requests-api';
import { usePendingReceipts, type PendingReceipt } from './receipts-api';

const DAY_MS = 86_400_000;
const RECEIPT_READ = [
  'finance.review',
  'finance.manager_approve',
  'finance.approve',
  'finance.approved.edit', 'finance.edit.approved',
  'finance.movements.create',
  'finance.bank.record',
  'finance.custody.manage',
  'finance.custody.settle',
  'finance.expenses.manage',
] as const;

/** How long it has waited, in words. */
function since(iso: string) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS));
  if (days === 0) return 'اليوم';
  if (days === 1) return 'يوم';
  if (days === 2) return 'يومان';
  return days <= 10 ? `${days} أيام` : `${days} يومًا`;
}
const late = (iso: string) => Date.now() - new Date(iso).getTime() >= 2 * DAY_MS;
const kindOf = (d: AwaitingDeposit) => (d.method === 'CHEQUE' ? 'شيك' : 'تحويل بنكي');

/**
 * «الحركات المعلقة»: the transfers and cheques waiting for their deposit to be confirmed,
 * and the original receipts not received yet. The managers see all; the rest their own,
 * and confirm or receive them.
 */
/** A shipment's numbers to search by: its file, its bills of lading (house and master) and its certificate. */
const shipmentWords = (s: { fileNo: string; hblNumber?: string | null; mblNumber?: string | null; certificateNo?: string | null } | null) =>
  s ? [s.fileNo, s.hblNumber, s.mblNumber, s.certificateNo] : [];

export default function PendingPage() {
  const { canAny } = useAuth();
  const seesDeposits = canAny(...AWAITING_READ);
  const seesReceipts = canAny(...RECEIPT_READ);
  const seesRequests = canAny('custody.request', 'finance.review', 'finance.custody.manage', 'finance.bank.record');
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const tab: 'deposits' | 'receipts' | 'requests' =
    asked === 'requests' && seesRequests
      ? 'requests'
      : (asked === 'receipts' && seesReceipts) || !seesDeposits
        ? seesReceipts
          ? 'receipts'
          : 'requests'
        : 'deposits';
  const { data: requests = [] } = useWaitingCustodyRequests(seesRequests);
  const { data: deposits = [], isLoading } = useAwaitingDeposits(seesDeposits);
  const { data: receipts = [] } = usePendingReceipts(seesReceipts);
  const [search, setSearch] = useState('');
  const [recorder, setRecorder] = useState('');
  const [method, setMethod] = useState('');
  const [currency, setCurrency] = useState('');

  const q = search.trim().toLowerCase();
  const recorders = useMemo(() => {
    const names = new Map<number, string>();
    for (const r of tab === 'deposits' ? deposits : receipts) names.set(r.recordedBy.id, r.recordedBy.name);
    return [...names].map(([id, name]) => ({ value: id, label: name }));
  }, [tab, deposits, receipts]);

  const shownDeposits = deposits.filter(
    (d) =>
      (!recorder || d.recordedBy.id === Number(recorder)) &&
      (!method || d.method === method) &&
      (!currency || d.currency === currency) &&
      (!q || [d.client.name, d.chequeNo, d.amount, d.account.name, ...shipmentWords(d.shipment), `CL-${d.id}`].some((v) => v && String(v).toLowerCase().includes(q))),
  );
  const receiptFilter = (r: PendingReceipt) =>
    (!recorder || r.recordedBy.id === Number(recorder)) &&
    (!currency || r.currency === currency) &&
    (!q || [r.what, r.ref, r.receiptNo, r.amount, r.party, ...shipmentWords(r.shipment)].some((v) => v && String(v).toLowerCase().includes(q)));

  const columns: Column<AwaitingDeposit>[] = [
    { header: 'التاريخ', cell: (d) => formatDate(d.collectionDate) },
    {
      header: 'العميل',
      cell: (d) => (
        <div>
          <div className="font-medium">{d.client.name}</div>
          {d.shipment && (
            <div className="text-xs text-muted" dir="ltr">
              {d.shipment.fileNo}
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'النوع',
      cell: (d) => (
        <div>
          <div>{d.method === 'CHEQUE' ? `شيك ${d.chequeNo ?? ''}` : 'تحويل بنكي'}</div>
          {d.chequeDueDate && <div className="text-xs text-muted">استحقاق {formatDate(d.chequeDueDate)}</div>}
        </div>
      ),
    },
    { header: 'المبلغ', cell: (d) => <span dir="ltr">{money(d.amount, d.currency)}</span> },
    { header: 'الحساب', cell: (d) => d.account.name },
    { header: 'سجّلها', cell: (d) => d.recordedBy.name },
    {
      header: 'معلقة منذ',
      cell: (d) => (
        <span title={formatDate(d.collectionDate)} className={late(d.collectionDate) ? 'font-semibold text-danger' : ''}>
          {since(d.collectionDate)}
        </span>
      ),
    },
    {
      header: '',
      cell: (d) => (
        <span className="inline-flex items-center gap-1">
          <DepositButtons
            doc={{ id: d.id, version: d.version, text: `${d.client.name} · ${kindOf(d)} · ${money(d.amount, d.currency)} · ${d.account.name}` }}
            status="AWAITING"
            compact
            canConfirm={d.canConfirm}
          />
          <HistoryButton kind="COLLECTION" id={d.id} title={`تحصيل CL-${d.id}`} />
        </span>
      ),
    },
  ];

  const tabs = [
    ...(seesDeposits ? [{ key: 'deposits' as const, label: `الإيداعات والتحويلات${deposits.length ? ` · ${deposits.length}` : ''}` }] : []),
    ...(seesReceipts ? [{ key: 'receipts' as const, label: `الإيصالات${receipts.length ? ` · ${receipts.length}` : ''}` }] : []),
    ...(seesRequests ? [{ key: 'requests' as const, label: `طلبات العهد${requests.length ? ` · ${requests.length}` : ''}` }] : []),
  ];

  return (
    <>
      <PageHeader title="الحركات المعلقة" />
      <div className="mb-4">
        <FormTabs
          tabs={tabs}
          active={tab}
          onChange={(k) => {
            setRecorder('');
            setMethod('');
            setCurrency('');
            setParams(k === 'deposits' ? {} : { tab: k }, { replace: true });
          }}
          layoutId="pending-tab"
        />
      </div>
      <PendingFilters
        search={
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder={tab === 'deposits' ? 'بحث بالعميل أو رقم الشيك أو المبلغ أو البوليصة أو الشهادة…' : tab === 'requests' ? 'بحث بالشحنة أو المستخلص أو المبلغ…' : 'بحث بالعملية أو رقم الإيصال أو الشحنة أو البوليصة أو الشهادة…'}
        />
        }
        active={[recorder, method, currency].filter(Boolean).length}
        wide={tab === 'deposits'}
      >
        {tab !== 'requests' && <SelectField label="سجّلها" placeholder="الكل" options={recorders} value={recorder} onChange={(e) => setRecorder(e.target.value)} />}
        {tab === 'deposits' && (
          <SelectField
            label="النوع"
            placeholder="الكل"
            options={[
              { value: 'TRANSFER', label: 'تحويل بنكي' },
              { value: 'CHEQUE', label: 'شيك' },
            ]}
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          />
        )}
        {tab !== 'requests' && (
          <SelectField
            label="العملة"
            placeholder="الكل"
            options={(Object.keys(CURRENCIES) as Currency[]).map((c) => ({ value: c, label: CURRENCIES[c].label }))}
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          />
        )}
      </PendingFilters>
      {tab === 'deposits' ? (
        <DataTable columns={columns} rows={shownDeposits} rowKey={(d) => d.id} loading={isLoading} empty="لا توجد إيداعات أو تحويلات معلقة" minWidth={1000} />
      ) : tab === 'requests' ? (
        <CustodyRequestsTable search={search} />
      ) : (
        <PendingReceiptsTable filter={receiptFilter} />
      )}
    </>
  );
}

/** The pending lists' search and filters: one row on a wide screen, a «فلاتر» sheet on a phone. */
function PendingFilters({ search, active, wide, children }: { search: React.ReactNode; active: number; wide: boolean; children: React.ReactNode }) {
  const phone = useIsPhone();
  if (phone)
    return (
      <FilterBar search={search} active={active}>
        {children}
      </FilterBar>
    );
  return (
    <div className={`mb-4 grid gap-3 ${wide ? 'md:grid-cols-[2fr_1fr_1fr_1fr]' : 'md:grid-cols-[2fr_1fr_1fr]'}`}>
      {search}
      {children}
    </div>
  );
}
