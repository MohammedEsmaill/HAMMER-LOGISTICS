import { ArrowRight, Printer } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/ui/Button';
import NotFoundPage from '@/pages/NotFoundPage';
import { guideByKey, useGuides } from './guides';

/** A role's guide on paper (or PDF): every task open, for a new employee's first day. */
export default function GuidePrintPage() {
  const key = useParams().role ?? '';
  const allowed = useGuides().some((g) => g.key === key);
  const guide = allowed ? guideByKey(key) : null;
  useEffect(() => {
    if (guide) document.title = `دليل الاستخدام · ${guide.label}`;
  }, [guide]);
  if (!guide) return <NotFoundPage message="هذا الدليل ليس لدورك." />;
  return (
    <div className="report-print min-h-screen bg-surface-2 print:bg-white" dir="rtl">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-3 print:hidden">
        <Link to={`/guide?role=${key}`} className="flex items-center gap-1 text-sm text-muted hover:text-gold">
          <ArrowRight className="size-4" /> الدليل
        </Link>
        <div className="ms-auto">
          <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>
            طباعة / PDF
          </Button>
        </div>
      </div>
      <div className="report-page mx-auto my-6 bg-white px-10 py-8 text-[12px] leading-relaxed text-black print:my-0" style={{ width: '210mm' }}>
        <header className="flex items-start justify-between gap-6 border-b-4 pb-3" style={{ borderColor: '#a8791f' }}>
          <div>
            <div className="text-[11px]" style={{ color: '#6f685a' }}>
              دليل الاستخدام
            </div>
            <h1 className="text-[22px] font-bold">{guide.label}</h1>
            <p>{guide.job}</p>
            {guide.next && <p style={{ color: '#6f685a' }}>بعدك: {guide.next}</p>}
          </div>
          <img src="/logo-full.png" alt="" className="h-14 w-auto object-contain" />
        </header>
        {guide.tasks.map((t, i) => (
          <section key={t.title} className="mt-5 break-inside-avoid">
            <h2 className="mb-2 flex items-center gap-2 text-[14px] font-bold">
              <span className="grid size-6 place-items-center rounded-full text-xs text-white" style={{ background: '#a8791f' }}>
                {i + 1}
              </span>
              {t.title}
              {t.when && <span className="text-[11px] font-normal" style={{ color: '#6f685a' }}>· {t.when}</span>}
            </h2>
            <div className="grid grid-cols-2 items-start gap-4">
              <div>
                <ol className="list-decimal space-y-1 ps-5">
                  {t.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                {t.tip && (
                  <p className="mt-2 rounded px-2 py-1 text-[11px]" style={{ background: '#f6efdc' }}>
                    {t.tip}
                  </p>
                )}
              </div>
              {t.image && <img src={`/guide/${t.image}`} alt="" className="w-full rounded border" style={{ borderColor: '#e2d6b4' }} />}
            </div>
          </section>
        ))}
        {guide.messages?.length ? (
          <section className="mt-6 break-inside-avoid">
            <h2 className="mb-2 text-[14px] font-bold">رسائل قد تظهر لك</h2>
            {guide.messages.map(([m, w]) => (
              <p key={m} className="border-t py-1" style={{ borderColor: '#e2d6b4' }}>
                <b>«{m}»</b> — {w}
              </p>
            ))}
          </section>
        ) : null}
      </div>
    </div>
  );
}
