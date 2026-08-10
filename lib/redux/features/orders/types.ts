import { REHYDRATE } from 'redux-persist';

// Action Type Enum
export enum OrdersActionType {
  ADD_ROW = 'orders/addRow',
  DELETE_ROW = 'orders/deleteRow',
  SET_READER = 'orders/setReader',
  SET_BOOK = 'orders/setBook',
  RESET_ROWS = 'orders/resetRows',
  MARK_SAVED = 'orders/markSaved',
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
  /**
   * The last list committed by the Save button — the only orders data that is
   * ever persisted. Null until the first successful save.
   */
  savedRows: OrderRow[] | null;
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

export type MarkSavedAction = {
  type: OrdersActionType.MARK_SAVED;
  payload: { rows: OrderRow[] };
};

/**
 * redux-persist's REHYDRATE as this slice sees it: the payload is the whole
 * inbound root state (already run through the outbound persist transform), so
 * only the orders fragment is named — and typed `unknown`, because storage
 * contents are untrusted until sanitized.
 */
export type OrdersRehydrateAction = {
  type: typeof REHYDRATE;
  payload?: { orders?: { savedRows?: unknown } };
};

// Union of all orders actions
export type OrdersAction =
  | AddRowAction
  | DeleteRowAction
  | SetReaderAction
  | SetBookAction
  | ResetRowsAction
  | MarkSavedAction
  | OrdersRehydrateAction;
