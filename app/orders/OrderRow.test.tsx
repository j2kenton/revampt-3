/**
 * OrderRow Component Tests
 */

import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { legacy_createStore as createStore } from 'redux';
import { Provider } from 'react-redux';

import { rootReducer } from '@/lib/redux/rootReducer';
import type { OrderRow as OrderRowState } from '@/lib/redux/features/orders/types';
import type { SelectOption } from '@/lib/swr/types';

import OrderRow from './OrderRow';

const readers: SelectOption[] = [
  { id: 'r1', label: 'Ada Lovelace' },
  { id: 'r2', label: 'Alan Turing' },
];

const books: SelectOption[] = [
  { id: 'b1', label: 'Dune, Frank Herbert' },
  { id: 'b2', label: 'Foundation, Isaac Asimov' },
];

const emptyRow: OrderRowState = {
  id: 'initial-row',
  readerId: null,
  bookId: null,
};

function renderRow(props: Partial<ComponentProps<typeof OrderRow>> = {}) {
  const store = createStore(rootReducer);
  render(
    <Provider store={store}>
      <ul>
        <OrderRow
          row={emptyRow}
          readers={readers}
          books={books}
          isLast
          canDelete={false}
          isLoading={false}
          {...props}
        />
      </ul>
    </Provider>,
  );
  return store;
}

describe('OrderRow', () => {
  it('renders labeled reader and book selects with their options', () => {
    renderRow();

    const readerSelect = screen.getByRole('combobox', { name: /reader/i });
    const bookSelect = screen.getByRole('combobox', { name: /book/i });

    expect(readerSelect).toBeInTheDocument();
    expect(bookSelect).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Ada Lovelace' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Dune, Frank Herbert' }),
    ).toBeInTheDocument();
  });

  it('shows the add button only on the last row', () => {
    renderRow({ isLast: false });
    expect(
      screen.queryByRole('button', { name: /add row/i }),
    ).not.toBeInTheDocument();
  });

  it('disables the delete button when the row cannot be deleted', () => {
    renderRow({ canDelete: false });
    expect(screen.getByRole('button', { name: /delete row/i })).toBeDisabled();
  });

  it('enables the delete button when the row can be deleted', () => {
    renderRow({ canDelete: true });
    expect(
      screen.getByRole('button', { name: /delete row/i }),
    ).toBeEnabled();
  });

  it('disables both selects with a Loading… placeholder while loading', () => {
    renderRow({ isLoading: true, readers: [], books: [] });

    expect(screen.getByRole('combobox', { name: /reader/i })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: /book/i })).toBeDisabled();
    expect(screen.getAllByRole('option', { name: 'Loading…' })).toHaveLength(2);
  });

  it('stores the selected reader in Redux', async () => {
    const user = userEvent.setup();
    const store = renderRow();

    await user.selectOptions(
      screen.getByRole('combobox', { name: /reader/i }),
      'r2',
    );

    expect(store.getState().orders.rows[0].readerId).toBe('r2');
  });

  it('stores the selected book in Redux', async () => {
    const user = userEvent.setup();
    const store = renderRow();

    await user.selectOptions(
      screen.getByRole('combobox', { name: /book/i }),
      'b1',
    );

    expect(store.getState().orders.rows[0].bookId).toBe('b1');
  });
});
