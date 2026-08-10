// Action Type Enum
export enum OrdersActionType {
  ADD_ROW = 'orders/addRow',
  DELETE_ROW = 'orders/deleteRow',
  SET_READER = 'orders/setReader',
  SET_BOOK = 'orders/setBook',
  RESET_ROWS = 'orders/resetRows',
}

/**
 * Upper bound on rows in one list — this is a hand-built list, not a bulk
 * import. Enforced in the reducer so no dispatch path can exceed it, and
 * re-checked by the save action, whose payload is client-controlled.
 */
export const MAX_ORDER_ROWS = 100;

// A single order row: one reader paired with one book
export interface OrderRow {
  id: string;
  readerId: string | null;
  bookId: string | null;
}

// State Type
export interface OrdersState {
  rows: OrderRow[];
}

// Action Types
export type AddRowAction = {
  type: OrdersActionType.ADD_ROW;
  payload: { rowId: string };
};

export type DeleteRowAction = {
  type: OrdersActionType.DELETE_ROW;
  payload: { rowId: string };
};

export type SetReaderAction = {
  type: OrdersActionType.SET_READER;
  payload: { rowId: string; readerId: string };
};

export type SetBookAction = {
  type: OrdersActionType.SET_BOOK;
  payload: { rowId: string; bookId: string };
};

export type ResetRowsAction = {
  type: OrdersActionType.RESET_ROWS;
};

// Union of all orders actions
export type OrdersAction =
  | AddRowAction
  | DeleteRowAction
  | SetReaderAction
  | SetBookAction
  | ResetRowsAction;
