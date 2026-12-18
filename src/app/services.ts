import { DEFAULT_STUDY_CONFIG } from '@/config/studyConfig';
import type { StudyConfig } from '@/domain/types';
import { createInteractionStore, type InteractionStore } from '@/game/interactionStore';
import { createLocalStorageRepository } from '@/session/localStorageRepository';
import { browserClock, isoNow, randomId } from '@/session/ports';
import { SessionStore } from '@/session/SessionStore';

export interface AppServices {
  readonly config: StudyConfig;
  readonly session: SessionStore;
  readonly interaction: InteractionStore;
}

/**
 * Composition root. Created once, outside React, so StrictMode double-mounting never opens two
 * sessions. Swap config/repository here to point the app at a real study backend.
 */
export function createServices(config: StudyConfig = DEFAULT_STUDY_CONFIG): AppServices {
  return {
    config,
    session: SessionStore.open({
      config,
      repository: createLocalStorageRepository(),
      clock: browserClock,
      wallClock: isoNow,
      newId: randomId,
    }),
    interaction: createInteractionStore(),
  };
}
