import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { PageHeader } from '@/components/ui/misc';
import { TextField } from '@/components/ui/TextField';
import { useAction } from '@/lib/mutations';
import { useAuth } from '@/auth/auth-context';
import { accountApi, accountKeys, useCompany } from '../finance/account-api';
import { IssuingCompanies } from './IssuingCompanies';

/** CEO: the company data printed on invoices and statements. */
export default function SettingsPage() {
  const queryClient = useQueryClient();
  // the accounts manager and financial relations edit the issuing companies only
  const all = useAuth().can('settings.manage');
  const { data } = useCompany();
  const [f, setF] = useState({ name: '', address: '', taxNumber: '', crNumber: '', emails: '' });
  const [quote, setQuote] = useState(false);
  const [direct, setDirect] = useState(false);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    if (data) {
      setF({ name: data.name, address: data.address, taxNumber: data.taxNumber, crNumber: data.crNumber, emails: data.emails.join('\n') });
      setQuote(data.quoteClearance);
      setDirect(data.directClearerCustody);
    }
  }, [data]);
  const save = useAction(
    () =>
      accountApi.updateCompany({
        name: f.name.trim(),
        address: f.address.trim(),
        taxNumber: f.taxNumber.trim(),
        crNumber: f.crNumber.trim(),
        emails: f.emails.split(/[\s,]+/).filter(Boolean),
        quoteClearance: quote,
        directClearerCustody: direct,
      }),
    { success: 'اتحفظت بيانات الشركة' },
  );
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const emails = f.emails.split(/[\s,]+/).filter(Boolean);
    if (emails.some((m) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m))) return setProblem('فيه إيميل مش صحيح');
    if (f.address.trim().length < 5) return setProblem('اكتب العنوان');
    setProblem('');
    save.mutateAsync(undefined).then((v) => queryClient.setQueryData(accountKeys.company, v), () => undefined);
  };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <>
      <PageHeader title="إعدادات الشركة" />
      {all && (
        <form noValidate onSubmit={submit} className="card max-w-2xl space-y-4 p-5">
          <TextField label="اسم الشركة" value={f.name} onChange={set('name')} />
          <TextField label="العنوان (بالإنجليزي زي ما بيتطبع)" dir="ltr" value={f.address} onChange={set('address')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="الرقم الضريبي" dir="ltr" value={f.taxNumber} onChange={set('taxNumber')} />
            <TextField label="السجل التجاري" dir="ltr" value={f.crNumber} onChange={set('crNumber')} />
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-muted">الإيميلات (واحد في كل سطر)</span>
            <textarea dir="ltr" rows={4} value={f.emails} onChange={set('emails')} className="w-full rounded-xl border border-line bg-surface-2 p-3 outline-none focus:border-gold" />
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3">
            <input type="checkbox" className="mt-1 size-4 accent-[var(--gold-2)]" checked={quote} onChange={(e) => setQuote(e.target.checked)} />
            <span>
              <span className="block font-semibold">تسعير التخليص من الكوتيشن</span>
              <span className="text-sm text-muted">لو مقفول: مبلغ CLEARANCE بيتكتب بالإيد وقت إصدار الفواتير، والكوتيشن بيطلع كاقتراح</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3">
            <input type="checkbox" className="mt-1 size-4 accent-[var(--gold-2)]" checked={direct} onChange={(e) => setDirect(e.target.checked)} />
            <span>
              <span className="block font-semibold">صرف عهدة المستخلص مباشرة من المالية</span>
              <span className="text-sm text-muted">
                لو مقفول: عهدة المستخلص تُطلب من صفحة الشحنة («طلب عهدة») ويصرفها المراجع العام فقط، ويختفي «عهدة مستخلص» من اليوميات وزر «صرف عهدة» من حساب الشحنة وصفحة العهد
              </span>
            </span>
          </label>
          {problem && <p className="text-sm text-danger">{problem}</p>}
          {save.error ? <ErrorBox error={save.error} /> : null}
          <div className="flex justify-end">
            <Button type="submit" loading={save.isPending}>
              حفظ
            </Button>
          </div>
        </form>
      )}
      <IssuingCompanies />
    </>
  );
}
