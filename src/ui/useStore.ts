import { useSyncExternalStore } from 'react';
import type { ReadableStore } from '@/shared/store';

/**
 * Subscribes a component to a store. The selector must return a stable value (a primitive or
 * an existing reference), otherwise React will re-render forever.
 */
export function useStore<T, S = T>(
  store: ReadableStore<T>,
  selector: (state: T) => S = (state) => state as unknown as S,
): S {
  return useSyncExternalStore(store.subscribe, () => selector(store.getState()));
}
