import { motion } from 'motion/react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useIsPhone } from '@/lib/use-media';
import { ColumnsMenu, useUserColumns } from './ColumnsMenu';
import { EmptyState } from './EmptyState';
import { ErrorBox } from './ErrorBox';

export interface Column<T> {
  header: string;
  /** shown in the table's header row instead of the text (a select-all box) */
  headerCell?: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string | number;
  loading?: boolean;
  error?: unknown;
  empty?: string;
  onRowClick?: (row: T) => void;
  /**
   * The width the table needs. Without it the table finds out by itself: when its
   * columns do not fit (a narrow window, the browser zoomed) the rows show as cards,
   * like on a phone, and the table comes back once there is room again.
   */
  minWidth?: number;
}

/** A list with a shimmering skeleton while loading, an empty state, and the API's error. */
export function DataTable<T>({
  columns: all,
  rows,
  rowKey,
  loading,
  error,
  empty = 'لا توجد بيانات بعد',
  onRowClick,
  minWidth,
}: DataTableProps<T>) {
  const phone = useIsPhone();
  // the user's own columns (hidden, moved), each table its own
  const mine = useUserColumns(all);
  const columns = mine.shown;
  const menu = mine.enabled ? <ColumnsMenu named={mine.named} hidden={mine.hidden} set={mine.set} changed={mine.changed} /> : null;
  const [box, width] = useWidth();
  const table = useRef<HTMLTableElement>(null);
  // the width the columns took the last time they did not fit (0: they fit)
  const [needed, setNeeded] = useState(0);
  useLayoutEffect(() => {
    const t = table.current;
    if (!t || !width) return;
    const over = t.scrollWidth > width + 2 ? t.scrollWidth : 0;
    if (over !== needed && (over || width >= needed)) setNeeded(over);
  }, [width, needed, rows, loading]);
  const narrow = width > 0 && ((!!minWidth && width < minWidth) || (needed > 0 && width < needed));
  if (error) return <ErrorBox error={error} />;
  if (phone || narrow)
    return (
      <div ref={box}>
        {menu && <div className="mb-2 flex justify-end">{menu}</div>}
        <CardList {...{ columns, rows, rowKey, loading, empty, onRowClick }} />
      </div>
    );

  return (
    <div ref={box} className="card overflow-x-auto">
      <table ref={table} className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-line text-muted">
            {columns.map((c, i) => (
              <th key={c.header} className={`px-4 py-3 text-start font-medium ${c.className ?? ''}`}>
                {i === columns.length - 1 && menu ? (
                  <div className="flex items-center justify-between gap-2">
                    <span>{c.headerCell ?? c.header}</span>
                    {menu}
                  </div>
                ) : (
                  (c.headerCell ?? c.header)
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading &&
            Array.from({ length: 5 }, (_, i) => (
              <tr key={i} className="border-b border-line/60">
                {columns.map((c) => (
                  <td key={c.header} className="px-4 py-4">
                    <div className="h-3.5 w-3/4 rounded bg-surface-2">
                      <div className="shimmer h-full w-full rounded" />
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          {!loading &&
            rows?.map((row, i) => (
              <motion.tr
                key={rowKey(row)}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 12) * 0.025 }}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`border-b border-line/60 last:border-0 ${onRowClick ? 'cursor-pointer hover:bg-gold/5' : ''}`}
              >
                {columns.map((c) => (
                  <td key={c.header} className={`px-4 py-3 ${c.className ?? ''}`}>
                    {c.cell(row)}
                  </td>
                ))}
              </motion.tr>
            ))}
        </tbody>
      </table>
      {!loading && rows?.length === 0 && (
        <EmptyState text={empty} />
      )}
    </div>
  );
}

/**
 * The same rows as cards, for a phone: the first column heads each card, the rest
 * follow as label and value, and a column with no label (buttons) closes the card.
 */
function CardList<T>({ columns, rows, rowKey, loading, empty, onRowClick }: Omit<DataTableProps<T>, 'error'> & { empty: string }) {
  const [head, ...rest] = columns.filter((c) => c.header !== 'اختيار');
  const pick = columns.find((c) => c.header === 'اختيار');
  const fields = rest.filter((c) => c.header);
  const actions = rest.filter((c) => !c.header);
  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="card h-28 shimmer" />
        ))}
      </div>
    );
  }
  if (!rows?.length) {
    return (
      <div className="card">
        <EmptyState text={empty} />
      </div>
    );
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {rows.map((row, i) => (
        <motion.li
          key={rowKey(row)}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(i, 12) * 0.025 }}
          onClick={onRowClick ? () => onRowClick(row) : undefined}
          className={`card space-y-3 p-4 ${onRowClick ? 'cursor-pointer active:bg-gold/5' : ''}`}
        >
          <div className="flex items-start gap-3">
            {pick && <div onClick={(e) => e.stopPropagation()}>{pick.cell(row)}</div>}
            <div className="min-w-0 flex-1">{head?.cell(row)}</div>
          </div>
          {fields.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {fields.map((c) => {
                const value = c.cell(row);
                // an empty cell (say, no "in" on an "out" line) takes no room on a card
                if (value === '' || value === null || value === undefined || value === false) return null;
                return (
                  <div key={c.header} className="min-w-0">
                    <dt className="text-xs text-muted">{c.header}</dt>
                    {/* a card's half column: what a table keeps on one line wraps here, never over the next field */}
                    <dd className="min-w-0 break-words [&_.whitespace-nowrap]:whitespace-normal">{value}</dd>
                  </div>
                );
              })}
            </dl>
          )}
          {actions.map((c, j) => (
            <div key={j} className="border-t border-line/60 pt-3" onClick={(e) => e.stopPropagation()}>
              {c.cell(row)}
            </div>
          ))}
        </motion.li>
      ))}
    </ul>
  );
}

/** The width a list has on the page, following the window and the browser zoom. */
function useWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  });
  return [ref, width];
}
