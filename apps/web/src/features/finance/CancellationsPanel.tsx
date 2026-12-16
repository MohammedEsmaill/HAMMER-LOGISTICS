import { useQueryClient } from '@tanstack/react-query';
import { Ban, Check, ChevronDown, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { TextField } from '@/components/ui/TextField';
import { formatDate } from '@/lib/format';
import { money, type DocType } from './api';
import { cancelApi, useCancellations, type Cancellation } from './cancel-api';

const who = (p: { email: string } | null | undefined) => (p ? p.email.split('@')[0] : '—');

/**
 * On the approvals page: the cancellation requests waiting for the financial relations
 * manager (he and the CEO decide them here), and the latest cancellations.
 */
export function CancellationsPanel({ onOpen }: { onOpen: (doc: { type: DocType; id: number }) => void }) {
  const { canAny } = useAuth();
  const sees = canAny('finance.cancel', 'finance.cancel.request', 'finance.approved.edit');
  const decides = canAny('finance.cancel', 'finance.approved.edit');
  const qc = useQueryClient();
  const { data: waiting = [] } = useCancellations('REQUESTED', sees);
  const { data: done = [] } = useCancellations('CANCELLED', sees);
  const [showDone, setShowDone] = useState(false);
  const [deciding, setDeciding] = useState<{ row: Cancellation; approve: boolean } | null>(null);
  const [reason, setReason] = useState('');
  if (!sees || (!waiting.length && !done.length)) return null;
  const refresh = () => qc.invalidateQueries({ queryKey: ['finance'] });

  const row = (c: Cancellation, actions: boolean) => (
    <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3 text-sm">
      <button type="button" className="min-w-48 flex-1 text-start hover:text-gold" onClick={() => onOpen({ type: c.docType, id: c.docId })}>
        <div className="font-semibold">
          {c.label} <bdi>#{c.docId}</bdi>
          {c.amount && (
            <span className="ms-2 text-muted" dir="ltr">
              {money(c.amount, c.currency ?? 'EGP')}
            </span>
          )}
        </div>
        <div className="text-xs text-muted">
          {c.reason} · {c.status === 'CANCELLED' ? 'ألغاها ' : 'طلبها '}
          <bdi>{who(c.status === 'CANCELLED' ? c.decidedBy : c.requestedBy)}</bdi> يوم <bdi>{formatDate(c.status === 'CANCELLED' ? c.cancelDate : c.requestedAt)}</bdi>
        </div>
      </button>
      {actions && decides && (
        <div className="flex gap-2">
          <Button variant="danger" className="h-9 px-3 text-sm" icon={<Check className="size-4" />} onClick={() => setDeciding({ row: c, approve: true })}>
            إلغاء المعاملة
          </Button>
          <Button variant="ghost" className="h-9 px-3 text-sm" icon={<X className="size-4" />} onClick={() => (setReason(''), setDeciding({ row: c, approve: false }))}>
            رفض الطلب
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <section className="card mb-4 space-y-3 p-4">
      {waiting.length > 0 && (
        <>
          <h3 className="flex items-center gap-2 font-bold text-warning">
            <Ban className="size-4" /> طلبات الإلغاء بانتظار مدير العلاقات المالية · {waiting.length}
          </h3>
          <div className="space-y-2">{waiting.map((c) => row(c, true))}</div>
        </>
      )}
      {done.length > 0 && (
        <>
          <button type="button" className="flex items-center gap-1 text-sm text-muted hover:text-ink" onClick={() => setShowDone(!showDone)}>
            <ChevronDown className={`size-4 transition-transform ${showDone ? 'rotate-180' : ''}`} /> آخر الإلغاءات ({done.length})
          </button>
          {showDone && <div className="space-y-2">{done.slice(0, 20).map((c) => row(c, false))}</div>}
        </>
      )}
      <ConfirmDialog
        open={!!deciding}
        title={deciding?.approve ? 'الموافقة على الإلغاء' : 'رفض طلب الإلغاء'}
        confirmLabel={deciding?.approve ? 'إلغاء المعاملة' : 'رفض الطلب'}
        danger={!!deciding?.approve}
        message={
          deciding?.approve ? (
            'سترجع فلوس المعاملة للحساب بقيد عكسي بتاريخ اليوم، وتبقى ظاهرة «ملغاة».'
          ) : (
            <TextField label="سبب الرفض (إجباري)" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          )
        }
        onConfirm={async () => {
          if (!deciding) return;
          if (deciding.approve) await cancelApi.approve(deciding.row.id);
          else await cancelApi.decline(deciding.row.id, reason.trim());
          toast.success(deciding.approve ? 'تم إلغاء المعاملة' : 'رُفض طلب الإلغاء');
          await refresh();
        }}
        onClose={() => setDeciding(null)}
      />
    </section>
  );
}
