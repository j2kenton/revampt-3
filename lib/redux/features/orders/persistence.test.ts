/**
 * Orders persistence-boundary unit tests
 *
 * The transform is what makes the Save button the only commit point: inbound
 * it strips the in-progress rows before anything reaches storage, outbound it
 * refuses to hand the reducer a snapshot Save could not have produced.
 */

import {
  ordersPersistTransform,
  sanitizeSavedRows,
  type PersistedOrdersSlice,
} from './persistence';
import { MAX_ORDER_ROWS, type OrderRow, type OrdersState } from './types';

const row = (id: string, readerId = 'r1', bookId = 'b1'): OrderRow => ({
  id,
  readerId,
  bookId,
});

/** Runs the transform the way redux-persist does, keyed to the orders slice. */
const inbound = (slice: OrdersState) =>
  ordersPersistTransform.in(slice, 'orders', slice);
const outbound = (stored: unknown) =>
  ordersPersistTransform.out(stored as PersistedOrdersSlice, 'orders', {});

describe('sanitizeSavedRows', () => {
  it('passes a valid complete snapshot through', () => {
    const saved = [row('a'), row('b', 'r2', 'b2')];

    expect(sanitizeSavedRows(saved)).toEqual(saved);
  });

  it('rejects anything that is not an array', () => {
    expect(sanitizeSavedRows(null)).toBeNull();
    expect(sanitizeSavedRows(undefined)).toBeNull();
    expect(sanitizeSavedRows('rows')).toBeNull();
    expect(sanitizeSavedRows({ rows: [row('a')] })).toBeNull();
  });

  it('rejects the whole snapshot when a row has missing or mistyped fields', () => {
    expect(sanitizeSavedRows([row('a'), { id: 'b', readerId: 'r1' }])).toBeNull();
    expect(
      sanitizeSavedRows([{ id: 42, readerId: 'r1', bookId: 'b1' }]),
    ).toBeNull();
    expect(
      sanitizeSavedRows([{ id: 'a', readerId: 7, bookId: 'b1' }]),
    ).toBeNull();
    expect(sanitizeSavedRows([row('a'), 'not-a-row'])).toBeNull();
  });

  it('rejects incomplete rows — Save never writes them', () => {
    expect(sanitizeSavedRows([row('a', 'r1', '')])).toBeNull();
    expect(
      sanitizeSavedRows([{ id: 'a', readerId: null, bookId: 'b1' }]),
    ).toBeNull();
  });

  it('rejects duplicate row ids', () => {
    expect(sanitizeSavedRows([row('a'), row('a', 'r2', 'b2')])).toBeNull();
  });

  it('rejects a list longer than the row ceiling', () => {
    const oversized = Array.from({ length: MAX_ORDER_ROWS + 1 }, (_, index) =>
      row(`row-${index}`),
    );

    expect(sanitizeSavedRows(oversized)).toBeNull();
  });
});

describe('ordersPersistTransform', () => {
  it('serializes only the saved snapshot, never the working rows', () => {
    const slice: OrdersState = {
      rows: [row('draft', 'r2', 'b2'), { id: 'blank', readerId: null, bookId: null }],
      savedRows: [row('a')],
    };

    const stored = inbound(slice);

    expect(stored).toEqual({ savedRows: [row('a')] });
    expect(stored).not.toHaveProperty('rows');
  });

  it('maps a legacy auto-saved entry to an empty snapshot', () => {
    // The pre-Save-button shape: drafts under `rows`, no `savedRows`
    expect(outbound({ rows: [row('a')] })).toEqual({ savedRows: null });
  });

  it('rejects a corrupted snapshot', () => {
    expect(
      outbound({ savedRows: [{ id: 'a', readerId: 42, bookId: 'b1' }] }),
    ).toEqual({ savedRows: null });
  });

  it('passes a valid stored snapshot through', () => {
    expect(outbound({ savedRows: [row('a')] })).toEqual({
      savedRows: [row('a')],
    });
  });
});
