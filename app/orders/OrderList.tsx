'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, MotionConfig } from 'framer-motion';

import { Button } from '@/components/ui/button';
import { scaleIn } from '@/lib/motion';
import type { SelectOption } from '@/lib/library/types';
import {
  addRow,
  deleteRow,
  markSaved,
  resetRows,
  setBook,
  setReader,
} from '@/lib/redux/features/orders/actions';
import { INITIAL_ROW_ID } from '@/lib/redux/features/orders/reducer';
import {
  MAX_ORDER_ROWS,
  type OrderRow as OrderRowState,
} from '@/lib/redux/features/orders/types';
import {
  useAppDispatch,
  useAppSelector,
  useIsStoreReady,
} from '@/lib/redux/hooks';
import { flushPersist } from '@/lib/redux/store';

import { saveOrders, type SaveOrdersResult } from './actions';
import LabeledSelect from './LabeledSelect';
import OrderRow from './OrderRow';
import { INCOMPLETE_ROW_MESSAGE, isRowSavable, toIdSet } from './rowValidation';
import { sortRows, type SortDirection } from './sortRows';

interface OrderListProps {
  readers: SelectOption[];
  books: SelectOption[];
  hasReadersLoadError: boolean;
  hasBooksLoadError: boolean;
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

/** Which column the display sort runs on, or none at all. */
interface SortState {
  field: 'reader' | 'book' | null;
  direction: SortDirection;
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

const entryCount = (count: number): string =>
  `${count} ${count === 1 ? 'entry' : 'entries'}`;

/** Falsy covers both null and the '' a re-selected placeholder writes. */
const isEmptyRow = (row: OrderRowState): boolean =>
  !row.readerId && !row.bookId;

const CATALOG_UNAVAILABLE_MESSAGE =
  'Readers and books could not be loaded, so the list cannot be saved. Please reload the page and try again.';

const CATALOG_EMPTY_MESSAGE =
  'There are no readers or books to choose from, so the list cannot be saved yet.';

/** Shared by both sort dropdowns; the placeholder option is "Unsorted". */
const SORT_OPTIONS: SelectOption[] = [
  { id: 'asc', label: 'A → Z' },
  { id: 'desc', label: 'Z → A' },
];

/**
 * The interactive half of the Books Borrowed screen: the rows plus the sort
 * toolbar above them and the Clear all / Save bar pinned below them.
 *
 * Client component because the rows live in Redux and because adding/removing
 * a row has focus and announcement side effects. Only the *saved* list — the
 * snapshot Save list commits — is persisted to localStorage, so a saved list
 * survives closing the tab while in-progress edits do not. The catalog itself
 * arrives as props — it was already fetched on the server.
 *
 * There is no add button: the list keeps a trailing blank draft row, and an
 * effect appends a fresh one the moment the last row gains both a reader and
 * a book (see below). The draft is excluded from saves and cannot be deleted.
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
  hasReadersLoadError,
  hasBooksLoadError,
}: OrderListProps) {
  // Combined for the save-gating logic below, which only needs to know that
  // *something* failed — the per-source detail goes to each row instead, so
  // a select for the source that loaded fine never claims to be unavailable.
  const hasLoadError = hasReadersLoadError || hasBooksLoadError;

  const dispatch = useAppDispatch();
  const rows = useAppSelector((state) => state.orders.rows);

  // Row ids present at the very first render — server and client alike, since
  // this runs once via useState's lazy initializer before any dispatch, and
  // the store's initial state (one empty row, fixed id) is identical on both.
  // Rows in this set render already-visible (`initial={false}` in OrderRow);
  // everything else — a row appended after a user action, or the rows a
  // REHYDRATE swaps in — is a genuine client-side arrival and gets the
  // mount-in animation. Without this split, `motion.li`'s `initial="hidden"`
  // would server-render every row at `opacity:0`, so the form stays blank
  // until hydration finishes (or invisible outright if JS never runs).
  const [initialRowIds] = useState(() => new Set(rows.map((row) => row.id)));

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

  const [sort, setSort] = useState<SortState>({
    field: null,
    direction: 'none',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [saveResult, setSaveResult] = useState<SaveOrdersResult | null>(null);

  // Identifies the save whose result is still worth showing. Any edit bumps
  // it, so a slow save that lands after the list has changed is discarded
  // rather than confirming a list that no longer exists.
  const saveRequestRef = useRef(0);

  // True only when the edit that completed the last row came from the user in
  // this session — an append triggered by rehydrating a persisted list stays
  // silent, because nothing just happened from the user's point of view.
  const pendingAppendAnnouncementRef = useRef(false);

  // The id of the complete last row a draft has already been appended for.
  // Guards the invariant effect against firing twice for the same row before
  // the store update lands — StrictMode double-invokes mount effects, and an
  // unguarded rehydration append would produce two drafts in development.
  const appendedForRowIdRef = useRef<string | null>(null);

  const displayRows =
    sort.field === null
      ? rows
      : sortRows(
          rows,
          sort.field === 'reader' ? 'readerId' : 'bookId',
          sort.field === 'reader' ? readers : books,
          sort.direction,
        );

  const lastRow = rows[rows.length - 1];
  /** The trailing fully-empty draft — undeletable and excluded from saves. */
  const trailingDraftId = isEmptyRow(lastRow) ? lastRow.id : null;

