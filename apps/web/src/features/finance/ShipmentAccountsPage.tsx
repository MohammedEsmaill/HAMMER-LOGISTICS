import { useNavigate } from 'react-router';
import { ReportButton } from '@/components/report/ReportButton';
import { allPages, filterWords, type TableReport } from '@/components/report/table-report';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { FilterBar } from '@/components/ui/FilterBar';
import { Badge, PageHeader } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import type { Page } from '@/lib/mutations';
import { useListState, usePageSize } from '@/lib/use-list-state';
import { useClearerOptions, useClientOptions } from '../shipments/api';
import { SHIPMENT_TYPES, type ShipmentKind } from '../shipments/rules';
import { accountsParams, SETTLEMENT_STATE, useShipmentAccounts, type AccountRow } from './account-api';

/** Where a shipment is, from its operation to its finished account. */
export const PHASES: Record<string, string> = {
  OPERATING: 'تحت التشغيل',
  RELEASED: 'أُفرج عنها وبانتظار الفواتير',
  ISSUED: 'صدرت الفواتير',
  FINISHED: 'منتهية',
};

const phaseOf = (r: AccountRow) => (r.status === 'FINISHED' ? 'FINISHED' : r.status === 'ISSUED' ? 'ISSUED' : r.released ? 'RELEASED' : 'OPERATING');
const kindOf = (r: AccountRow) => SHIPMENT_TYPES[`${r.direction}_${r.mode}` as ShipmentKind]?.label ?? '';
const bill = (r: AccountRow) => r.hblNumber || r.mblNumber || '';

/**
 * حسابات الشحنات: one row a shipment, the ones under operation first. The search finds
 * the file, the certificate or the bill; the money is inside the shipment.
 */
