/** Fixed simulation step, seconds (60 Hz). */
export const STEP_SECONDS = 1 / 60;

/** Max simulation steps per animation frame before the loop drops time (spiral-of-death guard). */
export const MAX_STEPS_PER_FRAME = 6;

/** Height above its landing spot a newly created box is dropped from, m. */
export const CREATE_DROP_HEIGHT = 2.4;

/** Drop height for moved / resized boxes, m. */
export const MOVE_DROP_HEIGHT = 0.25;

/** How high a dragged box hovers over the beam, m. */
export const DRAG_LIFT = 0.3;

/** Pointer travel before a press on a box becomes a drag rather than a click, px. */
export const DRAG_THRESHOLD_PX = 6;

/** Angular velocity per (kg · m · m/s) of a landing box. */
export const IMPACT_GAIN = 0.004;

/** Upper bound of the angular velocity a single landing can add, rad/s. */
export const MAX_IMPACT_KICK = 0.6;

/** Beam spring tuning: slightly under-damped so the beam wobbles a little before settling. */
export const BEAM_SPRING = {
  stiffness: 28,
  dampingRatio: 0.42,
  /** Hard angle limit as a multiple of the configured max tilt (room for the overshoot). */
  limitFactor: 1.35,
} as const;
