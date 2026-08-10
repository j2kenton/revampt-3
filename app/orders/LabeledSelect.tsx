import type { ChangeEvent, Ref } from 'react';

import type { SelectOption } from '@/lib/library/types';

interface LabeledSelectProps {
  /** Also the `htmlFor` target — must be unique across the page. */
  id: string;
  label: string;
  /** Doubles as the empty option, so it carries the empty/error state too. */
  placeholder: string;
  value: string;
  options: SelectOption[];
  disabled: boolean;
  /** Restyles or visually hides the label — the sort dropdowns use `sr-only`. */
  labelClassName?: string;
  /** Shrinks the control to sit inline next to a column heading — the sort dropdowns use this. */
  compact?: boolean;
  ref?: Ref<HTMLSelectElement>;
  onChange: (value: string) => void;
}

/**
 * Native `<select>` with a permanently visible label.
 *
 * A placeholder alone would leave the field unlabelled once a value is picked,
 * so the `<label>` element stays regardless (WCAG 3.3.2).
 */
export default function LabeledSelect({
  id,
  label,
  placeholder,
  value,
  options,
  disabled,
  labelClassName = 'text-ink/70',
  compact = false,
  ref,
  onChange,
}: LabeledSelectProps) {
  return (
    <div
      className={
        compact
          ? 'inline-flex min-w-0 items-center'
          : 'flex min-w-0 flex-col gap-1.5'
      }
    >
      <label htmlFor={id} className={`text-sm font-medium ${labelClassName}`}>
        {label}
      </label>
      <select
        id={id}
        ref={ref}
        value={value}
        disabled={disabled}
        onChange={(event: ChangeEvent<HTMLSelectElement>) =>
          onChange(event.target.value)
        }
        className={
          compact
            ? 'select-chevron-compact h-7 w-auto cursor-pointer rounded-sm border border-ink/20 bg-parchment pl-2 pr-6 text-xs text-ink shadow-sm focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-2 focus:ring-offset-parchment disabled:cursor-not-allowed disabled:bg-parchment-dim disabled:text-ink/40'
            : 'select-chevron h-10 w-full cursor-pointer rounded-sm border border-ink/20 bg-parchment pl-3 pr-8 text-sm text-ink shadow-sm focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-2 focus:ring-offset-parchment disabled:cursor-not-allowed disabled:bg-parchment-dim disabled:text-ink/40'
        }
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
