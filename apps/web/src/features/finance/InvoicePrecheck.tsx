import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, BellRing, Check, X } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { toastError } from '@/lib/mutations';
import { accountApi, accountKeys, type Precheck, type PrecheckConfirm } from './account-api';

type Problem = Precheck['problems'][number];

/** «نُبّه منذ 10 دقائق» */
const toldAgo = (iso: string) => {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return 'نُبّه الآن';
  if (min < 60) return `نُبّه منذ ${min} دقيقة`;
  const h = Math.round(min / 60);
  return h < 24 ? `نُبّه منذ ${h} ساعة` : `نُبّه منذ ${Math.round(h / 24)} يوم`;
};

/** A problem lets the invoices through: confirmed (and, for the receipts, by the CEO). */
export const cleared = (p: Problem, conf: Partial<Record<PrecheckConfirm, boolean>>, isCeo: boolean) =>
  !!p.confirm && !!conf[p.confirm] && (!p.ceoOnly || isCeo);

/** What still stops the issue: a block not let through, or a warning not confirmed. */
export function stopping(check: Precheck | undefined, conf: Partial<Record<PrecheckConfirm, boolean>>, isCeo: boolean) {
  const left = (check?.problems ?? []).filter((p) => !cleared(p, conf, isCeo));
  return { blocks: left.filter((p) => p.level === 'BLOCK'), warnings: left.filter((p) => p.level === 'WARN') };
}

const CONFIRM_LABEL: Record<PrecheckConfirm, string> = {
  confirmPendingReceipts: 'بصفتك المدير التنفيذي: أصدر الفواتير رغم ذلك (يُسجَّل في السجل)',
  noSettlement: 'بدون تصفية: لا توجد على الشحنة مصاريف مستخلص',
  confirmNoCertificate: 'أصدر الفواتير، ويأخذ الـ STATEMENT رقم الملف',
  confirmEarlyStage: 'أصدر الفواتير رغم ذلك',
  confirmOpenRequests: 'أصدر الفواتير رغم ذلك',
  confirmNafeza: 'أصدر الفواتير رغم ذلك',
};

/**
 * «مراجعة قبل الإصدار»: every check of the shipment before its invoices, the problems first
 * (each with who can solve it and «نبّه»), then what passed in one line.
 */
