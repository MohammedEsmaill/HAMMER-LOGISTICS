import { BookOpen, CircleHelp } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Drawer } from '@/components/ui/Drawer';
import { helpFor } from './content';

/** «؟» in the top bar: a few lines on the screen that is open, and the way to the guide. */
export function HelpButton({ className = '' }: { className?: string }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  if (pathname.startsWith('/guide')) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`focus-ring rounded-xl p-2.5 text-muted hover:text-gold ${className}`} aria-label="شرح هذه الشاشة" title="شرح هذه الشاشة">
        <CircleHelp className="size-5" />
      </button>
      <HelpDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** The open screen's help, in a side panel (from «؟» or the account menu). */
export function HelpDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { pathname } = useLocation();
  const help = helpFor(pathname);
  const setOpen = (v: boolean) => !v && onClose();
  return (
    <>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={help?.title ?? 'المساعدة'}
        footer={
          <Link to="/guide" onClick={() => setOpen(false)} className="inline-flex items-center gap-2 text-sm text-gold hover:underline">
            <BookOpen className="size-4" /> الدليل الكامل لدورك
          </Link>
        }
      >
        {help ? (
          <ul className="list-disc space-y-2 ps-5 marker:text-gold">
            {help.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">لا يوجد شرح لهذه الشاشة بعد. افتح الدليل الكامل.</p>
        )}
      </Drawer>
    </>
  );
}
