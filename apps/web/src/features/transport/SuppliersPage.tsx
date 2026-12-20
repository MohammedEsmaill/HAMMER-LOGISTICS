import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { ReportButton } from '@/components/report/ReportButton';
import { filterWords, type TableReport } from '@/components/report/table-report';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { FilterBar } from '@/components/ui/FilterBar';
import { Badge, IconButton, PageHeader } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { useAction } from '@/lib/mutations';
import { matchesAny } from '@/lib/search';
import { SearchInput } from '@/components/ui/SearchInput';
import { lookupKeys } from '../lookups/api';
import { Spinner } from '@/components/ui/Spinner';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { money, STATUS } from '../finance/api';
import { DocumentDrawers, type OpenDocument } from '../finance/DocumentDrawers';
import { transportApi, transportKeys, useSupplierBalances, useSupplierStatement, type SupplierStatement } from './api';
import { OpeningDrawer, TransportPaymentDrawer } from './TransportDrawers';

const RECORD = ['finance.custody.manage', 'finance.bank.record'] as const;

/** «موردين النقل»: what each transport supplier billed, was paid, and is still owed. */
export default function TransportSuppliersPage() {
  const { data = [], isLoading, error } = useSupplierBalances();
  const navigate = useNavigate();
  const { canAny, user } = useAuth();
  const [paying, setPaying] = useState(false);
  // the suppliers are added here (no longer in the fixed lists), by the CEO and the accounts manager
  const mayManage = !!user?.role.isSystem || !!user?.roles?.includes('ACCOUNTS_MANAGER');
  const mayAdd = mayManage;
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [deleting, setDeleting] = useState<{ id: number; name: string } | null>(null);
  const queryClient = useQueryClient();
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: transportKeys.all }), queryClient.invalidateQueries({ queryKey: lookupKeys.all })]);

  const report = (): TableReport => ({
    title: 'أرصدة موردي النقل',
    filters: [],
    signatures: true,
    sections: [
      {
        columns: [{ header: 'المورد', width: 30 }, { header: 'الفواتير', kind: 'money' }, { header: 'المصروف له', kind: 'money' }, { header: 'الرصيد المستحق له', kind: 'money' }, { header: 'آخر صرف', kind: 'date' }],
        rows: data.map((s) => [s.name, s.billed, s.paid, s.balance, s.lastPayment]),
        totals: [['الإجمالي', sum(data.map((s) => s.billed)), sum(data.map((s) => s.paid)), sum(data.map((s) => s.balance)), null]],
      },
    ],
  });

  return (
    <>
      <PageHeader
        title="موردو النقل"
        actions={
          <>
            <ReportButton build={report} disabled={!data.length} />
            {mayAdd && (
              <Button variant="ghost" icon={<Plus className="size-4" />} onClick={() => setEditing({ id: 0, name: '' })}>
                مورد نقل
              </Button>
            )}
            {canAny(...RECORD) && (
              <Button className="page-primary" icon={<Plus className="size-4" />} onClick={() => setPaying(true)}>
                صرف لمورد النقل
              </Button>
            )}
          </>
        }
      />
      {error ? <ErrorBox error={error} /> : null}
      {isLoading ? (
        <div className="grid h-40 place-items-center text-gold">
          <Spinner className="size-6" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((s, i) => (
            <motion.div
              key={s.id}
              role="link"
              tabIndex={0}
              onClick={() => navigate(`/transport-suppliers/${s.id}`)}
              onKeyDown={(e) => e.key === 'Enter' && navigate(`/transport-suppliers/${s.id}`)}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              whileHover={{ y: -3 }}
              className={`card focus-ring cursor-pointer space-y-3 p-4 ${s.isActive ? '' : 'opacity-60'}`}
            >
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-gold/10 text-gold">
                  <Truck className="size-5" />
                </span>
                <div className="min-w-0 flex-1 font-bold leading-tight break-words">{s.name}</div>
                {!s.isActive && <Badge>موقوف</Badge>}
                {mayManage && (
                  <>
                    <IconButton label={`تعديل ${s.name}`} onClick={() => setEditing({ id: s.id, name: s.name })}>
                      <Pencil className="size-4" />
                    </IconButton>
                    <IconButton label={`مسح ${s.name}`} tone="danger" onClick={() => setDeleting({ id: s.id, name: s.name })}>
                      <Trash2 className="size-4" />
                    </IconButton>
                  </>
                )}
              </div>
              <b className={`block text-xl ${Number(s.balance) > 0 ? 'text-gold' : ''}`} dir="ltr" style={{ textAlign: 'right' }}>
                {money(s.balance, 'EGP')}
              </b>
            </motion.div>
          ))}
        </div>
      )}
      <TransportPaymentDrawer payment={null} open={paying} onClose={() => setPaying(false)} />
      <SupplierDrawer supplier={editing} onClose={() => setEditing(null)} onSaved={refresh} />
      <ConfirmDialog
        open={!!deleting}
        title={deleting ? `مسح ${deleting.name}` : 'مسح المورد'}
        message="هل أنت متأكد؟ لا يُحذف المورد إذا كانت عليه فواتير أو مصروفات أو كان محدداً على شحنات."
        confirmLabel="مسح"
        onConfirm={() => transportApi.removeSupplier(deleting!.id).then(refresh)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}

