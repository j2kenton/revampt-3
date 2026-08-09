'use client';

import { useAppSelector } from '@/lib/redux/hooks';
import { useBooks, useReaders } from '@/lib/swr/useLibrary';

import OrderRow from './OrderRow';

/**
 * Create list screen — pairs readers with books, one order per row.
 *
 * Fetches both option lists once here and passes them down so N rows
 * don't fire N requests. Rows live in Redux (persisted to localStorage),
 * so the list survives closing the tab.
 */
export default function OrdersPage() {
  const rows = useAppSelector((state) => state.orders.rows);
  const readers = useReaders();
  const books = useBooks();

  const error = readers.error ?? books.error;
  const isLoading = readers.isLoading || books.isLoading;

  // TODO: reader-column sort toggle — sort a display copy of `rows` here
  // (keeping store order untouched); skipped for time.
  // TODO: Reset button — dispatch resetRows() (already in the slice); skipped for time.
  // TODO: Save button — state already persists on every change; a real Save
  // would POST rows to something like /api/orders; skipped for time.

  return (
    <main>
      <h1>Create list</h1>
      {error && (
        <p role="alert">
          Could not load readers or books. Please try reloading the page.
        </p>
      )}
      <ul>
        {rows.map((row, index) => (
          <OrderRow
            key={row.id}
            row={row}
            readers={readers.options}
            books={books.options}
            isLast={index === rows.length - 1}
            canDelete={rows.length > 1}
            isLoading={isLoading}
          />
        ))}
      </ul>
    </main>
  );
}
