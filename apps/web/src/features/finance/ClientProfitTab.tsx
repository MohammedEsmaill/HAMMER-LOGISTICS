import { Link } from 'react-router';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { ReportButton } from '@/components/report/ReportButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { SelectField } from '@/components/ui/SelectField';
import { Spinner } from '@/components/ui/Spinner';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { useCompany } from './account-api';
import { CURRENCIES, money } from './api';
import { defaultPeriodValue, PERIOD_KINDS, periodRange, type PeriodKind } from './journal-api';
import { reportSearch, useReport, type ClientsReport } from './report-api';
import { downloadReportExcel } from './report-excel';

const thisYear = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => String(thisYear - i));
const pct = (m: number | null) => (m === null ? '—' : `${m}%`);
const tone = (v: string) => (Number(v) < 0 ? 'text-danger' : 'text-success');

/**
 * «الأرباح والخسائر»: the client's shipments whose account was finished in the period,
 * each with its profit, then the whole; the shipments still open are told, not counted.
 */
export function ClientProfitTab({ clientId }: { clientId: number }) {
  const { user } = useAuth();
  const { data: company } = useCompany();
  const [period, setPeriod] = useState<PeriodKind>('year');
  const [value, setValue] = useState(defaultPeriodValue('year'));
  const [rangeTo, setRangeTo] = useState('');
  const range = periodRange(period, value, rangeTo);
  const q = range ? { ...range, clientId } : null;
  const { data, error, isFetching } = useReport('clients', q);
  const report = data?.kind === 'clients' ? (data as ClientsReport) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex gap-1" role="group" aria-label="نوع الفترة">
            {(Object.keys(PERIOD_KINDS) as PeriodKind[]).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={p === period}
                onClick={() => {
                  setPeriod(p);
                  setValue(defaultPeriodValue(p));
                  setRangeTo('');
                }}
                className={`focus-ring rounded-xl border px-3 py-2 text-sm ${p === period ? 'border-gold bg-gold/15 font-semibold text-gold' : 'border-line text-muted hover:text-ink'}`}
              >
                {PERIOD_KINDS[p]}
              </button>
            ))}
          </div>
          {period === 'day' && <TextField label="اليوم" type="date" className="w-44" value={value} onChange={(e) => setValue(e.target.value)} />}
          {period === 'month' && <TextField label="الشهر" type="month" className="w-44" value={value} onChange={(e) => setValue(e.target.value)} />}
          {period === 'year' && (
            <SelectField label="السنة" className="w-32" options={YEARS.map((y) => ({ value: y, label: y }))} value={value} onChange={(e) => setValue(e.target.value)} />
          )}
          {period === 'range' && (
            <>
              <TextField label="من" type="date" className="w-44" value={value} onChange={(e) => setValue(e.target.value)} />
              <TextField label="إلى" type="date" className="w-44" value={rangeTo} min={value} onChange={(e) => setRangeTo(e.target.value)} />
            </>
          )}
          {isFetching && <Spinner className="mb-3 size-5 text-gold" />}
        </div>
        {report && q && (
          <ReportButton
            pdfHref={`/print/reports/clients?${reportSearch(q)}`}
            excel={async () => {
              if (!company) throw new Error('بيانات الشركة قيد التحميل');
              await downloadReportExcel(report, company, [], user?.name || user?.email || '');
            }}
          />
        )}
      </div>

      {error ? <ErrorBox error={error} /> : null}
      {report && report.open > 0 && (
        <div className="rounded-xl border border-warning/50 bg-warning/10 px-4 py-3 text-sm text-warning">
          <b>{report.open}</b> شحنة لهذا العميل تحت التشغيل أو لم يُقفَل حسابها بعد: لا تدخل في هذا التقرير حتى يُقفَل حسابها.
        </div>
      )}
      {report &&
        report.currencies.map((c) =>
          c.totals.shipments === 0 ? (
            report.currencies.length === 1 && <EmptyState key={c.currency} compact text="لا توجد شحنات أُنهي حسابها في هذه الفترة" />
          ) : (
            <section key={c.currency} className="space-y-3">
              {report.currencies.length > 1 && <h3 className="font-semibold text-gold">بال{CURRENCIES[c.currency].label}</h3>}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <Figure label="عدد الشحنات" value={String(c.totals.shipments)} />
                <Figure label="الإيراد (بدون الضريبة)" value={money(c.totals.revenue, c.currency)} />
                <Figure label="التكلفة" value={money(c.totals.cost, c.currency)} className="text-danger" />
                <Figure label="صافي الربح" value={money(c.totals.net, c.currency)} className={Number(c.totals.net) < 0 ? 'text-danger' : 'text-gold'} strong />
                <Figure label="الهامش" value={pct(c.totals.margin)} className={tone(c.totals.net)} />
              </div>
              <div className="card overflow-x-auto p-0">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      {['الملف', 'البوليصة', 'انتهى الحساب', 'الحاويات', 'الإيراد', 'التكلفة', 'صافي الربح', 'الهامش'].map((h) => (
                        <th key={h} className="px-3 py-2.5 text-start font-semibold whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {c.shipments.map((r) => (
                      <tr key={r.shipmentId} className={`border-b border-line/60 ${Number(r.net) < 0 ? 'bg-danger/5' : ''}`}>
                        <td className="px-3 py-2">
                          <Link to={`/shipment-accounts/${r.shipmentId}`} className="font-semibold text-gold hover:underline" dir="ltr">
                            {r.fileNo}
                          </Link>
                        </td>
                        <td className="px-3 py-2" dir="ltr" style={{ textAlign: 'right' }}>
                          {r.bl ?? '—'}
                        </td>
                        <td className="px-3 py-2">{formatDate(r.finishedAt)}</td>
                        <td className="px-3 py-2">{r.containers}</td>
                        <Num v={r.revenue} />
                        <Num v={r.cost} />
                        <Num v={r.net} className={`font-semibold ${tone(r.net)}`} />
                        <td className={`px-3 py-2 ${tone(r.net)}`} dir="ltr" style={{ textAlign: 'right' }}>
                          {pct(r.margin)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-gold/50 bg-gold/8 font-bold">
                      <td className="px-3 py-2.5" colSpan={4}>
                        الإجمالي · {c.totals.shipments} شحنة
                      </td>
                      <Num v={c.totals.revenue} />
                      <Num v={c.totals.cost} />
                      <Num v={c.totals.net} className={tone(c.totals.net)} />
                      <td className="px-3 py-2.5" dir="ltr" style={{ textAlign: 'right' }}>
                        {pct(c.totals.margin)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          ),
        )}
    </div>
  );
}

function Figure({ label, value, className = '', strong }: { label: string; value: string; className?: string; strong?: boolean }) {
  return (
    <div className={`card p-4 ${strong ? 'border-gold/40' : ''}`}>
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-1 text-lg font-bold ${className}`} dir="ltr" style={{ textAlign: 'right' }}>
        {value}
      </div>
    </div>
  );
}

function Num({ v, className = '' }: { v: string; className?: string }) {
  return (
    <td className={`px-3 py-2 tabular-nums ${className}`} dir="ltr" style={{ textAlign: 'right' }}>
      {money(v)}
    </td>
  );
}