/** A new transport supplier (id 0), or its name changed. */
function SupplierDrawer({ supplier, onClose, onSaved }: { supplier: { id: number; name: string } | null; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  useEffect(() => {
    if (!supplier) return;
    setName(supplier.name);
    setProblem('');
  }, [supplier]);
  const save = useAction(
    () =>
      supplier?.id ? transportApi.renameSupplier(supplier.id, name.trim()) : transportApi.addSupplier(name.trim()),
    { success: supplier?.id ? 'تم حفظ اسم المورد' : 'تمت إضافة مورد النقل' },
  );
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setProblem('أدخل اسم المورد');
    save.mutateAsync(undefined).then(onSaved).then(onClose, () => undefined);
  };
  return (
    <Drawer
      open={!!supplier}
      onClose={onClose}
      title={supplier?.id ? `تعديل ${supplier.name}` : 'مورد نقل جديد'}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="supplier-form" type="submit" loading={save.isPending}>
            حفظ
          </Button>
        </div>
      }
    >
      <form id="supplier-form" noValidate onSubmit={submit} className="space-y-4">
        <TextField label="اسم المورد" dir="ltr" value={name} error={problem} onChange={(e) => setName(e.target.value)} autoFocus />
        {save.error ? <ErrorBox error={save.error} /> : null}
      </form>
    </Drawer>
  );
}

const sum = (xs: string[]) => xs.reduce((t, x) => t + Number(x), 0).toFixed(2);

type Line = SupplierStatement['lines'][number];

