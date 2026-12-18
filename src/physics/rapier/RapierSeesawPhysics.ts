import type { Collider, RigidBody, World } from '@dimforge/rapier2d-deterministic-compat';
import { rotate, type Vec2 } from '@/shared/math';
import { BOX_FRICTION, GRAVITY, KILL_Y, RESPAWN_DROP_HEIGHT } from '../constants';
import { findUnsupported, restingCentreY, type Stack } from '../stacking';
import type {
  BoxPose,
  Landing,
  PhysicsBoxSpec,
  PhysicsOptions,
  RestingBox,
  SeesawPhysics,
} from '../types';
import type { Rapier } from './loadRapier';

interface FallingEntry {
  readonly kind: 'falling';
  readonly spec: PhysicsBoxSpec;
  readonly body: RigidBody;
  readonly collider: Collider;
  /** Speed before the current step, used as impact speed on landing. */
  speed: number;
}

interface RestingEntry {
  readonly kind: 'resting';
  readonly spec: PhysicsBoxSpec;
  readonly collider: Collider;
  readonly box: RestingBox;
  /** Precomputed so `pose()` allocates nothing for resting boxes. */
  readonly pose: BoxPose;
}

type Entry = FallingEntry | RestingEntry;

const BEAM_SUPPORT = 'beam';

const isFalling = (entry: Entry): entry is FallingEntry => entry.kind === 'falling';

const isResting = (entry: Entry): entry is RestingEntry => entry.kind === 'resting';

function speedOf(body: RigidBody): number {
  const velocity = body.linvel();
  return Math.hypot(velocity.x, velocity.y);
}

/**
 * Rapier adapter. The beam is a kinematic body rotated to the angle given by the game; a box
 * falls as a dynamic body and, on touching the beam or a resting box, is welded to the beam as
 * a child collider at the position the domain dictates. Welding makes resting boxes immune to
 * sliding/toppling, so what is on screen always matches the recorded state.
 */
export class RapierSeesawPhysics implements SeesawPhysics {
  readonly surfaceY: number;
  readonly #rapier: Rapier;
  readonly #world: World;
  readonly #beam: RigidBody;
  readonly #entries = new Map<string, Entry>();
  /** Collider handle → id of what it belongs to (beam or resting box), for landing detection. */
  readonly #supports = new Map<number, string>();
  #fallingCount = 0;
  /** Lazily rebuilt list of resting boxes; `null` when stale. */
  #restingCache: RestingBox[] | null = null;
  #beamAngle = 0;

