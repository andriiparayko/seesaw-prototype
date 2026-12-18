/** Standard gravity, m/s². */
export const GRAVITY = 9.81;

export const BOX_FRICTION = 0.9;

/** World y below which a lost box is dropped again (safety net, should never trigger), m. */
export const KILL_Y = -20;

/** Height a lost box is re-dropped from, m. */
export const RESPAWN_DROP_HEIGHT = 2;

/** Overlap tolerance so boxes that merely touch side by side do not count as stacked, m. */
export const OVERLAP_EPSILON = 1e-3;

/** Max vertical gap for two faces to be considered in contact, m. */
export const CONTACT_TOLERANCE = 0.02;

/** Resolution of the search for a stable spot when a box overhangs, m. */
export const STABILITY_SEARCH_STEP = 0.02;
