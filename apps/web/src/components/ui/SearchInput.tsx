import { Search, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { westernDigits } from '@/lib/search';

/**
 * Searches only when asked: Enter or the search button sends one request. Typing sends
 * nothing; clearing the box shows everything again at once.
 */
export function SearchInput({
  value,
  onChange,
  placeholder = 'بحث...',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    // an Arabic keyboard's digits searched as 0-9
    const q = westernDigits(text.trim());
    if (q !== value) onChange(q);
  };
  const clear = () => {
    setText('');
    if (value) onChange('');
  };
  const pending = westernDigits(text.trim()) !== value;

  return (
    <form
      role="search"
      onSubmit={submit}
      className="flex h-12 w-full max-w-xl items-center gap-1 rounded-full border border-line bg-surface ps-4 pe-1.5 transition-colors focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/15"
    >
      {/* the hint is drawn by hand: it wraps to a second line instead of being cut */}
      <div className="relative h-full min-w-0 flex-1">
        <input
          type="text"
          enterKeyHint="search"
          value={text}
          onChange={(e) => (e.target.value === '' ? clear() : setText(e.target.value))}
          onKeyDown={(e) => e.key === 'Escape' && clear()}
          aria-label={placeholder}
          title={placeholder}
          className="peer h-full w-full min-w-0 bg-transparent outline-none"
        />
        {!text && (
          <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center text-xs leading-tight text-muted/80">
            <span className="line-clamp-2">{placeholder}</span>
          </span>
        )}
      </div>
      {text && (
        <button type="button" onClick={clear} className="focus-ring grid size-8 shrink-0 place-items-center rounded-full text-muted hover:text-ink" aria-label="مسح البحث" title="مسح البحث">
          <X className="size-4" />
        </button>
      )}
      <button
        type="submit"
        className={`focus-ring group flex h-10 shrink-0 sm:h-9 items-center gap-1.5 rounded-full px-3 text-sm sm:px-4 font-semibold transition-colors ${
          pending ? 'gold-fill text-on-gold shadow-md shadow-gold/30 hover:brightness-110' : 'bg-gold/12 text-gold hover:bg-gold/20'
        }`}
        title="بحث (Enter)"
        aria-label="بحث"
      >
        <Search className="size-4 transition-transform group-hover:scale-110" />
        {/* on a phone the icon alone: the hint gets the room */}
        <span className="hidden sm:inline">بحث</span>
      </button>
    </form>
  );
}
