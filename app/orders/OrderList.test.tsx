/**
 * OrderList Tests
 *
 * Renders the interactive list against a fresh (unpersisted) Redux store per
 * test. The catalog arrives as props — it is fetched on the server — and the
 * save action is mocked, so no test leaves the component.
 */

import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import { legacy_createStore as createStore, type Store } from 'redux';
import { Provider } from 'react-redux';

import {
  addRow,
  deleteRow,
  setBook,
  setReader,
} from '@/lib/redux/features/orders/actions';
import { MAX_ORDER_ROWS } from '@/lib/redux/features/orders/types';
import { rootReducer } from '@/lib/redux/rootReducer';
import { StoreReadyContext } from '@/lib/redux/StoreReadyContext';
import type { SelectOption } from '@/lib/library/types';

import { flushPersist } from '@/lib/redux/store';

import { saveOrders, type SaveOrdersResult } from './actions';
import OrderList from './OrderList';

jest.mock('./actions', () => ({
  saveOrders: jest.fn(),
}));

// The component only needs `flushPersist` from the store module; mocking the
// whole module keeps the real persistor (and its localStorage writes) out of
// these tests entirely.
jest.mock('@/lib/redux/store', () => ({
  flushPersist: jest.fn(),
}));

const saveOrdersMock = saveOrders as jest.MockedFunction<typeof saveOrders>;
const flushPersistMock = flushPersist as jest.MockedFunction<
  typeof flushPersist
>;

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

/**
 * Exact accessible names, because the sort dropdowns ("Sort by reader name")
 * would also match a /reader/i regex.
 */
const readerSelects = () =>
  screen.getAllByRole<HTMLSelectElement>('combobox', { name: 'Reader name' });
const bookSelects = () =>
  screen.getAllByRole<HTMLSelectElement>('combobox', { name: 'Book title' });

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
          hasReadersLoadError={hasLoadError}
          hasBooksLoadError={hasLoadError}
        />
      </Provider>
    </StoreReadyContext.Provider>,
  );

  return store;
}

/** Fills the single starting row with a valid entry. */
async function completeFirstRow(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(readerSelects()[0], 'r1');
  await user.selectOptions(bookSelects()[0], 'b1');
}

beforeEach(() => {
  saveOrdersMock.mockReset();
  flushPersistMock.mockReset();
  flushPersistMock.mockResolvedValue(undefined);
});

