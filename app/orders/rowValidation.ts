/**
 * Row-savability rules shared between the client precheck and the server
 * action.
 *
 * Deliberately dependency-free (no Zod): `OrderList.tsx` imports from here, so
 * anything pulled in at module scope ships to every visitor's browser. The
 * Zod schemas that validate shape and count live in `./schema` instead, which
 * only the server action imports.
 */

import type { SelectOption } from '@/lib/library/types';
import type { OrderRow } from '@/lib/redux/features/orders/types';

/** Shown by both the client pre-check and the server action, so they agree. */
export const INCOMPLETE_ROW_MESSAGE =
  'Every row needs both a reader and a book before the list can be saved.';

export const toIdSet = (
  options: readonly SelectOption[],
): ReadonlySet<string> => new Set(options.map((option) => option.id));

/**
 * A row is savable only when both selections still exist in the catalog.
 *
 * redux-persist can restore an id that has since dropped out of the upstream
 * list. The controlled `<select>` finds no matching option and falls back to
 * its placeholder, so the row *looks* unselected — saving it on the strength
 * of a non-empty string would silently accept what the user can't see.
 */
export function isRowSavable(
  row: OrderRow,
  readerIds: ReadonlySet<string>,
  bookIds: ReadonlySet<string>,
): boolean {
  return (
    row.readerId !== null &&
    row.bookId !== null &&
    readerIds.has(row.readerId) &&
    bookIds.has(row.bookId)
  );
}