export function InvoicePrecheck({
  shipmentId,
  check,
  local,
  conf,
  setConf,
  isCeo,
}: {
  shipmentId: number;
  check: Precheck | undefined;
  /** the issue screen's own checks (the CLEARANCE price, an empty statement) */
  local: { problems: { key: string; title: string; line: string }[]; passed: string[] };
  conf: Partial<Record<PrecheckConfirm, boolean>>;
  setConf: (key: PrecheckConfirm, on: boolean) => void;
  isCeo: boolean;
}) {
  const queryClient = useQueryClient();
  const notify = useMutation({
    mutationFn: (keys?: string[]) => accountApi.notifyPrecheck(shipmentId, keys),
    onSuccess: (data, keys) => {
      queryClient.setQueryData(accountKeys.precheck(shipmentId), data);
      toast.success(keys?.length === 1 ? 'وصل التنبيه للمسؤول' : 'وصل التنبيه لكل المسؤولين');
    },
    onError: toastError,
  });
  if (!check) return <div className="h-24 rounded-2xl shimmer" />;
  const problems = check.problems;
  const blocks = problems.filter((p) => p.level === 'BLOCK').length + local.problems.length;
  const warnings = problems.filter((p) => p.level === 'WARN').length;
  const passed = [...check.passed, ...local.passed];
  const someoneToTell = problems.some((p) => p.owners.length);
  return (
    <section className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold text-gold">مراجعة قبل الإصدار</h3>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">
            {[blocks ? `${blocks} تمنع` : '', warnings ? `${warnings} تحذير` : '', `${passed.length} سليمة`].filter(Boolean).join(' · ')}
          </span>
          {someoneToTell && (
            <Button className="h-9 px-3 text-sm" icon={<BellRing className="size-4" />} loading={notify.isPending && !notify.variables} onClick={() => notify.mutate(undefined)}>
              نبّه كل المسؤولين
            </Button>
          )}
        </div>
      </div>

      {local.problems.map((p) => (
        <div key={p.key} className="grid grid-cols-[1.5rem_1fr] gap-2.5 rounded-2xl border border-danger/30 bg-danger/5 p-3">
          <span className="grid size-6 place-items-center rounded-full bg-danger text-white">
            <X className="size-3.5" />
          </span>
          <div>
            <div className="font-bold">
              {p.title} <Tag level="BLOCK" />
            </div>
            <p className="mt-0.5 text-sm text-muted">{p.line}</p>
          </div>
        </div>
      ))}

      {problems.map((p) => {
        const block = p.level === 'BLOCK';
        const confirmable = !!p.confirm && (!p.ceoOnly || isCeo);
        return (
          <div
            key={p.key}
            className={`grid grid-cols-[1.5rem_1fr_auto] items-start gap-2.5 rounded-2xl border p-3 ${block ? 'border-danger/30 bg-danger/5' : 'border-warning/40 bg-warning/5'}`}
          >
            <span className={`grid size-6 place-items-center rounded-full text-white ${block ? 'bg-danger' : 'bg-warning'}`}>
              {block ? <X className="size-3.5" /> : <AlertTriangle className="size-3.5" />}
            </span>
            <div className="min-w-0">
              <div className="font-bold">
                {p.title} <Tag level={p.level} />
              </div>
              <ul className="mt-1 space-y-0.5 text-sm text-ink/80">
                {p.lines.map((l, i) => (
                  <li key={i} className={p.lines.length > 1 ? 'ms-4 list-disc' : ''}>
                    {l}
                  </li>
                ))}
              </ul>
              {p.owners.length > 0 && (
                <p className="mt-1 text-xs text-muted">
                  يُنبَّه: <b className="text-ink">{p.ownerLabel}</b> ({p.owners.map((o) => o.name).join('، ')})
                </p>
              )}
              <Link to={p.link} className="mt-1 inline-block text-xs font-semibold text-gold underline underline-offset-4">
                افتح مكان المشكلة
              </Link>
              {confirmable && p.confirm && (
                <label className={`mt-2 flex cursor-pointer items-start gap-2 text-sm ${block ? 'text-danger' : 'text-warning'}`}>
                  <input type="checkbox" className="mt-1 accent-[var(--gold)]" checked={!!conf[p.confirm]} onChange={(e) => setConf(p.confirm!, e.target.checked)} />
                  <span>{CONFIRM_LABEL[p.confirm]}</span>
                </label>
              )}
            </div>
            {p.owners.length > 0 && (
              <div className="flex flex-col items-center gap-1">
                <Button
                  className="h-9 px-3 text-sm"
                  variant="ghost"
                  icon={<BellRing className="size-4" />}
                  loading={notify.isPending && notify.variables?.[0] === p.key}
                  onClick={() => notify.mutate([p.key])}
                >
                  نبّه
                </Button>
                {p.notifiedAt && <span className="whitespace-nowrap text-[11px] text-success">{toldAgo(p.notifiedAt)}</span>}
              </div>
            )}
          </div>
        );
      })}

      {passed.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-2xl border border-dashed border-line px-3 py-2 text-sm text-muted">
          {passed.map((t) => (
            <span key={t} className="inline-flex items-center gap-1">
              <Check className="size-3.5 text-success" />
              {t}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

function Tag({ level }: { level: 'BLOCK' | 'WARN' }) {
  return (
    <span className={`ms-1 rounded-full px-2 py-0.5 align-middle text-[11px] font-semibold ${level === 'BLOCK' ? 'bg-danger/15 text-danger' : 'bg-warning/20 text-warning'}`}>
      {level === 'BLOCK' ? 'تمنع' : 'تحذير'}
    </span>
  );
}
