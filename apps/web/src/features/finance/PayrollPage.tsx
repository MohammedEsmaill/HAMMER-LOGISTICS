import { HandCoins, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { useListState, usePageSize } from '@/lib/use-list-state';
import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';
import { ReportButton } from '@/components/report/ReportButton';
import { allPages, filterWords, sumOf, type TableReport } from '@/components/report/table-report';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Badge, PageHeader } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/Pagination';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { FormTabs } from '../shipments/FormTabs';
import { money, STATUS, useDocument, type ApprovalStatus } from './api';
import {
  currentMonth,
  useAdvanceBalances,
  useAdvances,
  useSalaries,
  type Advance,
  type AdvanceBalance,
  type Salary,
} from './office-api';
import { AdvanceDrawer, SalaryDrawer, StatementDrawer } from './PayrollDrawers';

const salaryReport = async (month: string, status: ApprovalStatus | ''): Promise<TableReport> => {
  let totalNet = '0';
  const { items, truncated } = await allPages(async (page, size) => {
    const res = await api.get<Page<Salary> & { totalNet: string }>('/finance/salaries', { month: month || undefined, status, page, pageSize: size });
    totalNet = res.totalNet;
    return res;
  });
  return {
    title: `كشف المرتبات${month ? ` ${month}` : ''}`,
    filters: filterWords([
      ['الشهر', month],
      ['الحالة', status && STATUS[status].label],
    ]),
    summary: [
      { label: 'عدد المرتبات', value: String(items.length) },
      { label: 'إجمالي الصافي', value: money(totalNet, 'EGP') },
    ],
    truncated,
    signatures: true,
    sections: [
      {
        columns: [
          { header: 'الكود', width: 8 },
          { header: 'الموظف', width: 24 },
          { header: 'الأساسي', kind: 'money' },
          { header: 'زيادات', kind: 'money' },
          { header: 'خصومات', kind: 'money' },
          { header: 'خصم سلف', kind: 'money' },
          { header: 'الصافي', kind: 'money' },
          { header: 'من', width: 16 },
          { header: 'الحالة', width: 13 },
        ],
        rows: items.map((x) => [
          x.employee.code,
          x.employee.fullName,
          x.basic,
          Number(x.additions) || null,
          Number(x.deductions) || null,
          Number(x.advanceDeduction) || null,
          x.net,
          x.account.name,
          STATUS[x.approvalStatus].label,
        ]),
        totals: [
          [
            '',
            'الإجمالي',
            sumOf(items, (x) => x.basic),
            sumOf(items, (x) => x.additions),
            sumOf(items, (x) => x.deductions),
            sumOf(items, (x) => x.advanceDeduction),
            sumOf(items, (x) => x.net),
            '',
            '',
          ],
        ],
        empty: 'لم تُصرف مرتبات لهذا الشهر',
      },
    ],
  };
};

const advancesReport = async (balances: AdvanceBalance[]): Promise<TableReport> => {
  const { items, truncated } = await allPages((page, size) => api.get<Page<Advance>>('/finance/advances', { page, pageSize: size }));
  return {
    title: 'تقرير السلف',
    filters: [],
    summary: [{ label: 'الرصيد على الموظفين', value: money(sumOf(balances, (b) => b.balance), 'EGP') }],
    truncated,
    signatures: true,
    sections: [
      {
        title: 'أرصدة السلف',
        columns: [
          { header: 'الكود', width: 8 },
          { header: 'الموظف', width: 26 },
          { header: 'إجمالي السلف', kind: 'money' },
          { header: 'المخصوم', kind: 'money' },
          { header: 'الرصيد عليه', kind: 'money' },
        ],
        rows: balances.map((b) => [b.employee.code, b.employee.fullName, b.advances, b.deducted, b.balance]),
        totals: [['', 'الإجمالي', sumOf(balances, (b) => b.advances), sumOf(balances, (b) => b.deducted), sumOf(balances, (b) => b.balance)]],
        empty: 'لا توجد سلف',
      },
      {
        title: 'السلف',
        columns: [
          { header: '#', kind: 'number', width: 6 },
          { header: 'التاريخ', kind: 'date' },
          { header: 'الموظف', width: 26 },
          { header: 'المبلغ', kind: 'money' },
          { header: 'من', width: 16 },
          { header: 'الحالة', width: 13 },
        ],
        rows: items.map((a) => [a.id, a.advanceDate, a.employee.fullName, a.amount, a.account.name, STATUS[a.approvalStatus].label]),
        empty: 'لا توجد سلف',
      },
    ],
  };
};

