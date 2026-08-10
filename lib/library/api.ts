/**
 * Library data access — server only
 *
 * Called from the Orders Server Component so the two upstream requests happen
 * on the server and are cached across visitors, instead of firing from every
 * browser on every mount. Do not import this from a Client Component.
 */

import { toBookOptions, toReaderOptions } from './mappers';
import { libraryListEnvelopeSchema } from './schemas';
import type { LibraryCatalog, SelectOption } from './types';

const READERS_URL =
  'https://api.freeapi.app/api/v1/public/randomusers?page=1&limit=50';
const BOOKS_URL = 'https://api.freeapi.app/api/v1/public/books?page=1&limit=50';

/** A free public API with no SLA — fail fast rather than hang the render. */
const REQUEST_TIMEOUT_MS = 8_000;

/** Reference data: an hour of staleness is invisible to the user. */
const REVALIDATE_SECONDS = 3_600;

type OptionMapper = (items: readonly unknown[]) => SelectOption[];

async function fetchOptions(
  url: string,
  toOptions: OptionMapper,
): Promise<SelectOption[]> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    next: { revalidate: REVALIDATE_SECONDS },
  });

  if (!response.ok) {
    throw new Error(`Library request failed with status ${response.status}`);
  }

  const payload: unknown = await response.json();
  const envelope = libraryListEnvelopeSchema.safeParse(payload);

  if (!envelope.success) {
    throw new Error('Library response did not match the expected shape');
  }

  return toOptions(envelope.data.data.data);
}

export async function getReaders(): Promise<SelectOption[]> {
  return fetchOptions(READERS_URL, toReaderOptions);
}

export async function getBooks(): Promise<SelectOption[]> {
  return fetchOptions(BOOKS_URL, toBookOptions);
}

/**
 * Both dropdown sources, fetched in parallel.
 *
 * `allSettled` keeps one endpoint's outage from blanking the other, and the
 * rejection is logged server-side rather than returned — the UI only needs to
 * know that *something* failed, not what.
 */
export async function getLibraryCatalog(): Promise<LibraryCatalog> {
  const [readersResult, booksResult] = await Promise.allSettled([
    getReaders(),
    getBooks(),
  ]);

  const hasReadersLoadError = readersResult.status === 'rejected';
  const hasBooksLoadError = booksResult.status === 'rejected';

  return {
    readers: unwrapOptions(readersResult, 'readers'),
    books: unwrapOptions(booksResult, 'books'),
    hasReadersLoadError,
    hasBooksLoadError,
    hasLoadError: hasReadersLoadError || hasBooksLoadError,
  };
}

function unwrapOptions(
  result: PromiseSettledResult<SelectOption[]>,
  source: string,
): SelectOption[] {
  if (result.status === 'fulfilled') {
    return result.value;
  }

  console.error(`[library] Failed to load ${source}:`, result.reason);
  return [];
}
