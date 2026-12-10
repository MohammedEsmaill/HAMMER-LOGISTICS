import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { TextField } from '@/components/ui/TextField';
import { useAction } from '@/lib/mutations';
import { accountApi, useIssuingCompanies, type IssuingCompany } from '../finance/account-api';

type Form = Omit<IssuingCompany, 'id'>;
const FIELDS: (keyof Form)[] = [
  'name',
  'address',
  'crNumber',
  'taxNumber',
  'etaName',
  'activityCode',
  'governorate',
  'city',
  'street',
  'buildingNumber',
  'branchId',
  'clearanceItemCode',
  'truckingItemCode',
];
const formOf = (c: IssuingCompany | null): Form =>
  Object.fromEntries(FIELDS.map((k) => [k, c?.[k] ?? (k === 'branchId' ? '0' : '')])) as Form;

/** One company the invoices are issued in the name of: what is printed, and what the tax portal knows it by. */
function CompanyCard({ company, onDone }: { company: IssuingCompany | null; onDone?: () => void }) {
  const queryClient = useQueryClient();
  const [f, setF] = useState<Form>(() => formOf(company));
  const [problem, setProblem] = useState('');
  useEffect(() => setF(formOf(company)), [company]);
  const save = useAction(
    () => {
      const input = Object.fromEntries(FIELDS.map((k) => [k, f[k].trim()])) as Form;
      return company ? accountApi.updateIssuingCompany(company.id, input) : accountApi.createIssuingCompany(input);
    },
    { success: company ? 'تم حفظ بيانات الشركة' : 'تمت إضافة الشركة' },
  );
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (f.name.trim().length < 2) return setProblem('اكتب اسم الشركة');
    if (f.taxNumber.trim() && !/^\d{9}$/.test(f.taxNumber.trim())) return setProblem('رقم التسجيل الضريبي 9 أرقام');
    if (f.activityCode.trim() && !/^\d{4}$/.test(f.activityCode.trim())) return setProblem('كود النشاط 4 أرقام');
    setProblem('');
    save.mutateAsync(undefined).then(
      () => {
        void queryClient.invalidateQueries({ queryKey: ['issuing-companies'] });
        onDone?.();
      },
      () => undefined,
    );
  };
  return (
    <form noValidate onSubmit={submit} className="card space-y-4 p-5">
      <h2 className="text-lg font-bold text-gold" dir="ltr">
        {company?.name ?? 'شركة جديدة'}
      </h2>
      <div className="text-sm font-semibold text-gold/80">بيانات الطباعة</div>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <TextField label="الاسم (بالإنجليزية كما يُطبع)" dir="ltr" value={f.name} onChange={set('name')} />
        <TextField label="السجل التجاري" dir="ltr" value={f.crNumber} onChange={set('crNumber')} />
      </div>
      <TextField label="العنوان (بالإنجليزية كما يُطبع)" dir="ltr" value={f.address} onChange={set('address')} />
      <div className="border-t border-dashed border-line pt-3 text-sm font-semibold text-gold/80">بيانات الفاتورة الإلكترونية</div>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
        <TextField label="الاسم كما هو مسجَّل في منظومة الضرائب" value={f.etaName} onChange={set('etaName')} />
        <TextField label="رقم التسجيل الضريبي" dir="ltr" inputMode="numeric" value={f.taxNumber} onChange={set('taxNumber')} />
        <TextField label="كود النشاط" dir="ltr" inputMode="numeric" value={f.activityCode} onChange={set('activityCode')} />
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <TextField label="المحافظة" value={f.governorate} onChange={set('governorate')} />
        <TextField label="المدينة" value={f.city} onChange={set('city')} />
        <TextField label="رقم المبنى" dir="ltr" value={f.buildingNumber} onChange={set('buildingNumber')} />
        <TextField label="كود الفرع" dir="ltr" value={f.branchId} onChange={set('branchId')} />
      </div>
      <TextField label="الشارع" value={f.street} onChange={set('street')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="كود صنف التخليص (EGS)" dir="ltr" value={f.clearanceItemCode} onChange={set('clearanceItemCode')} />
        <TextField label="كود صنف النقل (EGS)" dir="ltr" value={f.truckingItemCode} onChange={set('truckingItemCode')} />
      </div>
      {problem && <p className="text-sm text-danger">{problem}</p>}
      {save.error ? <ErrorBox error={save.error} /> : null}
      <div className="flex justify-end gap-2">
        {!company && onDone && (
          <Button variant="ghost" onClick={onDone}>
            إلغاء
          </Button>
        )}
        <Button type="submit" loading={save.isPending}>
          {company ? 'حفظ' : 'إضافة'}
        </Button>
      </div>
    </form>
  );
}

/** The companies the invoices are issued in the name of: each factory has one, changeable when issuing. */
export function IssuingCompanies() {
  const { data = [] } = useIssuingCompanies();
  const [adding, setAdding] = useState(false);
  return (
    <section className="mt-8 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">الشركات المُصدِرة للفواتير</h2>
          <p className="text-sm text-muted">تُطبَع الفاتورة باسم الشركة التي صدرت باسمها. تُحدَّد الشركة لكل مصنع، ويمكن تغييرها عند إصدار الفواتير.</p>
        </div>
        {!adding && (
          <Button variant="ghost" onClick={() => setAdding(true)}>
            <Plus className="size-4" /> إضافة شركة
          </Button>
        )}
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        {adding && <CompanyCard company={null} onDone={() => setAdding(false)} />}
        {data.map((c) => (
          <CompanyCard key={c.id} company={c} />
        ))}
      </div>
    </section>
  );
}
