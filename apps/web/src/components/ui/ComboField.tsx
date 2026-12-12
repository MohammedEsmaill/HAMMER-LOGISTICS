import { foldText, westernDigits } from '@/lib/search';
import { MarkChip, markBorder, type Mark } from './field-mark';
import { Check, ChevronDown, Search } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Option } from './SelectField';

interface ComboFieldProps {
  label: string;
  options: Option[];
  value: string | number | undefined | null;
  onChange: (value: number | string | '') => void;
  onBlur?: () => void;
  error?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Shown when nothing matches. */
  empty?: string;
  /** For server-side search: called with what the user types. */
  onQueryChange?: (query: string) => void;
  /** filled from a document: read surely, or to be checked by eye */
  mark?: Mark;
}

const MAX_SHOWN = 80;

/** For matching: small letters, accents dropped (türkiye = turkiye), the Arabic letter forms and digits folded (احمد = أحمد). */
const fold = (s: string) =>
  foldText(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** A select with type-to-search, for long lists (countries, ports, clients). */
export function ComboField({
  label,
  options,
  value,
  onChange,
  onBlur,
  error,
  placeholder = 'اختر...',
  mark,
  disabled,
  className = '',
  empty = 'لا توجد نتائج',
  onQueryChange,
}: ComboFieldProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // a list searched on the server changes once the search is cleared, and may then lack
  // the chosen row (an old shipment found by its bill): keep showing what was picked
  const [picked, setPicked] = useState<Option | null>(null);
  const selected =
    options.find((o) => String(o.value) === String(value ?? '')) ??
    (picked && value != null && value !== '' && String(picked.value) === String(value) ? picked : undefined);

  // a list searched on the server: ask once typing pauses, and from two letters on
  useEffect(() => {
    if (!onQueryChange) return;
    const q = query.trim();
    if (q.length === 1) return;
    const t = setTimeout(() => onQueryChange(westernDigits(q)), 500);
    return () => clearTimeout(t);
  }, [query, onQueryChange]);

  const matches = useMemo(() => {
    const q = fold(query);
    if (!q) return options.slice(0, MAX_SHOWN);
    // the exact code first (TR: Turkey), then the names starting with it, then the rest
    const rank = (o: Option) => {
      if (o.code && fold(o.code) === q) return 0;
      const label = fold(o.label);
      if (label.split(/\s*·\s*/).some((part) => part.startsWith(q))) return 1;
      if (label.includes(q) || (o.code && fold(o.code).includes(q))) return 2;
      // a port's country (الجزائر, Algeria, DZ): after the names
      return o.keywords && fold(o.keywords).split(/\s*·\s*/).some((k) => k.startsWith(q) || k.includes(q)) ? 3 : -1;
    };
    return options
      // a list searched on the server already matches what was typed (a container, a
      // bill, a clearer…) though its label may not show it: keep those, after the rest
      .map((o) => ({ o, r: rank(o) < 0 && onQueryChange ? 4 : rank(o) }))
      .filter((x) => x.r >= 0)
      .sort((a, b) => a.r - b.r)
      .map((x) => x.o)
      .slice(0, MAX_SHOWN);
  }, [options, query, onQueryChange]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) {
        setOpen(false);
        onBlur?.();
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open, onBlur]);

  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const pick = (o: Option) => {
    if (o.disabled) return;
    setPicked(o);
    onChange(o.value);
    setOpen(false);
    setQuery('');
    onBlur?.();
  };

  const openList = () => {
    if (disabled) return;
    setOpen(true);
    setQuery('');
    setActive(Math.max(0, matches.findIndex((o) => o.value === selected?.value)));
    requestAnimationFrame(() => input.current?.focus());
  };

  return (
    <div ref={root} className={`relative ${className}`}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-muted">
        {label}
        <MarkChip mark={mark} />
      </label>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openList();
          }
        }}
        className={`flex h-12 w-full items-center gap-2 rounded-xl border bg-surface-2 ps-3 pe-3 text-start outline-none focus:border-gold disabled:opacity-60 ${error ? 'border-danger' : open ? 'border-gold' : markBorder(mark)}`}
      >
        <span className={`min-w-0 flex-1 truncate ${selected ? 'text-ink' : 'text-muted'}`}>{selected?.label ?? placeholder}</span>
        <ChevronDown className={`size-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-line bg-surface shadow-2xl"
          >
            <div className="flex items-center gap-2 border-b border-line px-3">
              <Search className="size-4 text-muted" />
              <input
                ref={input}
                value={query}
                aria-label={`بحث في ${label}`}
                aria-controls={`${id}-list`}
                placeholder="اكتب كلمة البحث..."
                className="h-11 w-full bg-transparent outline-none placeholder:text-muted/60"
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActive((a) => Math.min(a + 1, matches.length - 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActive((a) => Math.max(a - 1, 0));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (matches[active]) pick(matches[active]);
                  } else if (e.key === 'Escape') {
                    e.stopPropagation();
                    setOpen(false);
                  } else if (e.key === 'Tab') {
                    setOpen(false);
                  }
                }}
              />
            </div>
            <ul ref={list} id={`${id}-list`} role="listbox" className="max-h-64 overflow-y-auto p-1">
              {matches.length === 0 && <li className="px-3 py-3 text-sm text-muted">{empty}</li>}
              {matches.map((o, i) => {
                const isSelected = o.value === selected?.value;
                return (
                  <li
                    key={o.value}
                    data-index={i}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={o.disabled}
                    onMouseEnter={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(o)}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm ${i === active ? 'bg-gold/10 text-gold' : ''} ${o.disabled ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <span className="flex-1">{o.label}</span>
                    {isSelected && <Check className="size-4 text-gold" />}
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
