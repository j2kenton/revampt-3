/**
 * Orders Page Tests
 *
 * Renders the Create list screen against a fresh (unpersisted) Redux store
 * per test, with the two data hooks mocked.
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { legacy_createStore as createStore } from 'redux';
import { Provider } from 'react-redux';

import { rootReducer } from '@/lib/redux/rootReducer';
import { deleteRow } from '@/lib/redux/features/orders/actions';
import { useReaders, useBooks } from '@/lib/swr/useLibrary';
import type { LibraryOptions } from '@/lib/swr/useLibrary';

import OrdersPage from './page';

jest.mock('@/lib/swr/useLibrary', () => ({
  useReaders: jest.fn(),
  useBooks: jest.fn(),
}));

const useReadersMock = useReaders as jest.MockedFunction<typeof useReaders>;
const useBooksMock = useBooks as jest.MockedFunction<typeof useBooks>;

const loadedReaders: LibraryOptions = {
  options: [
    { id: 'r1', label: 'Ada Lovelace' },
    { id: 'r2', label: 'Alan Turing' },
  ],
  isLoading: false,
  error: undefined,
};

const loadedBooks: LibraryOptions = {
  options: [
    { id: 'b1', label: 'Dune, Frank Herbert' },
    { id: 'b2', label: 'Foundation, Isaac Asimov' },
  ],
  isLoading: false,
  error: undefined,
};

function renderPage() {
  const store = createStore(rootReducer);
  render(
    <Provider store={store}>
      <OrdersPage />
    </Provider>,
  );
  return store;
}

describe('OrdersPage', () => {
  beforeEach(() => {
    useReadersMock.mockReturnValue(loadedReaders);
    useBooksMock.mockReturnValue(loadedBooks);
  });

  it('renders exactly one row on first load', () => {
    renderPage();

    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(
      screen.getAllByRole('combobox', { name: /reader/i }),
    ).toHaveLength(1);
  });

  it('adds a second row when + is pressed', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /add row/i }));

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    // The add button stays on the last row only
    expect(screen.getAllByRole('button', { name: /add row/i })).toHaveLength(1);
  });

  it('deletes a row when two or more rows exist', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /add row/i }));
    expect(screen.getAllByRole('listitem')).toHaveLength(2);

    await user.click(
      screen.getAllByRole('button', { name: /delete row/i })[0],
    );

    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('disables delete with one row left, and the reducer refuses it too', () => {
    const store = renderPage();

    expect(screen.getByRole('button', { name: /delete row/i })).toBeDisabled();

    // Never-empty rule is enforced in state, not just the UI
    const onlyRowId = store.getState().orders.rows[0].id;
    store.dispatch(deleteRow(onlyRowId));
    expect(store.getState().orders.rows).toHaveLength(1);
  });

  it('allows the same reader to be selected on two rows', async () => {
    const user = userEvent.setup();
    const store = renderPage();

    await user.click(screen.getByRole('button', { name: /add row/i }));

    const readerSelects = screen.getAllByRole('combobox', { name: /reader/i });
    await user.selectOptions(readerSelects[0], 'r1');
    await user.selectOptions(readerSelects[1], 'r1');

    const { rows } = store.getState().orders;
    expect(rows[0].readerId).toBe('r1');
    expect(rows[1].readerId).toBe('r1');
  });

  it('shows an inline error message when a fetch fails', () => {
    useBooksMock.mockReturnValue({
      options: [],
      isLoading: false,
      error: new Error('boom'),
    });

    renderPage();

    expect(screen.getByRole('alert')).toHaveTextContent(
      /could not load readers or books/i,
    );
  });

  it('disables the selects while the data is loading', () => {
    useReadersMock.mockReturnValue({
      options: [],
      isLoading: true,
      error: undefined,
    });
    useBooksMock.mockReturnValue({
      options: [],
      isLoading: true,
      error: undefined,
    });

    renderPage();

    expect(screen.getByRole('combobox', { name: /reader/i })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: /book/i })).toBeDisabled();
  });
});
