/**
 * Library mappers
 *
 * Pure functions turning validated upstream records into `SelectOption`s.
 * Kept free of fetch/React so they can be unit-tested directly.
 */

import { bookSchema, readerSchema, type Book, type Reader } from './schemas';
import type { SelectOption } from './types';

const UNKNOWN_AUTHOR = 'Unknown';

/**
 * Duplicate ids upstream would produce duplicate React keys, which breaks list
 * reconciliation — first occurrence wins.
 */
function dedupeById(options: SelectOption[]): SelectOption[] {
  const seen = new Set<string>();

  return options.filter((option) => {
    if (seen.has(option.id)) {
      return false;
    }
    seen.add(option.id);
    return true;
  });
}

/** "Ada Lovelace" — collapses the whitespace a missing name part leaves behind. */
export function formatReaderLabel(reader: Reader): string {
  return `${reader.name.first} ${reader.name.last}`.trim().replace(/\s+/g, ' ');
}

/** "Frank Herbert, Brian Herbert", or "Unknown" when the API omits authors. */
export function formatAuthors(authors: readonly string[] | undefined): string {
  const named = authors?.map((author) => author.trim()).filter(Boolean) ?? [];

  return named.length > 0 ? named.join(', ') : UNKNOWN_AUTHOR;
}

/** "Dune, Frank Herbert" */
export function formatBookLabel(book: Book): string {
  return `${book.volumeInfo.title.trim()}, ${formatAuthors(book.volumeInfo.authors)}`;
}

/**
 * Records that fail validation, or that carry no name at all, are dropped
 * rather than rendered as a blank option the user can't identify.
 */
export function toReaderOptions(items: readonly unknown[]): SelectOption[] {
  return dedupeById(
    items.flatMap((item) => {
      const parsed = readerSchema.safeParse(item);

      if (!parsed.success) {
        return [];
      }

      const label = formatReaderLabel(parsed.data);

      return label ? [{ id: parsed.data.id, label }] : [];
    }),
  );
}

/** Same contract as `toReaderOptions`: an untitled book is not a usable choice. */
export function toBookOptions(items: readonly unknown[]): SelectOption[] {
  return dedupeById(
    items.flatMap((item) => {
      const parsed = bookSchema.safeParse(item);

      if (!parsed.success || !parsed.data.volumeInfo.title.trim()) {
        return [];
      }

      return [{ id: parsed.data.id, label: formatBookLabel(parsed.data) }];
    }),
  );
}
