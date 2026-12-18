/**
 * Port between the game and a physics engine. The game never touches Rapier directly, so the
 * engine can be swapped (e.g. Planck.js) by writing another adapter.
 *
 * Responsibilities of the physics layer: falling boxes, collisions between them, and landing on
 * the beam or on other boxes. The beam angle itself is dictated by the balance model.
 *
 * Coordinates: "beam-local" has the fulcrum at the origin, x along the beam, y perpendicular.
 */

export interface PhysicsBoxSpec {
  readonly id: string;
  /** Signed beam-local x of the box centre. */
  readonly localX: number;
  readonly half: number;
  readonly mass: number;
}

/** A box welded to the beam (beam-local centre). */
export interface RestingBox {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly half: number;
}

/** Resting boxes report a beam-local pose; falling ones a world pose. */
export type BoxPose =
  | { readonly kind: 'resting'; readonly x: number; readonly y: number }
  | { readonly kind: 'falling'; readonly x: number; readonly y: number; readonly angle: number };

export interface Landing {
  readonly id: string;
  readonly localX: number;
  readonly mass: number;
  /** Speed just before touching down, m/s. */
  readonly impactSpeed: number;
}

export interface PhysicsOptions {
  readonly beamLength: number;
  readonly beamThickness: number;
  /** Fulcrum position relative to the beam centre, metres. */
  readonly fulcrumOffset: number;
  /** Fixed simulation step, seconds. */
  readonly timestep: number;
}

export interface SeesawPhysics {
  /** Beam-local y of the beam's top face. */
  readonly surfaceY: number;
  readonly hasFallingBoxes: boolean;

  /** Beam angle (radians, counter-clockwise) applied from the next step on. */
  setBeamAngle(angle: number): void;
  /** Spawns a box `dropHeight` metres above where it will land, and lets it fall. */
  dropBox(spec: PhysicsBoxSpec, dropHeight: number): void;
  /** Puts a box directly into its resting place (e.g. when restoring a session). */
  placeBox(spec: PhysicsBoxSpec): void;
  /** Removes a box; boxes that were standing on it start falling. No-op for unknown ids. */
  removeBox(id: string): void;

  hasBox(id: string): boolean;
  isResting(id: string): boolean;
  specOf(id: string): PhysicsBoxSpec | undefined;
  /** Allocation-free for resting boxes; safe to call every frame. */
  pose(id: string): BoxPose | undefined;
  restingBoxes(): readonly RestingBox[];

  /** Advances one fixed step and reports the boxes that landed during it. */
  step(): Landing[];
  dispose(): void;
}
