/**
 * OrderList Tests
 *
 * Renders the interactive list against a fresh (unpersisted) Redux store per
 * test. The catalog arrives as props — it is fetched on the server — so there
 * is no data hook to mock here.
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { legacy_createStore as createStore } from 'redux';
import { Provider } from 'react-redux';

import { deleteRow } from '@/lib/redux/features/orders/actions';
import { rootReducer } from '@/lib/redux/rootReducer';
import type { SelectOption } from '@/lib/library/types';

import OrderList from './OrderList';

const readers: SelectOption[] = [
  { id: 'r1', label: 'Ada Lovelace' },
  { id: 'r2', label: 'Alan Turing' },
];

const books: SelectOption[] = [
  { id: 'b1', label: 'Dune, Frank Herbert' },
  { id: 'b2', label: 'Foundation, Isaac Asimov' },
];

function renderList(hasLoadError = false) {
  const store = createStore(rootReducer);

  render(
    <Provider store={store}>
      <OrderList
        readers={hasLoadError ? [] : readers}
        books={hasLoadError ? [] : books}
        hasLoadError={hasLoadError}
      />
    </Provider>,
  );

  return store;
}

describe('OrderList', () => {
  it('renders exactly one row on first load', () => {
    renderList();

    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getAllByRole('combobox', { name: /reader/i })).toHaveLength(1);
  });

  it('adds a second row when + is pressed', async () => {
    const user = userEvent.setup();
    renderList();

    await user.click(screen.getByRole('button', { name: /add row/i }));

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    // The add button stays on the last row only
    expect(screen.getAllByRole('button', { name: /add row/i })).toHaveLength(1);
  });

  it('deletes a row when two or more rows exist', async () => {
    const user = userEvent.setup();
    renderList();

    await user.click(screen.getByRole('button', { name: /add row/i }));
    expect(screen.getAllByRole('listitem')).toHaveLength(2);

    await user.click(screen.getAllByRole('button', { name: /delete row/i })[0]);

    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('refuses to delete the last row, in the UI and in the store', async () => {
    const user = userEvent.setup();
    const store = renderList();

    const deleteButton = screen.getByRole('button', { name: /delete row/i });
    expect(deleteButton).toHaveAttribute('aria-disabled', 'true');

    await user.click(deleteButton);
    expect(screen.getAllByRole('listitem')).toHaveLength(1);

    // Never-empty rule is enforced in state, not just the UI
    store.dispatch(deleteRow(store.getState().orders.rows[0].id));
    expect(store.getState().orders.rows).toHaveLength(1);
  });

  it('allows the same reader to be selected on two rows', async () => {
    const user = userEvent.setup();
    const store = renderList();

    await user.click(screen.getByRole('button', { name: /add row/i }));

    const readerSelects = screen.getAllByRole('combobox', { name: /reader/i });
    await user.selectOptions(readerSelects[0], 'r1');
    await user.selectOptions(readerSelects[1], 'r1');

    const { rows } = store.getState().orders;
    expect(rows[0].readerId).toBe('r1');
    expect(rows[1].readerId).toBe('r1');
  });

  it('stores the selected book on the row it was chosen in', async () => {
    const user = userEvent.setup();
    const store = renderList();

    await user.selectOptions(
      screen.getByRole('combobox', { name: /book/i }),
      'b2',
    );

    expect(store.getState().orders.rows[0].bookId).toBe('b2');
  });

  it('moves focus into the row it just created', async () => {
    const user = userEvent.setup();
    renderList();

    await user.click(screen.getByRole('button', { name: /add row/i }));

    const readerSelects = screen.getAllByRole('combobox', { name: /reader/i });
    expect(readerSelects[1]).toHaveFocus();
  });

  it('announces rows being added and removed', async () => {
    const user = userEvent.setup();
    renderList();

    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    await user.click(screen.getByRole('button', { name: /add row/i }));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Row 2 added. 2 rows total.',
    );

    await user.click(screen.getAllByRole('button', { name: /delete row/i })[1]);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Row 2 deleted. 1 row remaining.',
    );
  });

  it('surfaces a failed catalog in the dropdowns themselves', () => {
    renderList(true);

    expect(screen.getByRole('combobox', { name: /reader/i })).toBeDisabled();
    expect(
      screen.getByRole('option', { name: 'Readers unavailable' }),
    ).toBeInTheDocument();
  });
});
