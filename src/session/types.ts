import type { BalanceResult } from '@/domain/balance';
import type { SessionEvent } from '@/domain/events';
import type { SessionState } from '@/domain/session';
import type { StudyConfig } from '@/domain/types';
import type { Clock, SessionRepository } from './ports';

/** Immutable view of the session handed to subscribers (React, the game). */
export interface SessionSnapshot {
  readonly events: readonly SessionEvent[];
  readonly state: SessionState;
  readonly balance: BalanceResult;
}

export interface SessionStoreDeps {
  readonly config: StudyConfig;
  readonly repository: SessionRepository;
  readonly clock: Clock;
  /** ISO 8601 wall-clock timestamp. */
  readonly wallClock: () => string;
  readonly newId: () => string;
}
