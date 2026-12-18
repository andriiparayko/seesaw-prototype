import { type SessionEvent, sessionLogSchema } from '@/domain/events';
import type { SessionRepository } from './ports';

const STORAGE_KEY = 'seesaw:session:v1';

/**
 * Saves the whole log after every event so a closed tab or crash never loses data.
 * Stored data is untrusted: it is schema-validated and discarded if corrupt.
 */
export function createLocalStorageRepository(
  storage: Storage = window.localStorage,
  key = STORAGE_KEY,
): SessionRepository {
  return {
    load(): SessionEvent[] | null {
      const raw = storage.getItem(key);
      if (raw === null) {
        return null;
      }
      try {
        const parsed = sessionLogSchema.safeParse(JSON.parse(raw));
        if (parsed.success) {
          return parsed.data;
        }
        console.warn('Discarding invalid stored session', parsed.error.issues);
      } catch (error) {
        console.warn('Discarding unreadable stored session', error);
      }
      return null;
    },
    save(events) {
      try {
        storage.setItem(key, JSON.stringify(events));
      } catch (error) {
        // Quota or privacy-mode failures must never break the task itself.
        console.error('Could not persist session', error);
      }
    },
    clear() {
      storage.removeItem(key);
    },
  };
}
