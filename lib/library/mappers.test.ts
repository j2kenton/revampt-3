/**
 * Library mapper unit tests
 *
 * These run against raw `unknown` input on purpose — the upstream API is
 * public and unversioned, so malformed records are an expected input, not a
 * hypothetical one.
 */

import {
  formatAuthors,
  formatBookLabel,
  formatReaderLabel,
  toBookOptions,
  toReaderOptions,
} from './mappers';

const reader = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  name: { first: 'Ada', last: 'Lovelace' },
  ...overrides,
});

const book = (overrides: Record<string, unknown> = {}) => ({
  id: 'b1',
  volumeInfo: { title: 'Dune', authors: ['Frank Herbert'] },
  ...overrides,
});

describe('formatReaderLabel', () => {
  it('joins the first and last name', () => {
    expect(
      formatReaderLabel({ id: '1', name: { first: 'Ada', last: 'Lovelace' } }),
    ).toBe('Ada Lovelace');
  });

  it('collapses the gap left by a missing name part', () => {
    expect(formatReaderLabel({ id: '1', name: { first: '', last: 'Turing' } })).toBe(
      'Turing',
    );
  });
});

describe('formatAuthors', () => {
  it('joins multiple authors', () => {
    expect(formatAuthors(['Frank Herbert', 'Brian Herbert'])).toBe(
      'Frank Herbert, Brian Herbert',
    );
  });

  it('falls back to Unknown when authors are missing', () => {
    expect(formatAuthors(undefined)).toBe('Unknown');
  });

  it('falls back to Unknown for an empty or blank author list', () => {
    expect(formatAuthors([])).toBe('Unknown');
    expect(formatAuthors(['  '])).toBe('Unknown');
  });
});

describe('formatBookLabel', () => {
  it('renders "Title, Author"', () => {
    expect(
      formatBookLabel({
        id: 'b1',
        volumeInfo: { title: 'Dune', authors: ['Frank Herbert'] },
      }),
    ).toBe('Dune, Frank Herbert');
  });
});

describe('toReaderOptions', () => {
  it('maps valid records and stringifies numeric ids', () => {
    expect(toReaderOptions([reader()])).toEqual([
      { id: '1', label: 'Ada Lovelace' },
    ]);
  });

  it('returns an empty list for an empty input', () => {
    expect(toReaderOptions([])).toEqual([]);
  });

  it('skips malformed records instead of failing the whole list', () => {
    const options = toReaderOptions([
      reader({ id: 1 }),
      { id: 2, name: 'Alan Turing' },
      null,
      undefined,
      'not an object',
      reader({ id: 3, name: { first: 'Grace', last: 'Hopper' } }),
    ]);

    expect(options).toEqual([
      { id: '1', label: 'Ada Lovelace' },
      { id: '3', label: 'Grace Hopper' },
    ]);
  });

  it('skips records with no usable name', () => {
    expect(toReaderOptions([reader({ name: { first: ' ', last: '' } })])).toEqual(
      [],
    );
  });

  it('drops duplicate ids so React keys stay unique', () => {
    const options = toReaderOptions([
      reader({ id: 7 }),
      reader({ id: 7, name: { first: 'Alan', last: 'Turing' } }),
    ]);

    expect(options).toEqual([{ id: '7', label: 'Ada Lovelace' }]);
  });
});

describe('toBookOptions', () => {
  it('maps valid records', () => {
    expect(toBookOptions([book()])).toEqual([
      { id: 'b1', label: 'Dune, Frank Herbert' },
    ]);
  });

  it('labels a book with no authors as Unknown', () => {
    expect(
      toBookOptions([book({ volumeInfo: { title: 'Beowulf' } })]),
    ).toEqual([{ id: 'b1', label: 'Beowulf, Unknown' }]);
  });

  it('labels a book with an empty author array as Unknown', () => {
    expect(
      toBookOptions([book({ volumeInfo: { title: 'Beowulf', authors: [] } })]),
    ).toEqual([{ id: 'b1', label: 'Beowulf, Unknown' }]);
  });

  it('skips books with no title', () => {
    expect(
      toBookOptions([book({ volumeInfo: { title: '   ', authors: ['A'] } })]),
    ).toEqual([]);
  });

  it('skips malformed records', () => {
    expect(toBookOptions([{ id: 'b1' }, book({ id: 'b2' })])).toEqual([
      { id: 'b2', label: 'Dune, Frank Herbert' },
    ]);
  });
});
