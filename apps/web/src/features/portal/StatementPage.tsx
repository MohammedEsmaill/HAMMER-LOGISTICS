import { FileSpreadsheet, Printer } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Spinner } from '@/components/ui/Spinner';
import { TextField } from '@/components/ui/TextField';
import { toastError } from '@/lib/mutations';
import { downloadClientStatementExcel } from '@/features/finance/client-statement-excel';
import { amount, day, useLang, useT } from './i18n';
import { usePortalCompany, usePortalStatement } from './portal-api';

/** «كشف الحساب»: the client's account, what counts only, by period and currency. */
export default function StatementPage() {
  const t = useT();
  const lang = useLang();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { data, isLoading, error } = usePortalStatement({ from: from || undefined, to: to || undefined });
  const { data: company } = usePortalCompany();
  const [currency, setCurrency] = useState<string | null>(null);
  const shown = data?.currencies.filter((c) => c.active) ?? [];
  const a = shown.find((c) => c.currency === currency) ?? shown[0] ?? data?.currencies[0];
  const query = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}), ...(a ? { currency: a.currency } : {}) }).toString();

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-end gap-3 p-4">
        <TextField label={t('periodFrom')} type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-44" />
        <TextField label={t('periodTo')} type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-44" />
        {shown.length > 1 && (
          <div className="flex gap-1 rounded-xl border border-line p-1">
            {shown.map((c) => (
              <button
                key={c.currency}
                type="button"
                onClick={() => setCurrency(c.currency)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${a?.currency === c.currency ? 'bg-gold/12 text-gold' : 'text-muted'}`}
              >
                {c.currency}
              </button>
            ))}
          </div>
        )}
        <div className="ms-auto flex gap-2">
          {data && a && company && (
            <Button
              variant="ghost"
              icon={<FileSpreadsheet className="size-4" />}
              onClick={() => downloadClientStatementExcel(data, a, company).catch(toastError)}
            >
              {t('excel')}
            </Button>
          )}
          <Link to={`/print/statement?${query}`} target="_blank">
            <Button icon={<Printer className="size-4" />}>{t('print')}</Button>
          </Link>
        </div>
      </div>
      {error ? <ErrorBox error={error} /> : null}
      {isLoading || !a ? (
        <div className="grid place-items-center py-16 text-gold">
          <Spinner className="size-7" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ['billed', a.summary.billed],
              ['collected', a.summary.collected],
              ['balance', a.summary.balance],
            ].map(([k, v]) => (
              <div key={k} className="card p-4">
                <div className="text-xs text-muted">{t(k as 'billed')}</div>
                <div className={`mt-1 text-xl font-bold ${k === 'balance' && Number(v) > 0 ? 'text-danger' : ''}`} dir="ltr">
                  {amount(v, a.currency, lang)}
                </div>
              </div>
            ))}
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-line">
                <tr>
                  {(['date', 'description', 'shipment', 'debit', 'credit', 'runningBalance'] as const).map((k) => (
                    <th key={k} className="px-3 py-2.5 text-start text-xs font-semibold text-muted">
                      {t(k)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-line/60 bg-surface-2/40 font-semibold">
                  <td className="px-3 py-2" />
                  <td className="px-3 py-2">{t('opening')}</td>
                  <td />
                  <td />
                  <td />
                  <td className="px-3 py-2" dir="ltr">
                    {amount(a.statement.opening, a.currency, lang)}
                  </td>
                </tr>
                {a.statement.lines.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-muted">
                      {t('noLines')}
                    </td>
                  </tr>
                )}
                {a.statement.lines.map((l, i) => (
                  <tr key={i} className="border-b border-line/60 last:border-0">
                    <td className="px-3 py-2 whitespace-nowrap">{day(l.date)}</td>
                    <td className="px-3 py-2">
                      {l.label}
                      {l.ref ? (
                        <>
                          {' · '}
                          <bdi dir="ltr" className="text-muted">
                            {l.ref}
                          </bdi>
                        </>
                      ) : null}
                    </td>
                    <td className="px-3 py-2" dir="ltr">
                      {l.fileNo ?? ''}
                    </td>
                    <td className="px-3 py-2" dir="ltr">
                      {Number(l.debit) ? amount(l.debit, a.currency, lang) : ''}
                    </td>
                    <td className="px-3 py-2" dir="ltr">
                      {Number(l.credit) ? amount(l.credit, a.currency, lang) : ''}
                    </td>
                    <td className="px-3 py-2 font-semibold" dir="ltr">
                      {l.balance !== null ? amount(l.balance, a.currency, lang) : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">{t('statementNote')}</p>
        </>
      )}
    </div>
  );
}
