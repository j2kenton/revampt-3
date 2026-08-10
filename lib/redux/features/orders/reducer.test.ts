/**
 * Orders reducer unit tests
 *
 * The reducer owns the rules the UI only hints at (never-empty list, no
 * cross-row edits), so they are asserted here rather than through the DOM.
 */

import { addRow, deleteRow, resetRows, setBook, setReader } from './actions';
import { ordersReducer } from './reducer';
import { MAX_ORDER_ROWS, type OrdersAction, type OrdersState } from './types';

/** An action from some other slice, as the store would deliver it. */
const FOREIGN_ACTION = { type: 'counter/increment' } as unknown as OrdersAction;

const initial = (): OrdersState => ordersReducer(undefined, FOREIGN_ACTION);

/** Two-row state with known ids, for the cases that need a neighbour. */
function twoRows(): { state: OrdersState; firstId: string; secondId: string } {
  const add = addRow();
  const state = ordersReducer(initial(), add);

  return {
    state,
    firstId: state.rows[0].id,
    secondId: add.payload.rowId,
  };
}

describe('ordersReducer', () => {
  it('starts with exactly one empty row', () => {
    expect(initial().rows).toEqual([
      { id: 'initial-row', readerId: null, bookId: null },
    ]);
  });

  it('returns the same state for an unknown action', () => {
    const state = initial();

    expect(ordersReducer(state, FOREIGN_ACTION)).toBe(state);
  });

  describe('addRow', () => {
    it('appends an empty row with the id from the action', () => {
      const action = addRow();
      const state = ordersReducer(initial(), action);

      expect(state.rows).toHaveLength(2);
      expect(state.rows[1]).toEqual({
        id: action.payload.rowId,
        readerId: null,
        bookId: null,
      });
    });

    it('leaves existing rows untouched', () => {
      const { state, firstId } = twoRows();
      const withReader = ordersReducer(state, setReader(firstId, 'r1'));
      const withExtraRow = ordersReducer(withReader, addRow());

      expect(withExtraRow.rows[0].readerId).toBe('r1');
    });

    it('refuses to grow past the row ceiling', () => {
      const full = Array.from({ length: MAX_ORDER_ROWS }).reduce<OrdersState>(
        (state) => ordersReducer(state, addRow()),
        initial(),
      );

      expect(full.rows).toHaveLength(MAX_ORDER_ROWS);
      // Enforced in state, so no dispatch path can exceed the save contract
      expect(ordersReducer(full, addRow())).toBe(full);
    });
  });

  describe('deleteRow', () => {
    it('removes the requested row', () => {
      const { state, firstId, secondId } = twoRows();

      expect(ordersReducer(state, deleteRow(firstId)).rows).toEqual([
        { id: secondId, readerId: null, bookId: null },
      ]);
    });

    it('refuses to delete the last remaining row', () => {
      const state = initial();

      expect(ordersReducer(state, deleteRow(state.rows[0].id))).toBe(state);
    });

    it('ignores an id that is no longer in the list', () => {
      const { state } = twoRows();

      expect(ordersReducer(state, deleteRow('already-gone'))).toBe(state);
    });
  });

  describe('setReader / setBook', () => {
    it('updates only the targeted row', () => {
      const { state, firstId, secondId } = twoRows();
      const next = ordersReducer(state, setReader(firstId, 'r1'));

      expect(next.rows[0]).toEqual({
        id: firstId,
        readerId: 'r1',
        bookId: null,
      });
      expect(next.rows[1]).toEqual({
        id: secondId,
        readerId: null,
        bookId: null,
      });
    });

    it('keeps the reader when the book changes', () => {
      const { state, firstId } = twoRows();
      const next = ordersReducer(
        ordersReducer(state, setReader(firstId, 'r1')),
        setBook(firstId, 'b1'),
      );

      expect(next.rows[0]).toEqual({
        id: firstId,
        readerId: 'r1',
        bookId: 'b1',
      });
    });

    it('allows the same reader on more than one row', () => {
      const { state, firstId, secondId } = twoRows();
      const next = ordersReducer(
        ordersReducer(state, setReader(firstId, 'r1')),
        setReader(secondId, 'r1'),
      );

      expect(next.rows.map((row) => row.readerId)).toEqual(['r1', 'r1']);
    });

    it('ignores an unknown row id without cloning state', () => {
      const { state } = twoRows();

      expect(ordersReducer(state, setReader('nope', 'r1'))).toBe(state);
      expect(ordersReducer(state, setBook('nope', 'b1'))).toBe(state);
    });
  });

  describe('resetRows', () => {
    it('restores a single empty row', () => {
      const { state, firstId } = twoRows();
      const dirty = ordersReducer(state, setReader(firstId, 'r1'));

      expect(ordersReducer(dirty, resetRows()).rows).toEqual([
        { id: 'initial-row', readerId: null, bookId: null },
      ]);
    });
  });
});
