import { api } from '@/lib/api-client';
import type { Page } from '@/lib/mutations';
import { ReportButton } from '@/components/report/ReportButton';
import { allPages, filterWords, sumOf, type TableReport } from '@/components/report/table-report';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAuth } from '@/auth/auth-context';
import { useListState, usePageSize } from '@/lib/use-list-state';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge, IconButton, PageHeader } from '@/components/ui/misc';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { SelectField } from '@/components/ui/SelectField';
import { TextField } from '@/components/ui/TextField';
import { formatDate, formatMoney } from '@/lib/format';
import { useAction } from '@/lib/mutations';
import { money, nationalId, optionalText } from '@/lib/schemas';
import {
  DEPARTMENTS,
  employeeKeys,
  employeesApi,
  useEmployees,
  type Department,
  type Employee,
  type EmployeeStatus,
} from './api';
import { HistoryButton } from '../audit/HistoryButton';
import { AccountButtons, BankAccountsDrawer, useAccountCounts, type AccountsOwner } from '../finance/BankAccountsDrawer';

const departmentOptions = Object.entries(DEPARTMENTS).map(([value, label]) => ({ value, label }));

/** A recorded date is today at the latest (as this computer counts the day). */
const notAfterToday = (v: string) => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return v <= d.toISOString().slice(0, 10);
};

const schema = z
  .object({
    code: z.string().trim().min(1, 'أدخل رقم البصمة').max(20, '20 حرفاً كحد أقصى'),
    fullName: z.string().trim().min(3, 'الاسم 3 حروف على الأقل').max(120),
    nationalId,
    // the WhatsApp alerts mention the operation employee by this number
    phone: z.string().trim().regex(/^(\+?20|0)1[0125]\d{8}$/, 'أدخل رقم محمول مصرياً صحيحاً (مثل 01012345678)'),
    address: optionalText(255),
    department: z.enum(Object.keys(DEPARTMENTS) as [Department, ...Department[]], {
      errorMap: () => ({ message: 'اختر القسم' }),
    }),
    jobTitle: z.string().trim().min(1, 'أدخل المسمى الوظيفي').max(80),
    hireDate: z.string().min(1, 'اختر تاريخ التعيين').refine(notAfterToday, 'لا يمكن أن يكون تاريخ التعيين بعد اليوم'),
    basicSalary: money.optional(),
    status: z.enum(['ACTIVE', 'LEFT']),
    leaveDate: z.string().optional().refine((v) => !v || notAfterToday(v), 'لا يمكن أن يكون تاريخ ترك العمل بعد اليوم'),
    notes: optionalText(1000),
  })
  .refine((v) => v.status !== 'LEFT' || !!v.leaveDate, {
    path: ['leaveDate'],
    message: 'أدخل تاريخ ترك العمل',
  });
type Form = z.input<typeof schema>;
type Parsed = z.output<typeof schema>;

const day = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : '');

