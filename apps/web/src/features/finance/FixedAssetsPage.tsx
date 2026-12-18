import { ReportButton } from '@/components/report/ReportButton';
import { filterWords, type TableReport } from '@/components/report/table-report';
import { Building, Monitor, Plus, ShoppingCart, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { FilterBar } from '@/components/ui/FilterBar';
import { Badge, PageHeader } from '@/components/ui/misc';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormTabs } from '../shipments/FormTabs';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { SelectField } from '@/components/ui/SelectField';
import { formatDate } from '@/lib/format';
import { toastError } from '@/lib/mutations';
import { useListState, usePageSize } from '@/lib/use-list-state';
import { api } from '@/lib/api-client';
import { useCompany } from './account-api';
import { money } from './api';
import { AssetDrawer, NewAssetDrawer } from './AssetDrawers';
import { ASSET_CATEGORIES, ASSET_STATUS, assetKeys, useAssets, useOffices, type AssetCategory, type AssetsPage, type AssetStatus, type FixedAsset, type Office } from './assets-api';
import { DocumentDrawers, type OpenDocument } from './DocumentDrawers';

function Stat({ label, value, hint, tone = '' }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="card px-4 py-3">
      <div className="text-xs text-muted">{label}</div>
      <div className={`text-xl font-extrabold tabular-nums ${tone}`}>{value}</div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

const holder = (a: FixedAsset) => a.custodian?.fullName ?? (a.office?.manager ? `${a.office.manager.fullName} (مسؤول المكتب)` : '');

/** The register (or one office's inventory) as a report: PDF on the letterhead. */
function assetsReport(all: AssetsPage, title: string, filters: string[], summaryExtra: { label: string; value: string }[] = []): TableReport {
  return {
    title,
    filters,
    summary: [
      ...summaryExtra,
      { label: 'عدد الأصول', value: String(all.totals.count) },
      { label: 'التكلفة', value: money(all.totals.cost) },
      { label: 'الإهلاك المتراكم', value: money(all.totals.accumulated) },
      { label: 'صافي القيمة', value: money(all.totals.netBookValue) },
    ],
    truncated: all.total > all.items.length,
    signatures: true,
    sections: [
      {
        columns: [
          { header: 'الكود', width: 11 },
          { header: 'الأصل', width: 22 },
          { header: 'النوع', width: 10 },
          { header: 'المكتب', width: 14 },
          { header: 'المسؤول', width: 16 },
          { header: 'تاريخ الشراء', kind: 'date' },
          { header: 'التكلفة', kind: 'money' },
          { header: 'الإهلاك المتراكم', kind: 'money' },
          { header: 'صافي القيمة', kind: 'money' },
          { header: 'الحالة', width: 9 },
        ],
        rows: all.items.map((a) => [
          a.assetNo,
          [a.name, a.model, a.serialNo && `S/N ${a.serialNo}`].filter(Boolean).join(' · '),
          ASSET_CATEGORIES[a.category],
          a.office?.name ?? a.location ?? '',
          holder(a),
          a.acquiredOn,
          a.cost,
          a.depreciation.accumulated,
          a.status === 'ACTIVE' ? a.depreciation.netBookValue : null,
          ASSET_STATUS[a.status].label,
        ]),
        totals: [['', 'الإجمالي', '', '', '', '', all.totals.cost, all.totals.accumulated, all.totals.netBookValue, '']],
        empty: 'لا توجد أصول',
      },
    ],
  };
}

/** The assets of one group (an office, a person) out of the full list, with their totals. */
function groupPage(items: FixedAsset[]): AssetsPage {
  const active = items.filter((a) => a.status === 'ACTIVE');
  const sum = (f: (a: FixedAsset) => string) => active.reduce((s, a) => s + Number(f(a)), 0).toFixed(2);
  return {
    items,
    total: items.length,
    page: 1,
    pageSize: items.length,
    totals: { count: active.length, cost: sum((a) => a.cost), accumulated: sum((a) => a.depreciation.accumulated), netBookValue: sum((a) => a.depreciation.netBookValue) },
  };
}

type View = 'all' | 'office' | 'person';

/**
 * The fixed assets: every device (computers, laptops, printers, scanners …) with its
 * serial, who holds it, its cost and what is left of its value.
 */
export default function FixedAssetsPage() {
  const { can } = useAuth();
  const [pageSize, setPageSize] = usePageSize();
  const [q, set] = useListState({
    page: 1,
    search: '',
    category: '' as AssetCategory | '',
    status: 'ACTIVE' as AssetStatus | '',
  });
  const { data, isLoading, error } = useAssets({ ...q, search: q.search || undefined, pageSize });
  const { data: company } = useCompany();
  const [adding, setAdding] = useState<'purchase' | 'existing' | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [doc, setDoc] = useState<OpenDocument | null>(null);
  const [exporting, setExporting] = useState(false);
  const [view, setView] = useState<View>('all');
  const { data: offices = [] } = useOffices();
  const filterQuery = {
    page: 1,
    pageSize: 200,
    ...(q.search ? { search: q.search } : {}),
    ...(q.category ? { category: q.category } : {}),
    ...(q.status ? { status: q.status } : {}),
  };
  // the grouped views need every asset the filters match, not one page
  const { data: everything, isLoading: loadingAll } = useQuery({
    queryKey: assetKeys.list({ ...filterQuery, grouped: true }),
    queryFn: () => api.get<AssetsPage>('/finance/assets', filterQuery),
    enabled: view !== 'all',
  });

  const excel = async () => {
    if (!company) return;
    setExporting(true);
    try {
      const all = await api.get<AssetsPage>('/finance/assets', filterQuery);
      const { downloadAssetsExcel } = await import('./assets-excel');
      await downloadAssetsExcel(all, company);
    } catch (e) {
      toastError(e);
    } finally {
      setExporting(false);
    }
  };

  const filters = filterWords([
    ['النوع', q.category && ASSET_CATEGORIES[q.category]],
    ['الحالة', q.status && ASSET_STATUS[q.status].label],
    ['بحث', q.search && `«${q.search}»`],
  ]);
  const report = async (): Promise<TableReport> => assetsReport(await api.get<AssetsPage>('/finance/assets', filterQuery), 'سجل الأصول الثابتة', filters);

  /** One office's (or person's) inventory: PDF and Excel. */
  const groupReport = (title: string, items: FixedAsset[], extra: { label: string; value: string }[]) => ({
    build: () => assetsReport(groupPage(items), title, filters, extra),
    excel: async () => {
      if (!company) return;
      try {
        const { downloadAssetsExcel } = await import('./assets-excel');
        await downloadAssetsExcel(groupPage(items), company, title);
      } catch (e) {
        toastError(e);
      }
    },
  });

  const columns: Column<FixedAsset>[] = [
    {
      header: 'الأصل',
      cell: (a) => (
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-lg bg-gold/10 text-gold">
            <Monitor className="size-4" />
          </span>
          <div>
            <div className="font-bold">{a.name}</div>
            <div className="text-xs text-muted" dir="ltr" style={{ textAlign: 'right' }}>
              {a.assetNo}
              {a.serialNo ? ` · S/N ${a.serialNo}` : ''}
            </div>
          </div>
        </div>
      ),
    },
    {
      header: 'النوع',
      cell: (a) => (
        <div>
          {ASSET_CATEGORIES[a.category]}
          {a.model && <div className="text-xs text-muted">{a.model}</div>}
        </div>
      ),
    },
    {
      header: 'المكتب / المسؤول',
      cell: (a) => (
        <div>
          {a.office?.name ?? a.location ?? <span className="text-muted">—</span>}
          {(a.custodian || a.office?.manager) && <div className="text-xs text-muted">{holder(a)}</div>}
        </div>
      ),
    },
    { header: 'تاريخ الشراء', cell: (a) => <span className="whitespace-nowrap">{formatDate(a.acquiredOn)}</span> },
    { header: 'التكلفة', cell: (a) => <span className="tabular-nums">{money(a.cost)}</span> },
    { header: 'الإهلاك المتراكم', cell: (a) => <span className="tabular-nums text-warning">{money(a.depreciation.accumulated)}</span> },
    {
      header: 'صافي القيمة',
      // a device sold or scrapped left the books: nothing of it is left
      cell: (a) =>
        a.status === 'ACTIVE' ? (
          <b className="tabular-nums">{money(a.depreciation.netBookValue)}</b>
        ) : (
          <span className="text-xs text-muted">خرج {formatDate(a.disposedOn)}</span>
        ),
    },
    { header: 'الحالة', cell: (a) => <Badge tone={ASSET_STATUS[a.status].tone}>{ASSET_STATUS[a.status].label}</Badge> },
  ];

  const t = data?.totals;
  return (
    <>
      <PageHeader
        title="الأصول الثابتة"
        actions={
          <>
            <ReportButton build={report} excel={excel} disabled={exporting} />
            {can('assets.manage') && (
              <Button variant="ghost" icon={<Plus className="size-4" />} onClick={() => setAdding('existing')}>
                تسجيل أصل موجود
              </Button>
            )}
            {can('assets.transact') && (
              <Button icon={<ShoppingCart className="size-4" />} onClick={() => setAdding('purchase')}>
                شراء أصل
              </Button>
            )}
          </>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="أصول نشطة" value={String(t?.count ?? '—')} hint="بالفلاتر الحالية" />
        <Stat label="التكلفة" value={t ? money(t.cost, 'EGP') : '—'} />
        <Stat label="الإهلاك المتراكم" value={t ? money(t.accumulated, 'EGP') : '—'} tone="text-warning" />
        <Stat label="صافي القيمة" value={t ? money(t.netBookValue, 'EGP') : '—'} tone="text-gold" />
      </div>
      <FilterBar
        search={<SearchInput value={q.search ?? ''} onChange={(search) => set({ search: search || undefined, ...(search && q.status === 'ACTIVE' ? { status: '' as AssetStatus | '' } : {}) })} placeholder="الاسم أو الموديل أو الـ Serial أو المكتب أو الموظف أو رقم الأصل" />}
        active={[q.category, q.status].filter(Boolean).length}
      >
        <div className="w-40">
          <SelectField
            label="النوع"
            placeholder="الكل"
            options={Object.entries(ASSET_CATEGORIES).map(([value, label]) => ({ value, label }))}
            value={q.category}
            onChange={(e) => set({ category: e.target.value as AssetCategory | '' })}
          />
        </div>
        <div className="w-40">
          <SelectField
            label="الحالة"
            placeholder="الكل"
            options={Object.entries(ASSET_STATUS).map(([value, s]) => ({ value, label: s.label }))}
            value={q.status}
            onChange={(e) => set({ status: e.target.value as AssetStatus | '' })}
          />
        </div>
      </FilterBar>
      <FormTabs
        tabs={[
          { key: 'all', label: 'الكل' },
          { key: 'office', label: 'حسب المكتب' },
          { key: 'person', label: 'حسب الموظف' },
        ]}
        active={view}
        onChange={(k) => setView(k as View)}
        layoutId="assets-view"
      />
      {view === 'all' ? (
        <>
          <DataTable columns={columns} rows={data?.items} rowKey={(a) => a.id} loading={isLoading} error={error} empty="لا توجد أصول" onRowClick={(a) => setOpenId(a.id)} />
          <div className="mt-4">
            <Pagination page={q.page} pageSize={pageSize} total={data?.total ?? 0} onChange={(page) => set({ page })} onPageSizeChange={(n) => (setPageSize(n), set({ page: 1 }))} />
          </div>
        </>
      ) : loadingAll || !everything ? (
        <div className="h-40 rounded-2xl shimmer" />
      ) : view === 'office' ? (
        <OfficeGroups items={everything.items} offices={offices} onOpen={setOpenId} report={groupReport} />
      ) : (
        <PersonGroups items={everything.items} onOpen={setOpenId} report={groupReport} />
      )}
      <p className="mt-3 text-xs text-muted">
        الإهلاك بطريقة القسط الثابت، يُحتسب تلقائياً في نهاية كل شهر ويظهر في قائمة الدخل والميزانية. الأصول الأقل من 2,000 ج تُسجَّل مصروفاً عادياً.
      </p>
      <NewAssetDrawer
        mode={adding}
        onClose={() => setAdding(null)}
        onSaved={(id) => {
          setAdding(null);
          setOpenId(id);
        }}
      />
      <AssetDrawer assetId={openId} onClose={() => setOpenId(null)} onOpenTx={(id) => setDoc({ type: 'ASSET', id })} />
      <DocumentDrawers open={doc} onClose={() => setDoc(null)} />
    </>
  );
}

type GroupReport = (title: string, items: FixedAsset[], extra: { label: string; value: string }[]) => { build: () => TableReport; excel: () => Promise<void> };

/** A group's assets in a card: name, cost, current value; a click opens the asset. */
function GroupCard({
  icon,
  title,
  lines,
  items,
  onOpen,
  report,
}: {
  icon: React.ReactNode;
  title: string;
  lines: string[];
  items: FixedAsset[];
  onOpen: (id: number) => void;
  report: { build: () => TableReport; excel: () => Promise<void> };
}) {
  const t = groupPage(items).totals;
  return (
    <section className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold/10 text-gold">{icon}</span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">{title}</h3>
          {lines.map((l) => (
            <div key={l} className="text-xs text-muted">
              {l}
            </div>
          ))}
        </div>
        <ReportButton label="جرد" build={report.build} excel={report.excel} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-sm">
          <thead>
            <tr className="border-b border-line text-muted">
              <th className="px-2 py-2 text-start font-medium">الأصل</th>
              <th className="px-2 py-2 text-start font-medium">النوع</th>
              <th className="px-2 py-2 text-start font-medium">المسؤول</th>
              <th className="px-2 py-2 text-start font-medium">التكلفة</th>
              <th className="px-2 py-2 text-start font-medium">صافي القيمة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((a) => (
              <tr key={a.id} className={`cursor-pointer hover:bg-gold/5 ${a.status === 'ACTIVE' ? '' : 'opacity-60'}`} onClick={() => onOpen(a.id)}>
                <td className="px-2 py-2">
                  <div className="font-semibold">{a.name}</div>
                  <div className="text-xs text-muted" dir="ltr" style={{ textAlign: 'right' }}>
                    {a.assetNo}
                  </div>
                </td>
                <td className="px-2 py-2">{ASSET_CATEGORIES[a.category]}</td>
                <td className="px-2 py-2">{a.custodian?.fullName ?? <span className="text-muted">—</span>}</td>
                <td className="px-2 py-2 tabular-nums">{money(a.cost)}</td>
                <td className="px-2 py-2 tabular-nums">{a.status === 'ACTIVE' ? money(a.depreciation.netBookValue) : <Badge tone={ASSET_STATUS[a.status].tone}>{ASSET_STATUS[a.status].label}</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="text-sm font-semibold text-gold">
        الإجمالي: {money(t.cost, 'EGP')} · القيمة الحالية {money(t.netBookValue, 'EGP')}
      </div>
    </section>
  );
}

/** «حسب المكتب»: each office with its assets; those in no office at the end. */
function OfficeGroups({ items, offices, onOpen, report }: { items: FixedAsset[]; offices: Office[]; onOpen: (id: number) => void; report: GroupReport }) {
  const groups = useMemo(() => {
    const by = new Map<number | null, FixedAsset[]>();
    for (const a of items) by.set(a.officeId, [...(by.get(a.officeId) ?? []), a]);
    return by;
  }, [items]);
  const loose = groups.get(null) ?? [];
  const shown = offices.filter((o) => groups.has(o.id));
  if (!shown.length && !loose.length) return <EmptyState text="لا توجد أصول" />;
  return (
    <div className="space-y-4">
      {shown.map((o) => {
        const list = groups.get(o.id)!;
        const lines = [`المسؤول: ${o.manager?.fullName ?? '—'}`, ...(o.members.length ? [`العاملون: ${o.members.map((m) => m.fullName).join('، ')}`] : [])];
        return (
          <GroupCard
            key={o.id}
            icon={<Building className="size-5" />}
            title={o.name}
            lines={lines}
            items={list}
            onOpen={onOpen}
            report={report(`جرد ${o.name}`, list, [{ label: 'المسؤول', value: o.manager?.fullName ?? '—' }])}
          />
        );
      })}
      {loose.length > 0 && (
        <GroupCard
          icon={<Monitor className="size-5" />}
          title="بدون مكتب"
          lines={['حدّد مكتب كل أصل من «نقل / تغيير المسؤول».']}
          items={loose}
          onOpen={onOpen}
          report={report('أصول بدون مكتب', loose, [])}
        />
      )}
    </div>
  );
}

/** «حسب الموظف»: what each person answers for (an office's assets with no one named go to its head). */
function PersonGroups({ items, onOpen, report }: { items: FixedAsset[]; onOpen: (id: number) => void; report: GroupReport }) {
  const groups = useMemo(() => {
    const by = new Map<number, { name: string; items: FixedAsset[] }>();
    const nobody: FixedAsset[] = [];
    for (const a of items) {
      const p = a.custodian ?? a.office?.manager ?? null;
      if (!p) nobody.push(a);
      else by.set(p.id, { name: p.fullName, items: [...(by.get(p.id)?.items ?? []), a] });
    }
    return { people: [...by.values()].sort((x, y) => x.name.localeCompare(y.name, 'ar')), nobody };
  }, [items]);
  if (!groups.people.length && !groups.nobody.length) return <EmptyState text="لا توجد أصول" />;
  return (
    <div className="space-y-4">
      {groups.people.map((g) => (
        <GroupCard
          key={g.name}
          icon={<UserRound className="size-5" />}
          title={g.name}
          lines={[[...new Set(g.items.map((a) => a.office?.name).filter(Boolean))].join('، ')].filter(Boolean)}
          items={g.items}
          onOpen={onOpen}
          report={report(`عهدة ${g.name}`, g.items, [{ label: 'الموظف', value: g.name }])}
        />
      ))}
      {groups.nobody.length > 0 && (
        <GroupCard icon={<Monitor className="size-5" />} title="بلا مسؤول" lines={[]} items={groups.nobody} onOpen={onOpen} report={report('أصول بلا مسؤول', groups.nobody, [])} />
      )}
    </div>
  );
}
