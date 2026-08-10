// 😁 Excuse the naming here. I admit that my point may be just a tiny bit subjective but I have Josh Comeau on my side so there! 🤪
import {
  legacy_createStore as classicTimelessOriginalAndStillTheBestPatternCreateStore,
  StoreEnhancer,
  Reducer,
  AnyAction,
} from 'redux';
import {
  persistStore,
  persistReducer,
  Persistor,
  type PersistConfig,
} from 'redux-persist';
import storage from 'redux-persist/lib/storage'; // defaults to localStorage for web
import { ordersPersistTransform } from './features/orders/persistence';
import { rootReducer, RootState } from './rootReducer';

// Extend Window interface for Redux DevTools
declare global {
  interface Window {
    __REDUX_DEVTOOLS_EXTENSION__?: () => StoreEnhancer;
  }
}

/**
 * Redux Persist configuration, as a factory so tests can run the identical
 * pipeline (whitelist + transforms) over an in-memory storage stub.
 *
 * `orders` stays whitelisted, but its transform serializes only the
 * Save-committed `savedRows` snapshot — in-progress edits never reach
 * storage, so the Save button is the single commit point.
 */
export const createPersistConfig = (
  storageEngine: PersistConfig<RootState>['storage'],
): PersistConfig<RootState> => ({
  key: 'root',
  storage: storageEngine,
  whitelist: ['counter', 'auth', 'orders'], // Specify which reducers to persist
  // blacklist: [], // Specify which reducers NOT to persist
  transforms: [ordersPersistTransform],
});

const persistConfig = createPersistConfig(storage);

/**
 * Wrap the root reducer with persistReducer.
 * The double type assertion (through 'unknown') is necessary due to redux-persist's
 * type inference limitations with combineReducers. This is a known issue
 * in the redux-persist library (see: https://github.com/rt2zz/redux-persist/issues/1140)
 * The assertion is safe as persistReducer preserves the state shape at runtime.
 */
const persistedReducer = persistReducer(
  persistConfig,
  rootReducer as unknown as Reducer<RootState, AnyAction>,
) as unknown as Reducer<RootState, AnyAction>;

// Create the Redux store with DevTools support (development only)
const enhancer =
  process.env.NODE_ENV === 'development' &&
  typeof window !== 'undefined' &&
  window.__REDUX_DEVTOOLS_EXTENSION__
    ? window.__REDUX_DEVTOOLS_EXTENSION__()
    : undefined;

// Store factory function for SSR compatibility.
// See comment on first line of this file 😏
export const initializeStore = () =>
  classicTimelessOriginalAndStillTheBestPatternCreateStore(
    persistedReducer,
    undefined,
    enhancer,
  );

// Create and export the store instance
export const store = initializeStore();

// Create and export the persistor.
// `manualPersist` defers rehydration until ReduxProvider calls
// `persistor.persist()` after mount: the server render and the first client
// render must both see initial state, or hydration would mismatch whenever
// localStorage holds a previous session. The option exists at runtime but is
// missing from redux-persist v6's bundled types, hence the cast.
export const persistor: Persistor = persistStore(store, {
  manualPersist: true,
} as unknown as Parameters<typeof persistStore>[1]);

/**
 * Awaits redux-persist writing every staged change to storage.
 *
 * Safe to call before `persistor.persist()` has run (SSR, or tests over a
 * plain store): FLUSH with no persistoid set up resolves immediately as a
 * no-op instead of throwing.
 */
export const flushPersist = async (): Promise<void> => {
  await persistor.flush();
};

/**
 * The state the server renders from, and therefore the snapshot React has to
 * hydrate against.
 *
 * Passed to `<Provider serverState>`: without it, react-redux uses the *live*
 * store as its server snapshot, so a rehydration landing before a Suspense
 * boundary hydrates would make the client render diverge from the delivered
 * HTML. With it, the hydration pass always reads initial state and the real
 * state arrives on the render straight after.
 */
// No slice handles this action, so every reducer falls through to its initial
// state. The cast is needed because combineReducers narrows the action type to
// the union of the slices' own actions.
const INITIAL_SNAPSHOT_ACTION = {
  type: '@@root/INITIAL_SNAPSHOT',
} as unknown as Parameters<typeof rootReducer>[1];

export const initialRootState: RootState = rootReducer(
  undefined,
  INITIAL_SNAPSHOT_ACTION,
);

// Export types for TypeScript
export type AppDispatch = typeof store.dispatch;
export type { RootState };
