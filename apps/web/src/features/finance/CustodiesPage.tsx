import { SettlementDrawer } from './SettlementDrawer';
import { useSettlementDrafts } from './settlement-api';
import { Briefcase, Plus } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { useListState, usePageSize } from '@/lib/use-list-state';
import { FilterBar } from '@/components/ui/FilterBar';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Badge, PageHeader } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { SelectField } from '@/components/ui/SelectField';
import { formatDate } from '@/lib/format';
import { money, STATUS } from './api';
import { HOLDERS, PURPOSES, useCustodies, type Custody, type CustodiesQuery, type HolderType } from './custody-api';
import { CustodyDrawer, IssueCustodyDrawer } from './CustodyDrawers';
import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';
import { ReportButton } from '@/components/report/ReportButton';
import { allPages, filterWords, sumOf, type TableReport } from '@/components/report/table-report';

export default function CustodiesPage() {
  const { can } = useAuth();
  // the quick search and the bell link here with ?search=CU26-0001
  const [pageSize, setPageSize] = usePageSize();
  const [q, set] = useListState({
    page: 1,
    status: '' as NonNullable<CustodiesQuery['status']>,
    holderType: '' as NonNullable<CustodiesQuery['holderType']>,
    search: '',
  });
  const { data, isLoading, error } = useCustodies({ ...q, search: q.search || undefined, pageSize });
  const [openId, setOpenId] = useState<number | null>(null);
  const [issuing, setIssuing] = useState(false);

  const report = async (): Promise<TableReport> => {
    const { items, truncated } = await allPages((page, size) =>
      api.get<Page<Custody>>('/finance/custodies', { ...q, search: q.search || undefined, page, pageSize: size }),
    );
    const live = items.filter((c) => !c.cancelledAt);
    const state = (c: Custody) => (c.cancelledAt ? 'ملغاة' : c.status === 'OPEN' ? 'مفتوحة' : `متصفية · ${STATUS[c.approvalStatus].label}`);
    const days = (c: Custody) => (c.status === 'OPEN' && !c.cancelledAt ? Math.floor((Date.now() - new Date(c.issueDate).getTime()) / 86_400_000) : null);
    const total = (cur: 'EGP' | 'USD', pick: (c: Custody) => string) => sumOf(live.filter((c) => c.currency === cur), pick);
    return {
      title: 'تقرير العهد',
      filters: filterWords([
        ['الحالة', q.status === 'OPEN' ? 'مفتوحة' : q.status === 'SETTLED' ? 'متصفية' : ''],
        ['المستلم', q.holderType && HOLDERS[q.holderType as HolderType].label],
        ['بحث', q.search && `«${q.search}»`],
      ]),
      summary: [
        { label: 'عدد العهد', value: String(live.length) },
        { label: 'المفتوح منها', value: String(live.filter((c) => c.status === 'OPEN').length) },
        { label: 'المصروف بالجنيه', value: money(total('EGP', (c) => c.amount), 'EGP') },
        ...(live.some((c) => c.currency === 'USD') ? [{ label: 'المصروف بالدولار', value: money(total('USD', (c) => c.amount), 'USD') }] : []),
      ],
      truncated,
      signatures: true,
      sections: [
        {
          columns: [
            { header: 'العهدة', width: 13 },
            { header: 'الملف', width: 12 },
            { header: 'المستلم', width: 22 },
            { header: 'التاريخ', kind: 'date' },
            { header: 'العملة', width: 7 },
            { header: 'المبلغ', kind: 'money' },
            { header: 'المصروف', kind: 'money' },
            { header: 'المرتجع', kind: 'money' },
            { header: 'الحالة', width: 18 },
            { header: 'مفتوحة من (يوم)', kind: 'number' },
          ],
          rows: items.map((c) => [
            c.custodyNo,
            c.shipment.fileNo,
            `${c.agent?.fullName ?? c.clearer?.fullName ?? HOLDERS[c.holderType].label}${c.purpose && c.holderType !== 'CLEARER' ? ` · ${PURPOSES[c.purpose]}` : ''}`,
            c.issueDate,
            c.currency === 'USD' ? 'دولار' : 'جنيه',
            c.amount,
            c.status === 'SETTLED' ? c.spentAmount : null,
            Number(c.returnedAmount) ? c.returnedAmount : null,
            state(c),
            days(c),
          ]),
          empty: 'مفيش عهد',
        },
      ],
    };
  };

  const columns: Column<Custody>[] = [
    {
      header: 'العهدة',
      cell: (c) => (
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-lg bg-gold/10 text-gold">
            <Briefcase className="size-4" />
          </span>
          <div>
            <div className="font-bold" dir="ltr" style={{ textAlign: 'right' }}>
              {c.custodyNo}
            </div>
            <div className="text-xs text-muted">
              ملف {c.shipment.fileNo}
              {c.prior && ' · عهدة سابقة'}
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'المستلم',
      cell: (c) => (
        <div>
          <div className="font-semibold">{c.agent?.fullName ?? c.clearer?.fullName ?? HOLDERS[c.holderType].label}</div>
          <div className="text-xs text-muted">
            {HOLDERS[c.holderType].label}
            {c.purpose && c.holderType !== 'CLEARER' && ` · ${PURPOSES[c.purpose]}`}
          </div>
        </div>
      ),
    },
    { header: 'التاريخ', cell: (c) => <span className="whitespace-nowrap">{formatDate(c.issueDate)}</span> },
    { header: 'المبلغ', cell: (c) => <b dir="ltr">{money(c.amount, c.currency)}</b> },
    {
      header: 'التصفية',
      cell: (c) =>
        c.cancelledAt ? (
          <div className="text-sm">
            <Badge tone="danger">ملغاة</Badge>
            <div className="text-xs text-muted">رجعت لمصدرها</div>
          </div>
        ) : c.status === 'OPEN' ? (
          <Badge tone="gold">مفتوحة</Badge>
        ) : c.holderType === 'CLEARER' ? (
          <span className="text-sm text-muted">اتقفلت مع تصفية الشحنة</span>
        ) : (
          <div className="text-sm">
            <span dir="ltr">{money(c.spentAmount)}</span>
            {Number(c.returnedAmount) > 0 && <div className="text-xs text-success">رجع {money(c.returnedAmount)}</div>}
            {Number(c.extraAmount) > 0 && <div className="text-xs text-warning">زيادة {money(c.extraAmount)}</div>}
          </div>
        ),
    },
    {
      header: 'الاعتماد',
      // a clearer's custody is approved when issued; the others after their settlement
      cell: (c) => (c.status === 'SETTLED' || c.holderType === 'CLEARER' ? <Badge tone={STATUS[c.approvalStatus].tone}>{STATUS[c.approvalStatus].label}</Badge> : <span className="text-xs text-muted">بعد التصفية</span>),
    },
  ];

  return (
    <>
      <PageHeader
        title="العهد"
        actions={
          <>
            <ReportButton build={report} />
            {(can('finance.custody.manage') || can('finance.bank.record')) && (
              <Button icon={<Plus className="size-4" />} onClick={() => setIssuing(true)}>
                صرف عهدة
              </Button>
            )}
          </>
        }
      />
      {(can('finance.custody.settle') || can('finance.approved.edit')) && <ClearerDrafts />}
      <FilterBar
        search={
          <SearchInput value={q.search ?? ''} onChange={(search) => set({ search: search || undefined })} placeholder="رقم العهدة أو رقم الملف" />
        }
        active={[q.status, q.holderType].filter(Boolean).length}
      >
        <div className="w-44">
          <SelectField
            label="الحالة"
            placeholder="الكل"
            options={[
              { value: 'OPEN', label: 'مفتوحة' },
              { value: 'SETTLED', label: 'متصفية' },
            ]}
            value={q.status}
            onChange={(e) => set({ status: e.target.value as CustodiesQuery['status'] })}
          />
        </div>
        <div className="w-48">
          <SelectField
            label="المستلم"
            placeholder="الكل"
            options={(Object.keys(HOLDERS) as HolderType[]).map((h) => ({ value: h, label: HOLDERS[h].label }))}
            value={q.holderType}
            onChange={(e) => set({ holderType: e.target.value as HolderType | '' })}
          />
        </div>
      </FilterBar>
      <DataTable columns={columns} rows={data?.items} rowKey={(c) => c.id} loading={isLoading} error={error} empty="مفيش عهد" onRowClick={(c) => setOpenId(c.id)} />
      <div className="mt-4">
        <Pagination page={q.page} pageSize={pageSize} total={data?.total ?? 0} onChange={(page) => set({ page })} onPageSizeChange={(n) => (setPageSize(n), set({ page: 1 }))} />
      </div>
      <IssueCustodyDrawer open={issuing} onClose={() => setIssuing(false)} onIssued={(c) => setOpenId(c.id)} />
      <CustodyDrawer custodyId={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

/** Settlements the clearers wrote from their accounts: the accountant reviews and saves. */
function ClearerDrafts() {
  const { data = [] } = useSettlementDrafts();
  const [shipmentId, setShipmentId] = useState<number | null>(null);
  if (!data.length) return null;
  return (
    <div className="mb-4 space-y-2 rounded-2xl border border-gold/40 bg-gold/5 p-4">
      <b className="text-gold">تصفيات من المستخلصين مستنية المراجعة ({data.length})</b>
      {data.map((d) => (
        <button
          key={d.id}
          type="button"
          onClick={() => setShipmentId(d.shipment.id)}
          className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2 p-3 text-start text-sm hover:ring-1 hover:ring-gold/50"
        >
          <span>
            <b dir="ltr">{d.shipment.fileNo}</b> · {d.shipment.client.name} · {d.clearer.fullName}
          </span>
          <span className="text-muted">{formatDate(d.settlementDate)}</span>
        </button>
      ))}
      <SettlementDrawer shipmentId={shipmentId} onClose={() => setShipmentId(null)} />
    </div>
  );
}
