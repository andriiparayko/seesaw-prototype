import { beforeAll, describe, expect, it } from 'vitest';
import { loadRapier, type Rapier } from './rapier/loadRapier';
import { RapierSeesawPhysics } from './rapier/RapierSeesawPhysics';
import { findUnsupported, isStableAt, nearestStableX, restingCentreY } from './stacking';
import type { PhysicsBoxSpec, RestingBox, SeesawPhysics } from './types';

const SURFACE = 0.12;
const stackOf = (boxes: readonly RestingBox[]) => ({ boxes, surfaceY: SURFACE });

describe('stacking geometry', () => {
  it('rests on the beam surface or on the highest overlapping box', () => {
    const below = { id: 'a', x: 1, y: SURFACE + 0.4, half: 0.4 };
    expect(restingCentreY(stackOf([]), { x: 1, half: 0.3 })).toBeCloseTo(SURFACE + 0.3);
    expect(restingCentreY(stackOf([below]), { x: 1.2, half: 0.3 })).toBeCloseTo(
      SURFACE + 0.8 + 0.3,
    );
    // Side-by-side boxes that only touch do not stack.
    expect(restingCentreY(stackOf([below]), { x: 1.7, half: 0.3 })).toBeCloseTo(SURFACE + 0.3);
  });

  it('cascades: removing the bottom box releases the whole tower', () => {
    const tower = [
      { id: 'mid', x: 1, y: SURFACE + 0.8 + 0.3, half: 0.3 },
      { id: 'top', x: 1, y: SURFACE + 0.8 + 0.6 + 0.3, half: 0.3 },
      { id: 'other', x: -2, y: SURFACE + 0.3, half: 0.3 },
    ];
    expect(findUnsupported(stackOf(tower)).sort()).toEqual(['mid', 'top']);
  });

  it('keeps a box that is still supported by a second box', () => {
    const boxes = [
      { id: 'left', x: 0.7, y: SURFACE + 0.3, half: 0.3 },
      { id: 'bridge', x: 1, y: SURFACE + 0.6 + 0.4, half: 0.4 },
    ];
    expect(findUnsupported(stackOf(boxes))).toEqual([]);
  });
});

describe('RapierSeesawPhysics', () => {
  let rapier: Rapier;
  beforeAll(async () => {
    rapier = await loadRapier();
  });

  const create = () =>
    new RapierSeesawPhysics(rapier, {
      beamLength: 8,
      beamThickness: SURFACE * 2,
      fulcrumOffset: 0,
      timestep: 1 / 60,
    });

  const spec = (id: string, localX: number, half = 0.4, mass = 3): PhysicsBoxSpec => ({
    id,
    localX,
    half,
    mass,
  });

  const runUntilSettled = (physics: SeesawPhysics, maxSteps = 600) => {
    const landings = [];
    for (let i = 0; i < maxSteps && physics.hasFallingBoxes; i++) {
      landings.push(...physics.step());
    }
    return landings;
  };

  it('drops a box that lands and is welded exactly at its domain position', () => {
    const physics = create();
    physics.setBeamAngle(-0.2);
    physics.dropBox(spec('a', 2), 2.5);
    expect(physics.pose('a')?.kind).toBe('falling');

    const landings = runUntilSettled(physics);
    expect(landings).toHaveLength(1);
    expect(landings[0]?.impactSpeed).toBeGreaterThan(3);
    expect(physics.pose('a')).toEqual({ kind: 'resting', x: 2, y: SURFACE + 0.4 });
    physics.dispose();
  });

  it('stacks a box on top of another and drops it when the bottom one is removed', () => {
    const physics = create();
    physics.placeBox(spec('bottom', 1.5));
    physics.dropBox(spec('top', 1.6, 0.3), 1);
    runUntilSettled(physics);
    expect(physics.pose('top')).toMatchObject({ kind: 'resting', y: SURFACE + 0.8 + 0.3 });

    physics.removeBox('bottom');
    expect(physics.pose('top')?.kind).toBe('falling');
    runUntilSettled(physics);
    expect(physics.pose('top')).toMatchObject({ kind: 'resting', x: 1.6, y: SURFACE + 0.3 });
    physics.dispose();
  });

  it('is deterministic: identical inputs give bit-identical trajectories', () => {
    const trace = () => {
      const physics = create();
      physics.setBeamAngle(0.1);
      const samples: number[] = [];
      physics.dropBox(spec('a', -2), 3);
      physics.dropBox(spec('b', -2.1, 0.3, 1), 4.5);
      physics.dropBox(spec('c', 1.5, 0.5, 5), 2);
      for (let i = 0; i < 240; i++) {
        physics.step();
        for (const id of ['a', 'b', 'c']) {
          const pose = physics.pose(id);
          if (pose) {
            samples.push(pose.x, pose.y);
          }
        }
      }
      physics.dispose();
      return samples;
    };
    expect(trace()).toEqual(trace());
  });

  it('treats removing unknown boxes as a no-op', () => {
    const physics = create();
    expect(() => {
      physics.removeBox('missing');
    }).not.toThrow();
    physics.dispose();
  });
});

describe('stability', () => {
  const below = { id: 'below', x: 1, y: SURFACE + 0.3, half: 0.3 };

  it('accepts boxes on the beam or centred over their support', () => {
    expect(isStableAt(stackOf([below]), { x: 3, half: 0.5 })).toBe(true);
    expect(isStableAt(stackOf([below]), { x: 1.2, half: 0.5 })).toBe(true);
  });

  it('rejects a box whose centre hangs past the supporting edge', () => {
    expect(isStableAt(stackOf([below]), { x: 1.6, half: 0.5 })).toBe(false);
  });

  it('finds the closest stable position (here: sliding off onto the beam)', () => {
    // Below spans 0.7–1.3. Sliding on needs 0.3 m (centre ≤ 1.3), sliding off only 0.2 m.
    const x = nearestStableX(stackOf([below]), { x: 1.6, half: 0.5 }, { min: 0.5, max: 3.5 });
    expect(x).toBeCloseTo(1.8, 5);
    expect(isStableAt(stackOf([below]), { x, half: 0.5 })).toBe(true);
  });
});
