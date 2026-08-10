import type { Metadata } from 'next';

import { getLibraryCatalog } from '@/lib/library/api';

import OrderList from './OrderList';

export const metadata: Metadata = {
  title: 'Create list',
  description: 'Pair each reader with a book to build a reading list.',
};

/**
 * Create list screen — pairs readers with books, one order per row.
 *
 * Server Component: both option lists are fetched and cached here, so the
 * browser makes no upstream calls and the rows render against data that is
 * already in the payload. Only the list below ships as client JavaScript.
 */
export default async function OrdersPage() {
  const { readers, books, hasLoadError } = await getLibraryCatalog();

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <header className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Create list
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Pair a reader with a book, and add a row for each pairing. Your list
          is saved in this browser.
        </p>
      </header>

      {hasLoadError && (
        <p
          role="alert"
          className="mb-6 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          Could not load readers or books. Any rows you have already built are
          safe — please reload the page to try again.
        </p>
      )}

      <OrderList readers={readers} books={books} hasLoadError={hasLoadError} />
    </main>
  );
}
