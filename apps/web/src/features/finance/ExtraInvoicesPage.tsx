import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus, Printer, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ComboField } from '@/components/ui/ComboField';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { FilterBar } from '@/components/ui/FilterBar';
import { Badge, IconButton, PageHeader } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { api } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { useAction, type Page } from '@/lib/mutations';
import { useIssuingCompanies } from './account-api';
import { financeKeys, money, STATUS, today, type Approval } from './api';
import { useShipmentSearch } from './custody-api';
import { EntryDate } from './EntryDate';

/** فاتورة إضافية: lines typed by hand, any issuing company, VAT 0 or 14%. */
export interface ExtraInvoice extends Approval {
  id: number;
  invoiceNo: string;
  invoiceDate: string;
  currency: 'EGP';
  vatRate: string;
  subtotal: string;
  vatAmount: string;
  total: string;
  notes: string | null;
  voidedAt: string | null;
  etaStatus: string | null;
  issuingCompany: { id: number; name: string } | null;
  shipment: { id: number; fileNo: string; client: { id: number; name: string } };
  lines: { id: number; lineNo: number; description: string; quantity: string; unitPrice: string; total: string }[];
}

interface Query {
  page: number;
  search: string;
  issuingCompanyId: number | '';
  status: string;
}

const keys = [...financeKeys.all, 'extra-invoices'] as const;
const useExtraInvoices = (q: Query, pageSize: number) =>
  useQuery({
    queryKey: [...keys, q, pageSize],
    queryFn: () =>
      api.get<Page<ExtraInvoice>>('/finance/extra-invoices', {
        page: q.page,
        pageSize,
        search: q.search || undefined,
        issuingCompanyId: q.issuingCompanyId || undefined,
        status: q.status || undefined,
      }),
    placeholderData: keepPreviousData,
  });

