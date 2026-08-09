import {
  OrdersActionType,
  AddRowAction,
  DeleteRowAction,
  SetReaderAction,
  SetBookAction,
  ResetRowsAction,
} from './types';

// Action Creators

// The id is generated here (at dispatch time) so it stays stable across
// persist/rehydrate — the reducer must stay pure.
export const addRow = (): AddRowAction => ({
  type: OrdersActionType.ADD_ROW,
  payload: { rowId: crypto.randomUUID() },
});

export const deleteRow = (rowId: string): DeleteRowAction => ({
  type: OrdersActionType.DELETE_ROW,
  payload: { rowId },
});

export const setReader = (
  rowId: string,
  readerId: string,
): SetReaderAction => ({
  type: OrdersActionType.SET_READER,
  payload: { rowId, readerId },
});

export const setBook = (rowId: string, bookId: string): SetBookAction => ({
  type: OrdersActionType.SET_BOOK,
  payload: { rowId, bookId },
});

export const resetRows = (): ResetRowsAction => ({
  type: OrdersActionType.RESET_ROWS,
});
