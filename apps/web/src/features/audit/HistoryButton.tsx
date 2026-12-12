import { History } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorBox } from '@/components/ui/ErrorBox';
import { Badge } from '@/components/ui/misc';
import { useRecordHistory, type AuditRow, type HistoryKind } from './api';
import { AuditDrawer } from './AuditLogPage';
import { changedFields, show, when, who } from './format';
import { ACTION_TONE, ACTIONS, ENTITIES } from './labels';

type Filter = 'all' | 'edit' | 'approval' | 'create';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'edit', label: 'تعديلات' },
  { key: 'approval', label: 'اعتماد ورفض' },
  { key: 'create', label: 'إنشاء وحذف' },
];
const CREATE = new Set(['CREATE', 'DELETE', 'UPLOAD', 'CANCEL']);
const kindOf = (r: AuditRow): Filter => (r.action.startsWith('APPROVAL_') ? 'approval' : CREATE.has(r.action) ? 'create' : 'edit');
/** the reasons a row carries, shown as they are */
const REASONS = ['reason', 'rejectionReason', 'cancelReason'];

/**
 * «سجل التعديلات»: an icon inside a record's page that opens, on the side, everything
 * done to it: who did what and when, and what changed. For who holds audit.history.
 */
export function HistoryButton({ kind, id, title }: { kind: HistoryKind; id: number | string; title: string }) {
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  if (!can('audit.history')) return null;
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title="سجل التعديلات"
        aria-label="سجل التعديلات"
        className="focus-ring grid size-10 shrink-0 place-items-center rounded-xl border border-gold/40 bg-gold/5 text-gold transition-colors hover:bg-gold/15"
      >
        <History className="size-5" />
      </button>
      {open && <HistoryDrawer kind={kind} id={id} title={title} onClose={() => setOpen(false)} />}
    </>
  );
}

export function HistoryDrawer({ kind, id, title, onClose }: { kind: HistoryKind; id: number | string; title: string; onClose: () => void }) {
  const { data, isLoading, error } = useRecordHistory(kind, id, true);
  const [filter, setFilter] = useState<Filter>('all');
  const [detail, setDetail] = useState<AuditRow | null>(null);
  const rows = (data ?? []).filter((r) => filter === 'all' || kindOf(r) === filter);
  return (
    <>
      <Drawer open onClose={onClose} width="max-w-xl" title={`سجل ${title}`} subtitle="كل ما مرّ به: من فعل ماذا ومتى، والأحدث أولًا">
        <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="نوع الحدث">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-xl border px-3 py-1.5 text-sm ${filter === f.key ? 'border-gold bg-gold/10 font-semibold text-gold' : 'border-line text-muted hover:text-ink'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        {error ? <ErrorBox error={error} /> : null}
        {isLoading && <div className="h-32 rounded-2xl shimmer" />}
        {!isLoading && !error && !rows.length && <EmptyState compact text="لا توجد أحداث مسجلة" />}
        <ol className="space-y-1">
          {rows.map((r) => {
            const fields = r.before && r.after ? changedFields(r.before, r.after).filter((f) => !REASONS.includes(f.key)) : [];
            const reason = REASONS.map((k) => r.after?.[k]).find((v): v is string => typeof v === 'string' && !!v);
            return (
              <li key={r.id} className="relative border-s-2 border-line ps-4 pb-4">
                <span className="absolute -start-[7px] top-1.5 size-3 rounded-full bg-gold" />
                <button type="button" onClick={() => setDetail(r)} className="w-full text-start hover:opacity-90">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={ACTION_TONE[r.action] ?? 'gold'}>{ACTIONS[r.action] ?? r.action}</Badge>
                    <span className="font-semibold">
                      {ENTITIES[r.entity] ?? r.entity}
                      {r.ref && (
                        <>
                          {' '}
                          <bdi dir="ltr">{r.ref}</bdi>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="mt-0.5 text-sm">
                    {who(r)} ·{' '}
                    <span className="text-xs text-muted" dir="ltr">
                      {when(r.createdAt)}
                    </span>
                  </div>
                  {(fields.length > 0 || reason) && (
                    <div className="mt-2 space-y-1 rounded-xl bg-surface-2 px-3 py-2 text-xs leading-6">
                      {fields.slice(0, 5).map((f) => (
                        <div key={f.key}>
                          {f.label}: <span className="text-danger/90 line-through decoration-danger/40">{show(f.before, f.key)}</span> ← <span className="font-semibold text-success">{show(f.after, f.key)}</span>
                        </div>
                      ))}
                      {fields.length > 5 && <div className="text-muted">و{fields.length - 5} تغييرات أخرى…</div>}
                      {reason && <div>السبب: {reason}</div>}
                    </div>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </Drawer>
      <AuditDrawer row={detail} onClose={() => setDetail(null)} />
    </>
  );
}