  // A partially completed trailing row is *not* a draft: the user has started
  // it, so it counts toward save validation like any other row.
  const savableRows = trailingDraftId !== null ? rows.slice(0, -1) : rows;

  const readerIds = toIdSet(readers);
  const bookIds = toIdSet(books);
  const hasUnsavableRow = savableRows.some(
    (row) => !isRowSavable(row, readerIds, bookIds),
  );

  // One untouched row is what a reset produces, so reset is a no-op then.
  const isPristine =
    rows.length === 1 && rows[0].readerId === null && rows[0].bookId === null;

  // A catalog that came back empty disables exactly the same selects a failed
  // one does, so it blocks saving for the same reason — only the wording and
  // the suggested remedy differ.
  const hasEmptyCatalog = readers.length === 0 || books.length === 0;
  const canSave = !hasLoadError && !hasEmptyCatalog;
  const saveBlockedMessage = hasLoadError
    ? CATALOG_UNAVAILABLE_MESSAGE
    : CATALOG_EMPTY_MESSAGE;

  // An empty save has no ids to check against the catalog, so a broken or
  // empty catalog is not a reason to block it — only a non-empty list needs
  // `canSave` at all.
  const saveBlockedByCatalog = savableRows.length > 0 && !canSave;

  const requestFocus = (rowId: string) => {
    setFocusRequest((previous) => nextRequest(previous, rowId));
  };

  const announce = useCallback((message: string) => {
    setAnnouncement((previous) => nextRequest(previous, message));
  }, []);

  /** Any edit invalidates both an in-flight save and a displayed result. */
  const invalidateSave = () => {
    saveRequestRef.current += 1;
    setSaveResult(null);
  };

  // The trailing-draft invariant: whenever the last row in store order is
  // complete and the ceiling has not been reached, append a fresh blank row.
  // An effect rather than handler logic so a rehydrated list that ends with a
  // complete row gains its draft too. Focus is never moved — the user is
  // still in the row they just completed.
  useEffect(() => {
    if (!isStoreReady) {
      return;
    }

    const last = rows[rows.length - 1];
    const lastIsComplete = Boolean(last?.readerId && last?.bookId);

    if (!lastIsComplete || rows.length >= MAX_ORDER_ROWS) {
      appendedForRowIdRef.current = null;
      pendingAppendAnnouncementRef.current = false;
      return;
    }

    if (appendedForRowIdRef.current === last.id) {
      return; // The draft for this row is already on its way into the store.
    }

    appendedForRowIdRef.current = last.id;
    dispatch(addRow());
    if (pendingAppendAnnouncementRef.current) {
      pendingAppendAnnouncementRef.current = false;
      announce('New blank row added below.');
    }
  }, [rows, isStoreReady, dispatch, announce]);