/** «الفواتير الإضافية»: the list, and the form to make or correct one. */
export default function ExtraInvoicesPage() {
  const { canAny } = useAuth();
  const mayIssue = canAny('finance.statement.manage', 'finance.collections.manage');
  const { data: companies = [] } = useIssuingCompanies();
  const [q, setQ] = useState<Query>({ page: 1, search: '', issuingCompanyId: '', status: '' });
  const [pageSize, setPageSize] = useState(50);
  const { data, isLoading, error } = useExtraInvoices(q, pageSize);
  const [open, setOpen] = useState<ExtraInvoice | 'new' | null>(null);
  const set = (patch: Partial<Query>) => setQ((x) => ({ ...x, page: 1, ...patch }));

  const columns: Column<ExtraInvoice>[] = [
    { header: 'رقم الفاتورة', cell: (i) => <b dir="ltr">{i.invoiceNo}</b> },
    { header: 'التاريخ', cell: (i) => formatDate(i.invoiceDate) },
    { header: 'العميل', cell: (i) => i.shipment.client.name },
    { header: 'الملف', cell: (i) => <span dir="ltr">{i.shipment.fileNo}</span> },
    { header: 'الشركة المصدرة', cell: (i) => i.issuingCompany?.name ?? '—' },
    { header: 'الإجمالي', cell: (i) => <b dir="ltr">{money(i.total, 'EGP')}</b> },
    {
      header: 'الحالة',
      cell: (i) => (
        <span className="flex flex-wrap gap-1">
          <Badge tone={STATUS[i.approvalStatus].tone}>{STATUS[i.approvalStatus].label}</Badge>
          {i.etaStatus === 'VALID' && <Badge tone="success">ETA ✓</Badge>}
        </span>
      ),
    },
    {
      header: '',
      className: 'w-0',
      cell: (i) => (
        <a href={`/print/invoices/${i.id}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} aria-label={`طباعة ${i.invoiceNo}`} className="focus-ring grid size-10 place-items-center rounded-lg text-muted hover:text-gold sm:size-9">
          <Printer className="size-4" />
        </a>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="الفواتير الإضافية"
        actions={
          mayIssue && (
            <Button icon={<Plus className="size-4" />} onClick={() => setOpen('new')}>
              فاتورة إضافية
            </Button>
          )
        }
      />
      <FilterBar search={<SearchInput value={q.search} onChange={(search) => set({ search })} placeholder="بحث برقم الفاتورة أو الملف أو العميل" />} active={(q.issuingCompanyId ? 1 : 0) + (q.status ? 1 : 0)}>
        <div className="w-48">
          <SelectField label="الشركة المصدرة" placeholder="الكل" options={companies.map((c) => ({ value: c.id, label: c.name }))} value={q.issuingCompanyId} onChange={(e) => set({ issuingCompanyId: e.target.value ? Number(e.target.value) : '' })} />
        </div>
        <div className="w-40">
          <SelectField
            label="الحالة"
            placeholder="الكل"
            options={(['PENDING', 'REVIEWED', 'APPROVED', 'REJECTED'] as const).map((s) => ({ value: s, label: STATUS[s].label }))}
            value={q.status}
            onChange={(e) => set({ status: e.target.value })}
          />
        </div>
      </FilterBar>
      <DataTable columns={columns} rows={data?.items} rowKey={(i) => i.id} loading={isLoading} error={error} onRowClick={(i) => setOpen(i)} empty="لا توجد فواتير إضافية بعد." />
      <Pagination page={q.page} pageSize={pageSize} total={data?.total ?? 0} onChange={(page) => setQ((x) => ({ ...x, page }))} onPageSizeChange={(n) => (setPageSize(n), setQ((x) => ({ ...x, page: 1 })))} />
      <ExtraInvoiceDrawer invoice={open === 'new' ? null : open} open={!!open} onClose={() => setOpen(null)} mayIssue={mayIssue} />
    </div>
  );
}

type Line = { key: number; description: string; quantity: string; unitPrice: string };
let lineKey = 0;
const blank = (): Line => ({ key: ++lineKey, description: '', quantity: '1', unitPrice: '' });
const validMoney = (v: string) => /^\d+(\.\d{1,2})?$/.test(v.trim()) && Number(v) > 0;

function ExtraInvoiceDrawer({ invoice, open, onClose, mayIssue }: { invoice: ExtraInvoice | null; open: boolean; onClose: () => void; mayIssue: boolean }) {
  const { data: companies = [] } = useIssuingCompanies();
  const [search, setSearch] = useState('');
  const { data: shipments } = useShipmentSearch(search);
  const [shipmentId, setShipmentId] = useState<number | ''>('');
  const [companyId, setCompanyId] = useState<number | ''>('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [date, setDate] = useState(today());
  const [vat, setVat] = useState('14');
  const [lines, setLines] = useState<Line[]>([blank()]);
  const [notes, setNotes] = useState('');
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState(false);
  const locked = !!invoice && (invoice.approvalStatus === 'APPROVED' || !!invoice.etaStatus || !mayIssue);

  useEffect(() => {
    if (!open) return;
    setSearch('');
    setShipmentId(invoice?.shipment.id ?? '');
    setCompanyId(invoice?.issuingCompany?.id ?? '');
    setInvoiceNo(invoice?.invoiceNo ?? '');
    setDate(invoice?.invoiceDate.slice(0, 10) ?? today());
    setVat(invoice ? String(Number(invoice.vatRate)) : '14');
    setLines(invoice?.lines.length ? invoice.lines.map((l) => ({ key: ++lineKey, description: l.description, quantity: String(Number(l.quantity)), unitPrice: String(Number(l.unitPrice)) })) : [blank()]);
    setNotes(invoice?.notes ?? '');
    setProblems({});
  }, [open, invoice]);

  // a new invoice: the company's next number, which the accountant may change
  const pickCompany = async (id: number | '') => {
    setCompanyId(id);
    if (!id || invoice) return;
    const next = await api.get<{ invoiceNo: string }>('/finance/extra-invoices/next-number', { issuingCompanyId: id });
    setInvoiceNo(next.invoiceNo);
  };

  const subtotal = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0);
  const vatAmount = Math.round(subtotal * Number(vat)) / 100;
  const body = () => ({
    shipmentId: Number(shipmentId),
    issuingCompanyId: Number(companyId),
    invoiceNo: invoiceNo.trim(),
    invoiceDate: date,
    vatRate: Number(vat),
    lines: lines.map((l) => ({ description: l.description.trim(), quantity: Number(l.quantity), unitPrice: Number(l.unitPrice) })),
    notes: notes.trim() || undefined,
  });
  const save = useAction(
    () => (invoice ? api.patch(`/finance/extra-invoices/${invoice.id}`, { ...body(), version: invoice.version }) : api.post('/finance/extra-invoices', body())),
    { success: invoice ? 'تم حفظ الفاتورة' : 'تم تسجيل الفاتورة الإضافية', invalidate: [financeKeys.all] },
  );
  const remove = useAction(() => api.delete(`/finance/extra-invoices/${invoice!.id}`, { version: invoice!.version }), { success: 'تم مسح الفاتورة', invalidate: [financeKeys.all] });
  const setLine = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const submit = () => {
    const p: Record<string, string> = {};
    if (!shipmentId) p.shipment = 'اختر الشحنة';
    if (!companyId) p.company = 'اختر الشركة المصدرة';
    if (!/^[A-Za-z0-9/-]{1,30}$/.test(invoiceNo.trim())) p.invoiceNo = 'رقم الفاتورة حروف إنجليزية وأرقام فقط';
    if (!date || date > today()) p.date = 'التاريخ مطلوب، ولا يجوز أن يكون في المستقبل';
    lines.forEach((l) => {
      if (l.description.trim().length < 2) p[`d${l.key}`] = 'اكتب البيان';
      if (!/^\d+$/.test(l.quantity) || Number(l.quantity) < 1) p[`q${l.key}`] = 'عدد صحيح';
      if (!validMoney(l.unitPrice)) p[`u${l.key}`] = 'سعر غير صحيح';
    });
    setProblems(p);
    if (Object.keys(p).length) return;
    save.mutateAsync(undefined).then(onClose, () => undefined);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="max-w-2xl"
      title={invoice ? `فاتورة إضافية ${invoice.invoiceNo}` : 'فاتورة إضافية'}
      subtitle={invoice ? `${invoice.shipment.client.name} · ملف ${invoice.shipment.fileNo}` : undefined}
      footer={
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm text-muted">
            الإجمالي: <b className="text-ink" dir="ltr">{money(subtotal + vatAmount, 'EGP')}</b>
          </div>
          <div className="flex gap-2">
            {invoice && !locked && (
              <Button variant="ghost" className="text-danger" onClick={() => setDeleting(true)}>
                مسح
              </Button>
            )}
            {invoice && (
              <a href={`/print/invoices/${invoice.id}`} target="_blank" rel="noreferrer" className="focus-ring inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-gold hover:bg-gold/10">
                <Printer className="size-4" /> طباعة
              </a>
            )}
            <Button variant="ghost" onClick={onClose}>
              إلغاء
            </Button>
            {!locked && (
              <Button loading={save.isPending} onClick={submit}>
                {invoice ? 'حفظ التعديل' : 'حفظ الفاتورة'}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <fieldset disabled={locked} className="space-y-4">
        <ComboField
          label="الشحنة"
          placeholder="رقم الملف أو البوليصة أو العميل"
          options={[
            ...(invoice && !shipments?.items.some((s) => s.id === invoice.shipment.id) ? [{ value: invoice.shipment.id, label: `${invoice.shipment.fileNo} · ${invoice.shipment.client.name}` }] : []),
            ...(shipments?.items ?? []).map((s) => ({ value: s.id, label: `${s.fileNo} · ${s.client.name}` })),
          ]}
          value={shipmentId}
          onChange={(v) => setShipmentId(v === '' ? '' : Number(v))}
          onQueryChange={setSearch}
          error={problems.shipment}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="الشركة المصدرة" placeholder="اختر الشركة" options={companies.map((c) => ({ value: c.id, label: c.name }))} value={companyId} error={problems.company} onChange={(e) => void pickCompany(e.target.value ? Number(e.target.value) : '')} />
          <TextField label="رقم الفاتورة" dir="ltr" value={invoiceNo} error={problems.invoiceNo} hint={!invoice ? 'التالي في ترقيم الشركة، ويمكن تعديله' : undefined} onChange={(e) => setInvoiceNo(e.target.value.toUpperCase())} />
          <EntryDate label="التاريخ" type="date" editing={!!invoice} max={today()} value={date} error={problems.date} onChange={(e) => setDate(e.target.value)} />
          <TextField label="العملة" value="جنيه" readOnly />
        </div>
        <div className="space-y-2">
          {lines.map((l) => (
            <div key={l.key} className="grid grid-cols-[1fr_4.5rem_7rem_auto] items-start gap-2 sm:grid-cols-[1fr_5rem_8rem_7rem_auto]">
              <TextField label="البيان" value={l.description} error={problems[`d${l.key}`]} onChange={(e) => setLine(l.key, { description: e.target.value })} />
              <TextField label="العدد" dir="ltr" inputMode="numeric" value={l.quantity} error={problems[`q${l.key}`]} onChange={(e) => setLine(l.key, { quantity: e.target.value.replace(/\D/g, '') })} />
              <TextField label="سعر الوحدة" dir="ltr" inputMode="decimal" value={l.unitPrice} error={problems[`u${l.key}`]} onChange={(e) => setLine(l.key, { unitPrice: e.target.value.replace(/[^\d.]/g, '') })} />
              <div className="hidden pt-7 text-sm sm:block" dir="ltr">
                {money((Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 'EGP')}
              </div>
              <div className="pt-7">
                <IconButton label="حذف البند" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : ls))}>
                  <Trash2 className="size-4 text-danger" />
                </IconButton>
              </div>
            </div>
          ))}
          <Button type="button" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setLines((ls) => [...ls, blank()])}>
            بند
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="الضريبة" options={[{ value: '14', label: '14%' }, { value: '0', label: 'بدون ضريبة (0%)' }]} value={vat} onChange={(e) => setVat(e.target.value)} />
          <TextField label="ملاحظات" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <div className="space-y-1 rounded-xl border border-line p-3 text-sm">
          <div className="flex justify-between">
            <span>الإجمالي قبل الضريبة</span>
            <b dir="ltr">{money(subtotal, 'EGP')}</b>
          </div>
          <div className="flex justify-between">
            <span>ضريبة القيمة المضافة {vat}%</span>
            <b dir="ltr">{money(vatAmount, 'EGP')}</b>
          </div>
          <div className="flex justify-between text-base">
            <b>الإجمالي</b>
            <b className="text-gold" dir="ltr">
              {money(subtotal + vatAmount, 'EGP')}
            </b>
          </div>
        </div>
        <p className="text-xs text-muted">تمر بالمراجع العام ثم مدير الحسابات. بعد الاعتماد تظهر في كشف حساب العميل، وفي «الفاتورة الإلكترونية» إذا كانت بضريبة. والمطبوع فيه البائع والمشتري والبنود فقط.</p>
      </fieldset>
      {save.error ? <ErrorBox error={save.error} /> : null}
      {remove.error ? <ErrorBox error={remove.error} /> : null}
      {invoice?.approvalStatus === 'REJECTED' && invoice.rejectionReason && <p className="mt-3 rounded-xl border border-danger/40 bg-danger/5 p-3 text-sm text-danger">رُفضت: {invoice.rejectionReason}. صحّحها واحفظ لتعود للمراجعة.</p>}
      <ConfirmDialog open={deleting} title="مسح الفاتورة" message="ستُمسح الفاتورة قبل اعتمادها، ويصبح رقمها متاحاً." confirmLabel="مسح" onConfirm={() => remove.mutateAsync(undefined).then(onClose)} onClose={() => setDeleting(false)} />
    </Drawer>
  );
}
