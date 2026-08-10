/**
 * OrderList Tests
 *
 * Renders the interactive list against a fresh (unpersisted) Redux store per
 * test. The catalog arrives as props — it is fetched on the server — and the
 * save action is mocked, so no test leaves the component.
 */

import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { legacy_createStore as createStore, type Store } from 'redux';
import { Provider } from 'react-redux';

import { deleteRow } from '@/lib/redux/features/orders/actions';
import { rootReducer } from '@/lib/redux/rootReducer';
import { StoreReadyContext } from '@/lib/redux/StoreReadyContext';
import type { SelectOption } from '@/lib/library/types';

import { saveOrders, type SaveOrdersResult } from './actions';
import OrderList from './OrderList';

jest.mock('./actions', () => ({
  saveOrders: jest.fn(),
}));

const saveOrdersMock = saveOrders as jest.MockedFunction<typeof saveOrders>;

const readers: SelectOption[] = [
  { id: 'r1', label: 'Ada Lovelace' },
  { id: 'r2', label: 'Alan Turing' },
];

const books: SelectOption[] = [
  { id: 'b1', label: 'Dune, Frank Herbert' },
  { id: 'b2', label: 'Foundation, Isaac Asimov' },
];

/**
 * Confirmation text is rendered twice — once visibly, once in the live region
 * — so text queries have to exclude the live region and everything nested
 * inside it, not just the element carrying the class.
 */
const VISIBLE_ONLY = { ignore: '.sr-only, .sr-only *' } as const;

interface RenderOptions {
  hasLoadError?: boolean;
  /** Runs against the store before the first render, to stand in for rehydration. */
  seed?: (store: Store) => void;
  /** false reproduces the window before redux-persist has restored the list. */
  rehydrated?: boolean;
  /** A successful request that simply returned nothing usable. */
  catalogIsEmpty?: boolean;
}

function renderList({
  hasLoadError = false,
  seed,
  rehydrated = true,
  catalogIsEmpty = false,
}: RenderOptions = {}) {
  const store = createStore(rootReducer);

  seed?.(store);

  const isCatalogUsable = !hasLoadError && !catalogIsEmpty;

  render(
    // ReduxProvider supplies this in the real app; a bare react-redux Provider
    // has no persistence to wait for, hence the `true` default.
    <StoreReadyContext.Provider value={rehydrated}>
      <Provider store={store}>
        <OrderList
          readers={isCatalogUsable ? readers : []}
          books={isCatalogUsable ? books : []}
          hasLoadError={hasLoadError}
        />
      </Provider>
    </StoreReadyContext.Provider>,
  );

  return store;
}

/** Fills the single starting row with a valid pairing. */
async function completeFirstRow(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(
    screen.getByRole('combobox', { name: /reader/i }),
    'r1',
  );
  await user.selectOptions(
    screen.getByRole('combobox', { name: /book/i }),
    'b1',
  );
}

beforeEach(() => {
  saveOrdersMock.mockReset();
});

