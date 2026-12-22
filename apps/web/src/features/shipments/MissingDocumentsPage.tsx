import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, CircleAlert, Minus, UploadCloud } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { FilterBar } from '@/components/ui/FilterBar';
import { Badge, PageHeader } from '@/components/ui/misc';
import { SelectField } from '@/components/ui/SelectField';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { useListState } from '@/lib/use-list-state';
import { DOCUMENT_SECTIONS, useClientOptions, type DocumentSection } from './api';
import type { Direction, ShipmentMode } from './rules';

interface Row {
  id: number;
  fileNo: string;
  certificateNo: string | null;
  direction: Direction;
  mode: ShipmentMode;
  stageLabel: string;
  createdAt: string;
  client: { id: number; name: string };
  sections: DocumentSection[];
  missing: DocumentSection[];
}

const ORDER: DocumentSection[] = ['SHIPPING_AGENCY', 'CUSTOMS', 'TRANSPORT', 'SCANS'];
const KIND: Record<string, string> = {
  IMPORT_SEA: 'وارد بحري',
  IMPORT_AIR: 'وارد جوي',
  IMPORT_FREE_ZONE: 'وارد منطقة حرة',
  EXPORT_SEA: 'صادر بحري',
  EXPORT_AIR: 'صادر جوي',
  EXPORT_FREE_ZONE: 'صادر منطقة حرة',
};
const days = (iso: string) => Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 86_400_000));

/**
 * «مستندات غير مكتملة»: the shipments under operation whose papers are not complete (a part
 * with no file yet), the oldest first. A file a part (a combined one will do) completes it.
 */
export default function MissingDocumentsPage() {
  const navigate = useNavigate();
  const [q, set] = useListState({ clientId: '' as number | '', section: '' as DocumentSection | '', page: 1 }, { numbers: ['clientId'] });
  const { data: clients = [] } = useClientOptions();
  const { data, isLoading, error } = useQuery({
    queryKey: ['shipments', 'missing-documents', q],
    queryFn: () =>
      api.get<{ total: number; items: Row[] }>('/missing-documents', {
        clientId: q.clientId || undefined,
        section: q.section || undefined,
      }),
  });
  const open = (r: Row) => navigate(`/shipments/${r.id}?tab=documents`);

  const columns: Column<Row>[] = [
    { header: 'الملف', cell: (r) => <b dir="ltr">{r.fileNo}</b> },
    { header: 'رقم الشهادة', cell: (r) => (r.certificateNo ? <bdi dir="ltr">{r.certificateNo}</bdi> : <span className="text-muted">—</span>) },
    { header: 'العميل', cell: (r) => r.client.name },
    { header: 'النوع', cell: (r) => <span className="text-sm whitespace-nowrap">{KIND[`${r.direction}_${r.mode}`]}</span> },
    { header: 'المرحلة', cell: (r) => <Badge tone="gold">{r.stageLabel}</Badge> },
    ...ORDER.map(
      (s): Column<Row> => ({
        header: DOCUMENT_SECTIONS[s],
        className: 'text-center',
        cell: (r) => (
          <span className="flex justify-center">
            {!r.sections.includes(s) ? (
              <Minus className="size-4 text-muted" aria-label="لا ينطبق" />
            ) : r.missing.includes(s) ? (
              <CircleAlert className="size-5 text-warning" aria-label="ناقص" />
            ) : (
              <CheckCircle2 className="size-5 text-success" aria-label="مرفوع" />
            )}
          </span>
        ),
      }),
    ),
    {
      header: 'منذ التسجيل',
      cell: (r) => (
        <span className={`text-sm whitespace-nowrap ${days(r.createdAt) > 7 ? 'font-semibold text-danger' : ''}`} title={formatDate(r.createdAt)}>
          {days(r.createdAt)} يوم
        </span>
      ),
    },
    {
      header: '',
      cell: (r) => (
        <Button
          variant="ghost"
          className="h-8 px-3 text-xs"
          icon={<UploadCloud className="size-4" />}
          onClick={(e) => {
            e.stopPropagation();
            open(r);
          }}
        >
          رفع
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="مستندات غير مكتملة" />
      <FilterBar active={[q.clientId, q.section].filter(Boolean).length}>
        <div className="w-64">
          <SelectField
            label="العميل"
            placeholder="كل العملاء"
            options={clients.map((c) => ({ value: c.id, label: c.name }))}
            value={q.clientId}
            onChange={(e) => set({ clientId: e.target.value ? Number(e.target.value) : '' })}
          />
        </div>
        <div className="w-52">
          <SelectField
            label="الجزء الناقص"
            placeholder="كل الأجزاء"
            options={ORDER.map((s) => ({ value: s, label: DOCUMENT_SECTIONS[s] }))}
            value={q.section}
            onChange={(e) => set({ section: e.target.value as DocumentSection | '' })}
          />
        </div>
      </FilterBar>
      {data && (
        <div className="mb-3 text-sm text-muted">
          {data.total} شحنة · ملف واحد لكل جزء يكفي (ملف مجمّع)
        </div>
      )}
      <DataTable columns={columns} rows={data?.items} rowKey={(r) => r.id} loading={isLoading} error={error} empty="كل مستندات الشحنات تحت التشغيل مكتملة" onRowClick={open} />
    </>
  );
}
