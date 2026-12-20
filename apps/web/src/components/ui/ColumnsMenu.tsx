import { ArrowDown, ArrowUp, Columns3 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { tableKey, useSaveUi, useUiPrefs } from '@/features/me/ui-prefs';

/** A column the user may hide or move: one with a name (not the buttons, not the select box). */
export const movable = (c: { header: string; headerCell?: unknown }) => !!c.header && !c.headerCell && c.header !== 'اختيار';

/**
 * The user's own columns of this table: hidden ones out, the rest in their order. The
 * columns without a name keep their place; a new column (added later) shows.
 */
export function useUserColumns<T extends { header: string; headerCell?: unknown }>(columns: T[]) {
  const { pathname } = useLocation();
  const prefs = useUiPrefs();
  const save = useSaveUi();
  const named = columns.filter(movable).map((c) => c.header);
  const key = tableKey(pathname, named);
  const mine = prefs.columns[key];
  const order = mine ? [...mine.order.filter((h) => named.includes(h)), ...named.filter((h) => !mine.order.includes(h))] : named;
  const hidden = new Set(mine?.hidden.filter((h) => named.includes(h)) ?? []);
  // the named columns in the user's order, the others where they were
  const queue = order.filter((h) => !hidden.has(h));
  const byHeader = new Map(columns.map((c) => [c.header, c]));
  const shown = columns.flatMap((c) => {
    if (!movable(c)) return [c];
    if (hidden.has(c.header)) return [];
    const next = byHeader.get(queue.shift()!);
    return next ? [next] : [];
  });
  const set = (next: { hidden: string[]; order: string[] } | null) =>
    save((p) => {
      const columnsPrefs = { ...p.columns };
      if (next) columnsPrefs[key] = next;
      else delete columnsPrefs[key];
      return { ...p, columns: columnsPrefs };
    });
  return { shown, named: order, hidden, set, changed: !!mine, enabled: named.length >= 3 };
}

/** «⚙ الأعمدة»: show, hide and move this table's columns (the user's own). */
export function ColumnsMenu({ named, hidden, set, changed }: Pick<ReturnType<typeof useUserColumns>, 'named' | 'hidden' | 'set' | 'changed'>) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const move = (i: number, by: number) => {
    const order = [...named];
    const [h] = order.splice(i, 1);
    order.splice(i + by, 0, h);
    set({ hidden: [...hidden], order });
  };
  const toggle = (h: string) => {
    const next = new Set(hidden);
    if (next.has(h)) next.delete(h);
    else if (named.length - next.size > 1) next.add(h);
    set({ hidden: [...next], order: named });
  };
  return (
    <div ref={box} className="relative print:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="الأعمدة"
        aria-label="الأعمدة"
        aria-expanded={open}
        className={`focus-ring grid size-10 place-items-center rounded-lg border sm:size-8 ${changed ? 'border-gold/50 text-gold' : 'border-line text-muted'} bg-surface hover:text-ink`}
      >
        <Columns3 className="size-4" />
      </button>
      {open && (
        <div className="absolute top-full left-0 z-40 mt-1.5 w-64 rounded-xl border border-line bg-surface p-2 shadow-2xl">
          <div className="px-1 pb-1.5 text-xs font-bold text-gold">الأعمدة (لك وحدك)</div>
          <div className="max-h-80 space-y-1 overflow-y-auto">
            {named.map((h, i) => (
              <div key={h} className="flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-sm hover:bg-surface-2">
                <input type="checkbox" aria-label={h} checked={!hidden.has(h)} onChange={() => toggle(h)} className="size-4 accent-[var(--gold)]" />
                <span className={`flex-1 truncate ${hidden.has(h) ? 'text-muted line-through' : ''}`}>{h}</span>
                <button type="button" aria-label={`${h} لأعلى`} disabled={i === 0} onClick={() => move(i, -1)} className="rounded p-0.5 text-muted hover:text-ink disabled:opacity-30">
                  <ArrowUp className="size-3.5" />
                </button>
                <button type="button" aria-label={`${h} لأسفل`} disabled={i === named.length - 1} onClick={() => move(i, 1)} className="rounded p-0.5 text-muted hover:text-ink disabled:opacity-30">
                  <ArrowDown className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
          {changed && (
            <button type="button" onClick={() => set(null)} className="mt-1.5 w-full rounded-lg border border-line py-1.5 text-xs text-muted hover:text-ink">
              رجوع للأعمدة الأصلية
            </button>
          )}
        </div>
      )}
    </div>
  );
}
