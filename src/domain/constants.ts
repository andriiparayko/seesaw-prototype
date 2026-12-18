/** Auto-placement: minimum free gap kept between neighbouring boxes, metres. */
export const PLACEMENT_GAP = 0.08;

/** Auto-placement: resolution of the search for a free spot, metres. */
export const PLACEMENT_STEP = 0.05;

/** Moves shorter than this are not recorded, so pointer jitter never pollutes the log, metres. */
export const MOVE_EPSILON = 0.005;

/** |outcome| at or below this reads as "balanced" to participants. */
export const BALANCE_DEADZONE = 0.02;
