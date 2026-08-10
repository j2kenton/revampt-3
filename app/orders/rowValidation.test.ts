/**
 * Row-savability unit tests
 */

import type { SelectOption } from '@/lib/library/types';
import type { OrderRow } from '@/lib/redux/features/orders/types';

import { isRowSavable, toIdSet } from './rowValidation';

const readers: SelectOption[] = [{ id: 'r1', label: 'Ada Lovelace' }];
const books: SelectOption[] = [{ id: 'b1', label: 'Dune, Frank Herbert' }];

const row = (readerId: string | null, bookId: string | null): OrderRow => ({
  id: 'row-1',
  readerId,
  bookId,
});

describe('toIdSet', () => {
  it('collects the id of every option', () => {
    expect(toIdSet(readers)).toEqual(new Set(['r1']));
  });

  it('returns an empty set for an empty catalog', () => {
    expect(toIdSet([])).toEqual(new Set());
  });
});

describe('isRowSavable', () => {
  const readerIds = toIdSet(readers);
  const bookIds = toIdSet(books);

  it('accepts a row whose reader and book both exist in the catalog', () => {
    expect(isRowSavable(row('r1', 'b1'), readerIds, bookIds)).toBe(true);
  });

  it('rejects a row missing a reader', () => {
    expect(isRowSavable(row(null, 'b1'), readerIds, bookIds)).toBe(false);
  });

  it('rejects a row missing a book', () => {
    expect(isRowSavable(row('r1', null), readerIds, bookIds)).toBe(false);
  });

  it('rejects a reader id that is not in the catalog, however well-formed', () => {
    // Stands in for redux-persist restoring an id that has since dropped out
    // of the upstream list: the string is non-empty, but nothing backs it.
    expect(isRowSavable(row('retired-reader', 'b1'), readerIds, bookIds)).toBe(
      false,
    );
  });

  it('rejects a book id that is not in the catalog', () => {
    expect(isRowSavable(row('r1', 'retired-book'), readerIds, bookIds)).toBe(
      false,
    );
  });
});
