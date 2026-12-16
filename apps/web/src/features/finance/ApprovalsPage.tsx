import { SearchInput } from '@/components/ui/SearchInput';
import { CancellationsPanel } from './CancellationsPanel';
import { personName } from '@/lib/format';
import type { Page } from '@/lib/mutations';
import { ReportButton } from '@/components/report/ReportButton';
import { allPages, filterWords, type TableReport } from '@/components/report/table-report';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Undo2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { useListState, usePageSize } from '@/lib/use-list-state';
import { FilterBar } from '@/components/ui/FilterBar';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, PageHeader, Switch } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/Pagination';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { useWaitingCount } from '@/features/inbox/use-inbox';
import { api } from '@/lib/api-client';
import { toastError } from '@/lib/mutations';
import {
  financeApi,
  financeKeys,
  money,
  STATUS,
  useApprovals,
  type ApprovalAction,
  type ApprovalStatus,
  type ApprovalsQuery,
  type DocType,
  type Operation,
} from './api';
import { DocumentDrawers } from './DocumentDrawers';

type Next = Partial<Record<ApprovalStatus, { action: ApprovalAction; label: string }>>;

/** The step that moves a document on from each status, with its button, per flow. */
const NEXT: Record<Operation['flow'], Next> = {
  // the general auditor reviews, then the accounts manager approves
  TWO_LEVELS: {
    PENDING: { action: 'review', label: 'مراجعة' },
    REVIEWED: { action: 'approve', label: 'اعتماد' },
    MANAGER_APPROVED: { action: 'approve', label: 'اعتماد' },
  },
  THREE_LEVELS: {
    PENDING: { action: 'review', label: 'مراجعة' },
    REVIEWED: { action: 'manager-approve', label: 'موافقة' },
    MANAGER_APPROVED: { action: 'approve', label: 'اعتماد' },
  },
  FINAL_ONLY: { PENDING: { action: 'approve', label: 'اعتماد' } },
};

const TYPE_OPTIONS = [
  { value: 'TRANSFER', label: 'التحويلات' },
  { value: 'OTHER', label: 'المعاملات الأخرى' },
  { value: 'SALARY', label: 'المرتبات', restricted: true },
  { value: 'ADVANCE', label: 'السلف', restricted: true },
  { value: 'EXPENSE', label: 'المصاريف العمومية' },
  { value: 'CUSTODY', label: 'العهد' },
  { value: 'SETTLEMENT', label: 'تصفيات الشحنات' },
  { value: 'FEE_PAYMENT', label: 'سداد للمستخلص' },
  { value: 'INVOICE', label: 'الفواتير' },
  { value: 'COLLECTION', label: 'التحصيل' },
  { value: 'PARTY', label: 'الحسابات الداخلية' },
  { value: 'PARTY_BOX', label: 'خزن الشركات الشقيقة' },
  { value: 'ASSET', label: 'الأصول الثابتة' },
  { value: 'CARD', label: 'إيصالات الفيزا' },
  { value: 'PERMIT_COPY', label: 'نسخ السماح' },
  { value: 'TRANSPORT_CLAIM', label: 'فواتير موردي النقل' },
  { value: 'TRANSPORT', label: 'الصرف لموردي النقل' },
];

type Tab = 'waiting' | 'rejected' | 'approved' | 'all';

const tabOf = (q: Pick<ApprovalsQuery, 'waiting' | 'status' | 'passed'>): Tab =>
  q.waiting ? 'waiting' : q.passed ? 'approved' : q.status === 'REJECTED' ? 'rejected' : 'all';

/** Where each status waits, in words. */
const WAITS: Partial<Record<ApprovalStatus, string>> = {
  PENDING: 'قيد الانتظار عند المراجع العام',
  REVIEWED: 'قيد الانتظار عند مدير الحسابات',
  MANAGER_APPROVED: 'قيد الانتظار عند مدير الحسابات',
};

