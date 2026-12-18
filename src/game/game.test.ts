import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createAppCommands } from '@/app/commands';
import { DEFAULT_STUDY_CONFIG as config } from '@/config/studyConfig';
import type { Box } from '@/domain/types';
import { loadRapier, type Rapier } from '@/physics/rapier/loadRapier';
import { RapierSeesawPhysics } from '@/physics/rapier/RapierSeesawPhysics';
import type { SeesawPhysics } from '@/physics/types';
import { createMemoryRepository } from '@/session/ports';
import { SessionStore } from '@/session/SessionStore';
import { createInteractionStore } from './interactionStore';
import { FrameComposer } from './FrameComposer';
import { PhysicsSync } from './PhysicsSync';
import { impactKick, outcomeToAngle, physicsSpecOf, settledDistance } from './rules';
import { CREATE_DROP_HEIGHT, MAX_IMPACT_KICK, MOVE_DROP_HEIGHT } from './constants';

const box = (id: string, side: Box['side'], distance: number, sizeId = 'm'): Box => ({
  id,
  label: id,
  side,
  sizeId,
  distance,
});

describe('rules', () => {
  it('maps a positive outcome to a clockwise (negative) tilt', () => {
    expect(outcomeToAngle(1, 0.3)).toBeCloseTo(-0.3);
    expect(outcomeToAngle(-0.5, 0.3)).toBeCloseTo(0.15);
  });

  it('kicks the beam towards the side of the impact, within limits', () => {
    expect(impactKick({ id: 'a', localX: 2, mass: 3, impactSpeed: 4 })).toBeLessThan(0);
    expect(impactKick({ id: 'a', localX: -2, mass: 3, impactSpeed: 4 })).toBeGreaterThan(0);
    expect(impactKick({ id: 'a', localX: 4, mass: 50, impactSpeed: 50 })).toBe(-MAX_IMPACT_KICK);
  });

  it('builds a signed physics spec from a domain box', () => {
    expect(physicsSpecOf(config, box('a', 'negative', 2))).toEqual({
      id: 'a',
      localX: -2,
      half: 0.4,
      mass: 3,
    });
  });

  it('leaves a supported box alone and moves an overhanging one to a stable spot', () => {
    const surface = 0.12;
    const below = { id: 'below', x: 2, y: surface + 0.4, half: 0.4 };
    const top = box('top', 'positive', 2.1);
    expect(settledDistance(config, top, 2.1, { boxes: [below], surfaceY: surface })).toBeNull();

    const overhanging = box('top', 'positive', 2.6);
    const settled = settledDistance(config, overhanging, 2.6, {
      boxes: [below],
      surfaceY: surface,
    });
    expect(settled).not.toBeNull();
    expect(settled).not.toBe(2.6);
  });

  it('settles on the negative arm with distances, not signed x', () => {
    const surface = 0.12;
    const below = { id: 'below', x: -2, y: surface + 0.4, half: 0.4 };
    const settled = settledDistance(config, box('top', 'negative', 2.6), -2.6, {
      boxes: [below],
      surfaceY: surface,
    });
    expect(settled).toBeGreaterThan(0);
  });
});

