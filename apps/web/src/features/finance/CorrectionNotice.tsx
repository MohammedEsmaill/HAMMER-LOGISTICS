import { AlertTriangle } from 'lucide-react';

export interface Correction {
  /** what is corrected: «العميل», «الحساب المستلم» */
  label: string;
  from: string;
  to: string;
}

/**
 * A correction of who or where on a journal document, said before it is saved: the old
 * entry reversed and a new one on the same day, what each change does, back to review.
 */
export function CorrectionNotice({ changes, notes = [], posts = true }: { changes: Correction[]; notes?: string[]; posts?: boolean }) {
  if (!changes.length) return null;
  return (
    <div className="space-y-2 rounded-xl border border-warning/40 bg-warning/5 p-3 text-sm">
      <p className="flex items-center gap-1.5 font-bold text-warning">
        <AlertTriangle className="size-4" /> ما سيحدث عند الحفظ
      </p>
      <ul className="space-y-1">
        {changes.map((c) => (
          <li key={c.label}>
            • {c.label}: <s className="text-danger">{c.from}</s> ← <b>{c.to}</b>
          </li>
        ))}
        {posts && <li>• يُعمل قيد عكسي للقيد القديم، ويُسجَّل قيد جديد بالبيانات الصحيحة بالتاريخ نفسه وفي اليومية نفسها</li>}
        {notes.map((n) => (
          <li key={n}>• {n}</li>
        ))}
        <li>• يُحفظ التصحيح في سجل التعديلات (قبل وبعد)، ويعود المستند للمراجعة إن كان مرفوضاً أو بانتظارها</li>
      </ul>
    </div>
  );
}
