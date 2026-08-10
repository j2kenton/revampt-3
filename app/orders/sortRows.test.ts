/**
 * Sort utility unit tests
 */

import type { SelectOption } from '@/lib/library/types';
import type { OrderRow } from '@/lib/redux/features/orders/types';

import { sortRows } from './sortRows';

const readers: SelectOption[] = [
  { id: 'r1', label: 'Ada Lovelace' },
  { id: 'r2', label: 'Alan Turing' },
  { id: 'r3', label: 'Grace Hopper' },
];

const books: SelectOption[] = [
  { id: 'b1', label: 'Dune, Frank Herbert' },
  { id: 'b2', label: 'Foundation, Isaac Asimov' },
  { id: 'b3', label: 'A Wizard of Earthsea, Ursula K. Le Guin' },
];

const row = (
  id: string,
  readerId: string | null,
  bookId: string | null = 'b1',
): OrderRow => ({ id, readerId, bookId });

describe('sortRows', () => {
  // Every row complete, so nothing is pinned.
  const rows = [row('a', 'r3'), row('b', 'r1'), row('c', 'r2')];

  it('returns the rows in store order when sorting is off', () => {
    expect(sortRows(rows, 'readerId', readers, 'none')).toEqual(rows);
  });

  it('sorts ascending by reader label, not by id', () => {
    expect(
      sortRows(rows, 'readerId', readers, 'asc').map((sorted) => sorted.id),
    ).toEqual(['b', 'c', 'a']); // Ada, Alan, Grace
  });

  it('sorts descending by reader label', () => {
    expect(
      sortRows(rows, 'readerId', readers, 'desc').map((sorted) => sorted.id),
    ).toEqual(['a', 'c', 'b']); // Grace, Alan, Ada
  });

  it('sorts ascending by book label', () => {
    const byBook = [
      row('a', 'r1', 'b2'),
      row('b', 'r1', 'b1'),
      row('c', 'r1', 'b3'),
    ];

    expect(
      sortRows(byBook, 'bookId', books, 'asc').map((sorted) => sorted.id),
    ).toEqual(['c', 'b', 'a']); // A Wizard…, Dune, Foundation
  });

  it('sorts descending by book label', () => {
    const byBook = [
      row('a', 'r1', 'b2'),
      row('b', 'r1', 'b1'),
      row('c', 'r1', 'b3'),
    ];

    expect(
      sortRows(byBook, 'bookId', books, 'desc').map((sorted) => sorted.id),
    ).toEqual(['a', 'b', 'c']); // Foundation, Dune, A Wizard…
  });

  it('does not mutate the input', () => {
    const input = [row('a', 'r3'), row('b', 'r1')];

    sortRows(input, 'readerId', readers, 'asc');

    expect(input.map((r) => r.id)).toEqual(['a', 'b']);
  });

  it('keeps non-draft rows missing the sorted value at the end, in either direction', () => {
    // The last row is complete, so pinning is not what puts 'a' last.
    const withEmpty = [row('a', null), row('b', 'r2'), row('c', 'r1')];

    expect(
      sortRows(withEmpty, 'readerId', readers, 'asc').map(
        (sorted) => sorted.id,
      ),
    ).toEqual(['c', 'b', 'a']);
    expect(
      sortRows(withEmpty, 'readerId', readers, 'desc').map(
        (sorted) => sorted.id,
      ),
    ).toEqual(['b', 'c', 'a']);
  });

  it('treats an id missing from the catalog like no value', () => {
    const withStale = [row('a', 'gone-from-catalog'), row('b', 'r1')];

    expect(
      sortRows(withStale, 'readerId', readers, 'asc').map(
        (sorted) => sorted.id,
      ),
    ).toEqual(['b', 'a']);
  });

  it('keeps insertion order for rows with the same value', () => {
    const ties = [row('a', 'r1'), row('b', 'r1'), row('c', 'r1')];

    expect(
      sortRows(ties, 'readerId', readers, 'asc').map((sorted) => sorted.id),
    ).toEqual(['a', 'b', 'c']);
  });

  describe('trailing draft pinning', () => {
    it('keeps an incomplete last row at the displayed end even when its sorted field is set', () => {
      // 'c' has Ada — first under asc — but is missing its book, so it is
      // the trailing draft and stays put.
      const withDraft = [row('a', 'r3'), row('b', 'r2'), row('c', 'r1', null)];

      expect(
        sortRows(withDraft, 'readerId', readers, 'asc').map(
          (sorted) => sorted.id,
        ),
      ).toEqual(['b', 'a', 'c']);
      expect(
        sortRows(withDraft, 'readerId', readers, 'desc').map(
          (sorted) => sorted.id,
        ),
      ).toEqual(['a', 'b', 'c']);
    });

    it('pins the draft under book sorting, in both directions', () => {
      // In each case the draft's own book would sort first if it were not
      // pinned: A Wizard… under A → Z, Foundation under Z → A.
      const ascDraft = [
        row('a', 'r1', 'b2'),
        row('b', 'r1', 'b1'),
        row('c', null, 'b3'),
      ];

      expect(
        sortRows(ascDraft, 'bookId', books, 'asc').map((sorted) => sorted.id),
      ).toEqual(['b', 'a', 'c']);

      const descDraft = [
        row('a', 'r1', 'b1'),
        row('b', 'r1', 'b3'),
        row('c', null, 'b2'),
      ];

      expect(
        sortRows(descDraft, 'bookId', books, 'desc').map((sorted) => sorted.id),
      ).toEqual(['a', 'b', 'c']);
    });

    it('sorts every row when the last one is complete, as at the row ceiling', () => {
      const full = [row('a', 'r3'), row('b', 'r1')];

      expect(
        sortRows(full, 'readerId', readers, 'asc').map((sorted) => sorted.id),
      ).toEqual(['b', 'a']);
    });
  });
});