describe('OrderList', () => {
  it('renders exactly one blank row on first load, with no add button', () => {
    renderList();

    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(readerSelects()).toHaveLength(1);
    expect(
      screen.queryByRole('button', { name: /add row/i }),
    ).not.toBeInTheDocument();
  });

  describe('the trailing blank row', () => {
    it('appears automatically when the last row gains both a reader and a book', async () => {
      const user = userEvent.setup();
      renderList();

      await user.selectOptions(readerSelects()[0], 'r1');
      // Half a entry is not enough
      expect(screen.getAllByRole('listitem')).toHaveLength(1);

      await user.selectOptions(bookSelects()[0], 'b1');

      expect(screen.getAllByRole('listitem')).toHaveLength(2);
      expect(readerSelects()[1]).toHaveValue('');
      expect(bookSelects()[1]).toHaveValue('');
      expect(screen.getByRole('status')).toHaveTextContent(
        'New blank row added below.',
      );
    });

    it('leaves focus in the row the user just completed', async () => {
      const user = userEvent.setup();
      renderList();

      await completeFirstRow(user);

      expect(bookSelects()[0]).toHaveFocus();
    });

    it('does not appear when a non-last row is edited', async () => {
      const user = userEvent.setup();
      renderList();

      await completeFirstRow(user);
      expect(screen.getAllByRole('listitem')).toHaveLength(2);

      // Row 1 is complete but no longer last; re-editing it appends nothing
      await user.selectOptions(readerSelects()[0], 'r2');

      expect(screen.getAllByRole('listitem')).toHaveLength(2);
    });

    it('does not appear past the row ceiling', () => {
      renderList({
        seed: (store) => {
          for (let i = 1; i < MAX_ORDER_ROWS; i += 1) {
            store.dispatch(addRow());
          }
          const { rows } = store.getState().orders;
          const last = rows[rows.length - 1];
          store.dispatch(setReader(last.id, 'r1'));
          store.dispatch(setBook(last.id, 'b1'));
        },
      });

      // The list ends with a complete row, but it is already at the ceiling
      expect(screen.getAllByRole('listitem')).toHaveLength(MAX_ORDER_ROWS);
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('appears silently after rehydrating a list that ends complete', () => {
      // The seed stands in for redux-persist restoring a saved, fully
      // completed list: the draft must appear, but nothing just happened
      // from the user's point of view, so the live region stays quiet.
      renderList({
        seed: (store) => {
          store.dispatch(setReader('initial-row', 'r1'));
          store.dispatch(setBook('initial-row', 'b1'));
        },
      });

      expect(screen.getAllByRole('listitem')).toHaveLength(2);
      expect(readerSelects()[1]).toHaveValue('');
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    });

    it('cannot be deleted, and explains why', async () => {
      const user = userEvent.setup();
      renderList();

      await completeFirstRow(user);

      const deleteButtons = screen.getAllByRole('button', {
        name: /delete row/i,
      });
      expect(deleteButtons[0]).toHaveAttribute('aria-disabled', 'false');
      expect(deleteButtons[1]).toHaveAttribute('aria-disabled', 'true');
      expect(deleteButtons[1]).toHaveAccessibleDescription(
        /where the next entry goes/i,
      );

      await user.click(deleteButtons[1]);
      expect(screen.getAllByRole('listitem')).toHaveLength(2);
    });
  });

  it('deletes a completed row and announces it', async () => {
    const user = userEvent.setup();
    renderList();

    await completeFirstRow(user);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);

    await user.click(screen.getAllByRole('button', { name: /delete row/i })[0]);

    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Row 1 deleted. 1 row remaining.',
    );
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

    await completeFirstRow(user);
    await user.selectOptions(readerSelects()[1], 'r1');

    const { rows } = store.getState().orders;
    expect(rows[0].readerId).toBe('r1');
    expect(rows[1].readerId).toBe('r1');
  });

  it('stores the selected book on the row it was chosen in', async () => {
    const user = userEvent.setup();
    const store = renderList();

    await user.selectOptions(bookSelects()[0], 'b2');

    expect(store.getState().orders.rows[0].bookId).toBe('b2');
  });

  it('surfaces a failed catalog in the dropdowns themselves', () => {
    renderList({ hasLoadError: true });

    expect(readerSelects()[0]).toBeDisabled();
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

      await user.selectOptions(readerSelects()[0], 'r1');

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

      await user.selectOptions(readerSelects()[0], 'r1');

      expect(store.getState().orders.rows[0].readerId).toBe('r1');
    });
  });

  describe('sorting', () => {
    /** Two complete rows plus the trailing draft: Alan first, Ada second. */
    async function buildTwoRows(user: ReturnType<typeof userEvent.setup>) {
      await user.selectOptions(readerSelects()[0], 'r2'); // Alan Turing
      await user.selectOptions(bookSelects()[0], 'b2'); // Foundation
      await user.selectOptions(readerSelects()[1], 'r1'); // Ada Lovelace
      await user.selectOptions(bookSelects()[1], 'b1'); // Dune
    }

    it('sorts the displayed rows by reader name without touching store order', async () => {
      const user = userEvent.setup();
      const store = renderList();

      await buildTwoRows(user);

      const sortSelect = screen.getByRole('combobox', {
        name: 'Sort by reader name',
      });

      // A → Z: Ada's row displays first; the draft stays last
      await user.selectOptions(sortSelect, 'asc');
      expect(readerSelects().map((select) => select.value)).toEqual([
        'r1',
        'r2',
        '',
      ]);
      expect(screen.getByRole('status')).toHaveTextContent(
        'Rows sorted by reader name, A to Z.',
      );

      // Store order is untouched — sorting is display-only
      expect(store.getState().orders.rows.map((row) => row.readerId)).toEqual([
        'r2',
        'r1',
        null,
      ]);

      // Z → A
      await user.selectOptions(sortSelect, 'desc');
      expect(readerSelects().map((select) => select.value)).toEqual([
        'r2',
        'r1',
        '',
      ]);
      expect(screen.getByRole('status')).toHaveTextContent(
        'Rows sorted by reader name, Z to A.',
      );

      // Unsorted again: back to the order the rows were added in
      await user.selectOptions(sortSelect, '');
      expect(readerSelects().map((select) => select.value)).toEqual([
        'r2',
        'r1',
        '',
      ]);
      expect(screen.getByRole('status')).toHaveTextContent(/sorting off/i);
    });

    it('sorts the displayed rows by book title', async () => {
      const user = userEvent.setup();
      renderList();

      await buildTwoRows(user); // Foundation first, Dune second

      await user.selectOptions(
        screen.getByRole('combobox', { name: 'Sort by book title' }),
        'asc',
      );

      expect(bookSelects().map((select) => select.value)).toEqual([
        'b1',
        'b2',
        '',
      ]);
      expect(screen.getByRole('status')).toHaveTextContent(
        'Rows sorted by book title, A to Z.',
      );
    });

    it('resets the other dropdown when one is picked — the sorts do not compose', async () => {
      const user = userEvent.setup();
      renderList();

      await buildTwoRows(user);

      const readerSort = screen.getByRole('combobox', {
        name: 'Sort by reader name',
      });
      const bookSort = screen.getByRole('combobox', {
        name: 'Sort by book title',
      });

      await user.selectOptions(readerSort, 'asc');
      await user.selectOptions(bookSort, 'desc');

      expect(readerSort).toHaveValue('');
      expect(bookSort).toHaveValue('desc');
      expect(bookSelects().map((select) => select.value)).toEqual([
        'b2',
        'b1',
        '',
      ]);
    });

    it('keeps a partially completed trailing row displayed last under either sort', async () => {
      const user = userEvent.setup();
      renderList();

      await buildTwoRows(user);
      // Ada on the draft would sort first under A → Z if it were not pinned
      await user.selectOptions(readerSelects()[2], 'r1');

      const readerSort = screen.getByRole('combobox', {
        name: 'Sort by reader name',
      });
      await user.selectOptions(readerSort, 'asc');
      expect(readerSelects().map((select) => select.value)).toEqual([
        'r1',
        'r2',
        'r1',
      ]);
      expect(bookSelects()[2]).toHaveValue('');

      await user.selectOptions(readerSort, 'desc');
      expect(readerSelects().map((select) => select.value)).toEqual([
        'r2',
        'r1',
        'r1',
      ]);

      await user.selectOptions(
        screen.getByRole('combobox', { name: 'Sort by book title' }),
        'asc',
      );
      expect(bookSelects().map((select) => select.value)).toEqual([
        'b1',
        'b2',
        '',
      ]);
    });

    it('keeps a book-selected trailing draft displayed last under book sorting, in both directions', async () => {
      const user = userEvent.setup();
      renderList();

      await buildTwoRows(user);
      // Dune on the draft would sort first under A → Z if it were not pinned
      await user.selectOptions(bookSelects()[2], 'b1');

      const bookSort = screen.getByRole('combobox', {
        name: 'Sort by book title',
      });

      await user.selectOptions(bookSort, 'asc');
      expect(bookSelects().map((select) => select.value)).toEqual([
        'b1',
        'b2',
        'b1',
      ]);
      // The empty reader confirms the displayed-last row is the draft
      expect(readerSelects().map((select) => select.value)).toEqual([
        'r1',
        'r2',
        '',
      ]);

      // Foundation on the draft would sort first under Z → A if not pinned
      await user.selectOptions(bookSelects()[2], 'b2');
      await user.selectOptions(bookSort, 'desc');
      expect(bookSelects().map((select) => select.value)).toEqual([
        'b2',
        'b1',
        'b2',
      ]);
      expect(readerSelects().map((select) => select.value)).toEqual([
        'r2',
        'r1',
        '',
      ]);
    });
  });

  describe('clear all', () => {
    it('is marked unavailable while the list is pristine', () => {
      renderList();

      const clearButton = screen.getByRole('button', { name: /clear all/i });

      expect(clearButton).toHaveAttribute('aria-disabled', 'true');
      expect(clearButton).toHaveAccessibleDescription(/already empty/i);
    });

    it('restores a single empty row, announces it, and moves focus into it', async () => {
      const user = userEvent.setup();
      const store = renderList();

      await completeFirstRow(user);

      await user.click(screen.getByRole('button', { name: /clear all/i }));

      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      expect(store.getState().orders.rows).toEqual([
        { id: 'initial-row', readerId: null, bookId: null },
      ]);

      const readerSelect = readerSelects()[0];
      expect(readerSelect).toHaveValue('');
      expect(readerSelect).toHaveFocus();
      expect(screen.getByRole('status')).toHaveTextContent(/list cleared/i);
    });

    it('announces and refocuses on a second clear too', async () => {
      const user = userEvent.setup();
      renderList();

      // First clear: focus and announcement both target the surviving row
      await user.selectOptions(readerSelects()[0], 'r1');
      await user.click(screen.getByRole('button', { name: /clear all/i }));

      // Dirty the same row again, which also moves focus off it
      await user.selectOptions(bookSelects()[0], 'b1');
      expect(readerSelects()[0]).not.toHaveFocus();

      // The second clear targets the identical row id with identical wording,
      // so it only works if the requests are versioned rather than compared
      // by value.
      await user.click(screen.getByRole('button', { name: /clear all/i }));

      expect(bookSelects()[0]).toHaveValue('');
      expect(readerSelects()[0]).toHaveFocus();
      expect(screen.getByRole('status')).toHaveTextContent(/list cleared/i);
    });
  });

  describe('saving', () => {
    it('saves a list that only holds the draft as an empty list', async () => {
      const user = userEvent.setup();
      saveOrdersMock.mockResolvedValue({ status: 'success', savedCount: 0 });
      renderList();

      await user.click(screen.getByRole('button', { name: /save list/i }));

      expect(saveOrdersMock).toHaveBeenCalledWith([]);
      expect(screen.getByText(/saved 0 entries/i, VISIBLE_ONLY)).toBeInTheDocument();
    });

    it('blocks the save and explains, without a round trip, while a row is incomplete', async () => {
      const user = userEvent.setup();
      renderList();

      // A half-filled trailing row is a started row, not a draft
      await user.selectOptions(readerSelects()[0], 'r1');
      await user.click(screen.getByRole('button', { name: /save list/i }));

      expect(screen.getByRole('alert')).toHaveTextContent(
        /both a reader and a book/i,
      );
      expect(saveOrdersMock).not.toHaveBeenCalled();
    });

    it('blocks the save when the auto-added trailing row has been half filled', async () => {
      const user = userEvent.setup();
      renderList();

      await completeFirstRow(user);
      await user.selectOptions(readerSelects()[1], 'r2');

      await user.click(screen.getByRole('button', { name: /save list/i }));

      expect(screen.getByRole('alert')).toHaveTextContent(
        /both a reader and a book/i,
      );
      expect(saveOrdersMock).not.toHaveBeenCalled();
    });

    /** Simulates a entry chosen before the catalog request failed on reload. */
    const seedCompleteRow = (store: Store) => {
      store.dispatch({
        type: 'orders/setReader',
        payload: { rowId: 'initial-row', readerId: 'r1' },
      });
      store.dispatch({
        type: 'orders/setBook',
        payload: { rowId: 'initial-row', bookId: 'b1' },
      });
    };

    describe('when the catalog failed to load', () => {
      it('marks save unavailable for a non-empty list and says what to do about it', () => {
        renderList({ hasLoadError: true, seed: seedCompleteRow });

        const saveButton = screen.getByRole('button', { name: /save list/i });

        expect(saveButton).toHaveAttribute('aria-disabled', 'true');
        expect(saveButton).toHaveAccessibleDescription(/reload the page/i);
      });

      it('does not tell the user to fill in disabled, empty dropdowns', async () => {
        const user = userEvent.setup();
        renderList({ hasLoadError: true, seed: seedCompleteRow });

        await user.click(screen.getByRole('button', { name: /save list/i }));

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(/reload the page/i);
        expect(alert).not.toHaveTextContent(/both a reader and a book/i);
        expect(saveOrdersMock).not.toHaveBeenCalled();
      });

      it('still saves an empty list — there is nothing for the catalog to verify', async () => {
        const user = userEvent.setup();
        saveOrdersMock.mockResolvedValue({ status: 'success', savedCount: 0 });
        renderList({ hasLoadError: true });

        const saveButton = screen.getByRole('button', { name: /save list/i });
        expect(saveButton).not.toHaveAttribute('aria-disabled', 'true');

        await user.click(saveButton);

        expect(saveOrdersMock).toHaveBeenCalledWith([]);
      });
    });

    describe('when the catalog loaded but came back empty', () => {
      it('marks save unavailable for a non-empty list, without blaming a failure that did not happen', () => {
        renderList({ catalogIsEmpty: true, seed: seedCompleteRow });

        const saveButton = screen.getByRole('button', { name: /save list/i });

        expect(saveButton).toHaveAttribute('aria-disabled', 'true');
        expect(saveButton).toHaveAccessibleDescription(
          /nothing to choose|no readers or books/i,
        );
        expect(saveButton).not.toHaveAccessibleDescription(/reload the page/i);
      });

      it('does not ask for a selection the dropdowns cannot offer', async () => {
        const user = userEvent.setup();
        renderList({ catalogIsEmpty: true, seed: seedCompleteRow });

        // The selects are disabled and hold only a placeholder, so
        // "pick a reader and a book" would be impossible advice.
        expect(readerSelects()[0]).toBeDisabled();

        await user.click(screen.getByRole('button', { name: /save list/i }));

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(/no readers or books/i);
        expect(alert).not.toHaveTextContent(/both a reader and a book/i);
        expect(saveOrdersMock).not.toHaveBeenCalled();
      });

      it('still saves an empty list — there is nothing for the catalog to verify', async () => {
        const user = userEvent.setup();
        saveOrdersMock.mockResolvedValue({ status: 'success', savedCount: 0 });
        renderList({ catalogIsEmpty: true });

        const saveButton = screen.getByRole('button', { name: /save list/i });
        expect(saveButton).not.toHaveAttribute('aria-disabled', 'true');

        await user.click(saveButton);

        expect(saveOrdersMock).toHaveBeenCalledWith([]);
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

      expect(readerSelects()[0]).toHaveValue('');

      await user.click(screen.getByRole('button', { name: /save list/i }));

      expect(screen.getByRole('alert')).toHaveTextContent(
        /both a reader and a book/i,
      );
      expect(saveOrdersMock).not.toHaveBeenCalled();
    });

    it('sends the rows without the trailing draft and counts entries only', async () => {
      saveOrdersMock.mockResolvedValue({ status: 'success', savedCount: 1 });
      const user = userEvent.setup();
      renderList();

      await completeFirstRow(user);
      // The auto-added draft is on screen but must not reach the server
      expect(screen.getAllByRole('listitem')).toHaveLength(2);

      await user.click(screen.getByRole('button', { name: /save list/i }));

      // The same text lands in the sr-only live region too — query only the
      // visible confirmation.
      expect(
        await screen.findByText(/saved 1 entry\./i, VISIBLE_ONLY),
      ).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent(/saved 1 entry/i);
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
        await screen.findByText(/saved 1 entry\./i, VISIBLE_ONLY),
      ).toBeInTheDocument();

      await user.selectOptions(bookSelects()[0], 'b2');

      expect(
        screen.queryByText(/saved 1 entry\./i, VISIBLE_ONLY),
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

      // The user clears the list while the save is still in flight
      await user.click(screen.getByRole('button', { name: /clear all/i }));

      await act(async () => {
        resolveSave({ status: 'success', savedCount: 1 });
      });

      // Confirming a list that no longer exists would be a lie
      expect(
        screen.queryByText(/saved 1 entry\./i, VISIBLE_ONLY),
      ).not.toBeInTheDocument();
      expect(readerSelects()[0]).toHaveValue('');
    });

    it('commits the saved rows to the store and flushes them on success', async () => {
      saveOrdersMock.mockResolvedValue({ status: 'success', savedCount: 1 });
      const user = userEvent.setup();
      const store = renderList();

      await completeFirstRow(user);
      await user.click(screen.getByRole('button', { name: /save list/i }));
      await screen.findByText(/saved 1 entry\./i, VISIBLE_ONLY);

      // The snapshot is exactly the rows sent to the server — no draft
      expect(store.getState().orders.savedRows).toEqual([
        { id: 'initial-row', readerId: 'r1', bookId: 'b1' },
      ]);
      expect(flushPersistMock).toHaveBeenCalled();
    });

    it('flushes the snapshot to storage before confirming the save', async () => {
      saveOrdersMock.mockResolvedValue({ status: 'success', savedCount: 1 });
      let resolveFlush!: () => void;
      flushPersistMock.mockReturnValue(
        new Promise<void>((resolve) => {
          resolveFlush = resolve;
        }),
      );
      const user = userEvent.setup();
      const store = renderList();

      await completeFirstRow(user);
      await user.click(screen.getByRole('button', { name: /save list/i }));

      // The snapshot is committed and being written…
      await waitFor(() => expect(flushPersistMock).toHaveBeenCalled());
      expect(store.getState().orders.savedRows).toEqual([
        { id: 'initial-row', readerId: 'r1', bookId: 'b1' },
      ]);
      // …but no confirmation — visible or announced — until the write has
      // finished, so "Saved" always means the list survives an immediate
      // reload.
      expect(
        screen.queryByText(/saved 1 entry\./i, VISIBLE_ONLY),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('status')).not.toHaveTextContent(
        /saved 1 entry/i,
      );

      await act(async () => {
        resolveFlush();
      });

      expect(
        screen.getByText(/saved 1 entry\./i, VISIBLE_ONLY),
      ).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent(/saved 1 entry/i);
    });

    it('drops the confirmation entirely when the list changes during the flush', async () => {
      saveOrdersMock.mockResolvedValue({ status: 'success', savedCount: 1 });
      let resolveFlush!: () => void;
      flushPersistMock.mockReturnValue(
        new Promise<void>((resolve) => {
          resolveFlush = resolve;
        }),
      );
      const user = userEvent.setup();
      renderList();

      await completeFirstRow(user);
      await user.click(screen.getByRole('button', { name: /save list/i }));
      await waitFor(() => expect(flushPersistMock).toHaveBeenCalled());

      // The user edits while the snapshot write is still draining
      await user.selectOptions(bookSelects()[0], 'b2');

      await act(async () => {
        resolveFlush();
      });

      // Confirming would describe the pre-edit list, which no longer exists
      expect(
        screen.queryByText(/saved 1 entry\./i, VISIBLE_ONLY),
      ).not.toBeInTheDocument();
      expect(screen.getByRole('status')).not.toHaveTextContent(
        /saved 1 entry/i,
      );
    });

    it('leaves the snapshot alone and never flushes when the save is declined', async () => {
      saveOrdersMock.mockResolvedValue({
        status: 'error',
        message:
          'Some rows point at a reader or book that is no longer available. Please choose again.',
      });
      const user = userEvent.setup();
      const store = renderList();

      await completeFirstRow(user);
      await user.click(screen.getByRole('button', { name: /save list/i }));
      await screen.findByRole('alert');

      expect(store.getState().orders.savedRows).toBeNull();
      expect(flushPersistMock).not.toHaveBeenCalled();
    });

    it('leaves the snapshot alone and never flushes when the save itself fails', async () => {
      const consoleErrorSpy = jest
        .spyOn(console, 'error')
        .mockImplementation(() => {});
      saveOrdersMock.mockRejectedValue(new Error('offline'));
      const user = userEvent.setup();
      const store = renderList();

      await completeFirstRow(user);
      await user.click(screen.getByRole('button', { name: /save list/i }));
      await screen.findByRole('alert');

      expect(store.getState().orders.savedRows).toBeNull();
      expect(flushPersistMock).not.toHaveBeenCalled();

      consoleErrorSpy.mockRestore();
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
