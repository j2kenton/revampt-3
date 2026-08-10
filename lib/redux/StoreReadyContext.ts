'use client';

import { createContext } from 'react';

/**
 * Whether the Redux store holds the user's real, rehydrated state.
 *
 * This is deliberately a context rather than something derived from store
 * state: with `manualPersist`, `persistReducer` passes straight through to the
 * base reducer until PERSIST is dispatched (`if (!_persist) return
 * baseReducer(...)`), so the store carries no rehydration metadata at all
 * during the window that most needs guarding. Absence of metadata is not
 * evidence of readiness.
 *
 * Defaults to `true` for trees rendered without `ReduxProvider` — a bare
 * `<Provider store={…}>`, as unit tests use, has no persistence to wait for.
 * The real app always renders through `ReduxProvider`, which supplies `false`
 * until redux-persist reports the store bootstrapped.
 */
export const StoreReadyContext = createContext(true);
