/**
 * saveOrders server action tests
 *
 * The action re-validates client-controlled input, so the interesting cases
 * are the ones the UI already claims to prevent.
 */

import { getLibraryCatalog } from '@/lib/library/api';
import {
  MAX_ORDER_ROWS,
  type OrderRow,
} from '@/lib/redux/features/orders/types';

import { saveOrders } from './actions';

jest.mock('@/lib/library/api', () => ({
  getLibraryCatalog: jest.fn(),
}));

const getLibraryCatalogMock = getLibraryCatalog as jest.MockedFunction<
  typeof getLibraryCatalog
>;

const completeRow = (n: number): OrderRow => ({
  id: `row-${n}`,
  readerId: `r${n}`,
  bookId: `b${n}`,
});

/** A catalog that contains every id `completeRow` can produce. */
const catalogFor = (rows: readonly OrderRow[]) => ({
  readers: rows.map((row) => ({ id: row.readerId ?? '', label: 'Reader' })),
  books: rows.map((row) => ({ id: row.bookId ?? '', label: 'Book' })),
  hasReadersLoadError: false,
  hasBooksLoadError: false,
  hasLoadError: false,
});

let consoleInfoSpy: jest.SpyInstance;

beforeEach(() => {
  // The action logs its audit line; keep the test output readable.
  consoleInfoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});
  getLibraryCatalogMock.mockResolvedValue(
    catalogFor([completeRow(1), completeRow(2)]),
  );
});

afterEach(() => {
  consoleInfoSpy.mockRestore();
  getLibraryCatalogMock.mockReset();
});

describe('saveOrders', () => {
  it('accepts a list of complete rows and reports the count', async () => {
    await expect(saveOrders([completeRow(1), completeRow(2)])).resolves.toEqual(
      { status: 'success', savedCount: 2 },
    );
  });

  it('rejects a list containing a row without a reader', async () => {
    const result = await saveOrders([
      completeRow(1),
      { id: 'row-2', readerId: null, bookId: 'b2' },
    ]);

    expect(result).toMatchObject({
      status: 'error',
      message: expect.stringMatching(/both a reader and a book/i),
    });
  });

  it('rejects a list containing a row without a book', async () => {
    const result = await saveOrders([
      { id: 'row-1', readerId: 'r1', bookId: null },
    ]);

    expect(result.status).toBe('error');
  });

  it('accepts an empty list and reports zero saved', async () => {
    await expect(saveOrders([])).resolves.toEqual({
      status: 'success',
      savedCount: 0,
    });
  });

  it('names the row ceiling when the payload is oversized', async () => {
    const oversized = Array.from({ length: MAX_ORDER_ROWS + 1 }, (_, index) =>
      completeRow(index),
    );

    // The generic "add a reader and a book" wording would leave the user with
    // no way to work out that rows must be *removed*.
    await expect(saveOrders(oversized)).resolves.toMatchObject({
      status: 'error',
      message: expect.stringMatching(/at most 100 rows/i),
    });
  });

  describe('catalog verification', () => {
    it('rejects ids that are not in the catalog, however well-formed', async () => {
      const result = await saveOrders([
        { id: 'row-1', readerId: 'ghost-reader', bookId: 'b1' },
      ]);

      expect(result).toMatchObject({
        status: 'error',
        message: expect.stringMatching(/no longer available/i),
      });
    });

    it('rejects a book id that is not in the catalog', async () => {
      const result = await saveOrders([
        { id: 'row-1', readerId: 'r1', bookId: 'ghost-book' },
      ]);

      expect(result.status).toBe('error');
    });

    it('refuses to save rather than accept unverified ids when the catalog is down', async () => {
      getLibraryCatalogMock.mockResolvedValue({
        readers: [],
        books: [],
        hasReadersLoadError: true,
        hasBooksLoadError: true,
        hasLoadError: true,
      });

      await expect(saveOrders([completeRow(1)])).resolves.toMatchObject({
        status: 'error',
        message: expect.stringMatching(/could not check the list/i),
      });
    });
  });

  it('logs only the row count, never the rows themselves', async () => {
    await saveOrders([completeRow(1)]);

    const logged = consoleInfoSpy.mock.calls.flat().join(' ');
    expect(logged).toContain('1 row');
    expect(logged).not.toContain('r1');
  });
});