function RejectDrawer({ op, onClose, onDone }: { op: Operation | null; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [problem, setProblem] = useState('');
  const submit = async () => {
    if (!op) return;
    if (reason.trim().length < 3) return setProblem('أدخل سبب الرفض ليعرف صاحب الحركة ما يجب تعديله');
    setProblem('');
    setBusy(true);
    try {
      await financeApi.act(op.type, op.id, 'reject', op.version, reason.trim());
      toast.success('تم رفض الحركة وإعادتها إلى صاحبها');
      setReason('');
      onDone();
      onClose();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Drawer
      open={!!op}
      onClose={onClose}
      title={op ? `رفض ${op.typeLabel} #${op.id}` : 'رفض'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button variant="danger" loading={busy} onClick={submit}>
            رفض
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {op && (
          <p className="rounded-xl bg-surface-2 p-3 text-sm">
            {op.typeLabel} بمبلغ <b dir="ltr">{money(op.amount, op.currency)}</b>
            {Number(op.bankCharges) > 0 && (
              <>
                {' '}
                + عمولة البنك <b dir="ltr">{money(op.bankCharges, op.currency)}</b>
              </>
            )}{' '}
            سجّلها {personName(op.createdBy)}
          </p>
        )}
        <TextField label="سبب الرفض" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} error={problem || undefined} />
        {error ? <ErrorBox error={error} /> : null}
      </div>
    </Drawer>
  );
}

export default function ApprovalsPage() {
  const { canAny } = useAuth();
  const approver = canAny('finance.review', 'finance.manager_approve', 'finance.approve', 'finance.approved.edit', 'finance.edit.approved');
  const salaryData = canAny('finance.payroll.manage', 'finance.approve');
  const queryClient = useQueryClient();
  // the page, tab and filters live in the address; the bell links here with ?type=…
  const [pageSize, setPageSize] = usePageSize();
  const [q, setQuery] = useListState({
    page: 1,
    // an approver opens on what waits for their step
    waiting: approver,
    status: '' as ApprovalStatus | '',
    type: '' as DocType | '',
    from: '',
    to: '',
    mine: false as boolean,
    passed: false as boolean,
    search: '',
  });
  const { data, isLoading, error } = useApprovals({ ...q, from: q.from || undefined, to: q.to || undefined, pageSize });
  const waitingCount = useWaitingCount();
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<Operation | null>(null);
  const [undoing, setUndoing] = useState<Operation | null>(null);
  const [open, setOpen] = useState<{ type: DocType; id: number } | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const set = (patch: Partial<typeof q>) => {
    setPicked(new Set());
    setQuery(patch);
  };
  const refresh = () =>
    Promise.all([queryClient.invalidateQueries({ queryKey: financeKeys.all }), queryClient.invalidateQueries({ queryKey: ['inbox'] })]);
  const tab = tabOf(q);
  const tabs: { key: Tab; label: string; patch: Partial<typeof q> }[] = [
    ...(approver ? [{ key: 'waiting' as const, label: `قيد الانتظار${waitingCount ? ` · ${waitingCount}` : ''}`, patch: { waiting: true, status: '' as const, mine: false, passed: false } }] : []),
    { key: 'rejected', label: 'مرفوضة', patch: { waiting: false, status: 'REJECTED', passed: false } },
    // what went past my step: the auditor sees what he reviewed too, with where it stands
    { key: 'approved', label: 'معتمدة', patch: { waiting: false, status: '', passed: true } },
    { key: 'all', label: 'الكل', patch: { waiting: false, status: '', passed: false } },
  ];

  const report = async (): Promise<TableReport> => {
    const { items, truncated } = await allPages((page, size) =>
      api.get<Page<Operation>>('/finance/approvals', { ...q, search: q.search || undefined, from: q.from || undefined, to: q.to || undefined, mine: q.mine || undefined, waiting: q.waiting || undefined, passed: q.passed || undefined, page, pageSize: size }),
    );
    return {
      title: 'تقرير اعتماد المعاملات المالية',
      filters: filterWords([
        ['الحالة', tabs.find((t) => t.key === tab)?.label.split(' · ')[0]],
        ['النوع', q.type && TYPE_OPTIONS.find((t) => t.value === q.type)?.label],
        ['من', q.from],
        ['إلى', q.to],
        ['التي سجّلتها أنا', q.mine && 'نعم'],
        ['البحث', q.search],
      ]),
      summary: [{ label: 'عدد المعاملات', value: String(items.length) }],
      truncated,
      sections: [
        {
          columns: [
            { header: 'الحركة', width: 24 },
            { header: 'الطرف', width: 24 },
            { header: 'سجّلها', width: 14 },
            { header: 'التاريخ', kind: 'date' },
            { header: 'العملة', width: 7 },
            { header: 'المبلغ', kind: 'money' },
            { header: 'عمولة البنك', kind: 'money' },
            { header: 'الإجمالي', kind: 'money' },
            { header: 'الحالة', width: 16 },
            { header: 'سبب الرفض', width: 24 },
          ],
          rows: items.map((o) => [
            `${o.typeLabel} #${o.id}`,
            [o.party, o.fileNo].filter(Boolean).join(' · '),
            personName(o.createdBy),
            o.date,
            o.currency === 'USD' ? 'دولار' : 'جنيه',
            o.amount,
            Number(o.bankCharges) > 0 ? o.bankCharges! : null,
            Number(o.amount) + Number(o.bankCharges ?? 0),
            WAITS[o.approvalStatus] && o.approvalStatus !== 'REJECTED' ? `${STATUS[o.approvalStatus].label} · ${WAITS[o.approvalStatus]}` : STATUS[o.approvalStatus].label,
            o.approvalStatus === 'REJECTED' ? (o.rejectionReason ?? '') : '',
          ]),
          empty: 'لا توجد معاملات',
        },
      ],
    };
  };

  const keyOf = (o: { type: string; id: number }) => `${o.type}-${o.id}`;
  const actable = useMemo(() => (data?.items ?? []).filter((o) => o.canAct && NEXT[o.flow][o.approvalStatus]), [data]);
  const allPicked = actable.length > 0 && actable.every((o) => picked.has(keyOf(o)));
  const toggle = (k: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const pickAll = () => setPicked(allPicked ? new Set() : new Set(actable.map(keyOf)));

  const bulk = async () => {
    const items = actable.filter((o) => picked.has(keyOf(o))).map(({ type, id, version }) => ({ type, id, version }));
    if (!items.length) return;
    setBulkBusy(true);
    try {
      const res = await api.post<{ done: number; failed: number; results: { ok: boolean; error?: string }[] }>('/finance/approvals/bulk', { items });
      if (res.failed) toast.warning(`تم تنفيذ ${res.done}، وتعذّر تنفيذ ${res.failed}`, { description: res.results.find((r) => !r.ok)?.error });
      else toast.success(`تم تنفيذ ${res.done} معاملة`);
      setPicked(new Set());
    } catch (e) {
      toastError(e);
    } finally {
      setBulkBusy(false);
      await refresh();
    }
  };

  const act = async (op: Operation, action: ApprovalAction, label: string) => {
    setBusy(`${op.type}-${op.id}`);
    try {
      await financeApi.act(op.type, op.id, action, op.version);
      toast.success(`${label}: ${op.typeLabel} #${op.id}`);
      await refresh();
    } catch (e) {
      toastError(e);
      await refresh();
    } finally {
      setBusy(null);
    }
  };

  const columns: Column<Operation>[] = [
    ...(actable.length
      ? [
          {
            header: 'اختيار',
            className: 'w-0',
            cell: (o: Operation) =>
              o.canAct && NEXT[o.flow][o.approvalStatus] ? (
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--gold-2)]"
                  aria-label={`اختيار ${o.typeLabel} ${o.id}`}
                  checked={picked.has(keyOf(o))}
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => toggle(keyOf(o))}
                />
              ) : null,
          },
        ]
      : []),
    {
      header: 'الحركة',
      cell: (o) => (
        <div>
          <div className="font-semibold whitespace-nowrap">
            {o.typeLabel} #{o.id}
          </div>
          <div className="text-xs whitespace-nowrap text-muted">{personName(o.createdBy)}</div>
          {o.warning && <div className="mt-1 inline-block rounded-md border border-warning/50 bg-warning/10 px-1.5 text-[11px] whitespace-nowrap text-warning">⚠ {o.warning}</div>}
        </div>
      ),
    },
    {
      header: 'الطرف',
      cell: (o) => (
        <div className="min-w-0">
          <div className="truncate">{o.party ?? '—'}</div>
          {o.fileNo && (
            <div className="text-xs text-muted" dir="ltr">
              {o.fileNo}
            </div>
          )}
        </div>
      ),
    },
    { header: 'التاريخ', cell: (o) => <span className="whitespace-nowrap">{formatDate(o.date)}</span> },
    {
      header: 'المبلغ',
      cell: (o) => (
        <b dir="ltr" className="whitespace-nowrap">
          {money(o.amount, o.currency)}
        </b>
      ),
    },
    {
      header: 'عمولة البنك',
      cell: (o) =>
        Number(o.bankCharges) > 0 ? (
          <span dir="ltr" className="rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-gold">
            {money(o.bankCharges, o.currency)}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      header: 'الإجمالي',
      cell: (o) => (
        <b dir="ltr" className="whitespace-nowrap">
          {money(Number(o.amount) + Number(o.bankCharges ?? 0), o.currency)}
        </b>
      ),
    },
    {
      header: 'الحالة',
      cell: (o) => (
        <div className="space-y-1">
          <Badge tone={STATUS[o.approvalStatus].tone}>{STATUS[o.approvalStatus].label}</Badge>
          {WAITS[o.approvalStatus] && (
            <div className={`max-w-40 text-xs ${o.canAct ? 'font-semibold text-gold' : 'text-muted'}`}>
              {o.canAct ? 'قيد الانتظار' : WAITS[o.approvalStatus]}
            </div>
          )}
          {o.rejectionReason && o.approvalStatus === 'REJECTED' && <div className="max-w-56 text-xs text-danger">{o.rejectionReason}</div>}
        </div>
      ),
    },
    {
      header: '',
      className: 'w-0 whitespace-nowrap',
      cell: (o) => {
        const next = NEXT[o.flow][o.approvalStatus];
        if (o.canUnapprove && !(o.canAct && next))
          return (
            <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
              <Button variant="ghost" className="h-9 px-2.5 text-sm" icon={<Undo2 className="size-4" />} onClick={() => setUndoing(o)}>
                فك الاعتماد
              </Button>
            </div>
          );
        if (!o.canAct || !next) return null;
        return (
          <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            <Button variant="ghost" className="h-9 px-2.5 text-sm text-danger" icon={<X className="size-4" />} onClick={() => setRejecting(o)}>
              رفض
            </Button>
            <Button
              className="h-9 px-3 text-sm"
              icon={<Check className="size-4" />}
              loading={busy === `${o.type}-${o.id}`}
              onClick={() => act(o, next.action, next.label)}
            >
              {next.label}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader title="اعتماد المعاملات المالية" actions={<ReportButton build={report} />} />
      <CancellationsPanel onOpen={setOpen} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="الحالة" className="flex overflow-hidden rounded-xl border border-line">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => set(t.patch)}
              className={`focus-ring h-10 px-4 text-sm transition-colors ${tab === t.key ? 'bg-gold/15 font-semibold text-gold' : 'text-muted hover:text-ink'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {actable.length > 0 && (
          <div className="ms-auto flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-muted">
              <input type="checkbox" className="size-4 accent-[var(--gold-2)]" checked={allPicked} onChange={pickAll} />
              اختر الكل ({actable.length})
            </label>
            <Button icon={<Check className="size-4" />} disabled={picked.size === 0} loading={bulkBusy} onClick={bulk}>
              {picked.size > 1 ? `اعتماد المحدد (${picked.size})` : 'اعتماد المحدد'}
            </Button>
          </div>
        )}
      </div>
      {/* within the open tab: the operation, the party, the file number, the amount, who
          recorded it, or a document's own number (custody, settlement, invoice, receipt, cheque) */}
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <SearchInput value={q.search} onChange={(search) => set({ search })} placeholder="رقم الحركة أو الطرف أو رقم الملف أو المبلغ أو من سجّلها أو رقم الإيصال / الشيك" />
        {q.search && data && (
          <span className="rounded-full border border-line px-3 py-1 text-xs text-muted">
            {data.total} {data.total === 1 ? 'نتيجة' : 'نتائج'} في «{tabs.find((t) => t.key === tab)?.label.split(' · ')[0]}»
          </span>
        )}
      </div>
      <FilterBar active={[q.status, q.type, q.from, q.to, q.mine].filter(Boolean).length}>
        {tab === 'all' && (
          <div className="w-52">
            <SelectField
              label="الحالة"
              placeholder="كل الحالات"
              options={Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }))}
              value={q.status}
              onChange={(e) => set({ status: e.target.value as ApprovalStatus | '' })}
            />
          </div>
        )}
        <div className="w-44">
          <SelectField label="النوع" placeholder="الكل" options={TYPE_OPTIONS.filter((t) => !t.restricted || salaryData)} value={q.type} onChange={(e) => set({ type: e.target.value as DocType | '' })} />
        </div>
        <TextField label="من" type="date" className="w-44" value={q.from ?? ''} onChange={(e) => set({ from: e.target.value || undefined })} />
        <TextField label="إلى" type="date" className="w-44" value={q.to ?? ''} onChange={(e) => set({ to: e.target.value || undefined })} />
        {approver && tab !== 'waiting' && (
          <label className="flex h-12 items-center gap-2 text-sm">
            <Switch checked={!!q.mine} onChange={(mine) => set({ mine })} label="التي سجّلتها أنا فقط" />
            التي سجّلتها أنا فقط
          </label>
        )}
      </FilterBar>
      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(o) => `${o.type}-${o.id}`}
        loading={isLoading}
        error={error}
        empty={tab === 'waiting' ? 'لا يوجد شيء قيد الانتظار' : 'لا توجد حركات مطابقة لهذا الفلتر'}
        onRowClick={(o) => setOpen({ type: o.type, id: o.id })}
        minWidth={1000}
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
      <RejectDrawer op={rejecting} onClose={() => setRejecting(null)} onDone={refresh} />
      <ConfirmDialog
        open={!!undoing}
        title="فك الاعتماد"
        message={undoing ? `ستعود الحركة (${undoing.typeLabel} #${undoing.id}) خطوةً إلى الوراء، فيستطيع من سجّلها أو راجعها قبلك أن يعدّلها ثم تعود إليك.` : ''}
        confirmLabel="فك الاعتماد"
        onConfirm={async () => {
          if (!undoing) return;
          await financeApi.act(undoing.type, undoing.id, 'unapprove', undoing.version);
          toast.success(`فُكّ اعتماد ${undoing.typeLabel} #${undoing.id}`);
          await refresh();
        }}
        onClose={() => setUndoing(null)}
      />
      <DocumentDrawers open={open} onClose={() => setOpen(null)} />
    </>
  );
}
