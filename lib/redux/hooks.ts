import { useContext } from 'react';

import { useDispatch, useSelector, TypedUseSelectorHook } from 'react-redux';

import { StoreReadyContext } from './StoreReadyContext';
import type { RootState, AppDispatch } from './store';

// Pre-typed hooks for better TypeScript support
export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

/**
 * Whether the store holds the user's real state yet.
 *
 * `ReduxProvider` starts rehydration after mount (so the server render and
 * the first client render agree), which leaves a brief window where the UI is
 * interactive but still showing initial state. An edit made in that window is
 * silently discarded: redux-persist's default reconciler only skips a slice
 * that the *REHYDRATE action itself* changed, so a user's edit is hard
 * overwritten by the inbound persisted slice. Components that write to a
 * persisted slice should refuse to do so until this is true.
 */
export function useIsStoreReady(): boolean {
  return useContext(StoreReadyContext);
}
