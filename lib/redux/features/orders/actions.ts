import { createId } from '@/lib/utils/createId';

import {
  OrdersActionType,
  AddRowAction,
  DeleteRowAction,
  SetReaderAction,
  SetBookAction,
  ResetRowsAction,
} from './types';

// Action Creators

// The id is generated here (at dispatch time) rather than in the reducer, both
// to keep the reducer pure and so the caller can read the new row's id off the
// action — the Orders list uses it to move focus to the row it just created.
export const addRow = (): AddRowAction => ({
  type: OrdersActionType.ADD_ROW,
  payload: { rowId: createId() },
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
