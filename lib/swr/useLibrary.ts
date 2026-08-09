/**
 * Library data hooks for the Orders screen
 *
 * Both hooks map the raw FreeAPI responses down to { id, label }[] so the
 * consuming components never touch the API shape — if the live field paths
 * ever differ, this file is the only place to correct.
 */

import useSWR from 'swr';

import { fetcher } from './fetcher';
import type {
  FreeApiBook,
  FreeApiListResponse,
  FreeApiReader,
  SelectOption,
} from './types';

const READERS_URL =
  'https://api.freeapi.app/api/v1/public/randomusers?page=1&limit=50';
const BOOKS_URL = 'https://api.freeapi.app/api/v1/public/books?page=1&limit=50';

export interface LibraryOptions {
  options: SelectOption[];
  isLoading: boolean;
  error: Error | undefined;
}

/**
 * Fetch the 50 readers, labelled "First Last"
 */
export function useReaders(): LibraryOptions {
  const { data, error, isLoading } = useSWR<
    FreeApiListResponse<FreeApiReader>,
    Error
  >(READERS_URL, fetcher, { revalidateOnFocus: false });

  const options: SelectOption[] =
    data?.data.data.map((reader) => ({
      id: String(reader.id),
      label: `${reader.name.first} ${reader.name.last}`,
    })) ?? [];

  return { options, isLoading, error };
}

/**
 * Fetch the 50 books, labelled "Title, Author" (authors joined by ", ";
 * missing authors fall back to "Unknown")
 */
export function useBooks(): LibraryOptions {
  const { data, error, isLoading } = useSWR<
    FreeApiListResponse<FreeApiBook>,
    Error
  >(BOOKS_URL, fetcher, { revalidateOnFocus: false });

  const options: SelectOption[] =
    data?.data.data.map((book) => ({
      id: String(book.id),
      label: `${book.volumeInfo.title}, ${
        book.volumeInfo.authors?.join(', ') ?? 'Unknown'
      }`,
    })) ?? [];

  return { options, isLoading, error };
}
