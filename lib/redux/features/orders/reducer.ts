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
      return initialState;
    default:
      return state;
  }
};
