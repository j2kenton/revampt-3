import { REHYDRATE } from 'redux-persist';

import { sanitizeSavedRows } from './persistence';
import {
  MAX_ORDER_ROWS,
  OrderRow,
  OrdersState,
  OrdersAction,
  OrdersActionType,
} from './types';

/** Fields a row can be edited through — `id` is assigned once and never moves. */
type OrderRowPatch = Partial<Omit<OrderRow, 'id'>>;

const emptyRow = (id: string): OrderRow => ({
  id,
  readerId: null,
  bookId: null,
});

// Fixed literal id so initialState is identical on server and client
// (a random id here would cause a hydration mismatch). Exported so the UI can
// target the surviving row (e.g. to move focus after a reset).
export const INITIAL_ROW_ID = 'initial-row';

// Initial State: exactly one empty row — the screen never starts empty
const initialState: OrdersState = {
  rows: [emptyRow(INITIAL_ROW_ID)],
  savedRows: null,
};

/**
 * Shared row update. Returns the *same* state object when the id matches
 * nothing, so a stale dispatch can't trigger a pointless re-render.
 */
const patchRow = (
  state: OrdersState,
  rowId: string,
  patch: OrderRowPatch,
): OrdersState => {
  if (!state.rows.some((row) => row.id === rowId)) {
    return state;
  }

  return {
    ...state,
    rows: state.rows.map((row) =>
      row.id === rowId ? { ...row, ...patch } : row,
    ),
  };
};

// Reducer
export const ordersReducer = (
  state = initialState,
  action: OrdersAction,
): OrdersState => {
  switch (action.type) {
    case OrdersActionType.ADD_ROW:
      // Ceiling rule, mirroring the never-empty rule below: enforced in state
      // so the save contract can't be exceeded through any dispatch path.
      if (state.rows.length >= MAX_ORDER_ROWS) {
        return state;
      }

      return {
        ...state,
        rows: [...state.rows, emptyRow(action.payload.rowId)],
      };
    case OrdersActionType.DELETE_ROW: {
      // Never-empty rule: deleting the last remaining row is a no-op. Enforced
      // here and not only in the UI, so no dispatch path can empty the list.
      if (
        state.rows.length === 1 ||
        !state.rows.some((row) => row.id === action.payload.rowId)
      ) {
        return state;
      }

      return {
        ...state,
        rows: state.rows.filter((row) => row.id !== action.payload.rowId),
      };
    }
    case OrdersActionType.SET_READER:
      return patchRow(state, action.payload.rowId, {
        readerId: action.payload.readerId,
      });
    case OrdersActionType.SET_BOOK:
      return patchRow(state, action.payload.rowId, {
        bookId: action.payload.bookId,
      });
    case OrdersActionType.RESET_ROWS:
      // Clear all clears the *screen*, not the persisted snapshot: no dispatch
      // path may change what is in storage without a Save click.
      return { ...initialState, savedRows: state.savedRows };
    case OrdersActionType.MARK_SAVED:
      return { ...state, savedRows: action.payload.rows };
    case REHYDRATE: {
      // redux-persist's autoMergeLevel1 hard-sets any persisted slice the
      // reducer left untouched during REHYDRATE. Returning a fresh reference
      // on every branch marks this slice as reducer-managed, so stale or
      // legacy inbound `orders` state (old auto-saved drafts, corrupted
      // snapshots) can never be hard-set over the running state.
      const savedRows = sanitizeSavedRows(action.payload?.orders?.savedRows);

      if (savedRows === null) {
        return { ...state };
      }

      // A saved snapshot of zero rows is a real save, not "never saved" — the
      // screen still needs its one blank row, but `savedRows` must stay `[]`
      // rather than falling back to the `null` of a fresh install.
      return {
        rows: savedRows.length > 0 ? savedRows : [emptyRow(INITIAL_ROW_ID)],
        savedRows,
      };
    }
    default:
      return state;
  }
};
