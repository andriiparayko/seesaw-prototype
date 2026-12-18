import { describe, expect, it } from 'vitest';
import { DEFAULT_STUDY_CONFIG as config } from '@/config/studyConfig';
import { sessionLogSchema } from '@/domain/events';
import { replay } from '@/domain/session';
import { DomainError } from '@/domain/errors';
import { buildSessionExport } from './exporter';
import { type Clock, createMemoryRepository, type SessionRepository } from './ports';
import { SessionStore } from './SessionStore';

function setup(repository: SessionRepository = createMemoryRepository()) {
  let time = 1000;
  let nextId = 0;
  const clock: Clock = { now: () => time };
  const store = SessionStore.open({
    config,
    repository,
    clock,
    wallClock: () => '2026-01-01T00:00:00.000Z',
    newId: () => `id-${nextId++}`,
  });
  return { store, repository, advance: (ms: number) => (time += ms) };
}

describe('SessionStore', () => {
  it('starts a new session with a session_started event', () => {
    const { store } = setup();
    const [first] = store.getState().events;
    expect(first).toMatchObject({ type: 'session_started', seq: 0, t: 0, phase: 0 });
    expect(store.state.sessionId).toBe('id-0');
  });

  it('records box lifecycle events with monotonic timing', () => {
    const { store, advance } = setup();
    advance(250);
    const id = store.createBox({ label: '  Emotional abuse ', side: 'negative', sizeId: 'm' });
    advance(100);
    store.updateBox(id, { label: 'Emotional abuse', side: 'negative', sizeId: 'l' });
    advance(100);
    expect(store.moveBox(id, 2.5)).toBe(true);
    expect(store.moveBox(id, 2.5)).toBe(false);
    store.removeBox(id);

    const events = store.getState().events;
    expect(events.map((e) => e.type)).toEqual([
      'session_started',
      'box_created',
      'box_updated',
      'box_moved',
      'box_removed',
    ]);
    expect(events.map((e) => e.t)).toEqual([0, 250, 350, 450, 450]);
    expect(events[1]).toMatchObject({ box: { label: 'Emotional abuse' } });
    expect(events[2]).toMatchObject({ changes: { sizeId: 'l' } });
    expect(store.state.boxes).toHaveLength(0);
  });

  it('keeps derived balance in sync with the boxes', () => {
    const { store } = setup();
    store.createBox({ label: 'Children', side: 'positive', sizeId: 'l' });
    expect(store.getState().balance.totals).toEqual({ negative: 0, positive: 5 });
    expect(store.getState().balance.outcome).toBeGreaterThan(0);
  });

  it('moves a box to a free spot when its side changes', () => {
    const { store } = setup();
    const id = store.createBox({ label: 'A', side: 'negative', sizeId: 's' });
    store.updateBox(id, { label: 'A', side: 'positive', sizeId: 's' });
    expect(store.state.boxes[0]).toMatchObject({ side: 'positive' });
  });

  it('ignores updates that change nothing', () => {
    const { store } = setup();
    const id = store.createBox({ label: 'A', side: 'negative', sizeId: 's' });
    const before = store.getState().events.length;
    store.updateBox(id, { label: 'A ', side: 'negative', sizeId: 's' });
    expect(store.getState().events).toHaveLength(before);
  });

  it('guards invalid input and completed sessions', () => {
    const { store } = setup();
    expect(() => store.createBox({ label: '', side: 'negative', sizeId: 's' })).toThrow(
      DomainError,
    );
    store.finishPhase();
    expect(store.state.completed).toBe(false);
    store.finishPhase();
    expect(store.state.completed).toBe(true);
    expect(() => store.createBox({ label: 'A', side: 'negative', sizeId: 's' })).toThrow(
      DomainError,
    );
  });

  it('persists every event and resumes with continuous time', () => {
    const repository = createMemoryRepository();
    const first = setup(repository);
    first.advance(500);
    first.store.createBox({ label: 'A', side: 'positive', sizeId: 'm' });

    const second = setup(repository);
    const events = second.store.getState().events;
    expect(events.at(-1)).toMatchObject({ type: 'session_resumed', t: 500 });
    expect(second.store.state.boxes).toHaveLength(1);
    expect(sessionLogSchema.safeParse(repository.load()).success).toBe(true);
  });

  it('reset starts a brand-new session', () => {
    const { store } = setup();
    store.createBox({ label: 'A', side: 'positive', sizeId: 'm' });
    store.reset();
    expect(store.state.boxes).toHaveLength(0);
    expect(store.getState().events).toHaveLength(1);
  });

  it('exports a replayable log annotated with the balance after each event', () => {
    const { store } = setup();
    store.createBox({ label: 'A', side: 'positive', sizeId: 'm' });
    const { events } = store.getState();
    const exported = buildSessionExport(events, config, 'now');
    expect(exported.events.at(-1)?.after.totals.positive).toBe(3);
    expect(exported.final.boxes).toEqual(replay(events, config).boxes);
  });
});
