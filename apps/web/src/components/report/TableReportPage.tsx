import { FileSpreadsheet, Printer } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useCompany } from '@/features/finance/account-api';
import { AR, formatMoney } from '@/lib/format';
import { toastError } from '@/lib/mutations';
import { readStashed } from './ReportButton';
import type { ReportCell, ReportColumn, ReportSection } from './table-report';

const INK = '#141414';
const GOLD = '#a8791f';
const GOLD_SOFT = '#f6efdc';
const LINE = '#d9d2c3';

const show = (v: ReportCell, c: ReportColumn) => {
  if (v === null || v === undefined || v === '') return '';
  if (c.kind === 'money' && v !== '' && !Number.isNaN(Number(v))) return formatMoney(Number(v));
  if (c.kind === 'number' && typeof v === 'number') return new Intl.NumberFormat('en-US').format(v);
  if (c.kind === 'date' && typeof v === 'string') return v.slice(0, 10).split('-').reverse().join('/');
  return String(v);
};
const ltr = (c: ReportColumn) => c.kind === 'money' || c.kind === 'number' || c.kind === 'date';

function Section({ s, n }: { s: ReportSection; n: number }) {
  const weights = s.columns.map((c) => c.width ?? (c.kind === 'money' ? 15 : c.kind === 'date' ? 12 : c.kind === 'number' ? 10 : 18));
  const all = weights.reduce((a, b) => a + b, 0);
  const small = s.columns.length > 9;
  return (
    <section className="mt-6">
      {s.title && (
        <h2 className="mb-2 flex items-center gap-2 text-[14px] font-bold">
          <span className="grid size-6 place-items-center rounded-full text-xs text-white" style={{ background: GOLD }}>
            {n}
          </span>
          {s.title}
          <span className="h-px flex-1" style={{ background: LINE }} />
        </h2>
      )}
      {!s.rows.length ? (
        <p className="text-[12px]" style={{ color: '#555' }}>
          {s.empty ?? 'لا توجد بيانات.'}
        </p>
      ) : (
        <table className={`w-full border-collapse ${small ? 'text-[9.5px]' : 'text-[11px]'}`} style={{ tableLayout: 'fixed' }}>
          <colgroup>
            {weights.map((w, i) => (
              <col key={i} style={{ width: `${(w / all) * 100}%` }} />
            ))}
          </colgroup>
          <thead>
            <tr style={{ background: INK, color: '#f1d27a' }}>
              {s.columns.map((c, i) => (
                <th key={i} className="border px-1.5 py-1.5 text-start font-bold" style={{ borderColor: INK }}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.rows.map((r, ri) => (
              <tr key={ri} style={{ background: ri % 2 ? '#faf8f3' : undefined, breakInside: 'avoid' }}>
                {s.columns.map((c, i) => (
                  <td key={i} className="border px-1.5 py-1 align-top break-words" dir={ltr(c) ? 'ltr' : undefined} style={{ borderColor: LINE, textAlign: ltr(c) ? 'right' : undefined }}>
                    {show(r[i], c)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {!!s.totals?.length && (
            <tfoot>
              {s.totals.map((r, ri) => (
                <tr key={ri} className="font-bold" style={{ background: GOLD_SOFT }}>
                  {s.columns.map((c, i) => (
                    <td key={i} className="border px-1.5 py-1" dir={ltr(c) ? 'ltr' : undefined} style={{ borderColor: LINE, borderTop: `2px solid ${GOLD}`, textAlign: ltr(c) ? 'right' : undefined }}>
                      {show(r[i], c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tfoot>
          )}
        </table>
      )}
    </section>
  );
}

/** A report pulled from a page («تقرير»), on the company letterhead, to print or save as PDF. */
export default function TableReportPage() {
  const id = useParams().id ?? '';
  const report = useMemo(() => readStashed(id), [id]);
  const { data: company } = useCompany();
  const { user } = useAuth();
  const [exporting, setExporting] = useState(false);
  const generatedBy = user?.name || user?.email || '';
  const [at] = useState(() => new Date());
  const wide = !!report && report.sections.some((s) => s.columns.length > 7);

  useEffect(() => {
    if (report) document.title = `${report.title} ${at.toISOString().slice(0, 10)}`;
    return () => {
      document.title = 'HAMMER LINE';
    };
  }, [report, at]);

  if (!report) return <div className="p-6 text-muted">التقرير غير موجود. ارجع إلى الصفحة واطلبه مرة أخرى.</div>;
  if (!company) {
    return (
      <div className="grid min-h-screen place-items-center text-gold">
        <Spinner className="size-8" />
      </div>
    );
  }

  const excel = async () => {
    setExporting(true);
    try {
      const { downloadTableExcel } = await import('./table-excel');
      await downloadTableExcel(report, company, generatedBy);
    } catch (e) {
      toastError(e);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className={`${wide ? 'report-print-landscape' : 'report-print'} min-h-screen bg-neutral-300 pb-10 print:bg-white print:pb-0`}>
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-3 print:hidden">
        <span className="font-semibold">{report.title}</span>
        <div className="flex-1" />
        <Button variant="ghost" icon={<FileSpreadsheet className="size-4" />} loading={exporting} onClick={excel}>
          Excel
        </Button>
        <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>
          طباعة / PDF
        </Button>
      </div>
      <div className="overflow-x-auto py-6 print:overflow-visible print:py-0">
        <div
          className="sheet-fit mx-auto bg-white px-8 py-7 text-[12px] leading-relaxed shadow-2xl print:px-0 print:py-0 print:shadow-none"
          dir="rtl"
          style={{ width: wide ? '297mm' : '210mm', color: INK }}
        >
          <header className="flex items-start justify-between gap-6 border-b-4 pb-4" style={{ borderColor: GOLD }}>
            <div className="space-y-0.5">
              <div className="text-[19px] font-extrabold">{company.name}</div>
              <div>{company.address}</div>
              <div>
                الرقم الضريبي: <span dir="ltr">{company.taxNumber}</span> · السجل التجاري: <span dir="ltr">{company.crNumber}</span>
              </div>
            </div>
            <img src="/logo-full.png" alt="" className="h-20 w-auto object-contain" />
          </header>

          <div className="mt-5 flex items-end justify-between gap-4">
            <div>
              <h1 className="text-[21px] font-extrabold">{report.title}</h1>
              <div className="mt-1 text-[12px]" style={{ color: '#555' }}>
                {report.filters.length ? report.filters.join(' · ') : 'بدون فلاتر'}
              </div>
            </div>
            <div className="shrink-0 rounded-lg px-3 py-2 text-[11px]" style={{ background: GOLD_SOFT }}>
              <div>
                أصدره: <b>{generatedBy}</b>
              </div>
              <div>في: {new Intl.DateTimeFormat(AR, { dateStyle: 'medium', timeStyle: 'short' }).format(at)}</div>
            </div>
          </div>
          {report.truncated && (
            <div className="mt-2 rounded border px-2 py-1 text-[11px]" style={{ borderColor: '#b45309', color: '#b45309' }}>
              التقرير كبير، وعُرض أول 5,000 سطر فقط. ضيّق الفلاتر لعرض الباقي.
            </div>
          )}

          {!!report.summary?.length && (
            <div className="mt-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(report.summary.length, 4)}, minmax(0, 1fr))` }}>
              {report.summary.map((s) => (
                <div key={s.label} className="rounded-lg border px-3 py-2" style={{ borderColor: LINE }}>
                  <div className="text-[10.5px]" style={{ color: '#6b6b6b' }}>
                    {s.label}
                  </div>
                  <div className="font-bold" dir="ltr" style={{ textAlign: 'right' }}>
                    {s.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {report.sections.map((s, i) => (
            <Section key={i} s={s} n={i + 1} />
          ))}

          {report.signatures && (
            <table className="mt-10 w-full border-collapse text-center text-[12px]" style={{ breakInside: 'avoid' }}>
              <thead>
                <tr>
                  {['مراجعة', 'مدير الحسابات', 'الاعتماد'].map((h) => (
                    <th key={h} className="w-1/3 border py-1.5 font-bold" style={{ borderColor: INK, background: GOLD_SOFT }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {[0, 1, 2].map((i) => (
                    <td key={i} className="h-16 border" style={{ borderColor: INK }} />
                  ))}
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
