import { OrderRow, OrdersState, OrdersAction, OrdersActionType } from './types';

// Fixed literal id so initialState is identical on server and client
// (a random id here would cause a hydration mismatch).
const emptyRow = (id: string): OrderRow => ({
  id,
  readerId: null,
  bookId: null,
});

// Initial State: exactly one empty row — the screen never starts empty
const initialState: OrdersState = {
  rows: [emptyRow('initial-row')],
};

// Reducer
export const ordersReducer = (
  state = initialState,
  action: OrdersAction,
): OrdersState => {
  switch (action.type) {
    case OrdersActionType.ADD_ROW:
      return {
        ...state,
        rows: [...state.rows, emptyRow(action.payload.rowId)],
      };
    case OrdersActionType.DELETE_ROW:
      // Never-empty rule: deleting the last remaining row is a no-op
      if (state.rows.length === 1) {
        return state;
      }
      return {
        ...state,
        rows: state.rows.filter((row) => row.id !== action.payload.rowId),
      };
    case OrdersActionType.SET_READER:
      return {
        ...state,
        rows: state.rows.map((row) =>
          row.id === action.payload.rowId
            ? { ...row, readerId: action.payload.readerId }
            : row,
        ),
      };
    case OrdersActionType.SET_BOOK:
      return {
        ...state,
        rows: state.rows.map((row) =>
          row.id === action.payload.rowId
            ? { ...row, bookId: action.payload.bookId }
            : row,
        ),
      };
    case OrdersActionType.RESET_ROWS:
      return initialState;
    default:
      return state;
  }
};
