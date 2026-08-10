/**
 * Reader-column sort for the Orders list.
 *
 * Pure display logic — the store always keeps rows in the order they were
 * added, and this module produces the sorted copy the list renders. Kept
 * free of React so it can be unit-tested directly.
 */

import type { SelectOption } from '@/lib/library/types';
import type { OrderRow } from '@/lib/redux/features/orders/types';

/** Display-only sort state — lives in the component, never in the store. */
export type ReaderSortDirection = 'none' | 'asc' | 'desc';

/** What the sort button shows for each state. */
export const SORT_DIRECTION_LABELS: Record<ReaderSortDirection, string> = {
  none: 'off',
  asc: 'A → Z',
  desc: 'Z → A',
};

/** none → asc → desc → none, matching column-sort conventions. */
export function nextSortDirection(
  current: ReaderSortDirection,
): ReaderSortDirection {
  switch (current) {
    case 'none':
      return 'asc';
    case 'asc':
      return 'desc';
    case 'desc':
      return 'none';
  }
}

/**
 * Sorted display copy of the rows — the input is never mutated, so turning
 * the sort off simply falls back to store order.
 *
 * Rows with no reader picked (or a persisted reader id that has dropped out
 * of the catalog) always sort last, in either direction: they have no name to
 * sort by, and keeping them at the end keeps a freshly added row — and its
 * add button — where the user expects it.
 */
export function sortRowsByReader(
  rows: readonly OrderRow[],
  readers: readonly SelectOption[],
  direction: ReaderSortDirection,
): readonly OrderRow[] {
  if (direction === 'none') {
    return rows;
  }

  const labelById = new Map(readers.map((reader) => [reader.id, reader.label]));

  return [...rows].sort((a, b) => {
    const aLabel = a.readerId ? labelById.get(a.readerId) : undefined;
    const bLabel = b.readerId ? labelById.get(b.readerId) : undefined;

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
}
