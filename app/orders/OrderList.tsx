'use client';

import { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { SelectOption } from '@/lib/library/types';
import {
  addRow,
  deleteRow,
  resetRows,
  setBook,
  setReader,
} from '@/lib/redux/features/orders/actions';
import { INITIAL_ROW_ID } from '@/lib/redux/features/orders/reducer';
import { MAX_ORDER_ROWS } from '@/lib/redux/features/orders/types';
import {
  useAppDispatch,
  useAppSelector,
  useIsStoreReady,
} from '@/lib/redux/hooks';

import { saveOrders, type SaveOrdersResult } from './actions';
import OrderRow from './OrderRow';
import { INCOMPLETE_ROW_MESSAGE, isRowSavable, toIdSet } from './rowValidation';
import {
  nextSortDirection,
  SORT_DIRECTION_LABELS,
  sortRowsByReader,
  type ReaderSortDirection,
} from './sortRows';

interface OrderListProps {
  readers: SelectOption[];
  books: SelectOption[];
  hasLoadError: boolean;
}

/**
 * A request for a row to take focus, or for the live region to say something.
 *
 * The counter is what makes a *repeat* of an identical request work: React
 * bails out of a state update that sets the same value, so a bare row id or
 * message string would leave a second reset with no focus move and a silent
 * live region.
 */
interface Request<T> {
  value: T;
  id: number;
}

const nextRequest = <T,>(
  previous: Request<T> | null,
  value: T,
): Request<T> => ({
  value,
  id: (previous?.id ?? 0) + 1,
});

const rowCount = (count: number): string =>
  `${count} ${count === 1 ? 'row' : 'rows'}`;

const pairingCount = (count: number): string =>
  `${count} ${count === 1 ? 'pairing' : 'pairings'}`;

const CATALOG_UNAVAILABLE_MESSAGE =
  'Readers and books could not be loaded, so the list cannot be saved. Please reload the page and try again.';

const CATALOG_EMPTY_MESSAGE =
  'There are no readers or books to choose from, so the list cannot be saved yet.';

/** Spelled-out equivalents of the arrow labels, for the live region. */
const SORT_ANNOUNCEMENTS: Record<ReaderSortDirection, string> = {
  none: 'Sorting off. Rows are shown in the order they were added.',
  asc: 'Rows sorted by reader, A to Z.',
  desc: 'Rows sorted by reader, Z to A.',
};

/**
 * The interactive half of the Create list screen: the rows plus their
 * toolbar (sort / reset / save).
 *
 * Client component because the rows live in Redux (persisted to localStorage,
 * so a list survives closing the tab) and because adding/removing a row has
 * focus and announcement side effects. The catalog itself arrives as props —
 * it was already fetched on the server.
 *
 * Sorting is display-only: the store always keeps insertion order, and the
 * component renders a sorted copy, so positions, announcements, and focus
 * targets are all computed against the *displayed* order.
 *
 * Handlers are plain functions: the React Compiler is enabled in
 * `next.config.ts`, so wrapping them in `useCallback` would add noise without
 * changing what gets memoized.
 */
export default function OrderList({
  readers,
  books,
  hasLoadError,
}: OrderListProps) {
  const dispatch = useAppDispatch();
  const rows = useAppSelector((state) => state.orders.rows);

  // Rehydration lands just after mount, and until it does these rows are
  // initial state rather than the user's saved list. Writes are refused in
  // that window because REHYDRATE would hard overwrite them — see
  // `useIsStoreReady`. In practice it is a few milliseconds, so a real user
  // never reaches it; a slow read is exactly when the guard has to hold.
  const isStoreReady = useIsStoreReady();

  // A keyboard user loses their place when a row appears or disappears under
  // them, so the row that should own focus after the next render is explicit.
  const [focusRequest, setFocusRequest] = useState<Request<string> | null>(
    null,
  );
  const [announcement, setAnnouncement] = useState<Request<string> | null>(
    null,
  );

  const [sortDirection, setSortDirection] =
    useState<ReaderSortDirection>('none');
  const [isSaving, setIsSaving] = useState(false);
  const [saveResult, setSaveResult] = useState<SaveOrdersResult | null>(null);

  // Identifies the save whose result is still worth showing. Any edit bumps
  // it, so a slow save that lands after the list has changed is discarded
  // rather than confirming a list that no longer exists.
  const saveRequestRef = useRef(0);

  const displayRows = sortRowsByReader(rows, readers, sortDirection);

  const readerIds = toIdSet(readers);
  const bookIds = toIdSet(books);
  const hasUnsavableRow = rows.some(
    (row) => !isRowSavable(row, readerIds, bookIds),
  );

  // One untouched row is what a reset produces, so reset is a no-op then.
  const isPristine =
    rows.length === 1 && rows[0].readerId === null && rows[0].bookId === null;
  const canAddRow = rows.length < MAX_ORDER_ROWS;

  // A catalog that came back empty disables exactly the same selects a failed
  // one does, so it blocks saving for the same reason — only the wording and
  // the suggested remedy differ.
  const hasEmptyCatalog = readers.length === 0 || books.length === 0;
  const canSave = !hasLoadError && !hasEmptyCatalog;
  const saveBlockedMessage = hasLoadError
    ? CATALOG_UNAVAILABLE_MESSAGE
    : CATALOG_EMPTY_MESSAGE;

  const requestFocus = (rowId: string) => {
    setFocusRequest((previous) => nextRequest(previous, rowId));
  };

  const announce = (message: string) => {
    setAnnouncement((previous) => nextRequest(previous, message));
  };

  /** Any edit invalidates both an in-flight save and a displayed result. */
  const invalidateSave = () => {
    saveRequestRef.current += 1;
    setSaveResult(null);
  };

  const handleAdd = () => {
    if (!isStoreReady || !canAddRow) {
      return;
    }

    const action = addRow();

    dispatch(action);
    invalidateSave();
    requestFocus(action.payload.rowId);
    // A new row has no reader, so it displays last under any sort direction —
    // its displayed position is always the new total.
    announce(
      `Row ${rows.length + 1} added. ${rowCount(rows.length + 1)} total.`,
    );
  };

  const handleDelete = (rowId: string) => {
    const index = displayRows.findIndex((row) => row.id === rowId);

    if (!isStoreReady || index === -1 || rows.length === 1) {
      return;
    }

    // Focus lands on the row that takes this one's place, falling back to the
    // row above when the last one is removed.
    const neighbour = displayRows[index + 1] ?? displayRows[index - 1];

    dispatch(deleteRow(rowId));
    invalidateSave();
    requestFocus(neighbour.id);
    announce(
      `Row ${index + 1} deleted. ${rowCount(rows.length - 1)} remaining.`,
    );
  };

  const handleReaderChange = (rowId: string, readerId: string) => {
    if (!isStoreReady) {
      return;
    }

    dispatch(setReader(rowId, readerId));
    invalidateSave();
  };

  const handleBookChange = (rowId: string, bookId: string) => {
    if (!isStoreReady) {
      return;
    }

    dispatch(setBook(rowId, bookId));
    invalidateSave();
  };

  const handleSortToggle = () => {
    const next = nextSortDirection(sortDirection);

    setSortDirection(next);
    announce(SORT_ANNOUNCEMENTS[next]);
  };

  const handleReset = () => {
    if (!isStoreReady || isPristine) {
      return;
    }

    dispatch(resetRows());
    invalidateSave();
    requestFocus(INITIAL_ROW_ID);
    announce('List reset to one empty row.');
  };

  const handleSave = async () => {
    if (isSaving || !isStoreReady) {
      return;
    }

    // Checked before completeness: with no catalog, every row looks unsavable,
    // and telling someone to pick a reader would point them at a disabled
    // control with nothing in it.
    if (!canSave) {
      setSaveResult({ status: 'error', message: saveBlockedMessage });
      return;
    }

    // Same rule the server action enforces — checked here first so an
    // incomplete list fails fast, without a round trip.
    if (hasUnsavableRow) {
      setSaveResult({ status: 'error', message: INCOMPLETE_ROW_MESSAGE });
      return;
    }

    const requestId = (saveRequestRef.current += 1);

    setIsSaving(true);
    setSaveResult(null);

    try {
      const result = await saveOrders(rows);

      if (saveRequestRef.current !== requestId) {
        return; // The list changed while saving; this answer is about a stale list.
      }

      setSaveResult(result);
      if (result.status === 'success') {
        announce(`Saved ${pairingCount(result.savedCount)}.`);
      }
    } catch (caughtError) {
      console.error('Save failed:', caughtError);

      if (saveRequestRef.current !== requestId) {
        return;
      }

      setSaveResult({
        status: 'error',
        message: 'Could not save the list. Please try again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      {/* Unavailable actions use aria-disabled, not disabled, so they stay
          reachable and can explain themselves. Two click contracts, by design:
          an action blocked by something the user should act on (Save with no
          catalog) reports why when clicked; one whose outcome already holds
          (Reset on an empty list, Delete on the last row, Add at the ceiling)
          is a silent no-op carrying an sr-only description. */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={handleSortToggle}>
          Sort by reader: {SORT_DIRECTION_LABELS[sortDirection]}
        </Button>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            aria-disabled={isPristine}
            aria-describedby={isPristine ? 'reset-hint' : undefined}
            onClick={handleReset}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            Reset list
          </Button>
          <Button
            type="button"
            aria-disabled={isSaving || !canSave}
            aria-describedby={canSave ? undefined : 'save-hint'}
            onClick={handleSave}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            {isSaving ? 'Saving…' : 'Save list'}
          </Button>
        </div>
      </div>

      {isPristine && (
        <p id="reset-hint" className="sr-only">
          The list is already empty.
        </p>
      )}

      {!canSave && (
        <p id="save-hint" className="sr-only">
          {saveBlockedMessage}
        </p>
      )}

      {/* role="alert" announces on mount; the success line goes through the
          persistent status region below instead, which is more reliable than
          mounting a status element with its content already in place. */}
      {saveResult?.status === 'error' && (
        <p
          role="alert"
          className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {saveResult.message}
        </p>
      )}
      {saveResult?.status === 'success' && (
        <p className="mb-4 rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          Saved {pairingCount(saveResult.savedCount)}.
        </p>
      )}

      <ul
        aria-label="Order rows"
        aria-busy={!isStoreReady}
        className="space-y-4"
      >
        {displayRows.map((row, index) => (
          <OrderRow
            key={row.id}
            row={row}
            position={index + 1}
            readers={readers}
            books={books}
            isLast={index === displayRows.length - 1}
            canDelete={rows.length > 1}
            canAdd={canAddRow}
            hasLoadError={hasLoadError}
            focusRequestId={
              focusRequest?.value === row.id ? focusRequest.id : null
            }
            onReaderChange={handleReaderChange}
            onBookChange={handleBookChange}
            onAdd={handleAdd}
            onDelete={handleDelete}
          />
        ))}
      </ul>

      {/* Row changes are silent for screen reader users without this. The
          keyed span is what makes a repeated message announce again: screen
          readers react to the live region's subtree changing, and React would
          otherwise leave an identical string in place untouched. */}
      <p role="status" className="sr-only">
        {announcement && (
          <span key={announcement.id}>{announcement.value}</span>
        )}
      </p>
    </>
  );
}