  const handleDelete = (rowId: string) => {
    const index = displayRows.findIndex((row) => row.id === rowId);

    if (
      !isStoreReady ||
      index === -1 ||
      rows.length === 1 ||
      rowId === trailingDraftId
    ) {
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

    // This edit is the one completing the last row, so the append the
    // invariant effect is about to make deserves an announcement.
    if (
      rowId === lastRow.id &&
      readerId !== '' &&
      Boolean(lastRow.bookId) &&
      rows.length < MAX_ORDER_ROWS
    ) {
      pendingAppendAnnouncementRef.current = true;
    }

    dispatch(setReader(rowId, readerId));
    invalidateSave();
  };

  const handleBookChange = (rowId: string, bookId: string) => {
    if (!isStoreReady) {
      return;
    }

    if (
      rowId === lastRow.id &&
      bookId !== '' &&
      Boolean(lastRow.readerId) &&
      rows.length < MAX_ORDER_ROWS
    ) {
      pendingAppendAnnouncementRef.current = true;
    }

    dispatch(setBook(rowId, bookId));
    invalidateSave();
  };

  const handleSortChange = (field: 'reader' | 'book', value: string) => {
    // The dropdowns are mutually exclusive: picking a direction on one resets
    // the other to Unsorted, and Unsorted on either turns sorting off.
    if (value !== 'asc' && value !== 'desc') {
      setSort({ field: null, direction: 'none' });
      announce('Sorting off. Rows are shown in the order they were added.');
      return;
    }

    setSort({ field, direction: value });
    announce(
      `Rows sorted by ${field === 'reader' ? 'reader name' : 'book title'}, ${
        value === 'asc' ? 'A to Z' : 'Z to A'
      }.`,
    );
  };

  const handleReset = () => {
    if (!isStoreReady || isPristine) {
      return;
    }

    dispatch(resetRows());
    invalidateSave();
    requestFocus(INITIAL_ROW_ID);
    announce('List cleared to one empty row.');
  };

  const handleSave = async () => {
    if (isSaving || !isStoreReady) {
      return;
    }

    // Checked before completeness: with no catalog, every row looks unsavable,
    // and telling someone to pick a reader would point them at a disabled
    // control with nothing in it. Skipped when there is nothing to save —
    // an empty list has no ids for the catalog to verify.
    if (saveBlockedByCatalog) {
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
      // The draft is excluded, so the reported count is real entries only.
      const result = await saveOrders(savableRows);

      if (saveRequestRef.current !== requestId) {
        return; // The list changed while saving; this answer is about a stale list.
      }

      if (result.status !== 'success') {
        setSaveResult(result);
        return;
      }

      // The Save click is the only path that writes the persisted snapshot.
      // Flush before showing or announcing the confirmation, so "Saved"
      // means the list survives a reload that happens immediately after.
      dispatch(markSaved(savableRows));
      await flushPersist().catch(() => {});

      // The list may have changed while the flush was in flight; confirming
      // it now would describe a list that no longer exists.
      if (saveRequestRef.current !== requestId) {
        return;
      }

      setSaveResult(result);
      announce(`Saved ${entryCount(result.savedCount)}.`);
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
    <MotionConfig reducedMotion="user">
      {/* Unavailable actions use aria-disabled, not disabled, so they stay
          reachable and can explain themselves. Two click contracts, by design:
          an action blocked by something the user should act on (Save with no
          catalog) reports why when clicked; one whose outcome already holds
          (Clear all on an empty list, Delete on the draft) is a silent no-op
          carrying an sr-only description. */}
      {isPristine && (
        <p id="reset-hint" className="sr-only">
          The list is already empty.
        </p>
      )}

      {saveBlockedByCatalog && (
        <p id="save-hint" className="sr-only">
          {saveBlockedMessage}
        </p>
      )}

      {/* Padding, not margin, on this wrapper: margin here sat between flex
          siblings and was collapsing with the page header's own margin
          instead of adding to it. Padding always holds its space. `pt-7` is
          half the page title → block gap (`pt-7` plus the title's own
          `mb-2` ≈ half of the old `pt-16` + `mb-2`); `pb-16` keeps the
          bottom gap unchanged. Note the bottom gap only becomes visible once
          the list is tall enough to overflow — on a short list the
          Save/Clear bar's own `mt-auto` (see below) absorbs the leftover
          space first. */}
      <div className="pt-7 pb-16">
        {/* One bordered block, no gaps and no interior lines: the header and
            every row butt up directly against each other as one continuous
            parchment surface, bordered only on the outside. (An earlier pass
            put a repeating ruled-line texture across this whole block, but
            its fixed period had no relation to each row's actual height, so
            the lines cut across row content instead of reading as paper
            texture — dropped rather than trying to keep it in sync with
            variable row heights.) */}
        <div className="flex flex-col border border-ink/15 bg-parchment shadow-sm">
          {/* Column headers with their sort dropdowns, hidden below `sm`
              where rows stack and there are no columns to head. A sibling of
              the list, not an <li>, so it never counts as an "Order rows"
              entry. The grid template must stay identical to the row grid in
              OrderRow.tsx or the columns drift. */}
          <div className="hidden gap-4 border-b border-brass/30 p-4 pt-8 sm:grid sm:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <span aria-hidden="true" />
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-xs font-semibold tracking-widest text-ink/70 uppercase">
                Reader name
              </span>
              <LabeledSelect
                id="sort-by-reader"
                label="Sort by reader name"
                placeholder="–"
                value={
                  sort.field === 'reader' && sort.direction !== 'none'
                    ? sort.direction
                    : ''
                }
                options={SORT_OPTIONS}
                disabled={false}
                labelClassName="sr-only"
                compact
                onChange={(value) => handleSortChange('reader', value)}
              />
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-xs font-semibold tracking-widest text-ink/70 uppercase">
                Book (Title, Authors)
              </span>
              <LabeledSelect
                id="sort-by-book"
                label="Sort by book title"
                placeholder="–"
                value={
                  sort.field === 'book' && sort.direction !== 'none'
                    ? sort.direction
                    : ''
                }
                options={SORT_OPTIONS}
                disabled={false}
                labelClassName="sr-only"
                compact
                onChange={(value) => handleSortChange('book', value)}
              />
            </div>
            <div aria-hidden="true" className="w-10" />
          </div>

          <ul
            aria-label="Order rows"
            aria-busy={!isStoreReady}
            className="flex flex-col"
          >
            {displayRows.map((row, index) => (
              <OrderRow
                key={row.id}
                row={row}
                position={index + 1}
                readers={readers}
                books={books}
                canDelete={rows.length > 1 && row.id !== trailingDraftId}
                isDraft={row.id === trailingDraftId}
                isLast={index === displayRows.length - 1}
                animateEntrance={!initialRowIds.has(row.id)}
                hasReadersLoadError={hasReadersLoadError}
                hasBooksLoadError={hasBooksLoadError}
                focusRequestId={
                  focusRequest?.value === row.id ? focusRequest.id : null
                }
                onReaderChange={handleReaderChange}
                onBookChange={handleBookChange}
                onDelete={handleDelete}
              />
            ))}
          </ul>
        </div>
      </div>

      {/* Pinned to the viewport bottom: `mt-auto` pushes it down when the
          list is short (the page shell is a min-h-dvh flex column), and
          `sticky bottom-0` keeps it in view while a long list scrolls
          underneath. */}
      <div className="sticky bottom-0 mt-auto border-t border-brass/30 bg-ink py-4">
        {/* role="alert" announces on mount; the success line goes through the
            persistent status region below instead, which is more reliable
            than mounting a status element with its content already in place.
            Both re-mount fresh each time they appear (conditional render, no
            key reuse), so the scaleIn "stamp impression" replays on every
            new result — a plain visual/opacity effect that doesn't delay
            when the element lands in or leaves the DOM. */}
        {saveResult?.status === 'error' && (
          <motion.p
            role="alert"
            variants={scaleIn}
            initial="hidden"
            animate="show"
            className="mb-3 rounded-sm border border-maroon/70 bg-maroon/40 p-3 text-sm text-parchment"
          >
            {saveResult.message}
          </motion.p>
        )}
        {saveResult?.status === 'success' && (
          <motion.p
            variants={scaleIn}
            initial="hidden"
            animate="show"
            className="mb-3 rounded-sm border border-brass/60 bg-forest-light/40 p-3 text-sm text-parchment"
          >
            Saved {entryCount(saveResult.savedCount)}.
          </motion.p>
        )}

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="quiet"
            aria-disabled={isPristine}
            aria-describedby={isPristine ? 'reset-hint' : undefined}
            onClick={handleReset}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            Clear all
          </Button>
          <Button
            type="button"
            variant="stamp"
            aria-disabled={isSaving || saveBlockedByCatalog}
            aria-describedby={saveBlockedByCatalog ? 'save-hint' : undefined}
            onClick={handleSave}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:active:scale-100 aria-disabled:active:rotate-0"
          >
            {isSaving ? 'Saving…' : 'Save list'}
          </Button>
        </div>
      </div>

      {/* Row changes are silent for screen reader users without this. The
          keyed span is what makes a repeated message announce again: screen
          readers react to the live region's subtree changing, and React would
          otherwise leave an identical string in place untouched. */}
      <p role="status" className="sr-only">
        {announcement && (
          <span key={announcement.id}>{announcement.value}</span>
        )}
      </p>
    </MotionConfig>
  );
}