/** A transport supplier's statement: its invoices (owed to it) and the payments to it. */
export function TransportSupplierPage() {
  const id = Number(useParams().id);
  const [from, setFrom] = useState('');
  // the statement's lines by file, invoice, receipt or transfer number, or the description
  const [search, setSearch] = useState('');
  const [to, setTo] = useState('');
  const { data, isLoading, error } = useSupplierStatement(id, from, to);
  const { can, canAny } = useAuth();
  const [paying, setPaying] = useState(false);
  const [opening, setOpening] = useState(false);
  const [open, setOpen] = useState<OpenDocument | null>(null);
  const { data: balances = [] } = useSupplierBalances();

  if (isLoading)
    return (
      <div className="grid h-64 place-items-center text-gold">
        <Spinner className="size-8" />
      </div>
    );
  if (error || !data) return <ErrorBox error={error} />;

  const shown = search ? data.lines.filter((l) => matchesAny([l.fileNo, l.description, ...(l.refs ?? []), l.owed, l.paid], search)) : data.lines;
  const sum = (k: 'owed' | 'paid') => shown.reduce((t, l) => t + Number(l[k]), 0);
  const columns: Column<Line>[] = [
    { header: 'التاريخ', cell: (l) => formatDate(l.date) },
    {
      header: 'الملف',
      cell: (l) =>
        l.shipmentId ? (
          <Link to={`/shipments/${l.shipmentId}`} onClick={(e) => e.stopPropagation()} className="hover:text-gold" dir="ltr">
            {l.fileNo}
          </Link>
        ) : null,
    },
    { header: 'البيان', cell: (l) => l.description },
    { header: 'مستحق له', cell: (l) => (Number(l.owed) ? <span dir="ltr">{money(l.owed)}</span> : null) },
    { header: 'المصروف', cell: (l) => (Number(l.paid) ? <span className="text-success" dir="ltr">{money(l.paid)}</span> : null) },
    { header: 'الرصيد', cell: (l) => <b dir="ltr">{money(l.balance)}</b> },
    { header: 'الحالة', cell: (l) => (l.kind === 'OPENING' ? null : <Badge tone={STATUS[l.approvalStatus].tone}>{STATUS[l.approvalStatus].label}</Badge>) },
  ];

  const report = (): TableReport => ({
    title: `كشف حساب ${data.supplier.name}`,
    filters: filterWords([
      ['من', from],
      ['إلى', to],
      ['البحث', search],
    ]),
    summary: [
      { label: 'أول المدة', value: money(data.opening, 'EGP') },
      { label: 'آخر المدة', value: money(data.totals.closing, 'EGP') },
    ],
    signatures: true,
    sections: [
      {
        columns: [
          { header: 'التاريخ', kind: 'date' },
          { header: 'الملف' },
          { header: 'البيان', width: 36 },
          { header: 'مستحق له', kind: 'money' },
          { header: 'المصروف', kind: 'money' },
          { header: 'الرصيد', kind: 'money' },
          { header: 'الحالة', width: 13 },
        ],
        rows: shown.map((l) => [l.date, l.fileNo, l.description, Number(l.owed) ? l.owed : null, Number(l.paid) ? l.paid : null, l.balance, l.kind === 'OPENING' ? '' : STATUS[l.approvalStatus].label]),
        totals: search ? [['', '', 'إجمالي النتائج', sum('owed'), sum('paid'), null, '']] : [['', '', 'الإجمالي', data.totals.owed, data.totals.paid, data.totals.closing, '']],
        empty: 'لا توجد حركات في هذه الفترة',
      },
    ],
  });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/transport-suppliers" className="focus-ring grid size-10 place-items-center rounded-xl border border-line text-muted hover:text-gold" aria-label="العودة إلى موردي النقل">
            <ArrowRight className="size-5" />
          </Link>
          <div>
            <div className="text-sm text-muted">موردو النقل</div>
            <h1 className="text-2xl font-bold">{data.supplier.name}</h1>
          </div>
        </div>
        <div className="flex gap-2">
          <ReportButton build={report} />
          {(Number(data.supplier.openingBalance) ? can('finance.approved.edit') : canAny(...RECORD, 'finance.approved.edit')) && (
            <Button variant="ghost" onClick={() => setOpening(true)}>
              رصيد سابق
            </Button>
          )}
          {canAny(...RECORD) && (
            <Button icon={<Plus className="size-4" />} onClick={() => setPaying(true)}>
              صرف للمورد
            </Button>
          )}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: from ? `قبل ${formatDate(from)}` : 'أول المدة', value: data.opening },
          { label: 'فواتير', value: data.totals.owed },
          { label: 'المصروف له', value: data.totals.paid, tone: 'text-success' },
          { label: 'الرصيد المستحق له', value: data.totals.closing, tone: 'text-gold' },
        ].map((t) => (
          <div key={t.label} className="card p-4">
            <div className="text-xs text-muted">{t.label}</div>
            <b className={`text-lg sm:text-xl ${t.tone ?? ''}`} dir="ltr">
              {money(t.value, 'EGP')}
            </b>
          </div>
        ))}
      </div>

      {/* the cards above stay the whole statement's; the search narrows the lines */}
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="رقم الملف أو رقم الفاتورة أو الإيصال أو التحويل أو البيان" />
        {search && (
          <span className="rounded-full border border-line px-3 py-1 text-xs text-muted">
            الحركات المطابقة: {shown.length} · مستحق له {money(sum('owed'))} · المصروف {money(sum('paid'))}
          </span>
        )}
      </div>
      <FilterBar active={[from, to].filter(Boolean).length}>
        <div className="w-44">
          <TextField label="من" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="w-44">
          <TextField label="إلى" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </FilterBar>

      <DataTable
        columns={columns}
        rows={shown}
        rowKey={(l) => `${l.kind}-${l.id}`}
        empty={search ? 'لا توجد حركات مطابقة للبحث' : 'لا توجد حركات في هذه الفترة'}
        onRowClick={(l) => (l.kind === 'OPENING' ? undefined : setOpen({ type: l.kind === 'CLAIM' ? 'TRANSPORT_CLAIM' : 'TRANSPORT', id: l.id }))}
      />

      <TransportPaymentDrawer
        payment={null}
        supplier={{ id: data.supplier.id, balance: balances.find((b) => b.id === data.supplier.id)?.balance }}
        open={paying}
        onClose={() => setPaying(false)}
      />
      <OpeningDrawer supplier={data.supplier} open={opening} onClose={() => setOpening(false)} />
      <DocumentDrawers open={open} onClose={() => setOpen(null)} />
    </>
  );
}