export default function ShipmentAccountsPage() {
  const navigate = useNavigate();
  const [pageSize, setPageSize] = usePageSize();
  const [q, set] = useListState(
    { search: '', phase: 'OPERATING', kind: '', clientId: '', clearerId: '', settlement: '', taxSerial: '', from: '', to: '', page: 1 },
    { numbers: ['clientId', 'clearerId'] },
  );
  const { data: clients = [] } = useClientOptions();
  const { data: clearers = [] } = useClearerOptions();
  const { data, isLoading, error } = useShipmentAccounts({ ...q, pageSize });

  const report = async (): Promise<TableReport> => {
    const { items, truncated } = await allPages((page, size) =>
      api.get<Page<AccountRow>>('/finance/shipment-accounts', { ...accountsParams(q), page, pageSize: size }),
    );
    return {
      title: 'حسابات الشحنات',
      filters: filterWords([
        ['الحالة', q.phase ? PHASES[q.phase] : 'الكل'],
        ['النوع', q.kind && SHIPMENT_TYPES[q.kind as ShipmentKind]?.label],
        ['العميل', q.clientId && clients.find((c) => c.id === Number(q.clientId))?.name],
        ['المستخلص', q.clearerId && clearers.find((c) => c.id === Number(q.clearerId))?.fullName],
        ['التصفية', q.settlement && (q.settlement === 'CLOSED' ? 'مغلقة' : 'غير مغلقة')],
        ['سيريال الضرايب', q.taxSerial && 'فواتير بالضريبة بدون سيريال'],
        ['من', q.from && formatDate(q.from)],
        ['إلى', q.to && formatDate(q.to)],
        ['بحث', q.search && `«${q.search}»`],
      ]),
      summary: [{ label: 'عدد الشحنات', value: String(items.length) }],
      truncated,
      sections: [
        {
          columns: [
            { header: 'العملية', width: 12 },
            { header: 'التاريخ', kind: 'date' },
            { header: 'العميل', width: 22 },
            { header: 'النوع', width: 10 },
            { header: 'البوليصة', width: 16 },
            { header: 'الشهادة', width: 10 },
            { header: 'المرحلة', width: 14 },
            { header: 'المستخلص', width: 16 },
            { header: 'التصفية', width: 12 },
          ],
          rows: items.map((r) => [
            r.fileNo,
            r.createdAt,
            r.client.name,
            kindOf(r),
            bill(r),
            r.certificateNo ?? '',
            PHASES[phaseOf(r)] === PHASES.OPERATING ? r.stage : PHASES[phaseOf(r)],
            r.clearer?.fullName ?? '',
            SETTLEMENT_STATE[r.settlement].label,
          ]),
          empty: 'لا توجد شحنات',
        },
      ],
    };
  };

  const columns: Column<AccountRow>[] = [
    {
      header: 'العملية',
      cell: (r) => (
        <div>
          <div className="font-bold" dir="ltr" style={{ textAlign: 'right' }}>
            {r.fileNo}
          </div>
          <div className="text-xs text-muted">{formatDate(r.createdAt)}</div>
        </div>
      ),
    },
    { header: 'العميل', cell: (r) => r.client.name },
    { header: 'النوع', cell: (r) => <Badge tone={r.direction === 'IMPORT' ? 'info' : 'muted'}>{kindOf(r)}</Badge> },
    { header: 'البوليصة', cell: (r) => (bill(r) ? <span dir="ltr">{bill(r)}</span> : <span className="text-muted">—</span>) },
    { header: 'الشهادة', cell: (r) => (r.certificateNo ? <span dir="ltr">{r.certificateNo}</span> : <span className="text-muted">—</span>) },
    {
      header: 'المرحلة',
      cell: (r) => {
        const phase = phaseOf(r);
        return phase === 'OPERATING' ? <Badge tone="gold">{r.stage}</Badge> : <Badge tone={phase === 'FINISHED' ? 'success' : 'muted'}>{PHASES[phase]}</Badge>;
      },
    },
    { header: 'المستخلص', cell: (r) => r.clearer?.fullName ?? <span className="text-muted">—</span> },
    { header: 'تصفية العهدة', cell: (r) => <Badge tone={SETTLEMENT_STATE[r.settlement].tone}>{SETTLEMENT_STATE[r.settlement].label}</Badge> },
  ];

  const active = [q.kind, q.clientId, q.clearerId, q.settlement, q.taxSerial, q.from, q.to].filter(Boolean).length + (q.phase === 'OPERATING' ? 0 : 1);
  return (
    <>
      <PageHeader title="حسابات الشحنات" actions={<ReportButton build={report} />} />
      <FilterBar search={<SearchInput value={q.search} onChange={(search) => set({ search, ...(search && q.phase === 'OPERATING' ? { phase: '' } : {}) })} placeholder="رقم العملية أو الشهادة أو البوليصة أو الحاوية أو العميل أو المستخلص أو سيريال الضرايب" />} active={active}>
        <div className="w-52">
          <SelectField
            label="الحالة"
            placeholder="الكل"
            options={Object.entries(PHASES).map(([value, label]) => ({ value, label }))}
            value={q.phase}
            onChange={(e) => set({ phase: e.target.value })}
          />
        </div>
        <div className="w-40">
          <SelectField
            label="النوع"
            placeholder="الكل"
            options={Object.values(SHIPMENT_TYPES).map((t) => ({ value: t.kind, label: t.label }))}
            value={q.kind}
            onChange={(e) => set({ kind: e.target.value })}
          />
        </div>
        <div className="w-52">
          <SelectField
            label="العميل"
            placeholder="الكل"
            options={clients.map((c) => ({ value: c.id, label: c.name }))}
            value={q.clientId}
            onChange={(e) => set({ clientId: e.target.value })}
          />
        </div>
        <div className="w-44">
          <SelectField
            label="المستخلص"
            placeholder="الكل"
            options={clearers.map((c) => ({ value: c.id, label: c.fullName }))}
            value={q.clearerId}
            onChange={(e) => set({ clearerId: e.target.value })}
          />
        </div>
        <div className="w-40">
          <SelectField
            label="تصفية العهدة"
            placeholder="الكل"
            options={[
              { value: 'NOT_CLOSED', label: 'غير مغلقة' },
              { value: 'CLOSED', label: 'مغلقة' },
            ]}
            value={q.settlement}
            onChange={(e) => set({ settlement: e.target.value })}
          />
        </div>
        <div className="w-52">
          <SelectField
            label="سيريال الضرايب"
            placeholder="الكل"
            options={[{ value: 'MISSING', label: 'فواتير بالضريبة بدون سيريال' }]}
            value={q.taxSerial}
            onChange={(e) => set({ taxSerial: e.target.value })}
          />
        </div>
        <div className="w-40">
          <TextField label="من" type="date" value={q.from} onChange={(e) => set({ from: e.target.value })} />
        </div>
        <div className="w-40">
          <TextField label="إلى" type="date" value={q.to} onChange={(e) => set({ to: e.target.value })} />
        </div>
      </FilterBar>
      {data?.approximate && (
        <p className="rounded-xl border border-gold/40 bg-gold/10 px-4 py-2 text-sm">لا توجد شحنة بما كُتب حرفياً؛ هذه أقرب النتائج (حرف أو رقم مختلف).</p>
      )}
      <DataTable columns={columns} rows={data?.items} rowKey={(r) => r.id} loading={isLoading} error={error} empty="لا توجد شحنات مطابقة لهذه الفلاتر" onRowClick={(r) => navigate(`/shipment-accounts/${r.id}`)} />
      <div className="mt-4">
        <Pagination page={q.page} pageSize={pageSize} total={data?.total ?? 0} onChange={(page) => set({ page })} onPageSizeChange={(n) => (setPageSize(n), set({ page: 1 }))} />
      </div>
    </>
  );
}
