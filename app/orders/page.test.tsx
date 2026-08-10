/**
 * Orders Page Tests
 *
 * The page is an async Server Component, so it is invoked and awaited before
 * rendering. Only the data layer is mocked — the interactive list underneath
 * has its own suite.
 */

import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { legacy_createStore as createStore } from 'redux';
import { Provider } from 'react-redux';

import { getLibraryCatalog } from '@/lib/library/api';
import { rootReducer } from '@/lib/redux/rootReducer';

import OrdersPage from './page';

jest.mock('@/lib/library/api', () => ({
  getLibraryCatalog: jest.fn(),
}));

const getLibraryCatalogMock = getLibraryCatalog as jest.MockedFunction<
  typeof getLibraryCatalog
>;

const loadedCatalog = {
  readers: [{ id: 'r1', label: 'Ada Lovelace' }],
  books: [{ id: 'b1', label: 'Dune, Frank Herbert' }],
  hasReadersLoadError: false,
  hasBooksLoadError: false,
  hasLoadError: false,
};

async function renderPage() {
  const page = await OrdersPage();

  render(<Provider store={createStore(rootReducer)}>{page}</Provider>);
}

describe('OrdersPage', () => {
  beforeEach(() => {
    getLibraryCatalogMock.mockResolvedValue(loadedCatalog);
  });

  it('renders the screen heading without the old subheading', async () => {
    await renderPage();

    expect(
      screen.getByRole('heading', { level: 1, name: /books borrowed/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/pair a reader with a book/i),
    ).not.toBeInTheDocument();
  });

  it('passes the server-fetched catalog into the row dropdowns', async () => {
    await renderPage();

    expect(
      screen.getByRole('option', { name: 'Ada Lovelace' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Dune, Frank Herbert' }),
    ).toBeInTheDocument();
  });

  it('stays quiet when nothing failed', async () => {
    await renderPage();

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a recoverable error message when the catalog failed to load', async () => {
    getLibraryCatalogMock.mockResolvedValue({
      readers: [],
      books: [],
      hasReadersLoadError: true,
      hasBooksLoadError: true,
      hasLoadError: true,
    });

    await renderPage();

    expect(screen.getByRole('alert')).toHaveTextContent(
      /could not load readers or books/i,
    );
    // The list still renders, so a persisted list is never lost to a bad fetch
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });
});
