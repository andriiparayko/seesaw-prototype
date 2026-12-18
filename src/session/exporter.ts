import { type BalanceResult, computeBalance } from '@/domain/balance';
import type { SessionEvent } from '@/domain/events';
import { applyEvent, INITIAL_SESSION_STATE, type SessionState } from '@/domain/session';
import type { StudyConfig } from '@/domain/types';

export const EXPORT_SCHEMA_VERSION = 1;

/** Balance after an event, attached so analysts need not re-implement the model. */
export interface EventOutcome {
  readonly totals: BalanceResult['totals'];
  readonly netTorque: number;
  readonly outcome: number;
  readonly boxCount: number;
}

export interface SessionExport {
  readonly schemaVersion: typeof EXPORT_SCHEMA_VERSION;
  readonly exportedAt: string;
  readonly sessionId: string | null;
  readonly config: StudyConfig;
  readonly final: SessionState & { readonly balance: BalanceResult };
  readonly events: readonly (SessionEvent & { readonly after: EventOutcome })[];
}

/** Research export: the raw log plus derived per-event balance. Everything comes from replay. */
export function buildSessionExport(
  events: readonly SessionEvent[],
  config: StudyConfig,
  exportedAt: string,
): SessionExport {
  let state = INITIAL_SESSION_STATE;
  let balance = computeBalance(state.boxes, config);

  const timeline = events.map((event) => {
    state = applyEvent(state, event, config);
    balance = computeBalance(state.boxes, config);
    const { totals, netTorque, outcome } = balance;
    return { ...event, after: { totals, netTorque, outcome, boxCount: state.boxes.length } };
  });

  return {
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt,
    sessionId: state.sessionId,
    config,
    final: { ...state, balance },
    events: timeline,
  };
}

export const exportFileName = (sessionId: string | null): string =>
  `seesaw-session-${sessionId ?? 'unknown'}.json`;
