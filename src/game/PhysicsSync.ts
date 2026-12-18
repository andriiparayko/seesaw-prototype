import type { Box, StudyConfig } from '@/domain/types';
import type { PhysicsBoxSpec, SeesawPhysics } from '@/physics/types';
import { CREATE_DROP_HEIGHT, MOVE_DROP_HEIGHT } from './constants';
import { physicsSpecOf } from './rules';

const sameFootprint = (a: PhysicsBoxSpec, b: PhysicsBoxSpec): boolean =>
  a.localX === b.localX && a.half === b.half;

/**
 * Keeps the physics world in line with the domain boxes. Idempotent: syncing the same list
 * twice does nothing, so it can run on every session change.
 */
export class PhysicsSync {
  readonly #config: StudyConfig;
  readonly #physics: SeesawPhysics;
  /** Ids the physics world has been told about, to tell new boxes from moved ones. */
  #known = new Set<string>();

  constructor(config: StudyConfig, physics: SeesawPhysics) {
    this.#config = config;
    this.#physics = physics;
  }

  /** Puts every box straight into its resting place (restored sessions: no replayed falls). */
  place(boxes: readonly Box[]): void {
    for (const box of boxes) {
      this.#physics.placeBox(physicsSpecOf(this.#config, box));
    }
    this.#known = new Set(boxes.map((b) => b.id));
  }

  /**
   * New boxes drop from high up, moved or resized ones from just above their spot, a pure
   * weight change is applied in place. `skipId` (the box being dragged) is left alone.
   */
  sync(boxes: readonly Box[], skipId: string | null): void {
    const alive = new Set(boxes.map((b) => b.id));
    for (const id of this.#known) {
      if (!alive.has(id)) {
        this.#physics.removeBox(id);
      }
    }

    for (const box of boxes) {
      if (box.id === skipId) {
        continue;
      }
      const spec = physicsSpecOf(this.#config, box);
      const current = this.#physics.specOf(box.id);
      if (!current || !sameFootprint(current, spec)) {
        const height = this.#known.has(box.id) ? MOVE_DROP_HEIGHT : CREATE_DROP_HEIGHT;
        this.#physics.dropBox(spec, height);
      } else if (current.mass !== spec.mass) {
        this.#physics.placeBox(spec);
      }
    }
    this.#known = alive;
  }
}
