import { Plus } from 'lucide-react';
import { api } from '@/lib/api-client';
import { ReportButton } from '@/components/report/ReportButton';
import { useCompany } from '../finance/account-api';
import { useNavigate } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { FilterBar } from '@/components/ui/FilterBar';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { SettlementState, useIsClearer, useMyShipmentStates } from '../finance/clearer-own';
import ClearerShipmentsPage from './ClearerShipmentsPage';
import { Badge, PageHeader } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { SelectField } from '@/components/ui/SelectField';
import { formatDate } from '@/lib/format';
import { useListState, usePageSize } from '@/lib/use-list-state';
import { useLookup } from '../lookups/api';
import { shipmentFilters, useShipments, type ShipmentListItem, type ShipmentsQuery, type ShipmentsReport } from './api';
import { MODE_ICONS } from './mode-icons';
import { EXPORT_STAGES, FREE_ZONE_STAGES, IMPORT_STAGES, KIND_LIST, kindOf, SHIPMENT_TYPES, STAGE_LABELS } from './rules';

const KIND_OPTIONS = KIND_LIST.map((t) => ({ value: t.kind, label: t.label }));
/** The agreed import stages; an export type brings its own. */
const stageOptions = (kind: string) => {
  const list: readonly string[] = kind.startsWith('EXPORT') ? EXPORT_STAGES : kind === 'IMPORT_FREE_ZONE' ? FREE_ZONE_STAGES : IMPORT_STAGES;
  return list.map((value) => ({ value, label: STAGE_LABELS[value] }));
};

/** A clearer gets «شحناتي» (his cards); everyone else the shipments list. */
export default function ShipmentsRoute() {
  return useIsClearer() ? <ClearerShipmentsPage /> : <ShipmentsPage />;
}

function ShipmentsPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [pageSize, setPageSize] = usePageSize();
  const [q, set] = useListState(
    { search: '', kind: '' as ShipmentsQuery['kind'], stage: '', declarantId: '' as number | '', documents: '' as '' | 'missing' | 'complete', page: 1 },
    { numbers: ['declarantId'] },
  );
  const { data, isLoading, error } = useShipments({ ...q, pageSize });
  const { data: declarants = [] } = useLookup('declarants');
  // the report takes the same filters as the list, from the address
  const { data: company } = useCompany();
  const excel = async () => {
    const filters = { search: q.search, kind: q.kind, stage: q.stage, declarantId: q.declarantId };
    const [report, { downloadShipmentsExcel }, { filterLabels }] = await Promise.all([
      api.get<ShipmentsReport>('/shipments/report', shipmentFilters(filters)),
      import('./shipments-report-excel'),
      import('./ShipmentsReportPage'),
    ]);
    if (!company) throw new Error('بيانات الشركة قيد التحميل');
    await downloadShipmentsExcel(report, company, filterLabels(filters, declarants.find((d) => d.id === q.declarantId)?.name));
  };
  const reportParams = new URLSearchParams(
    Object.entries({ search: q.search, kind: q.kind, stage: q.stage, declarantId: q.declarantId }).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => [k, String(v)]),
  ).toString();

  const clearer = useIsClearer();
  const { data: states = [] } = useMyShipmentStates(clearer);
  const columns: Column<ShipmentListItem>[] = [
    {
      header: 'الملف',
      cell: (s) => {
        const Icon = MODE_ICONS[s.mode];
        return (
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg bg-gold/10 text-gold">
              <Icon className="size-4" />
            </span>
            <div>
              <div className="font-bold tracking-wide" dir="ltr">
                {s.fileNo}
              </div>
              <div className="text-xs text-muted">{SHIPMENT_TYPES[kindOf(s.direction, s.mode)].label}</div>
            </div>
          </div>
        );
      },
    },
    {
      header: 'العميل',
      cell: (s) => (
        <div className="max-w-56">
          <div className="truncate font-semibold">{s.client.name}</div>
          <div className="truncate text-xs text-muted">{s.commodity}</div>
        </div>
      ),
    },
    {
      header: 'البوليصة',
      cell: (s) => (
        <span dir="ltr" className="text-sm">
          {s.hblDisplay ?? '—'}
        </span>
      ),
    },
    { header: 'المرحلة', cell: (s) => <Badge tone={s.currentStage === 'REGISTERED' ? 'muted' : 'gold'}>{s.stageLabel}</Badge> },
    { header: 'الأوبريشن', cell: (s) => <span className="text-sm">{s.operationEmployee.fullName}</span> },
    {
      header: 'المستندات',
      cell: (s) =>
        s.documentsMissing.length ? <Badge tone="warning">ناقص {s.documentsMissing.length}</Badge> : <Badge tone="success">✓ مكتملة</Badge>,
    },
    { header: 'ETA', cell: (s) => <span className="text-sm whitespace-nowrap">{formatDate(s.eta)}</span> },
    // a clearer: where each shipment's settlement stands
    ...(clearer ? [{ header: 'التصفية', cell: (s: ShipmentListItem) => <SettlementState s={states.find((x) => x.shipmentId === s.id)} /> }] : []),
  ];

  return (
    <>
      <PageHeader
        title="الشحنات"
        actions={
          <>
            {/* every shipment the filters match, not this page only */}
            <ReportButton pdfHref={`/print/shipments-report?${reportParams}`} excel={excel} count={data?.total} />
            {can('shipments.create') && (
              <Button className="page-primary" icon={<Plus className="size-4" />} onClick={() => navigate('/shipments/new')}>
                شحنة جديدة
              </Button>
            )}
          </>
        }
      />
      <FilterBar
        search={
          <SearchInput
            value={q.search}
            onChange={(search) => set({ search })}
            placeholder="رقم الملف، البوليصة، الرقم التعريفي، رقم 46، الحاوية، المركب، العميل، المستخلص، الموظف، البضاعة أو عدد الطرود"
          />
        }
        active={[q.kind, q.stage, q.declarantId, q.documents].filter(Boolean).length}
      >
        <div className="w-44">
          <SelectField
            label="النوع"
            placeholder="كل الأنواع"
            options={KIND_OPTIONS}
            value={q.kind}
            onChange={(e) => {
              const kind = e.target.value as ShipmentsQuery['kind'];
              // a stage the new type does not go through is dropped from the filter
              set({ kind, ...(stageOptions(kind).some((o) => o.value === q.stage) ? {} : { stage: '' }) });
            }}
          />
        </div>
        <div className="w-48">
          <SelectField
            label="المرحلة"
            placeholder="كل المراحل"
            options={stageOptions(q.kind)}
            value={q.stage}
            onChange={(e) => set({ stage: e.target.value })}
          />
        </div>
        <div className="w-52">
          <SelectField
            label="مقدمُ البيان"
            placeholder="الكل"
            options={declarants.map((d) => ({ value: d.id, label: d.name }))}
            value={q.declarantId ?? ''}
            onChange={(e) => set({ declarantId: e.target.value ? Number(e.target.value) : '' })}
          />
        </div>
        <div className="w-44">
          <SelectField
            label="المستندات"
            placeholder="الكل"
            options={[
              { value: 'missing', label: 'غير مكتملة' },
              { value: 'complete', label: 'مكتملة' },
            ]}
            value={q.documents}
            onChange={(e) => set({ documents: e.target.value as '' | 'missing' | 'complete' })}
          />
        </div>
      </FilterBar>
      {data?.approximate && (
        <p className="rounded-xl border border-gold/40 bg-gold/10 px-4 py-2 text-sm">
          لا توجد شحنة بما كُتب حرفياً؛ هذه أقرب النتائج (حرف أو رقم مختلف).
        </p>
      )}
      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(s) => s.id}
        loading={isLoading}
        error={error}
        empty="لا توجد شحنات"
        onRowClick={(s) => navigate(`/shipments/${s.id}`)}
      />
      <div className="mt-4">
        <Pagination
          page={q.page}
          pageSize={pageSize}
          total={data?.total ?? 0}
          onChange={(page) => set({ page })}
          onPageSizeChange={(n) => (setPageSize(n), set({ page: 1 }))}
        />
      </div>
    </>
  );
}