function EmployeeDrawer({
  employee,
  open,
  onClose,
}: {
  employee: Employee | null;
  open: boolean;
  onClose: () => void;
}) {
  const { can } = useAuth();
  const salaryAccess = can('employees.salary.view');
  const { register, handleSubmit, reset, control, formState } = useForm<Form, unknown, Parsed>({
    resolver: zodResolver(schema),
  });
  const status = useWatch({ control, name: 'status' });

  useEffect(() => {
    if (!open) return;
    reset({
      code: employee?.code ?? '',
      fullName: employee?.fullName ?? '',
      nationalId: employee?.nationalId ?? '',
      phone: employee?.phone ?? '',
      address: employee?.address ?? '',
      department: employee?.department,
      jobTitle: employee?.jobTitle ?? '',
      hireDate: day(employee?.hireDate),
      basicSalary: employee?.basicSalary ?? (salaryAccess ? '' : undefined),
      status: employee?.status ?? 'ACTIVE',
      leaveDate: day(employee?.leaveDate),
      notes: employee?.notes ?? '',
    });
  }, [open, employee, reset, salaryAccess]);

  const save = useAction(
    async (form: Parsed) => {
      const { status: s, leaveDate, basicSalary, ...rest } = form;
      const payload = {
        ...rest,
        ...(salaryAccess ? { basicSalary } : {}),
      };
      if (!employee) return employeesApi.create(payload);
      const result = await employeesApi.update(employee.id, {
        ...payload,
        status: s,
        leaveDate: s === 'LEFT' ? leaveDate : null,
      });
      if (result.handover && (result.handover.clients || result.handover.activeShipments)) {
        toast.warning('الموظف ترك العمل وحسابه اتقفل', {
          description: `ما زال مسؤولاً عن ${result.handover.clients} عميل و${result.handover.activeShipments} شحنة قيد التشغيل. يجب أن ينقلها المدير التنفيذي إلى موظف آخر.`,
          duration: 12000,
        });
      }
      return result;
    },
    { success: employee ? 'تم حفظ بيانات الموظف' : 'تمت إضافة الموظف', invalidate: [employeeKeys.all] },
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={employee ? `تعديل ${employee.fullName}` : 'موظف جديد'}
      actions={employee ? <HistoryButton kind="EMPLOYEE" id={employee.id} title={`الموظف ${employee.fullName}`} /> : undefined}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button form="employee-form" type="submit" loading={save.isPending}>
            حفظ
          </Button>
        </div>
      }
    >
      <form
        id="employee-form"
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={handleSubmit((form) => save.mutateAsync(form).then(onClose).catch(() => undefined))}
      >
        <TextField label="الاسم بالكامل" className="sm:col-span-2" error={formState.errors.fullName?.message} {...register('fullName')} />
        <TextField label="رقم البصمة (الكود)" dir="ltr" error={formState.errors.code?.message} {...register('code')} />
        <TextField label="الرقم القومي" dir="ltr" inputMode="numeric" maxLength={14} error={formState.errors.nationalId?.message} {...register('nationalId')} />
        <TextField label="رقم الموبايل (واتساب)" dir="ltr" inputMode="tel" placeholder="01012345678" error={formState.errors.phone?.message} {...register('phone')} />
        <SelectField label="القسم" options={departmentOptions} error={formState.errors.department?.message} {...register('department')} />
        <TextField label="المسمى الوظيفي" error={formState.errors.jobTitle?.message} {...register('jobTitle')} />
        <TextField label="تاريخ التعيين" type="date" error={formState.errors.hireDate?.message} {...register('hireDate')} />
        {salaryAccess && (
          <TextField label="المرتب الأساسي (جنيه)" type="number" step="0.01" min="0" dir="ltr" error={formState.errors.basicSalary?.message} {...register('basicSalary')} />
        )}
        <TextField label="العنوان" className="sm:col-span-2" error={formState.errors.address?.message} {...register('address')} />
        {employee && (
          <>
            <SelectField
              label="الحالة"
              options={[
                { value: 'ACTIVE', label: 'نشط' },
                { value: 'LEFT', label: 'ترك العمل' },
              ]}
              {...register('status')}
            />
            {status === 'LEFT' && (
              <TextField label="تاريخ ترك العمل" type="date" error={formState.errors.leaveDate?.message} {...register('leaveDate')} />
            )}
          </>
        )}
        <TextField label="ملاحظات" className="sm:col-span-2" error={formState.errors.notes?.message} {...register('notes')} />
        {status === 'LEFT' && employee?.status === 'ACTIVE' && (
          <p className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm text-warning sm:col-span-2">
            سيُغلق حساب الدخول الخاص به في الحال.
          </p>
        )}
        {save.error ? (
          <div className="sm:col-span-2">
            <ErrorBox error={save.error} />
          </div>
        ) : null}
      </form>
    </Drawer>
  );
}

