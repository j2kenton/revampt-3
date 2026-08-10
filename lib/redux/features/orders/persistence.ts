import { createTransform } from 'redux-persist';

import { MAX_ORDER_ROWS, type OrderRow } from './types';

/** The only orders data that ever reaches storage: the saved snapshot. */
export interface PersistedOrdersSlice {
  savedRows: OrderRow[] | null;
}

/**
 * Validates a stored snapshot before it is allowed anywhere near the store.
 *
 * Storage is untrusted: it may hold the legacy auto-saved shape from before
 * the Save button became the commit point, a hand-edited value, or a
 * truncated write. Any violation rejects the whole snapshot — a partially
 * believable list is worse than a clean start.
 */
export function sanitizeSavedRows(value: unknown): OrderRow[] | null {
  if (!Array.isArray(value) || value.length > MAX_ORDER_ROWS) {
    return null;
  }

  const rows: OrderRow[] = [];
  const seenIds = new Set<string>();

  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) {
      return null;
    }

    const { id, readerId, bookId } = entry as Record<string, unknown>;

    // Only complete rows are ever saved, so a null or empty selection here
    // means the snapshot is not something Save produced.
    if (
      typeof id !== 'string' ||
      typeof readerId !== 'string' ||
      typeof bookId !== 'string' ||
      readerId === '' ||
      bookId === '' ||
      seenIds.has(id)
    ) {
      return null;
    }

    seenIds.add(id);
    rows.push({ id, readerId, bookId });
  }

  return rows;
}

/**
 * Persistence boundary for the orders slice.
 *
 * Inbound (state → storage) drops the in-progress `rows`, so editing never
 * writes anything a reload could restore — only the Save-committed
 * `savedRows` snapshot is serialized. Outbound (storage → REHYDRATE payload)
 * sanitizes whatever is found — a legacy `{ rows: […] }` entry has no
 * `savedRows` and maps to null — and the reducer's REHYDRATE case decides
 * whether to seed the screen from it.
 */
export const ordersPersistTransform = createTransform<
  PersistedOrdersSlice,
  PersistedOrdersSlice
>(
  (slice) => ({ savedRows: slice.savedRows }),
  (stored) => ({
    savedRows: sanitizeSavedRows(
      (stored as { savedRows?: unknown } | null | undefined)?.savedRows,
    ),
  }),
  { whitelist: ['orders'] },
);
