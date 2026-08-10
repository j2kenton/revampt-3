'use client';

import { useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
import type { SelectOption } from '@/lib/library/types';
import {
  MAX_ORDER_ROWS,
  type OrderRow as OrderRowState,
} from '@/lib/redux/features/orders/types';

import LabeledSelect from './LabeledSelect';

interface OrderRowProps {
  row: OrderRowState;
  /** 1-based, for the group label and the delete button's accessible name. */
  position: number;
  readers: SelectOption[];
  books: SelectOption[];
  isLast: boolean;
  canDelete: boolean;
  canAdd: boolean;
  /** The catalog request failed, so empty dropdowns are an error, not a result. */
  hasLoadError: boolean;
  /**
   * Identifies the list's *latest* request for this row to take focus, or
   * null when the request isn't for this row. A counter rather than a boolean
   * because two consecutive resets ask for focus on the same row: an
   * unchanged `true` would leave the effect's dependencies untouched, and the
   * second reset would silently not move focus.
   */
  focusRequestId: number | null;
  onReaderChange: (rowId: string, readerId: string) => void;
  onBookChange: (rowId: string, bookId: string) => void;
  onAdd: () => void;
  onDelete: (rowId: string) => void;
}

/**
 * Placeholder text carries the dropdown's state, so an empty list explains
 * itself in the control instead of looking like a rendering bug.
 */
function placeholderFor(
  pluralLabel: string,
  singularLabel: string,
  optionCount: number,
  hasLoadError: boolean,
): string {
  if (hasLoadError) {
    return `${pluralLabel} unavailable`;
  }

  if (optionCount === 0) {
    return `No ${singularLabel}s available`;
  }

  return `Select a ${singularLabel}`;
}

/**
 * One reader/book pairing.
 *
 * Presentational: every state change is reported upward so the list owns both
 * the store writes and the focus/announcement side effects that follow them.
 */
export default function OrderRow({
  row,
  position,
  readers,
  books,
  isLast,
  canDelete,
  canAdd,
  hasLoadError,
  focusRequestId,
  onReaderChange,
  onBookChange,
  onAdd,
  onDelete,
}: OrderRowProps) {
  const readerSelectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (focusRequestId !== null) {
      readerSelectRef.current?.focus();
    }
  }, [focusRequestId]);

  const deleteHintId = `delete-hint-${row.id}`;
  const addHintId = `add-hint-${row.id}`;

  // `aria-disabled` rather than `disabled`: a disabled button drops out of the
  // tab order silently, so a keyboard user can't discover why the action is
  // unavailable. The reducer refuses these either way.
  const handleDelete = () => {
    if (!canDelete) {
      return;
    }
    onDelete(row.id);
  };

  const handleAdd = () => {
    if (!canAdd) {
      return;
    }
    onAdd();
  };

  return (
    <li className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <fieldset>
        <legend className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Row {position}
        </legend>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <LabeledSelect
            id={`reader-${row.id}`}
            ref={readerSelectRef}
            label="Reader"
            placeholder={placeholderFor(
              'Readers',
              'reader',
              readers.length,
              hasLoadError,
            )}
            value={row.readerId ?? ''}
            options={readers}
            disabled={readers.length === 0}
            onChange={(readerId) => onReaderChange(row.id, readerId)}
          />

          <LabeledSelect
            id={`book-${row.id}`}
            label="Book"
            placeholder={placeholderFor(
              'Books',
              'book',
              books.length,
              hasLoadError,
            )}
            value={row.bookId ?? ''}
            options={books}
            disabled={books.length === 0}
            onChange={(bookId) => onBookChange(row.id, bookId)}
          />

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={`Delete row ${position}`}
              aria-disabled={!canDelete}
              aria-describedby={canDelete ? undefined : deleteHintId}
              onClick={handleDelete}
              className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            >
              <span aria-hidden="true">−</span>
            </Button>

            {isLast && (
              <Button
                type="button"
                size="icon"
                aria-label="Add row"
                aria-disabled={!canAdd}
                aria-describedby={canAdd ? undefined : addHintId}
                onClick={handleAdd}
                className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              >
                <span aria-hidden="true">+</span>
              </Button>
            )}
          </div>
        </div>

        {!canDelete && (
          <p id={deleteHintId} className="sr-only">
            A list always keeps at least one row.
          </p>
        )}

        {isLast && !canAdd && (
          <p id={addHintId} className="sr-only">
            A list can hold at most {MAX_ORDER_ROWS} rows.
          </p>
        )}
      </fieldset>
    </li>
  );
}