describe('PhysicsSync and FrameComposer', () => {
  let rapier: Rapier;
  beforeAll(async () => {
    rapier = await loadRapier();
  });

  const createPhysics = () =>
    new RapierSeesawPhysics(rapier, {
      beamLength: config.beam.length,
      beamThickness: config.beam.thickness,
      fulcrumOffset: 0,
      timestep: 1 / 60,
    });

  const spy = (physics: SeesawPhysics) => ({
    drop: vi.spyOn(physics, 'dropBox'),
    place: vi.spyOn(physics, 'placeBox'),
    remove: vi.spyOn(physics, 'removeBox'),
  });

  it('drops new boxes high, moved boxes low and is idempotent', () => {
    const physics = createPhysics();
    const sync = new PhysicsSync(config, physics);
    const calls = spy(physics);

    sync.sync([box('a', 'positive', 2)], null);
    expect(calls.drop).toHaveBeenLastCalledWith(expect.anything(), CREATE_DROP_HEIGHT);

    sync.sync([box('a', 'positive', 2)], null);
    expect(calls.drop).toHaveBeenCalledTimes(1);

    sync.sync([box('a', 'positive', 3)], null);
    expect(calls.drop).toHaveBeenLastCalledWith(expect.anything(), MOVE_DROP_HEIGHT);

    sync.sync([], null);
    expect(physics.hasBox('a')).toBe(false);
    physics.dispose();
  });

  it('applies a weight-only change in place', () => {
    const heavy = { id: 'm-heavy', label: 'Heavy', weight: 9, edge: 0.8 };
    const custom = { ...config, sizes: [...config.sizes, heavy] };
    const physics = createPhysics();
    const sync = new PhysicsSync(custom, physics);
    sync.place([box('a', 'positive', 2, 'm')]);
    const calls = spy(physics);

    sync.sync([box('a', 'positive', 2, 'm-heavy')], null);
    expect(calls.drop).not.toHaveBeenCalled();
    expect(physics.specOf('a')?.mass).toBe(9);
    physics.dispose();
  });

  it('leaves the dragged box out of the physics world', () => {
    const physics = createPhysics();
    const sync = new PhysicsSync(config, physics);
    sync.place([box('a', 'positive', 2)]);
    physics.removeBox('a');
    sync.sync([box('a', 'positive', 2.5)], 'a');
    expect(physics.hasBox('a')).toBe(false);
    physics.dispose();
  });

  it('composes resting poses on the rotated beam and reuses pose objects', () => {
    const physics = createPhysics();
    const boxes = [box('a', 'positive', 2)];
    new PhysicsSync(config, physics).place(boxes);
    const frames = new FrameComposer(config, physics);

    const first = frames.compose(boxes, 0, 1, null);
    const pose = first.get('a');
    expect(pose).toMatchObject({ x: 2, angle: 0 });

    const second = frames.compose(boxes, Math.PI / 2, 1, null);
    expect(second.get('a')).toBe(pose);
    expect(pose?.x).toBeCloseTo(-(physics.surfaceY + 0.4));
    expect(pose?.y).toBeCloseTo(2);

    expect(frames.compose([], 0, 1, null).size).toBe(0);
    physics.dispose();
  });

  it('shows a dragged box lifted over its preview spot', () => {
    const physics = createPhysics();
    const boxes = [box('a', 'negative', 2)];
    const frames = new FrameComposer(config, physics);
    const pose = frames.compose(boxes, 0, 1, { id: 'a', distance: 3 }).get('a');
    expect(pose?.x).toBe(-3);
    expect(pose?.y).toBeGreaterThan(physics.surfaceY + 0.4);
    physics.dispose();
  });
});

describe('app commands', () => {
  const setup = (confirmed = true) => {
    const session = SessionStore.open({
      config,
      repository: createMemoryRepository(),
      clock: { now: () => 0 },
      wallClock: () => '2026-01-01T00:00:00.000Z',
      newId: (() => {
        let n = 0;
        return () => `id-${n++}`;
      })(),
    });
    const services = { config, session, interaction: createInteractionStore() };
    const effects = { confirm: vi.fn(() => confirmed), now: () => 'now', download: vi.fn() };
    return { services, effects, commands: createAppCommands(services, effects) };
  };

  it('selects a created box and nudges it in screen direction', () => {
    const { services, commands } = setup();
    commands.createBox({ label: 'A', side: 'negative', sizeId: 'm' });
    const before = commands.selectedBox();
    expect(before).toBeDefined();
    commands.nudgeSelected(-0.5); // left = further out on the negative arm
    expect(commands.selectedBox()?.distance).toBeCloseTo((before?.distance ?? 0) + 0.5);
    commands.removeSelected();
    expect(services.session.state.boxes).toHaveLength(0);
  });

  it('asks before finishing a phase or resetting', () => {
    const { services, effects, commands } = setup(false);
    commands.finishPhase();
    commands.resetSession();
    expect(effects.confirm).toHaveBeenCalledTimes(2);
    expect(services.session.state.phaseIndex).toBe(0);
  });

  it('exports the session through the injected download', () => {
    const { effects, commands } = setup();
    commands.exportData();
    expect(effects.download).toHaveBeenCalledWith(
      expect.objectContaining({ exportedAt: 'now' }),
      'seesaw-session-id-0.json',
    );
  });
});
