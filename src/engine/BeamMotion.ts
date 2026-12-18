import { clamp } from '@/shared/math';

export interface BeamMotionOptions {
  /** Spring stiffness, 1/s². Higher = snappier. */
  readonly stiffness: number;
  /** Damping ratio: < 1 gives a small, natural-looking overshoot. */
  readonly dampingRatio: number;
  /** Hard safety limit for the angle, radians. */
  readonly limit: number;
}

const SETTLE_ANGLE = 1e-4;
const SETTLE_VELOCITY = 1e-3;

/**
 * Drives the beam towards the angle dictated by the balance model with a damped spring.
 * A real seesaw only knows "fully left / fully right"; the spring makes the tilt proportional
 * to the imbalance while still feeling physical. Integrated at a fixed step: deterministic.
 */
export class BeamMotion {
  readonly #options: BeamMotionOptions;
  #angle = 0;
  #velocity = 0;
  #target = 0;

  constructor(options: BeamMotionOptions) {
    this.#options = options;
  }

  get angle(): number {
    return this.#angle;
  }

  get target(): number {
    return this.#target;
  }

  setTarget(angle: number): void {
    this.#target = clamp(angle, -this.#options.limit, this.#options.limit);
  }

  /** Jumps straight to the target (used when restoring a session). */
  snapToTarget(): void {
    this.#angle = this.#target;
    this.#velocity = 0;
  }

  /** Adds angular velocity, e.g. from a box landing on one arm. */
  kick(angularVelocity: number): void {
    this.#velocity += angularVelocity;
  }

  step(dt: number): void {
    const { stiffness, dampingRatio, limit } = this.#options;
    const damping = 2 * dampingRatio * Math.sqrt(stiffness);
    const acceleration = stiffness * (this.#target - this.#angle) - damping * this.#velocity;
    // Semi-implicit Euler: stable for springs at fixed dt.
    this.#velocity += acceleration * dt;
    this.#angle += this.#velocity * dt;

    if (Math.abs(this.#angle) > limit) {
      this.#angle = clamp(this.#angle, -limit, limit);
      this.#velocity = 0;
    }
  }

  get settled(): boolean {
    return (
      Math.abs(this.#angle - this.#target) < SETTLE_ANGLE &&
      Math.abs(this.#velocity) < SETTLE_VELOCITY
    );
  }
}
