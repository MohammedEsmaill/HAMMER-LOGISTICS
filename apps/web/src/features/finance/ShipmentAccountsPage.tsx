import { useListState, usePageSize } from '@/lib/use-list-state';
import { useNavigate } from 'react-router';
import { FilterBar } from '@/components/ui/FilterBar';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Badge, PageHeader } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { SelectField } from '@/components/ui/SelectField';
import { PAYMENT_STATUS, useShipmentAccounts, type AccountRow, ACCOUNT_STATUS } from './account-api';
import { money } from './api';
import { useEmployeeOptions } from '../employees/api';
import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';
import { ReportButton } from '@/components/report/ReportButton';
import { allPages, filterWords, sumOf, type TableReport } from '@/components/report/table-report';

export default function ShipmentAccountsPage() {
  const navigate = useNavigate();
  const [pageSize, setPageSize] = usePageSize();
  const [q, set] = useListState({ search: '', status: '', paymentStatus: '', accountantId: '', page: 1 });
  const { data: accountants = [] } = useEmployeeOptions('ACCOUNTS');
  const { data, isLoading, error } = useShipmentAccounts({ ...q, pageSize });

  const report = async (): Promise<TableReport> => {
    const { items, truncated } = await allPages((page, size) =>
      api.get<Page<AccountRow>>('/finance/shipment-accounts', { ...q, page, pageSize: size }),
    );
    const t = (r: AccountRow, c: 'EGP' | 'USD', k: 'billed' | 'collected') => Number(r.totals.find((x) => x.currency === c)?.[k] ?? 0) || null;
    return {
      title: 'تقرير حسابات الشحنات',
      filters: filterWords([
        ['الحساب', q.status && ACCOUNT_STATUS[q.status as keyof typeof ACCOUNT_STATUS]?.label],
        ['السداد', q.paymentStatus && PAYMENT_STATUS[q.paymentStatus as keyof typeof PAYMENT_STATUS]?.label],
        ['محاسب العميل', q.accountantId && accountants.find((e) => String(e.id) === String(q.accountantId))?.fullName],
        ['بحث', q.search && `«${q.search}»`],
      ]),
      summary: [{ label: 'عدد الشحنات', value: String(items.length) }],
      truncated,
      sections: [
        {
          columns: [
            { header: 'الملف', width: 12 },
            { header: 'العميل', width: 24 },
            { header: 'المحاسب', width: 16 },
            { header: 'الحساب', width: 12 },
            { header: 'السداد', width: 12 },
            { header: 'المفوتر جنيه', kind: 'money' },
            { header: 'المحصّل جنيه', kind: 'money' },
            { header: 'المفوتر دولار', kind: 'money' },
            { header: 'المحصّل دولار', kind: 'money' },
          ],
          rows: items.map((r) => [
            r.fileNo,
            r.client.name,
            r.client.accountantEmployee?.fullName ?? '',
            ACCOUNT_STATUS[r.status].label,
            r.status === 'FINISHED' ? PAYMENT_STATUS[r.paymentStatus].label : '',
            t(r, 'EGP', 'billed'),
            t(r, 'EGP', 'collected'),
            t(r, 'USD', 'billed'),
            t(r, 'USD', 'collected'),
          ]),
          totals: [
            [
              'الإجمالي',
              '',
              '',
              '',
              '',
              sumOf(items, (r) => t(r, 'EGP', 'billed')),
              sumOf(items, (r) => t(r, 'EGP', 'collected')),
              sumOf(items, (r) => t(r, 'USD', 'billed')),
              sumOf(items, (r) => t(r, 'USD', 'collected')),
            ],
          ],
          empty: 'مفيش شحنات',
        },
      ],
    };
  };

  const columns: Column<AccountRow>[] = [
    {
      header: 'الملف',
      cell: (r) => (
        <div>
          <div className="font-bold" dir="ltr" style={{ textAlign: 'right' }}>
            {r.fileNo}
          </div>
          <div className="text-xs text-muted">{r.client.name}</div>
          {r.client.accountantEmployee && <div className="text-xs text-muted">المحاسب: {r.client.accountantEmployee.fullName}</div>}
        </div>
      ),
    },
    {
      header: 'الحساب',
      cell: (r) => (
        <div className="space-y-1">
          <Badge tone={ACCOUNT_STATUS[r.status].tone}>{ACCOUNT_STATUS[r.status].label}</Badge>
          {r.openCustodies > 0 && <div className="text-xs text-warning">{r.openCustodies} عهدة مفتوحة</div>}
        </div>
      ),
    },
    {
      header: 'الفعلي',
      cell: (r) => (
        <div className="text-sm" dir="ltr">
          {r.totals.filter((t) => Number(t.actual) > 0).map((t) => (
            <div key={t.currency}>{money(t.actual, t.currency)}</div>
          ))}
        </div>
      ),
    },
    {
      header: 'الفواتير',
      cell: (r) => (
        <div className="text-sm" dir="ltr">
          {r.totals.filter((t) => Number(t.billed) > 0).map((t) => (
            <div key={t.currency}>{money(t.billed, t.currency)}</div>
          ))}
        </div>
      ),
    },
    { header: 'السداد', cell: (r) => (r.status === 'FINISHED' ? <Badge tone={PAYMENT_STATUS[r.paymentStatus].tone}>{PAYMENT_STATUS[r.paymentStatus].label}</Badge> : null) },
  ];

  return (
    <>
      <PageHeader title="حسابات الشحنات" actions={<ReportButton build={report} />} />
      <FilterBar
        search={
          <SearchInput value={q.search} onChange={(search) => set({ search })} placeholder="رقم الملف أو العميل أو رقم الشهادة" />
        }
        active={[q.status, q.paymentStatus].filter(Boolean).length}
      >
        <div className="w-40">
          <SelectField
            label="الحساب"
            placeholder="الكل"
            options={[
              { value: 'OPEN', label: 'مفتوح' },
              { value: 'ISSUED', label: 'قيد الاعتماد' },
              { value: 'FINISHED', label: 'منتهي' },
            ]}
            value={q.status}
            onChange={(e) => set({ status: e.target.value })}
          />
        </div>
        <div className="w-44">
          <SelectField
            label="السداد"
            placeholder="الكل"
            options={Object.entries(PAYMENT_STATUS).map(([value, s]) => ({ value, label: s.label }))}
            value={q.paymentStatus}
            onChange={(e) => set({ paymentStatus: e.target.value })}
          />
        </div>
        <div className="w-48">
          <SelectField
            label="محاسب العميل"
            placeholder="الكل"
            options={accountants.map((e) => ({ value: e.id, label: e.fullName }))}
            value={q.accountantId}
            onChange={(e) => set({ accountantId: e.target.value })}
          />
        </div>
      </FilterBar>
      <DataTable columns={columns} rows={data?.items} rowKey={(r) => r.id} loading={isLoading} error={error} empty="مفيش شحنات" onRowClick={(r) => navigate(`/shipment-accounts/${r.id}`)} />
      <div className="mt-4">
        <Pagination page={q.page} pageSize={pageSize} total={data?.total ?? 0} onChange={(page) => set({ page })} onPageSizeChange={(n) => (setPageSize(n), set({ page: 1 }))} />
      </div>
    </>
  );
}
