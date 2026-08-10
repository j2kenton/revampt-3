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
 * colour would be unreadable in one of the two modes. Row cards stay on the
 * `parchment` surface with ink text; only the page chrome (`ink`) is
 * light-on-dark. The chrome carries a faint `bg-catalog-dots` texture and a
 * serif display face — a card-catalog/circulation-desk theme, see
 * globals.css for the palette and pattern definitions.
 */
export default async function OrdersPage() {
  const { readers, books, hasLoadError, hasReadersLoadError, hasBooksLoadError } =
    await getLibraryCatalog();

  return (
    <div className="bg-catalog-dots flex min-h-dvh flex-col bg-ink">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-10 sm:px-6">
        <header className="mb-2">
          <p className="text-xs font-semibold tracking-[0.2em] text-brass uppercase">
            Circulation Desk
          </p>
          <h1 className="font-serif text-4xl font-semibold tracking-tight text-parchment">
            Books Borrowed
          </h1>
          <div className="mt-3 h-px w-16 bg-brass/60" aria-hidden="true" />
        </header>

        {hasLoadError && (
          <p
            role="alert"
            className="mb-6 rounded-sm border border-maroon/40 bg-maroon/15 p-4 text-sm text-parchment"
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
