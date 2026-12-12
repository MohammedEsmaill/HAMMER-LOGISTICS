import { forwardRef, useEffect, useRef, useState, type ChangeEvent, type FocusEvent, type SelectHTMLAttributes } from 'react';
import { ComboField } from './ComboField';
import type { Mark } from './field-mark';

export interface Option {
  value: string | number;
  label: string;
  disabled?: boolean;
  /** A short code typed to find it (a country's ISO code: TR), not shown; an exact one comes first. */
  code?: string;
  /** Other words it is found by, not shown (a port's country in Arabic and English). */
  keywords?: string;
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: Option[];
  error?: string;
  placeholder?: string;
  mark?: Mark;
}

/**
 * Every drop-down list, with a search box: the list opens with a box to type in (the
 * Arabic letter forms and digits folded). Under it a hidden <select> keeps the form's
 * side as it was: `register()`, `value` + `onChange(e)` and `e.target.value` all work.
 */
export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, options, error, placeholder = 'اختر...', className = '', value, defaultValue, onChange, onBlur, disabled, name, required, mark },
  ref,
) {
  const native = useRef<HTMLSelectElement | null>(null);
  const setRef = (el: HTMLSelectElement | null) => {
    native.current = el;
    if (typeof ref === 'function') ref(el);
    else if (ref) ref.current = el;
  };
  const controlled = value !== undefined;
  const [current, setCurrent] = useState(String(value ?? defaultValue ?? ''));
  // a controlled value follows its prop; a registered one is read back from the select,
  // which a form reset or setValue writes without telling anyone
  useEffect(() => {
    if (controlled) setCurrent(String(value ?? ''));
  }, [controlled, value]);
  useEffect(() => {
    if (controlled) return;
    const read = () => {
      const v = native.current?.value ?? '';
      setCurrent((c) => (c === v ? c : v));
    };
    read();
    const t = setInterval(read, 300);
    return () => clearInterval(t);
  }, [controlled]);

  const choose = (v: string | number) => {
    const el = native.current;
    const s = String(v);
    if (el) el.value = s;
    setCurrent(s);
    if (el) onChange?.({ target: el, currentTarget: el, type: 'change' } as unknown as ChangeEvent<HTMLSelectElement>);
  };
  const blur = () => {
    const el = native.current;
    if (el) onBlur?.({ target: el, currentTarget: el, type: 'blur' } as unknown as FocusEvent<HTMLSelectElement>);
  };

  return (
    <div className={`relative ${className}`}>
      <ComboField
        label={label}
        // the empty choice (the placeholder: «الكل», «بدون …») stays one of the choices
        options={[{ value: '', label: placeholder }, ...options]}
        value={current}
        onChange={choose}
        onBlur={blur}
        error={error}
        placeholder={placeholder}
        disabled={disabled}
        mark={mark}
      />
      <select
        ref={setRef}
        name={name}
        required={required}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        className="sr-only"
        {...(controlled ? { value: value ?? '', onChange: () => undefined } : { defaultValue })}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
});
