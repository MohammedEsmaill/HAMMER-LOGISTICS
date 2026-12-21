import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ConfirmDialog } from './ConfirmDialog';

interface DrawerProps {
  open: boolean;
  title: string;
  /** Facts about the record (client · file no), not an explanation. */
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
  /** beside the title: an icon or two (the record's history) */
  actions?: ReactNode;
}

/**
 * A side panel for forms. In RTL it slides in from the left (the reading end), so
 * the list it was opened from stays visible on the right. Once something is typed or
 * picked in it, a click outside, Esc or ✕ asks before closing: what was entered is not
 * lost by a stray click (its own «إلغاء» and a save close it at once).
 */
export function Drawer({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  width = 'max-w-xl',
  actions,
}: DrawerProps) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  // callers pass inline handlers; a ref keeps the effect from re-running each render
  // something typed or picked since it opened: closing from outside asks first
  const [dirty, setDirty] = useState(false);
  const [asking, setAsking] = useState(false);
  const requestClose = () => (dirty ? setAsking(true) : onClose());
  const close = useRef(requestClose);
  useEffect(() => {
    close.current = requestClose;
  });
  useEffect(() => {
    if (open) setDirty(false);
    else setAsking(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    // Esc inside the question is the question's own
    const onKey = (e: KeyboardEvent) =>
      e.key === 'Escape' && !document.querySelector('[role="alertdialog"]') && close.current();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    // focus the first field once the panel is in place
    const t = setTimeout(() => {
      panel.current
        ?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')
        ?.focus();
    }, 250);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus();
    };
  }, [open]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div
            className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={requestClose}
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={`absolute inset-y-0 left-0 flex h-dvh w-full ${width} flex-col border-e border-line bg-surface shadow-2xl`}
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            onInputCapture={() => setDirty(true)}
            onChangeCapture={() => setDirty(true)}
            onClickCapture={(e) => {
              // a pick from a list (the custom select, a segment) changes the form too
              if ((e.target as HTMLElement).closest('[role="option"], [role="radio"], [aria-pressed]')) setDirty(true);
            }}
          >
            <header className="flex items-start gap-3 border-b border-line px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-5">
              <div className="flex-1">
                <h2 id={titleId} className="text-base font-bold sm:text-lg">
                  {title}
                </h2>
                {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
              </div>
              {actions}
              <button
                data-close
                onClick={requestClose}
                className="focus-ring grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:text-ink sm:size-auto sm:p-1.5"
                aria-label="إغلاق"
              >
                <X className="size-5" />
              </button>
            </header>
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">{children}</div>
            {footer && (
              <footer className="drawer-footer border-t border-line bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4">
                {footer}
              </footer>
            )}
          </motion.div>
          <ConfirmDialog
            open={asking}
            title="الخروج بدون حفظ؟"
            message="ما كتبته في هذه الشاشة لم يُحفظ بعد، وسيضيع إذا خرجت."
            confirmLabel="خروج بدون حفظ"
            cancelLabel="متابعة التعديل"
            onConfirm={async () => onClose()}
            onClose={() => setAsking(false)}
          />
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