describe('OrderList', () => {
  it('renders exactly one row on first load', () => {
    renderList();

    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getAllByRole('combobox', { name: /reader/i })).toHaveLength(
      1,
    );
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
    renderList({ hasLoadError: true });

    expect(screen.getByRole('combobox', { name: /reader/i })).toBeDisabled();
    expect(
      screen.getByRole('option', { name: 'Readers unavailable' }),
    ).toBeInTheDocument();
  });

  describe('before the persisted list has been restored', () => {
    it('marks the list busy', () => {
      renderList({ rehydrated: false });

      expect(screen.getByRole('list', { name: /order rows/i })).toHaveAttribute(
        'aria-busy',
        'true',
      );
    });

    it('refuses edits that REHYDRATE would silently overwrite', async () => {
      const user = userEvent.setup();
      const store = renderList({ rehydrated: false });

      await user.click(screen.getByRole('button', { name: /add row/i }));
      await user.selectOptions(
        screen.getByRole('combobox', { name: /reader/i }),
        'r1',
      );

      // redux-persist's reconciler hard-overwrites a slice the REHYDRATE
      // action itself didn't change, so an edit accepted here would vanish
      // the moment the saved list arrives.
      expect(store.getState().orders.rows).toEqual([
        { id: 'initial-row', readerId: null, bookId: null },
      ]);
    });

    it('accepts edits again once the store is ready', async () => {
      const user = userEvent.setup();
      const store = renderList();

      await user.selectOptions(
        screen.getByRole('combobox', { name: /reader/i }),
        'r1',
      );

      expect(store.getState().orders.rows[0].readerId).toBe('r1');
    });
  });

  describe('sorting', () => {
    it('sorts the displayed rows by reader without touching store order', async () => {
      const user = userEvent.setup();
      const store = renderList();

      await user.click(screen.getByRole('button', { name: /add row/i }));

      let readerSelects = screen.getAllByRole('combobox', { name: /reader/i });
      await user.selectOptions(readerSelects[0], 'r2'); // Alan Turing
      await user.selectOptions(readerSelects[1], 'r1'); // Ada Lovelace

      const sortButton = screen.getByRole('button', {
        name: /sort by reader/i,
      });

      // A → Z: Ada's row displays first
      await user.click(sortButton);
      readerSelects = screen.getAllByRole('combobox', { name: /reader/i });
      expect(readerSelects[0]).toHaveValue('r1');
      expect(screen.getByRole('status')).toHaveTextContent(
        'Rows sorted by reader, A to Z.',
      );

      // Store order is untouched — sorting is display-only
      expect(store.getState().orders.rows.map((row) => row.readerId)).toEqual([
        'r2',
        'r1',
      ]);

      // Z → A
      await user.click(sortButton);
      readerSelects = screen.getAllByRole('combobox', { name: /reader/i });
      expect(readerSelects[0]).toHaveValue('r2');

      // Off again: back to the order the rows were added in
      await user.click(sortButton);
      readerSelects = screen.getAllByRole('combobox', { name: /reader/i });
      expect(readerSelects[0]).toHaveValue('r2');
    });

    it('keeps a fresh empty row (and its add button) at the end while sorted', async () => {
      const user = userEvent.setup();
      renderList();

      await user.selectOptions(
        screen.getByRole('combobox', { name: /reader/i }),
        'r2',
      );
      await user.click(screen.getByRole('button', { name: /sort by reader/i }));
      await user.click(screen.getByRole('button', { name: /add row/i }));

      const readerSelects = screen.getAllByRole('combobox', {
        name: /reader/i,
      });
      expect(readerSelects[0]).toHaveValue('r2');
      expect(readerSelects[1]).toHaveValue('');
      // The new row displays last, so it carries the single add button
      expect(screen.getAllByRole('button', { name: /add row/i })).toHaveLength(
        1,
      );
    });
  });

  describe('reset', () => {
    it('is marked unavailable while the list is pristine', () => {
      renderList();

      const resetButton = screen.getByRole('button', { name: /reset list/i });

      expect(resetButton).toHaveAttribute('aria-disabled', 'true');
      expect(resetButton).toHaveAccessibleDescription(/already empty/i);
    });

    it('restores a single empty row, announces it, and moves focus into it', async () => {
      const user = userEvent.setup();
      const store = renderList();

      await user.selectOptions(
        screen.getByRole('combobox', { name: /reader/i }),
        'r1',
      );
      await user.click(screen.getByRole('button', { name: /add row/i }));

      await user.click(screen.getByRole('button', { name: /reset list/i }));

      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      expect(store.getState().orders.rows).toEqual([
        { id: 'initial-row', readerId: null, bookId: null },
      ]);

      const readerSelect = screen.getByRole('combobox', { name: /reader/i });
      expect(readerSelect).toHaveValue('');
      expect(readerSelect).toHaveFocus();
      expect(screen.getByRole('status')).toHaveTextContent(/list reset/i);
    });

    it('announces and refocuses on a second reset too', async () => {
      const user = userEvent.setup();
      renderList();

      // First reset: focus and announcement both target the surviving row
      await user.selectOptions(
        screen.getByRole('combobox', { name: /reader/i }),
        'r1',
      );
      await user.click(screen.getByRole('button', { name: /reset list/i }));

      // Dirty the same row again, which also moves focus off it
      await user.selectOptions(
        screen.getByRole('combobox', { name: /book/i }),
        'b1',
      );
      expect(
        screen.getByRole('combobox', { name: /reader/i }),
      ).not.toHaveFocus();

      // The second reset targets the identical row id with identical wording,
      // so it only works if the requests are versioned rather than compared
      // by value.
      await user.click(screen.getByRole('button', { name: /reset list/i }));

      expect(screen.getByRole('combobox', { name: /book/i })).toHaveValue('');
      expect(screen.getByRole('combobox', { name: /reader/i })).toHaveFocus();
      expect(screen.getByRole('status')).toHaveTextContent(/list reset/i);
    });
  });

  describe('saving', () => {
    it('blocks the save and explains, without a round trip, while a row is incomplete', async () => {
      const user = userEvent.setup();
      renderList();

      await user.click(screen.getByRole('button', { name: /save list/i }));

      expect(screen.getByRole('alert')).toHaveTextContent(
        /both a reader and a book/i,
      );
      expect(saveOrdersMock).not.toHaveBeenCalled();
    });

    describe('when the catalog failed to load', () => {
      it('marks save unavailable and says what to do about it', () => {
        renderList({ hasLoadError: true });

        const saveButton = screen.getByRole('button', { name: /save list/i });

        expect(saveButton).toHaveAttribute('aria-disabled', 'true');
        expect(saveButton).toHaveAccessibleDescription(/reload the page/i);
      });

      it('does not tell the user to fill in disabled, empty dropdowns', async () => {
        const user = userEvent.setup();
        renderList({ hasLoadError: true });

        await user.click(screen.getByRole('button', { name: /save list/i }));

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(/reload the page/i);
        expect(alert).not.toHaveTextContent(/both a reader and a book/i);
        expect(saveOrdersMock).not.toHaveBeenCalled();
      });
    });

    describe('when the catalog loaded but came back empty', () => {
      it('marks save unavailable, without blaming a failure that did not happen', () => {
        renderList({ catalogIsEmpty: true });

        const saveButton = screen.getByRole('button', { name: /save list/i });

        expect(saveButton).toHaveAttribute('aria-disabled', 'true');
        expect(saveButton).toHaveAccessibleDescription(
          /nothing to choose|no readers or books/i,
        );
        expect(saveButton).not.toHaveAccessibleDescription(/reload the page/i);
      });

      it('does not ask for a selection the dropdowns cannot offer', async () => {
        const user = userEvent.setup();
        renderList({ catalogIsEmpty: true });

        // The selects are disabled and hold only a placeholder, so
        // "pick a reader and a book" would be impossible advice.
        expect(
          screen.getByRole('combobox', { name: /reader/i }),
        ).toBeDisabled();

        await user.click(screen.getByRole('button', { name: /save list/i }));

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(/no readers or books/i);
        expect(alert).not.toHaveTextContent(/both a reader and a book/i);
        expect(saveOrdersMock).not.toHaveBeenCalled();
      });
    });

    it('treats a selection missing from the catalog as unselected', async () => {
      const user = userEvent.setup();
      // Stands in for redux-persist restoring ids that have since dropped out
      // of the upstream list: the selects show their placeholder, so save
      // must not accept the row on the strength of a non-empty string.
      renderList({
        seed: (store) => {
          store.dispatch({
            type: 'orders/setReader',
            payload: { rowId: 'initial-row', readerId: 'retired-reader' },
          });
          store.dispatch({
            type: 'orders/setBook',
            payload: { rowId: 'initial-row', bookId: 'retired-book' },
          });
        },
      });

      expect(screen.getByRole('combobox', { name: /reader/i })).toHaveValue('');

      await user.click(screen.getByRole('button', { name: /save list/i }));

      expect(screen.getByRole('alert')).toHaveTextContent(
        /both a reader and a book/i,
      );
      expect(saveOrdersMock).not.toHaveBeenCalled();
    });

    it('sends the rows and reports the saved count', async () => {
      saveOrdersMock.mockResolvedValue({ status: 'success', savedCount: 1 });
      const user = userEvent.setup();
      renderList();

      await completeFirstRow(user);
      await user.click(screen.getByRole('button', { name: /save list/i }));

      // The same text lands in the sr-only live region too — query only the
      // visible confirmation.
      expect(
        await screen.findByText(/saved 1 pairing\./i, VISIBLE_ONLY),
      ).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent(/saved 1 pairing/i);
      expect(saveOrdersMock).toHaveBeenCalledWith([
        { id: 'initial-row', readerId: 'r1', bookId: 'b1' },
      ]);
    });

    it('clears the confirmation as soon as the list is edited again', async () => {
      saveOrdersMock.mockResolvedValue({ status: 'success', savedCount: 1 });
      const user = userEvent.setup();
      renderList();

      await completeFirstRow(user);
      await user.click(screen.getByRole('button', { name: /save list/i }));
      expect(
        await screen.findByText(/saved 1 pairing\./i, VISIBLE_ONLY),
      ).toBeInTheDocument();

      await user.selectOptions(
        screen.getByRole('combobox', { name: /book/i }),
        'b2',
      );

      expect(
        screen.queryByText(/saved 1 pairing\./i, VISIBLE_ONLY),
      ).not.toBeInTheDocument();
    });

    it('discards a save that lands after the list has already changed', async () => {
      let resolveSave!: (result: SaveOrdersResult) => void;
      saveOrdersMock.mockReturnValue(
        new Promise<SaveOrdersResult>((resolve) => {
          resolveSave = resolve;
        }),
      );
      const user = userEvent.setup();
      renderList();

      await completeFirstRow(user);
      await user.click(screen.getByRole('button', { name: /save list/i }));

      // The user resets while the save is still in flight
      await user.click(screen.getByRole('button', { name: /reset list/i }));

      await act(async () => {
        resolveSave({ status: 'success', savedCount: 1 });
      });

      // Confirming a list that no longer exists would be a lie
      expect(
        screen.queryByText(/saved 1 pairing\./i, VISIBLE_ONLY),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: /reader/i })).toHaveValue('');
    });

    it('shows the server-side rejection message when the action declines', async () => {
      saveOrdersMock.mockResolvedValue({
        status: 'error',
        message:
          'Some rows point at a reader or book that is no longer available. Please choose again.',
      });
      const user = userEvent.setup();
      renderList();

      await completeFirstRow(user);
      await user.click(screen.getByRole('button', { name: /save list/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /no longer available/i,
      );
    });

    it('offers a retry message when the action itself fails', async () => {
      const consoleErrorSpy = jest
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      saveOrdersMock.mockRejectedValue(new Error('offline'));
      const user = userEvent.setup();
      renderList();

      await completeFirstRow(user);
      await user.click(screen.getByRole('button', { name: /save list/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /could not save the list/i,
      );

      consoleErrorSpy.mockRestore();
    });
  });
});