const statusBadge = (s: ApprovalStatus) => <Badge tone={STATUS[s].tone}>{STATUS[s].label}</Badge>;

function SalariesTab({ onOpen }: { onOpen: (id: number) => void }) {
  const [pageSize, setPageSize] = usePageSize();
  const [{ month, status, page }, setList] = useListState(
    { month: currentMonth(), status: '' as ApprovalStatus | '', page: 1 },
    { prefix: 's' },
  );
  const { data, isLoading, error } = useSalaries({ month: month || undefined, status, page, pageSize });
  const columns: Column<Salary>[] = [
    {
      header: 'الموظف',
      cell: (s) => (
        <div>
          <div className="font-semibold">{s.employee.fullName}</div>
          <div className="text-xs text-muted">كود {s.employee.code}</div>
        </div>
      ),
    },
    { header: 'الأساسي', cell: (s) => <span dir="ltr">{money(s.basic)}</span> },
    { header: 'زيادات', cell: (s) => <span dir="ltr" className="text-success">{Number(s.additions) ? `+${money(s.additions)}` : ''}</span> },
    { header: 'خصومات', cell: (s) => <span dir="ltr" className="text-danger">{Number(s.deductions) ? `−${money(s.deductions)}` : ''}</span> },
    { header: 'خصم سلف', cell: (s) => <span dir="ltr" className="text-warning">{Number(s.advanceDeduction) ? `−${money(s.advanceDeduction)}` : ''}</span> },
    { header: 'الصافي', cell: (s) => <b dir="ltr">{money(s.net, 'EGP')}</b> },
    { header: 'من', cell: (s) => <span className="text-sm">{s.account.name}</span> },
    { header: 'الحالة', cell: (s) => statusBadge(s.approvalStatus) },
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <TextField label="الشهر" type="month" className="w-48" value={month} onChange={(e) => setList({ month: e.target.value })} />
        <div className="w-52">
          <SelectField
            label="الحالة"
            placeholder="كل الحالات"
            options={Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }))}
            value={status}
            onChange={(e) => setList({ status: e.target.value as ApprovalStatus | '' })}
          />
        </div>
        {data && (
          <div className="mr-auto rounded-xl border border-line bg-surface-2 px-4 py-2.5 text-sm">
            إجمالي الصافي: <b className="text-gold" dir="ltr">{money(data.totalNet, 'EGP')}</b> · {data.total} مرتب
          </div>
        )}
        <ReportButton build={() => salaryReport(month, status)} />
      </div>
      <DataTable columns={columns} rows={data?.items} rowKey={(s) => s.id} loading={isLoading} error={error} empty="لم تُصرف مرتبات لهذا الشهر" onRowClick={(s) => onOpen(s.id)} />
      <Pagination page={page} pageSize={pageSize} total={data?.total ?? 0} onChange={(p) => setList({ page: p })} onPageSizeChange={(n) => (setPageSize(n), setList({ page: 1 }))} />
    </div>
  );
}

