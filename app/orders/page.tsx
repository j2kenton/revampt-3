import type { Metadata } from 'next';

import { getLibraryCatalog } from '@/lib/library/api';

import OrderList from './OrderList';

export const metadata: Metadata = {
  title: 'Books Borrowed',
  description: 'Pair each reader with a book to build a reading list.',
};

/**
 * Books Borrowed screen — pairs readers with books, one order per row.
 *
 * Server Component: both option lists are fetched and cached here, so the
 * browser makes no upstream calls and the rows render against data that is
 * already in the payload. Only the list below ships as client JavaScript.
 *
 * The dark surface is fixed rather than derived from `prefers-color-scheme`:
 * `globals.css` flips `--background` per OS setting, so any single heading
 * colour would be unreadable in one of the two modes. Row cards stay white
 * with dark text; only the page chrome is light-on-dark.
 */
export default async function OrdersPage() {
  const { readers, books, hasLoadError, hasReadersLoadError, hasBooksLoadError } =
    await getLibraryCatalog();

  return (
    <div className="flex min-h-dvh flex-col bg-slate-950">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-10 sm:px-6">
        <header className="mb-2">
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Books Borrowed
          </h1>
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

        <OrderList
          readers={readers}
          books={books}
          hasReadersLoadError={hasReadersLoadError}
          hasBooksLoadError={hasBooksLoadError}
        />
      </main>
    </div>
  );
}