export default function EmployeesPage() {
  const { can } = useAuth();
  const [pageSize, setPageSize] = usePageSize();
  const [query, setList] = useListState({
    page: 1,
    search: '',
    department: '' as Department | '',
    status: '' as EmployeeStatus | '',
  });
  const { data, isLoading, error } = useEmployees({ ...query, pageSize });
  const [editing, setEditing] = useState<Employee | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [deleting, setDeleting] = useState<Employee | null>(null);
  const keepsAccounts = can('employees.manage') || can('finance.payroll.manage');
  const accountCounts = useAccountCounts('EMPLOYEE', keepsAccounts);
  const [banking, setBanking] = useState<AccountsOwner | null>(null);
  const remove = useAction((id: number) => employeesApi.remove(id), {
    success: 'تم حذف الموظف',
    invalidate: [employeeKeys.all],
  });

  const open = (e: Employee | null) => {
    setEditing(e);
    setDrawerOpen(true);
  };

  const salaries = can('employees.salary.view');
  const report = async (): Promise<TableReport> => {
    const { items, truncated } = await allPages((page, size) => api.get<Page<Employee>>('/employees', { ...query, page, pageSize: size }));
    return {
      title: 'تقرير الموظفين',
      filters: filterWords([
        ['القسم', query.department && DEPARTMENTS[query.department]],
        ['الحالة', query.status && (query.status === 'ACTIVE' ? 'نشط' : 'ترك العمل')],
        ['بحث', query.search && `«${query.search}»`],
      ]),
      summary: [{ label: 'عدد الموظفين', value: String(items.length) }],
      truncated,
      sections: [
        {
          columns: [
            { header: 'الكود', width: 8 },
            { header: 'الموظف', width: 26 },
            { header: 'المسمى الوظيفي', width: 18 },
            { header: 'القسم', width: 14 },
            { header: 'التعيين', kind: 'date' },
            ...(salaries ? [{ header: 'المرتب', kind: 'money' as const }] : []),
            { header: 'الحالة', width: 11 },
          ],
          rows: items.map((e) => [
            e.code,
            e.fullName,
            e.jobTitle,
            DEPARTMENTS[e.department],
            e.hireDate,
            ...(salaries ? [e.basicSalary ?? null] : []),
            e.status === 'ACTIVE' ? 'نشط' : 'ترك العمل',
          ]),
          totals: salaries ? [['', 'الإجمالي', '', '', '', sumOf(items, (e) => e.basicSalary), '']] : undefined,
          empty: 'لا يوجد موظفون مطابقون للبحث',
        },
      ],
    };
  };

  const columns: Column<Employee>[] = [
    {
      header: 'الموظف',
      cell: (e) => (
        <div>
          <div className="font-semibold">{e.fullName}</div>
          <div className="text-xs text-muted">{e.jobTitle}</div>
        </div>
      ),
    },
    { header: 'الكود', cell: (e) => <span dir="ltr">{e.code}</span> },
    { header: 'القسم', cell: (e) => <Badge>{DEPARTMENTS[e.department]}</Badge> },
    { header: 'الموبايل', cell: (e) => <span dir="ltr">{e.phone}</span> },
    { header: 'التعيين', cell: (e) => <span className="text-muted">{formatDate(e.hireDate)}</span> },
    ...(can('employees.salary.view')
      ? [{ header: 'المرتب', cell: (e: Employee) => formatMoney(e.basicSalary) }]
      : []),
    {
      header: 'الحالة',
      cell: (e) => <Badge tone={e.status === 'ACTIVE' ? 'success' : 'danger'}>{e.status === 'ACTIVE' ? 'نشط' : 'ترك العمل'}</Badge>,
    },
    {
      header: '',
      className: 'w-0 whitespace-nowrap',
      cell: (e) => (
        <div className="flex items-center justify-end gap-1">
          {keepsAccounts && <AccountButtons counts={accountCounts.get(e.id)} onOpen={(debitCard) => setBanking({ kind: 'EMPLOYEE', id: e.id, name: e.fullName, debitCard })} />}
          <IconButton label="تعديل" onClick={() => open(e)}>
            <Pencil className="size-4" />
          </IconButton>
          <IconButton label="حذف" tone="danger" onClick={() => setDeleting(e)}>
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="الموظفون"
        actions={
          <>
            <ReportButton build={report} />
            <Button className="page-primary" icon={<Plus className="size-4" />} onClick={() => open(null)}>
              موظف جديد
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchInput value={query.search ?? ''} onChange={(search) => setList({ search })} placeholder="بحث بالاسم أو الكود أو الرقم القومي أو الموبايل كامل" />
        <SelectField
          label="القسم"
          className="w-48"
          placeholder="كل الأقسام"
          options={departmentOptions}
          value={query.department ?? ''}
          onChange={(e) => setList({ department: e.target.value as Department | '' })}
        />
        <SelectField
          label="الحالة"
          className="w-48"
          placeholder="كل الحالات"
          options={[
            { value: 'ACTIVE', label: 'شغال' },
            { value: 'LEFT', label: 'ترك العمل' },
          ]}
          value={query.status ?? ''}
          onChange={(e) => setList({ status: e.target.value as EmployeeStatus | '' })}
        />
      </div>
      <DataTable columns={columns} rows={data?.items} rowKey={(e) => e.id} loading={isLoading} error={error} empty="لا يوجد موظفون مطابقون للبحث" onRowClick={open} minWidth={900} />
      <div className="mt-4">
        <Pagination page={query.page} pageSize={pageSize} total={data?.total ?? 0} onChange={(page) => setList({ page })} onPageSizeChange={(n) => (setPageSize(n), setList({ page: 1 }))} />
      </div>

      <EmployeeDrawer employee={editing} open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <BankAccountsDrawer owner={banking} onClose={() => setBanking(null)} />
      <ConfirmDialog
        open={!!deleting}
        title="حذف الموظف"
        message={`سيُحذف ${deleting?.fullName} وحساب الدخول الخاص به. لا يُسمح بالحذف إذا كان ما زال مسؤولاً عن عملاء أو شحنات.`}
        confirmLabel="حذف"
        onConfirm={() => remove.mutateAsync(deleting!.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
