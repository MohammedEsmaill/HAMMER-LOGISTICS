import { createContext, useContext } from 'react';

/** Where a field's value came from, when a document filled the form (the B/L reader). */
export type Mark = 'ok' | 'review';

const TEXT: Record<Mark, string> = { ok: '✓ من البوليصة', review: '! راجعها' };
const TONE: Record<Mark, string> = {
  ok: 'bg-success/10 text-success',
  review: 'bg-warning/15 text-warning',
};

/** The small tag beside a field's label. */
export function MarkChip({ mark }: { mark?: Mark }) {
  if (!mark) return null;
  return <span className={`ms-2 inline-block rounded-full px-2 py-px text-[11px] font-semibold ${TONE[mark]}`}>{TEXT[mark]}</span>;
}

/** The field's border while it is marked (an error still wins). */
export const markBorder = (mark?: Mark) => (mark === 'review' ? 'border-warning/70' : mark === 'ok' ? 'border-success/50' : 'border-line');

/** The marks of a form's fields, by field name (containers.0.containerNo …). */
export const FieldMarks = createContext<Record<string, Mark>>({});
export const useFieldMarks = () => useContext(FieldMarks);
