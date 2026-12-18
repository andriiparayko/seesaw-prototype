import type { SessionEvent } from '@/domain/events';

/** Monotonic clock in milliseconds (performance.now in the browser, fake in tests). */
export interface Clock {
  now(): number;
}

/** Persistence port; swap localStorage for IndexedDB or a backend without touching the store. */
export interface SessionRepository {
  load(): SessionEvent[] | null;
  save(events: readonly SessionEvent[]): void;
  clear(): void;
}

export const browserClock: Clock = { now: () => performance.now() };

export const isoNow = (): string => new Date().toISOString();

export const randomId = (): string => crypto.randomUUID();

export function createMemoryRepository(initial: SessionEvent[] | null = null): SessionRepository {
  let stored = initial;
  return {
    load: () => stored,
    save: (events) => {
      stored = [...events];
    },
    clear: () => {
      stored = null;
    },
  };
}
