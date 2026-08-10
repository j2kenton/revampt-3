'use client';

import { useEffect, useState } from 'react';

import { Provider } from 'react-redux';

import { initialRootState, persistor, store } from './store';
import { StoreReadyContext } from './StoreReadyContext';

interface ReduxProviderProps {
  children: React.ReactNode;
}

/**
 * ReduxProvider with redux-persist integration.
 *
 * Deliberately no PersistGate: gating the tree on rehydration blanks the
 * server-rendered HTML of every route (the gate renders its `loading`
 * fallback until the client store is rehydrated). Instead the store starts
 * from initial state on the server AND on the first client render — so
 * hydration matches — and rehydration is kicked off after mount, at which
 * point any persisted state (e.g. saved order rows) replaces the initial
 * state.
 *
 * Two things keep that safe. `serverState` pins the hydration snapshot to
 * initial state, so a rehydration that lands while a Suspense boundary is
 * still hydrating cannot make the client diverge from the HTML. And
 * `StoreReadyContext` stays `false` until the persistor reports bootstrapped,
 * so components that write to a persisted slice can refuse edits that
 * REHYDRATE would otherwise overwrite.
 */
export function ReduxProvider({ children }: ReduxProviderProps) {
  const [isStoreReady, setIsStoreReady] = useState(false);

  useEffect(() => {
    const markReadyWhenBootstrapped = () => {
      if (persistor.getState().bootstrapped) {
        setIsStoreReady(true);
      }
    };

    const unsubscribe = persistor.subscribe(markReadyWhenBootstrapped);

    // Deferred by `manualPersist` in store.ts.
    persistor.persist();
    // Covers storage that resolved before the subscription was in place.
    markReadyWhenBootstrapped();

    return unsubscribe;
  }, []);

  return (
    <StoreReadyContext.Provider value={isStoreReady}>
      <Provider store={store} serverState={initialRootState}>
        {children}
      </Provider>
    </StoreReadyContext.Provider>
  );
}
