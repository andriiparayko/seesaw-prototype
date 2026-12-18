import type { SessionEvent } from './events';
import { DomainError } from './errors';
import type { Box, BoxId, StudyConfig } from './types';

export interface SessionState {
  readonly sessionId: string | null;
  readonly phaseIndex: number;
  readonly completed: boolean;
  /** Boxes in creation order (order matters for deterministic replay). */
  readonly boxes: readonly Box[];
}

export const INITIAL_SESSION_STATE: SessionState = {
  sessionId: null,
  phaseIndex: 0,
  completed: false,
  boxes: [],
};

export function findBox(state: SessionState, id: BoxId): Box | undefined {
  return state.boxes.find((b) => b.id === id);
}

export function requireBox(state: SessionState, id: BoxId): Box {
  const box = findBox(state, id);
  if (!box) {
    throw new DomainError(`Unknown box "${id}"`);
  }
  return box;
}

const replaceBox = (state: SessionState, next: Box): SessionState => ({
  ...state,
  boxes: state.boxes.map((b) => (b.id === next.id ? next : b)),
});

type BoxChanges = Extract<SessionEvent, { type: 'box_updated' }>['changes'];

/** Explicit merge: `exactOptionalPropertyTypes` forbids spreading a partial over a Box. */
const withChanges = (box: Box, changes: BoxChanges): Box => ({
  ...box,
  label: changes.label ?? box.label,
  side: changes.side ?? box.side,
  sizeId: changes.sizeId ?? box.sizeId,
  distance: changes.distance ?? box.distance,
});

/** Pure reducer: the single place where events change state. */
export function applyEvent(
  state: SessionState,
  event: SessionEvent,
  config: StudyConfig,
): SessionState {
  switch (event.type) {
    case 'session_started':
      return { ...INITIAL_SESSION_STATE, sessionId: event.sessionId };
    case 'box_created':
      return { ...state, boxes: [...state.boxes, event.box] };
    case 'box_updated':
      return replaceBox(state, withChanges(requireBox(state, event.id), event.changes));
    case 'box_moved':
      return replaceBox(state, { ...requireBox(state, event.id), distance: event.distance });
    case 'box_removed':
      return { ...state, boxes: state.boxes.filter((b) => b.id !== event.id) };
    case 'phase_finished': {
      const phaseIndex = state.phaseIndex + 1;
      return { ...state, phaseIndex, completed: phaseIndex >= config.phases.length };
    }
    case 'session_resumed':
    case 'visibility_changed':
      return state;
  }
}

export function replay(events: readonly SessionEvent[], config: StudyConfig): SessionState {
  return events.reduce((state, event) => applyEvent(state, event, config), INITIAL_SESSION_STATE);
}
