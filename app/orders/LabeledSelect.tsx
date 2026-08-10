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
  labelClassName = 'text-slate-700',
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
            ? 'h-7 w-auto cursor-pointer rounded-md border border-slate-300 bg-white pl-2 pr-[10px] text-xs text-slate-900 shadow-sm focus:border-slate-950 focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500'
            : 'h-10 w-full cursor-pointer rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm focus:border-slate-950 focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500'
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
