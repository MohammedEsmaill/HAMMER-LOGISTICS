import { Check, Moon, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTheme, type ThemeMode } from '@/lib/use-theme';

const OPTIONS: { mode: Exclude<ThemeMode, 'system'>; label: string; Icon: typeof Sun }[] = [
  { mode: 'light', label: 'فاتح', Icon: Sun },
  { mode: 'dark', label: 'داكن', Icon: Moon },
];

/**
 * The look: light or dark, remembered in a cookie. Until one is picked the system opens
 * like the device; the menu then marks what is showing.
 */
export function ThemeMenu({ className = '' }: { className?: string }) {
  const { theme: mode, setMode } = useTheme();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const current = OPTIONS.find((o) => o.mode === mode) ?? OPTIONS[0];

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={box} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="focus-ring rounded-xl p-2 text-muted hover:bg-gold/10 hover:text-gold"
        aria-label={`المظهر: ${current.label}`}
        title={`المظهر: ${current.label}`}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <current.Icon className="size-5" />
      </button>
      {open && (
        <div role="menu" className="absolute end-0 top-full z-50 mt-2 w-44 rounded-xl border border-line bg-surface p-1 shadow-xl">
          {OPTIONS.map(({ mode: m, label, Icon }) => (
            <button
              key={m}
              type="button"
              role="menuitemradio"
              aria-checked={mode === m}
              onClick={() => {
                setMode(m);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-gold/10 ${mode === m ? 'text-gold' : ''}`}
            >
              <Icon className="size-4" />
              <span className="flex-1 text-start">{label}</span>
              {mode === m && <Check className="size-4" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
