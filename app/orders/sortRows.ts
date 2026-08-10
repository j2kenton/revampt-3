/**
 * Column sort for the Orders list.
 *
 * Pure display logic — the store always keeps rows in the order they were
 * added, and this module produces the sorted copy the list renders. Kept
 * free of React so it can be unit-tested directly.
 */

import type { SelectOption } from '@/lib/library/types';
import type { OrderRow } from '@/lib/redux/features/orders/types';

/** Display-only sort state — lives in the component, never in the store. */
export type SortDirection = 'none' | 'asc' | 'desc';

/** The row column a sort can run on. */
export type SortField = 'readerId' | 'bookId';

/**
 * Sorted display copy of the rows — the input is never mutated, so turning
 * the sort off simply falls back to store order.
 *
 * The trailing draft is pinned: when the last row in store order is
 * incomplete (missing a reader or a book), it is split off, only the
 * preceding rows are sorted, and it is re-appended at the displayed end —
 * the empty row where the next pairing goes should never sort into the
 * middle of the list. At the row ceiling the last row is complete, so
 * nothing is pinned and every row sorts.
 *
 * Among the sorted rows, one with no value in the sorted column (or a
 * persisted id that has dropped out of the catalog) always sorts last, in
 * either direction: it has no label to sort by.
 */
export function sortRows(
  rows: readonly OrderRow[],
  field: SortField,
  options: readonly SelectOption[],
  direction: SortDirection,
): readonly OrderRow[] {
  if (direction === 'none') {
    return rows;
  }

  const lastRow = rows[rows.length - 1];
  const lastIsDraft =
    lastRow !== undefined && (!lastRow.readerId || !lastRow.bookId);
  const sortable = lastIsDraft ? rows.slice(0, -1) : rows;

  const labelById = new Map(options.map((option) => [option.id, option.label]));

  const sorted = [...sortable].sort((a, b) => {
    const aId = a[field];
    const bId = b[field];
    const aLabel = aId ? labelById.get(aId) : undefined;
    const bLabel = bId ? labelById.get(bId) : undefined;

    if (aLabel === undefined && bLabel === undefined) {
      return 0;
    }
    if (aLabel === undefined) {
      return 1;
    }
    if (bLabel === undefined) {
      return -1;
    }

    return direction === 'asc'
      ? aLabel.localeCompare(bLabel)
      : bLabel.localeCompare(aLabel);
  });

  return lastIsDraft ? [...sorted, lastRow] : sorted;
}
