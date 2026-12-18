export type Listener = () => void;
export type Unsubscribe = () => void;

/** Minimal observable value: compatible with React's `useSyncExternalStore`. */
export interface ReadableStore<T> {
  readonly getState: () => T;
  readonly subscribe: (listener: Listener) => Unsubscribe;
}

export interface WritableStore<T> extends ReadableStore<T> {
  readonly setState: (next: T) => void;
}

export function createStore<T>(initial: T): WritableStore<T> {
  let state = initial;
  const listeners = new Set<Listener>();

  return {
    getState: () => state,
    setState: (next) => {
      if (Object.is(next, state)) {
        return;
      }
      state = next;
      for (const listener of [...listeners]) {
        listener();
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Shallow-merges `patch` into an object store, notifying only if a field actually changed. */
export function patchStore<T extends object>(store: WritableStore<T>, patch: Partial<T>): void {
  const state = store.getState();
  const changed = (Object.keys(patch) as (keyof T)[]).some(
    (key) => !Object.is(state[key], patch[key]),
  );
  if (changed) {
    store.setState({ ...state, ...patch });
  }
}
