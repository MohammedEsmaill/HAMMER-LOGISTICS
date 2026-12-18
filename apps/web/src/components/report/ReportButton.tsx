import { ChevronDown, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { Button } from '@/components/ui/Button';
import { useCompany } from '@/features/finance/account-api';
import { toastError } from '@/lib/mutations';
import type { TableReport } from './table-report';

const KEY = 'hl-report:';

/** Keeps the report for the print tab to read (and drops the ones left from before). */
function stash(report: TableReport) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(KEY) && Date.now() - Number(k.slice(KEY.length).split('-')[0]) > 3_600_000) localStorage.removeItem(k);
    }
    localStorage.setItem(KEY + id, JSON.stringify(report));
  } catch {
    return null;
  }
  return id;
}

export function readStashed(id: string): TableReport | null {
  try {
    const raw = localStorage.getItem(KEY + id);
    return raw ? (JSON.parse(raw) as TableReport) : null;
  } catch {
    return null;
  }
}

/**
 * «تقرير»: what the page shows, with its filters and search, as PDF (a print tab on the
 * company letterhead) or Excel. `build` gathers every row, not just the page on screen.
 */
export function ReportButton({
  build,
  pdfHref,
  excel: ownExcel,
  disabled,
  count,
  label = 'تقرير',
}: {
  build?: () => Promise<TableReport> | TableReport;
  /** the page's own print page, instead of the report's table */
  pdfHref?: string;
  /** shown on the button: how many rows the report holds */
  count?: number;
  /** the page's own, richer Excel file, instead of the report's table */
  excel?: () => Promise<void>;
  disabled?: boolean;
  /** the button's word («جرد المكتب» …) */
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<'pdf' | 'excel' | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const { data: company } = useCompany();
  const { user } = useAuth();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const pdf = async () => {
    setOpen(false);
    if (pdfHref) {
      window.open(pdfHref, '_blank', 'noopener');
      return;
    }
    // opened now, while the click still counts: a tab opened later is blocked
    const tab = window.open('about:blank', '_blank');
    setBusy('pdf');
    try {
      const id = stash(await build!());
      if (!id) throw new Error('لا توجد مساحة كافية في المتصفح للتقرير');
      if (tab) tab.location.href = `/print/table/${id}`;
      else window.location.href = `/print/table/${id}`;
    } catch (e) {
      tab?.close();
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  const excel = async () => {
    setOpen(false);
    setBusy('excel');
    try {
      if (ownExcel) {
        await ownExcel();
        return;
      }
      const { downloadTableExcel } = await import('./table-excel');
      await downloadTableExcel(await build!(), company!, user?.name || user?.email || '');
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div ref={root} className="relative">
      <Button
        variant="ghost"
        icon={<FileText className="size-4" />}
        loading={!!busy}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
        {count !== undefined ? ` (${count})` : ''}
        <ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </Button>
      {open && (
        <div role="menu" className="absolute end-0 z-30 mt-1 w-44 overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
          <button type="button" role="menuitem" onClick={pdf} className="flex w-full items-center gap-2 px-4 py-3 text-sm hover:bg-surface-2">
            <Printer className="size-4 text-gold" /> PDF / طباعة
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={excel}
            disabled={!company && !ownExcel}
            className="flex w-full items-center gap-2 px-4 py-3 text-sm hover:bg-surface-2 disabled:opacity-50"
          >
            <FileSpreadsheet className="size-4 text-gold" /> Excel
          </button>
        </div>
      )}
    </div>
  );
}
