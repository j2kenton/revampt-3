'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

import { Button } from '@/components/ui/button';
import { fadeInUp } from '@/lib/motion';
import type { SelectOption } from '@/lib/library/types';
import type { OrderRow as OrderRowState } from '@/lib/redux/features/orders/types';

import LabeledSelect from './LabeledSelect';

interface OrderRowProps {
  row: OrderRowState;
  /** 1-based, for the group label and the delete button's accessible name. */
  position: number;
  readers: SelectOption[];
  books: SelectOption[];
  canDelete: boolean;
  /**
   * This row is the trailing fully-empty draft — the always-present blank row
   * the next entry goes into. It cannot be deleted, and the hint says why.
   */
  isDraft: boolean;
  /** Last row in display order — gets extra bottom padding inside the box. */
  isLast?: boolean;
  /**
   * Whether this row should play its mount-in animation. False for every row
   * present at the very first render (see OrderList's `initialRowIds`) so the
   * server-rendered form is never stuck at `opacity:0` before hydration.
   */
  animateEntrance: boolean;
  /**
   * Tracked per source, not as one combined flag: the reader and book
   * requests fail independently, so a select whose own source loaded fine
   * must never claim to be unavailable just because the other one failed.
   */
  hasReadersLoadError: boolean;
  hasBooksLoadError: boolean;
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
 * One reader/book entry.
 *
 * Presentational: every state change is reported upward so the list owns both
 * the store writes and the focus/announcement side effects that follow them.
 */
export default function OrderRow({
  row,
  position,
  readers,
  books,
  canDelete,
  isDraft,
  isLast = false,
  animateEntrance,
  hasReadersLoadError,
  hasBooksLoadError,
  focusRequestId,
  onReaderChange,
  onBookChange,
  onDelete,
}: OrderRowProps) {
  const readerSelectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (focusRequestId !== null) {
      readerSelectRef.current?.focus();
    }
  }, [focusRequestId]);

  const deleteHintId = `delete-hint-${row.id}`;

  // `aria-disabled` rather than `disabled`: a disabled button drops out of the
  // tab order silently, so a keyboard user can't discover why the action is
  // unavailable. The reducer refuses these either way.
  const handleDelete = () => {
    if (!canDelete) {
      return;
    }
    onDelete(row.id);
  };

  return (
    // The list and header share one border/background (see OrderList.tsx);
    // this row only pads its content — no border or divider of its own. The
    // last row gets extra bottom padding so the box's parchment background has
    // real breathing room below it, not just the content's own padding.
    //
    // motion.li animates in on mount only (initial="hidden" -> animate="show",
    // no `exit`/AnimatePresence): a genuinely new row — the draft appended
    // after completing the last one — eases in, while existing rows keep
    // their DOM node across re-renders and never replay it. Deletion stays a
    // synchronous unmount, same as before motion was added. `animateEntrance`
    // further limits "hidden" to rows that didn't exist at first render —
    // see OrderList's `initialRowIds` for why (SSR/pre-hydration visibility).
    <motion.li
      variants={fadeInUp}
      initial={animateEntrance ? 'hidden' : false}
      animate="show"
      className={`transition-colors hover:bg-parchment-dim/50 ${isLast ? 'p-4 pb-8' : 'p-4'}`}
    >
      <fieldset>
        <legend className="sr-only">Row {position}</legend>

        {/* The grid template must stay identical to the header grid in
            OrderList.tsx or the columns drift. */}
        <div className="grid gap-4 sm:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          {/* text-ink/70 (≈5.8:1 on parchment), not brass-dark (≈4.2:1) — this
              is 12px text, which needs 4.5:1 regardless of aria-hidden: that
              attribute only removes it from the accessibility tree, it
              doesn't exempt visible text from contrast requirements. */}
          <span
            aria-hidden="true"
            className="flex h-10 items-center justify-center font-mono text-xs font-semibold text-ink/70"
          >
            {position}
          </span>

          <LabeledSelect
            id={`reader-${row.id}`}
            ref={readerSelectRef}
            label="Reader name"
            placeholder={placeholderFor(
              'Readers',
              'reader',
              readers.length,
              hasReadersLoadError,
            )}
            value={row.readerId ?? ''}
            options={readers}
            disabled={readers.length === 0}
            labelClassName="text-ink/70 sm:sr-only"
            onChange={(readerId) => onReaderChange(row.id, readerId)}
          />

          <LabeledSelect
            id={`book-${row.id}`}
            label="Book title"
            placeholder={placeholderFor(
              'Books',
              'book',
              books.length,
              hasBooksLoadError,
            )}
            value={row.bookId ?? ''}
            options={books}
            disabled={books.length === 0}
            labelClassName="text-ink/70 sm:sr-only"
            onChange={(bookId) => onBookChange(row.id, bookId)}
          />

          <Button
            type="button"
            variant="stampIcon"
            size="icon"
            aria-label={`Delete row ${position}`}
            aria-disabled={!canDelete}
            aria-describedby={canDelete ? undefined : deleteHintId}
            onClick={handleDelete}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            <svg
              aria-hidden="true"
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 6h18" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
              <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
            </svg>
          </Button>
        </div>

        {!canDelete && (
          <p id={deleteHintId} className="sr-only">
            {isDraft
              ? 'The empty row at the end is where the next entry goes.'
              : 'A list always keeps at least one row.'}
          </p>
        )}
      </fieldset>
    </motion.li>
  );
}
