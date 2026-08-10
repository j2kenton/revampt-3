/**
 * Persistence round-trip tests
 *
 * Runs the real redux-persist pipeline — `createPersistConfig` over an
 * in-memory storage stub — to prove the two halves of the Save-button
 * contract at the storage boundary itself: drafts are never serialized, and
 * only a Save-committed snapshot survives a "reload" (a second store
 * bootstrapped over the same storage).
 *
 * Note redux-persist's double JSON encoding: the root record is a JSON object
 * whose per-slice values are themselves JSON strings.
 */

import {
  legacy_createStore as createStore,
  type AnyAction,
  type Reducer,
} from 'redux';
import { persistReducer, persistStore } from 'redux-persist';

import {
  addRow,
  markSaved,
  setBook,
  setReader,
} from './features/orders/actions';
import type { OrderRow } from './features/orders/types';
import { rootReducer, type RootState } from './rootReducer';
import { createPersistConfig } from './store';

const STORAGE_KEY = 'persist:root';

function createMemoryStorage(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed));

  return {
    data,
    storage: {
      getItem: (key: string) => Promise.resolve(data.get(key) ?? null),
      setItem: (key: string, value: string) => {
        data.set(key, value);
        return Promise.resolve();
      },
      removeItem: (key: string) => {
        data.delete(key);
        return Promise.resolve();
      },
    },
  };
}

type MemoryStorage = ReturnType<typeof createMemoryStorage>['storage'];

/** Builds a persisted store the way store.ts does and waits for rehydration. */
async function bootstrapStore(storage: MemoryStorage) {
  const persistedReducer = persistReducer(
    createPersistConfig(storage),
    rootReducer as unknown as Reducer<RootState, AnyAction>,
  ) as unknown as Reducer<RootState, AnyAction>;

  const store = createStore(persistedReducer);
  const persistor = persistStore(store, {
    manualPersist: true,
  } as unknown as Parameters<typeof persistStore>[1]);

  await new Promise<void>((resolve) => {
    const settleIfBootstrapped = () => {
      if (persistor.getState().bootstrapped) {
        unsubscribe();
        resolve();
      }
    };
    const unsubscribe = persistor.subscribe(settleIfBootstrapped);

    persistor.persist();
    settleIfBootstrapped();
  });

  return { store, persistor };
}

/** The stored orders slice, decoded through both JSON layers. */
function storedOrders(data: Map<string, string>): Record<string, unknown> {
  const root = JSON.parse(data.get(STORAGE_KEY) ?? '{}') as Record<
    string,
    string
  >;

  return JSON.parse(root.orders) as Record<string, unknown>;
}

const CLEAN_START = [{ id: 'initial-row', readerId: null, bookId: null }];

describe('orders persistence round trip', () => {
  it('never serializes in-progress edits', async () => {
    const { storage, data } = createMemoryStorage();
    const { store, persistor } = await bootstrapStore(storage);

    store.dispatch(setReader('initial-row', 'r1'));
    store.dispatch(setBook('initial-row', 'b1'));
    store.dispatch(addRow());
    await persistor.flush();

    const orders = storedOrders(data);
    expect(orders).not.toHaveProperty('rows');
    expect(orders.savedRows).toBeNull();
  });

  it('makes a saved list durable across a reload', async () => {
    const saved: OrderRow[] = [{ id: 'initial-row', readerId: 'r1', bookId: 'b1' }];
    const { storage } = createMemoryStorage();

    const first = await bootstrapStore(storage);
    first.store.dispatch(setReader('initial-row', 'r1'));
    first.store.dispatch(setBook('initial-row', 'b1'));
    first.store.dispatch(markSaved(saved));
    await first.persistor.flush();

    // "Reload": a second store bootstrapped over the same storage
    const second = await bootstrapStore(storage);

    expect(second.store.getState().orders.rows).toEqual(saved);
    expect(second.store.getState().orders.savedRows).toEqual(saved);
  });

  it('never rehydrates stale legacy auto-saved drafts', async () => {
    // The pre-Save-button storage shape: drafts persisted under `rows`
    const { storage } = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        orders: JSON.stringify({
          rows: [{ id: 'legacy', readerId: 'r1', bookId: 'b1' }],
        }),
        _persist: JSON.stringify({ version: -1, rehydrated: true }),
      }),
    });

    const { store } = await bootstrapStore(storage);

    expect(store.getState().orders.rows).toEqual(CLEAN_START);
    expect(store.getState().orders.savedRows).toBeNull();
  });

  it('never rehydrates a corrupted snapshot', async () => {
    const { storage } = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        orders: JSON.stringify({
          savedRows: [{ id: 'a', readerId: 42 }],
        }),
        _persist: JSON.stringify({ version: -1, rehydrated: true }),
      }),
    });

    const { store } = await bootstrapStore(storage);

    expect(store.getState().orders.rows).toEqual(CLEAN_START);
    expect(store.getState().orders.savedRows).toBeNull();
  });
});
