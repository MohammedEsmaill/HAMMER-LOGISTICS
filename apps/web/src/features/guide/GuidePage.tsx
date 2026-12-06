import { ChevronDown, Printer } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EmptyState } from '@/components/ui/EmptyState';
import type { GuideTask, RoleGuide } from './content';
import { useGuides } from './guides';

function Task({ task, n, open }: { task: GuideTask; n: number; open: boolean }) {
  return (
    <details open={open} className="group rounded-2xl border border-line bg-surface open:border-gold/40">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 font-bold text-gold">{n}</span>
        <span className="font-semibold">{task.title}</span>
        {task.when && <span className="ms-auto hidden text-sm text-muted sm:inline">{task.when}</span>}
        <ChevronDown className="size-4 shrink-0 text-muted transition group-open:rotate-180 sm:ms-2" />
      </summary>
      <div className="grid items-start gap-5 px-4 pb-4 lg:grid-cols-2">
        <div className="space-y-3">
          <ol className="list-decimal space-y-1.5 ps-5 marker:font-bold marker:text-gold">
            {task.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          {task.tip && <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted">{task.tip}</p>}
        </div>
        {task.image && (
          <a href={`/guide/${task.image}`} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-line">
            <img src={`/guide/${task.image}`} alt={task.title} loading="lazy" className="block w-full" />
          </a>
        )}
      </div>
    </details>
  );
}

export function GuideBody({ guide }: { guide: RoleGuide }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="text-xs text-muted">عملك</div>
          <div className="font-semibold">{guide.job}</div>
        </div>
        {guide.next && (
          <div className="rounded-2xl border border-line bg-surface p-4">
            <div className="text-xs text-muted">بعدك</div>
            <div className="font-semibold">{guide.next}</div>
          </div>
        )}
        <div className="rounded-2xl border border-line bg-surface p-4">
          <div className="text-xs text-muted">شاشاتك</div>
          <div className="font-semibold">{guide.screens.join(' · ')}</div>
        </div>
      </div>
      <div className="space-y-3">
        {guide.tasks.map((t, i) => (
          <Task key={t.title} task={t} n={i + 1} open={i === 0} />
        ))}
      </div>
      {guide.messages?.length ? (
        <section className="overflow-hidden rounded-2xl border border-line bg-surface">
          <h3 className="border-b border-line px-4 py-3 font-semibold">رسائل قد تظهر لك</h3>
          {guide.messages.map(([msg, what]) => (
            <div key={msg} className="grid gap-1 border-t border-line px-4 py-3 first-of-type:border-0 sm:grid-cols-2 sm:gap-4">
              <span className="text-warning">«{msg}»</span>
              <span>{what}</span>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}

/** «دليل الاستخدام»: the user's own role in short steps; the managers pick any role. */
export default function GuidePage() {
  const guides = useGuides();
  const [params, setParams] = useSearchParams();
  const picked = guides.find((g) => g.key === params.get('role')) ?? guides[0];
  const [, force] = useState(0);
  if (!picked) return <EmptyState text="لا يوجد دليل لدورك بعد." />;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm text-muted">دليل الاستخدام</div>
          <h2 className="text-2xl font-bold">{picked.guide.label}</h2>
        </div>
        <Link
          to={`/print/guide/${picked.key}`}
          target="_blank"
          className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2 text-sm hover:border-gold/60 hover:text-gold"
        >
          <Printer className="size-4" /> طباعة / PDF
        </Link>
      </div>
      {guides.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {guides.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => {
                setParams({ role: g.key }, { replace: true });
                force((n) => n + 1);
              }}
              className={`focus-ring rounded-full border px-3 py-1 text-sm ${g.key === picked.key ? 'border-gold/50 bg-gold/10 font-semibold text-gold' : 'border-line text-muted hover:text-ink'}`}
            >
              {g.guide.label}
            </button>
          ))}
        </div>
      )}
      <GuideBody key={picked.key} guide={picked.guide} />
    </div>
  );
}
