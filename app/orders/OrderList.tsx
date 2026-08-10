'use client';

import { useState } from 'react';

import {
  addRow,
  deleteRow,
  setBook,
  setReader,
} from '@/lib/redux/features/orders/actions';
import { useAppDispatch, useAppSelector } from '@/lib/redux/hooks';
import type { SelectOption } from '@/lib/library/types';

import OrderRow from './OrderRow';

interface OrderListProps {
  readers: SelectOption[];
  books: SelectOption[];
  hasLoadError: boolean;
}

const rowCount = (count: number): string =>
  `${count} ${count === 1 ? 'row' : 'rows'}`;

/**
 * The interactive half of the Create list screen.
 *
 * Client component because the rows live in Redux (persisted to localStorage,
 * so a list survives closing the tab) and because adding/removing a row has
 * focus and announcement side effects. The catalog itself arrives as props —
 * it was already fetched on the server.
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

  // A keyboard user loses their place when a row appears or disappears under
  // them, so the row that should own focus after the next render is explicit.
  const [focusRowId, setFocusRowId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const handleAdd = () => {
    const action = addRow();

    dispatch(action);
    setFocusRowId(action.payload.rowId);
    setAnnouncement(
      `Row ${rows.length + 1} added. ${rowCount(rows.length + 1)} total.`,
    );
  };

  const handleDelete = (rowId: string) => {
    const index = rows.findIndex((row) => row.id === rowId);

    if (index === -1 || rows.length === 1) {
      return;
    }

    // Focus lands on the row that takes this one's place, falling back to the
    // row above when the last one is removed.
    const neighbour = rows[index + 1] ?? rows[index - 1];

    dispatch(deleteRow(rowId));
    setFocusRowId(neighbour.id);
    setAnnouncement(
      `Row ${index + 1} deleted. ${rowCount(rows.length - 1)} remaining.`,
    );
  };

  const handleReaderChange = (rowId: string, readerId: string) => {
    dispatch(setReader(rowId, readerId));
  };

  const handleBookChange = (rowId: string, bookId: string) => {
    dispatch(setBook(rowId, bookId));
  };

  // TODO: reader-column sort toggle — sort a display copy of `rows` here,
  // leaving store order untouched.
  // TODO: Save — rows already persist locally on every change; a real Save
  // would POST them through a Server Action.

  return (
    <>
      <ul aria-label="Order rows" className="space-y-4">
        {rows.map((row, index) => (
          <OrderRow
            key={row.id}
            row={row}
            position={index + 1}
            readers={readers}
            books={books}
            isLast={index === rows.length - 1}
            canDelete={rows.length > 1}
            hasLoadError={hasLoadError}
            shouldFocus={row.id === focusRowId}
            onReaderChange={handleReaderChange}
            onBookChange={handleBookChange}
            onAdd={handleAdd}
            onDelete={handleDelete}
          />
        ))}
      </ul>

      {/* Row changes are silent for screen reader users without this. */}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