  constructor(rapier: Rapier, options: PhysicsOptions) {
    this.#rapier = rapier;
    this.#world = new rapier.World({ x: 0, y: -GRAVITY });
    this.#world.timestep = options.timestep;
    this.surfaceY = options.beamThickness / 2;

    this.#beam = this.#world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased());
    const beamCollider = this.#world.createCollider(
      rapier.ColliderDesc.cuboid(options.beamLength / 2, options.beamThickness / 2)
        .setTranslation(-options.fulcrumOffset, 0)
        .setFriction(BOX_FRICTION),
      this.#beam,
    );
    this.#supports.set(beamCollider.handle, BEAM_SUPPORT);
  }

  get hasFallingBoxes(): boolean {
    return this.#fallingCount > 0;
  }

  setBeamAngle(angle: number): void {
    this.#beamAngle = angle;
  }

  dropBox(spec: PhysicsBoxSpec, dropHeight: number): void {
    this.removeBox(spec.id);
    const landingY = restingCentreY(this.#stack(), { x: spec.localX, half: spec.half });
    const startLocal = { x: spec.localX, y: landingY + dropHeight };
    this.#spawnFalling(spec, rotate(startLocal, this.#beamAngle));
  }

  placeBox(spec: PhysicsBoxSpec): void {
    this.removeBox(spec.id);
    this.#weld(spec);
  }

  removeBox(id: string): void {
    const entry = this.#detach(id);
    if (entry?.kind === 'resting') {
      this.#releaseUnsupported();
    }
  }

  hasBox(id: string): boolean {
    return this.#entries.has(id);
  }

  isResting(id: string): boolean {
    return this.#entries.get(id)?.kind === 'resting';
  }

  specOf(id: string): PhysicsBoxSpec | undefined {
    return this.#entries.get(id)?.spec;
  }

  pose(id: string): BoxPose | undefined {
    const entry = this.#entries.get(id);
    if (!entry) {
      return undefined;
    }
    if (entry.kind === 'resting') {
      return entry.pose;
    }
    const { x, y } = entry.body.translation();
    return { kind: 'falling', x, y, angle: entry.body.rotation() };
  }

  restingBoxes(): readonly RestingBox[] {
    if (this.#restingCache === null) {
      const resting = [...this.#entries.values()].filter(isResting);
      this.#restingCache = resting.map((entry) => entry.box);
    }
    return this.#restingCache;
  }

  step(): Landing[] {
    this.#beam.setNextKinematicRotation(this.#beamAngle);
    const falling = [...this.#entries.values()].filter(isFalling);
    for (const entry of falling) {
      entry.speed = speedOf(entry.body);
    }

    this.#world.step();

    const landings: Landing[] = [];
    for (const entry of falling) {
      if (this.#touchesSupport(entry.collider)) {
        landings.push(this.#land(entry));
        continue;
      }
      const isLost = entry.body.translation().y < KILL_Y;
      if (isLost) {
        this.dropBox(entry.spec, RESPAWN_DROP_HEIGHT);
      }
    }
    return landings;
  }

  dispose(): void {
    this.#entries.clear();
    this.#supports.clear();
    this.#restingCache = null;
    this.#fallingCount = 0;
    this.#world.free();
  }

  #stack(): Stack {
    return { boxes: this.restingBoxes(), surfaceY: this.surfaceY };
  }

  /** A falling box touched a support: weld it in place and report the impact. */
  #land(entry: FallingEntry): Landing {
    this.#detach(entry.spec.id);
    this.#weld(entry.spec);
    const { id, localX, mass } = entry.spec;
    return { id, localX, mass, impactSpeed: entry.speed };
  }

  #spawnFalling(spec: PhysicsBoxSpec, { x, y }: Vec2): void {
    const { RigidBodyDesc, ColliderDesc } = this.#rapier;
    // Rotation is locked and aligned with the beam, so a box lands flat with no visible snap.
    const body = this.#world.createRigidBody(
      RigidBodyDesc.dynamic()
        .setTranslation(x, y)
        .setRotation(this.#beamAngle)
        .lockRotations()
        .setCcdEnabled(true),
    );
    const collider = this.#world.createCollider(
      ColliderDesc.cuboid(spec.half, spec.half)
        .setMass(spec.mass)
        .setFriction(BOX_FRICTION)
        .setRestitution(0),
      body,
    );
    this.#entries.set(spec.id, { kind: 'falling', spec, body, collider, speed: 0 });
    this.#fallingCount++;
  }

  /** Attaches the box to the beam at the domain-defined x, on top of whatever is below it. */
  #weld(spec: PhysicsBoxSpec): void {
    const x = spec.localX;
    const y = restingCentreY(this.#stack(), { x, half: spec.half });
    const collider = this.#world.createCollider(
      this.#rapier.ColliderDesc.cuboid(spec.half, spec.half)
        .setTranslation(x, y)
        .setFriction(BOX_FRICTION),
      this.#beam,
    );
    this.#supports.set(collider.handle, spec.id);
    this.#entries.set(spec.id, {
      kind: 'resting',
      spec,
      collider,
      box: { id: spec.id, x, y, half: spec.half },
      pose: { kind: 'resting', x, y },
    });
    this.#restingCache = null;
  }

  /** Removes a box from the world and the bookkeeping, without any cascade. */
  #detach(id: string): Entry | undefined {
    const entry = this.#entries.get(id);
    if (!entry) {
      return undefined;
    }
    this.#entries.delete(id);

    if (entry.kind === 'falling') {
      this.#fallingCount--;
      this.#world.removeRigidBody(entry.body);
    } else {
      this.#restingCache = null;
      this.#supports.delete(entry.collider.handle);
      this.#world.removeCollider(entry.collider, true);
    }
    return entry;
  }

  /** Whether the collider is in actual contact with the beam or a resting box. */
  #touchesSupport(collider: Collider): boolean {
    let touching = false;
    this.#world.contactPairsWith(collider, (other) => {
      const isSupport = this.#supports.has(other.handle);
      if (!touching && isSupport) {
        touching = this.#hasContactPoints(collider, other);
      }
    });
    return touching;
  }

  /** Broad-phase pairs can exist without contact; only real contact points count. */
  #hasContactPoints(a: Collider, b: Collider): boolean {
    let hasPoints = false;
    this.#world.contactPair(a, b, (manifold) => {
      hasPoints ||= manifold.numContacts() > 0;
    });
    return hasPoints;
  }

  /** Boxes left hanging in the air after a removal fall from where they are. */
  #releaseUnsupported(): void {
    for (const id of findUnsupported(this.#stack())) {
      const entry = this.#detach(id);
      if (entry?.kind === 'resting') {
        this.#spawnFalling(entry.spec, rotate(entry.box, this.#beamAngle));
      }
    }
  }
}
