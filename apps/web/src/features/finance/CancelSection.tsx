import { useQueryClient } from '@tanstack/react-query';
import { Ban, Check, Clock, X } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField } from '@/components/ui/TextField';
import { ApiError } from '@/lib/api-error';
import { formatDate } from '@/lib/format';
import { toast } from 'sonner';
import { money } from './api';
import { cancelApi, cancelKeys, useCancelState, type CancelableType, type DeductingSalary } from './cancel-api';

// loaded when a salary is opened from here (its drawer shows this section too)
const DocumentDrawers = lazy(() => import('./DocumentDrawers').then((m) => ({ default: m.DocumentDrawers })));

const who = (p: { email: string } | null | undefined) => (p ? p.email.split('@')[0] : '—');

/**
 * A money document's cancellation: its state, and the button for who may cancel (its
 * recorder before any step, the financial relations manager, the CEO) or ask (the
 * accounts manager), and the decision on a request.
 */
export function CancelSection({ type, id, version }: { type: CancelableType; id: number; version: number }) {
  const qc = useQueryClient();
  const { data } = useCancelState(type, id);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [salaries, setSalaries] = useState<DeductingSalary[]>([]);
  const [openSalary, setOpenSalary] = useState<number | null>(null);
  const [deciding, setDeciding] = useState<'approve' | 'decline' | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  if (!data) return null;
  const live = data.cancellation;

  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['finance'] }), qc.invalidateQueries({ queryKey: cancelKeys.all })]);
  const submit = async () => {
    if (reason.trim().length < 3) throw new ApiError(400, ['اكتب سبب الإلغاء']);
    setSalaries([]);
    try {
      const r = await cancelApi.cancel(type, id, { reason: reason.trim(), version });
      toast.success(r.status === 'CANCELLED' ? 'تم إلغاء المعاملة ورجعت فلوسها' : 'تم إرسال طلب الإلغاء لمدير العلاقات المالية');
      await refresh();
    } catch (e) {
      const body = e instanceof ApiError ? (e.body as { salaries?: DeductingSalary[] } | undefined) : undefined;
      if (body?.salaries) setSalaries(body.salaries);
      throw e;
    }
  };

  return (
    <div className="space-y-2 border-t border-line pt-3">
      {live?.status === 'CANCELLED' && (
        <div className="flex gap-2 rounded-lg bg-danger/10 p-3 text-sm text-danger">
          <Ban className="mt-0.5 size-4 shrink-0" />
          <div>
            <b>
              ملغاة · ألغاها <bdi>{who(live.decidedBy)}</bdi> يوم <bdi>{formatDate(live.cancelDate ?? live.decidedAt)}</bdi>
            </b>
            <div>{live.reason}</div>
            {live.requestedBy.id !== live.decidedBy?.id && <div className="text-xs">
                طلبها <bdi>{who(live.requestedBy)}</bdi>
              </div>}
            <div className="text-xs">رجعت فلوسها للحساب بتاريخ يوم الإلغاء.</div>
          </div>
        </div>
      )}
      {live?.status === 'REQUESTED' && (
        <div className="space-y-2 rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm text-warning">
          <div className="flex gap-2">
            <Clock className="mt-0.5 size-4 shrink-0" />
            <div>
              <b>
                طلب إلغاء من <bdi>{who(live.requestedBy)}</bdi> يوم <bdi>{formatDate(live.requestedAt)}</bdi>
              </b>
              <div>{live.reason}</div>
              <div className="text-xs">بانتظار مدير العلاقات المالية</div>
            </div>
          </div>
          {data.canDecide && (
            <div className="flex gap-2">
              <Button type="button" variant="danger" className="h-9 px-3 text-sm" icon={<Check className="size-4" />} onClick={() => setDeciding('approve')}>
                موافقة على الإلغاء
              </Button>
              <Button type="button" variant="ghost" className="h-9 px-3 text-sm" icon={<X className="size-4" />} onClick={() => (setDeclineReason(''), setDeciding('decline'))}>
                رفض الطلب
              </Button>
            </div>
          )}
        </div>
      )}
      {(data.canCancel || data.canRequest) && (
        <Button type="button" variant="ghost" className="h-9 border border-danger/50 px-3 text-sm !text-danger" icon={<Ban className="size-4" />} onClick={() => (setReason(''), setSalaries([]), setAsking(true))}>
          {data.canCancel ? 'إلغاء المعاملة' : 'طلب إلغاء المعاملة'}
        </Button>
      )}

      <ConfirmDialog
        open={asking}
        title={data.canCancel ? 'إلغاء المعاملة' : 'طلب إلغاء المعاملة'}
        confirmLabel={data.canCancel ? 'إلغاء المعاملة' : 'إرسال الطلب'}
        message={
          <div className="space-y-3">
            <p>
              {data.canCancel
                ? 'سترجع فلوسها للحساب بقيد عكسي بتاريخ اليوم، وتبقى المعاملة ظاهرة «ملغاة» خارج كل الحسابات والتقارير.'
                : 'سيُرسل الطلب لمدير العلاقات المالية، وتُلغى المعاملة عند موافقته.'}
            </p>
            <TextField label="سبب الإلغاء (إجباري)" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
            {salaries.length > 0 && (
              <div className="space-y-1 rounded-lg border border-line p-2 text-ink">
                <div className="text-xs text-muted">المرتبات التي خصمت من السلف (افتحها وعدّل الخصم):</div>
                {salaries.map((s) => (
                  <button key={s.id} type="button" className="flex w-full justify-between rounded-md px-2 py-1 text-start text-sm hover:bg-gold/10" onClick={() => (setAsking(false), setOpenSalary(s.id))}>
                    <span>مرتب {s.month}</span>
                    <span dir="ltr">خصم {money(s.deduction, 'EGP')}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        }
        onConfirm={submit}
        onClose={() => setAsking(false)}
      />
      <ConfirmDialog
        open={deciding === 'approve'}
        title="الموافقة على الإلغاء"
        confirmLabel="إلغاء المعاملة"
        message="سترجع فلوس المعاملة للحساب بقيد عكسي بتاريخ اليوم، وتبقى ظاهرة «ملغاة»."
        onConfirm={async () => {
          await cancelApi.approve(live!.id);
          toast.success('تم إلغاء المعاملة');
          await refresh();
        }}
        onClose={() => setDeciding(null)}
      />
      <ConfirmDialog
        open={deciding === 'decline'}
        title="رفض طلب الإلغاء"
        confirmLabel="رفض الطلب"
        danger={false}
        message={<TextField label="سبب الرفض (إجباري)" value={declineReason} maxLength={500} onChange={(e) => setDeclineReason(e.target.value)} />}
        onConfirm={async () => {
          await cancelApi.decline(live!.id, declineReason.trim());
          toast.success('رُفض طلب الإلغاء');
          await refresh();
        }}
        onClose={() => setDeciding(null)}
      />
      {openSalary !== null && (
        <Suspense fallback={null}>
          <DocumentDrawers open={{ type: 'SALARY', id: openSalary }} onClose={() => setOpenSalary(null)} />
        </Suspense>
      )}
    </div>
  );
}