function AdvancesTab({ onStatement, onOpen }: { onStatement: (employeeId: number) => void; onOpen: (id: number) => void }) {
  const { data: balances, isLoading, error } = useAdvanceBalances();
  const [pageSize, setPageSize] = usePageSize();
  const [{ page }, setList] = useListState({ page: 1 }, { prefix: 'a' });
  const advances = useAdvances({ page, pageSize });
  const balanceColumns: Column<AdvanceBalance>[] = [
    { header: 'الموظف', cell: (b) => <span className="font-semibold">{b.employee.fullName}</span> },
    { header: 'إجمالي السلف', cell: (b) => <span dir="ltr">{money(b.advances)}</span> },
    { header: 'المخصوم', cell: (b) => <span dir="ltr" className="text-success">{money(b.deducted)}</span> },
    { header: 'الرصيد عليه', cell: (b) => <b dir="ltr" className={Number(b.balance) > 0 ? 'text-warning' : 'text-muted'}>{money(b.balance, 'EGP')}</b> },
  ];
  const advanceColumns: Column<Advance>[] = [
    { header: '#', className: 'w-0', cell: (a) => a.id },
    { header: 'التاريخ', cell: (a) => <span className="whitespace-nowrap">{formatDate(a.advanceDate)}</span> },
    { header: 'الموظف', cell: (a) => a.employee.fullName },
    { header: 'المبلغ', cell: (a) => <b dir="ltr">{money(a.amount, 'EGP')}</b> },
    { header: 'من', cell: (a) => <span className="text-sm">{a.account.name}</span> },
    { header: 'الحالة', cell: (a) => statusBadge(a.approvalStatus) },
  ];
  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <div className="flex items-end justify-between gap-3">
          <h3 className="font-semibold text-gold">أرصدة السلف</h3>
          <ReportButton build={() => advancesReport(balances ?? [])} disabled={!balances} />
        </div>
        <DataTable
          columns={balanceColumns}
          rows={balances}
          rowKey={(b) => b.employee.id}
          loading={isLoading}
          error={error}
          empty="لا توجد سلف"
          onRowClick={(b) => onStatement(b.employee.id)}
        />
      </section>
      <section className="space-y-2">
        <h3 className="font-semibold text-gold">آخر السلف</h3>
        <DataTable columns={advanceColumns} rows={advances.data?.items} rowKey={(a) => a.id} loading={advances.isLoading} error={advances.error} empty="لا توجد سلف" onRowClick={(a) => onOpen(a.id)} />
        <Pagination page={page} pageSize={pageSize} total={advances.data?.total ?? 0} onChange={(p) => setList({ page: p })} onPageSizeChange={(n) => (setPageSize(n), setList({ page: 1 }))} />
      </section>
    </div>
  );
}

type Tab = 'salaries' | 'advances';

export default function PayrollPage() {
  const { can } = useAuth();
  const pay = can('finance.payroll.manage');
  const [tab, setTab] = useState<Tab>('salaries');
  const [salaryId, setSalaryId] = useState<number | null>(null);
  const [advanceId, setAdvanceId] = useState<number | null>(null);
  const [newSalary, setNewSalary] = useState(false);
  const [newAdvance, setNewAdvance] = useState<{ employeeId?: number } | null>(null);
  const [statementOf, setStatementOf] = useState<number | null>(null);
  const salary = useDocument<Salary>('SALARY', salaryId).data;
  const advance = useDocument<Advance>('ADVANCE', advanceId).data;

  return (
    <>
      <PageHeader
        title="الرواتب والسُّلف"
        actions={
          pay && (
            <div className="flex gap-2">
              <Button variant="ghost" icon={<HandCoins className="size-4" />} onClick={() => setNewAdvance({})}>
                سلفة
              </Button>
              <Button icon={<Wallet className="size-4" />} onClick={() => setNewSalary(true)}>
                صرف مرتب
              </Button>
            </div>
          )
        }
      />
      <div className="mb-4">
        <FormTabs
          tabs={[
            { key: 'salaries', label: 'المرتبات' },
            { key: 'advances', label: 'السلف' },
          ]}
          active={tab}
          onChange={setTab}
          layoutId="payroll-tab"
        />
      </div>
      {tab === 'salaries' ? <SalariesTab onOpen={setSalaryId} /> : <AdvancesTab onStatement={setStatementOf} onOpen={setAdvanceId} />}

      <SalaryDrawer salary={null} open={newSalary} onClose={() => setNewSalary(false)} />
      <SalaryDrawer salary={salary ?? null} open={!!salary && salaryId !== null} onClose={() => setSalaryId(null)} />
      <AdvanceDrawer advance={null} open={!!newAdvance} employeeId={newAdvance?.employeeId} onClose={() => setNewAdvance(null)} />
      <AdvanceDrawer advance={advance ?? null} open={!!advance && advanceId !== null} onClose={() => setAdvanceId(null)} />
      <StatementDrawer
        employeeId={statementOf}
        onClose={() => setStatementOf(null)}
        onNewAdvance={
          pay
            ? () => {
                setNewAdvance({ employeeId: statementOf ?? undefined });
                setStatementOf(null);
              }
            : undefined
        }
      />
    </>
  );
}
