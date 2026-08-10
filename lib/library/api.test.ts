/**
 * Library data access tests
 *
 * Covers the failure paths the Orders screen depends on: a bad status, a
 * payload that doesn't match the documented shape, and one endpoint being
 * down while the other is healthy.
 */

import { getLibraryCatalog } from './api';

const readersPayload = {
  data: {
    data: [{ id: 1, name: { first: 'Ada', last: 'Lovelace' } }],
  },
};

const booksPayload = {
  data: {
    data: [
      { id: 'b1', volumeInfo: { title: 'Dune', authors: ['Frank Herbert'] } },
    ],
  },
};

const okResponse = (payload: unknown) => ({
  ok: true,
  status: 200,
  json: async () => payload,
});

const fetchMock = jest.fn();
let consoleErrorSpy: jest.SpyInstance;

beforeAll(() => {
  global.fetch = fetchMock as unknown as typeof fetch;
});

beforeEach(() => {
  fetchMock.mockReset();
  // The catalog logs rejections server-side; keep the test output readable.
  consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleErrorSpy.mockRestore();
});

/** Both endpoints are requested in parallel, so route by URL, not call order. */
function respondWith(
  handler: (url: string) => {
    ok: boolean;
    status: number;
    json: () => Promise<unknown>;
  },
) {
  fetchMock.mockImplementation((url: string) => Promise.resolve(handler(url)));
}

describe('getLibraryCatalog', () => {
  it('returns mapped readers and books when both requests succeed', async () => {
    respondWith((url) =>
      okResponse(url.includes('randomusers') ? readersPayload : booksPayload),
    );

    const catalog = await getLibraryCatalog();

    expect(catalog).toEqual({
      readers: [{ id: '1', label: 'Ada Lovelace' }],
      books: [{ id: 'b1', label: 'Dune, Frank Herbert' }],
      hasReadersLoadError: false,
      hasBooksLoadError: false,
      hasLoadError: false,
    });
  });

  it('flags only the failed source when one endpoint is down', async () => {
    respondWith((url) =>
      url.includes('randomusers')
        ? { ok: false, status: 503, json: async () => ({}) }
        : okResponse(booksPayload),
    );

    const catalog = await getLibraryCatalog();

    expect(catalog.readers).toEqual([]);
    expect(catalog.books).toEqual([{ id: 'b1', label: 'Dune, Frank Herbert' }]);
    expect(catalog.hasReadersLoadError).toBe(true);
    expect(catalog.hasBooksLoadError).toBe(false);
    expect(catalog.hasLoadError).toBe(true);
  });

  it('flags an error when the payload does not match the expected shape', async () => {
    respondWith(() => okResponse({ unexpected: true }));

    const catalog = await getLibraryCatalog();

    expect(catalog).toEqual({
      readers: [],
      books: [],
      hasReadersLoadError: true,
      hasBooksLoadError: true,
      hasLoadError: true,
    });
  });

  it('degrades instead of throwing when the network rejects', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    await expect(getLibraryCatalog()).resolves.toEqual({
      readers: [],
      books: [],
      hasReadersLoadError: true,
      hasBooksLoadError: true,
      hasLoadError: true,
    });
  });

  it('does not leak the upstream error message to the caller', async () => {
    fetchMock.mockRejectedValue(new Error('connect ECONNREFUSED 10.0.0.1:443'));

    const catalog = await getLibraryCatalog();

    expect(JSON.stringify(catalog)).not.toContain('ECONNREFUSED');
  });
});
