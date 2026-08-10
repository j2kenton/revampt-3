/**
 * Sort utility unit tests
 */

import type { SelectOption } from '@/lib/library/types';
import type { OrderRow } from '@/lib/redux/features/orders/types';

import { nextSortDirection, sortRowsByReader } from './sortRows';

const readers: SelectOption[] = [
  { id: 'r1', label: 'Ada Lovelace' },
  { id: 'r2', label: 'Alan Turing' },
  { id: 'r3', label: 'Grace Hopper' },
];

const row = (id: string, readerId: string | null): OrderRow => ({
  id,
  readerId,
  bookId: null,
});

describe('nextSortDirection', () => {
  it('cycles none → asc → desc → none', () => {
    expect(nextSortDirection('none')).toBe('asc');
    expect(nextSortDirection('asc')).toBe('desc');
    expect(nextSortDirection('desc')).toBe('none');
  });
});

describe('sortRowsByReader', () => {
  const rows = [row('a', 'r3'), row('b', 'r1'), row('c', 'r2')];

  it('returns the rows in store order when sorting is off', () => {
    expect(sortRowsByReader(rows, readers, 'none')).toEqual(rows);
  });

  it('sorts ascending by reader label, not by id', () => {
    expect(
      sortRowsByReader(rows, readers, 'asc').map((sorted) => sorted.id),
    ).toEqual(['b', 'c', 'a']); // Ada, Alan, Grace
  });

  it('sorts descending by reader label', () => {
    expect(
      sortRowsByReader(rows, readers, 'desc').map((sorted) => sorted.id),
    ).toEqual(['a', 'c', 'b']); // Grace, Alan, Ada
  });

  it('does not mutate the input', () => {
    const input = [row('a', 'r3'), row('b', 'r1')];

    sortRowsByReader(input, readers, 'asc');

    expect(input.map((r) => r.id)).toEqual(['a', 'b']);
  });

  it('keeps rows with no reader at the end, in either direction', () => {
    const withEmpty = [row('a', null), row('b', 'r2'), row('c', null)];

    expect(
      sortRowsByReader(withEmpty, readers, 'asc').map((sorted) => sorted.id),
    ).toEqual(['b', 'a', 'c']);
    expect(
      sortRowsByReader(withEmpty, readers, 'desc').map((sorted) => sorted.id),
    ).toEqual(['b', 'a', 'c']);
  });

  it('treats a reader id missing from the catalog like no reader', () => {
    const withStale = [row('a', 'gone-from-catalog'), row('b', 'r1')];

    expect(
      sortRowsByReader(withStale, readers, 'asc').map((sorted) => sorted.id),
    ).toEqual(['b', 'a']);
  });

  it('keeps insertion order for rows with the same reader', () => {
    const ties = [row('a', 'r1'), row('b', 'r1'), row('c', 'r1')];

    expect(
      sortRowsByReader(ties, readers, 'asc').map((sorted) => sorted.id),
    ).toEqual(['a', 'b', 'c']);
  });
});
