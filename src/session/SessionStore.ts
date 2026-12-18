import { computeBalance } from '@/domain/balance';
import { MOVE_EPSILON } from '@/domain/constants';
import { DomainError } from '@/domain/errors';
import type { MoveCause, SessionEvent, SessionEventInput } from '@/domain/events';
import { clampDistance, findFreeDistance } from '@/domain/geometry';
import { applyEvent, replay, requireBox, type SessionState } from '@/domain/session';
import type { Box, BoxDraft, BoxId, StudyConfig } from '@/domain/types';
import { hasErrors, normaliseDraft, validateDraft } from '@/domain/validation';
import { createStore, type ReadableStore, type WritableStore } from '@/shared/store';
import type { SessionSnapshot, SessionStoreDeps } from './types';

const hasMoved = (from: number, to: number): boolean => Math.abs(to - from) > MOVE_EPSILON;

type BoxChanges = Partial<Omit<Box, 'id'>>;

/** Only the fields that actually differ; distance changes below the jitter threshold are ignored. */
function changedFields(box: Box, next: Omit<Box, 'id'>): BoxChanges {
  const changes: { -readonly [K in keyof BoxChanges]: BoxChanges[K] } = {};
  if (next.label !== box.label) {
    changes.label = next.label;
  }
  if (next.side !== box.side) {
    changes.side = next.side;
  }
  if (next.sizeId !== box.sizeId) {
    changes.sizeId = next.sizeId;
  }
  if (hasMoved(box.distance, next.distance)) {
    changes.distance = next.distance;
  }
  return changes;
}

const lastEventTime = (events: readonly SessionEvent[]): number => events.at(-1)?.t ?? 0;

/**
 * Application service for one participant session: turns commands into validated events,
 * appends them to the log, persists it and exposes an immutable snapshot to subscribers.
 */
export class SessionStore implements ReadableStore<SessionSnapshot> {
  readonly #deps: SessionStoreDeps;
  readonly #store: WritableStore<SessionSnapshot>;
  /** Session time already elapsed before this page load (from the last stored event). */
  #elapsedBase = 0;
  #clockBase = 0;

  /** Resumes the persisted session if there is one, otherwise starts a new one. */
  static open(deps: SessionStoreDeps): SessionStore {
    const stored = deps.repository.load() ?? [];
    const store = new SessionStore(deps, stored);
    if (stored.length > 0) {
      store.#emit({ type: 'session_resumed' });
    } else {
      store.#start();
    }
    return store;
  }

  private constructor(deps: SessionStoreDeps, events: readonly SessionEvent[]) {
    this.#deps = deps;
    this.#store = createStore(this.#snapshotOf(events, replay(events, deps.config)));
    this.#resetClock(lastEventTime(events));
  }

  readonly getState = (): SessionSnapshot => this.#store.getState();
  readonly subscribe = (listener: () => void) => this.#store.subscribe(listener);

  get config(): StudyConfig {
    return this.#deps.config;
  }

  get state(): SessionState {
    return this.getState().state;
  }

  createBox(input: BoxDraft): BoxId {
    const draft = this.#validEditableDraft(input);
    const id = this.#deps.newId();
    const distance = findFreeDistance(this.config, this.state.boxes, draft.side, draft.sizeId);
    this.#emit({ type: 'box_created', box: { id, ...draft, distance } });
    return id;
  }

  updateBox(id: BoxId, input: BoxDraft): void {
    const draft = this.#validEditableDraft(input);
    const box = requireBox(this.state, id);
    const distance = this.#distanceAfterUpdate(box, draft);

    const changes = changedFields(box, { ...draft, distance });
    if (Object.keys(changes).length > 0) {
      this.#emit({ type: 'box_updated', id, changes });
    }
  }

  /** @returns whether the box actually moved (and an event was recorded). */
  moveBox(id: BoxId, distance: number, cause: MoveCause = 'participant'): boolean {
    this.#assertEditable();
    const box = requireBox(this.state, id);
    const next = clampDistance(this.config, box.side, box.sizeId, distance);
    if (!hasMoved(box.distance, next)) {
      return false;
    }
    this.#emit({ type: 'box_moved', id, from: box.distance, distance: next, cause });
    return true;
  }

  removeBox(id: BoxId): void {
    this.#assertEditable();
    requireBox(this.state, id);
    this.#emit({ type: 'box_removed', id });
  }

  finishPhase(): void {
    this.#assertEditable();
    const phase = this.config.phases[this.state.phaseIndex];
    if (!phase) {
      throw new DomainError('No active phase');
    }
    this.#emit({ type: 'phase_finished', phaseId: phase.id });
  }

  recordVisibility(visible: boolean): void {
    this.#emit({ type: 'visibility_changed', visible });
  }

  /** Discards the current session and starts a fresh one. */
  reset(): void {
    this.#deps.repository.clear();
    this.#resetClock(0);
    this.#store.setState(this.#snapshotOf([], replay([], this.config)));
    this.#start();
  }

  #start(): void {
    this.#emit({
      type: 'session_started',
      sessionId: this.#deps.newId(),
      configVersion: this.config.version,
    });
  }

  #emit(input: SessionEventInput): void {
    const { events, state } = this.getState();
    const event: SessionEvent = {
      ...input,
      seq: events.length,
      t: this.#elapsedMs(),
      at: this.#deps.wallClock(),
      phase: state.phaseIndex,
    };
    const nextEvents = [...events, event];
    this.#deps.repository.save(nextEvents);
    this.#store.setState(this.#snapshotOf(nextEvents, applyEvent(state, event, this.config)));
  }

  #snapshotOf(events: readonly SessionEvent[], state: SessionState): SessionSnapshot {
    return { events, state, balance: computeBalance(state.boxes, this.#deps.config) };
  }

  /** Keeps the box in place when only label/size change; finds a free spot on a new side. */
  #distanceAfterUpdate(box: Box, draft: BoxDraft): number {
    if (draft.side === box.side) {
      return clampDistance(this.config, draft.side, draft.sizeId, box.distance);
    }
    const others = this.state.boxes.filter((b) => b.id !== box.id);
    return findFreeDistance(this.config, others, draft.side, draft.sizeId);
  }

  #resetClock(elapsedBase: number): void {
    this.#elapsedBase = elapsedBase;
    this.#clockBase = this.#deps.clock.now();
  }

  #elapsedMs(): number {
    return Math.round(this.#elapsedBase + this.#deps.clock.now() - this.#clockBase);
  }

  #assertEditable(): void {
    if (this.state.completed) {
      throw new DomainError('The session is already completed');
    }
  }

  #validEditableDraft(input: BoxDraft): BoxDraft {
    this.#assertEditable();
    const draft = normaliseDraft(input);
    const errors = validateDraft(draft, this.config);
    if (hasErrors(errors)) {
      throw new DomainError(`Invalid box: ${Object.values(errors).join(', ')}`);
    }
    return draft;
  }
}
