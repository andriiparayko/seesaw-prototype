/**
 * Core domain vocabulary. Everything in `domain/` is pure TypeScript with no rendering or
 * physics knowledge, so the research-relevant logic can be unit-tested and replayed headlessly.
 */

export const SIDES = ['negative', 'positive'] as const;
export type Side = (typeof SIDES)[number];

/** Negative experiences sit on the left arm (-x), positive supports on the right arm (+x). */
export const SIDE_SIGN: Readonly<Record<Side, -1 | 1>> = { negative: -1, positive: 1 };

export type BoxId = string;
export type SizeId = string;

export interface Box {
  readonly id: BoxId;
  readonly label: string;
  readonly side: Side;
  readonly sizeId: SizeId;
  /** Distance from the fulcrum along the box's own arm, in metres (always positive). */
  readonly distance: number;
}

/** What a participant fills in when creating or updating a box. */
export interface BoxDraft {
  readonly label: string;
  readonly side: Side;
  readonly sizeId: SizeId;
}

export interface SizeSpec {
  readonly id: SizeId;
  readonly label: string;
  /** Contribution to the side total and to the torque. */
  readonly weight: number;
  /** Visual and collision edge length of the square box, in metres. */
  readonly edge: number;
}

export interface BeamSpec {
  /** Total beam length, metres. */
  readonly length: number;
  readonly thickness: number;
  /** Fulcrum position relative to the beam centre, metres (+ moves it towards the positive side). */
  readonly fulcrumOffset: number;
  /** Free space kept around the fulcrum, metres. */
  readonly fulcrumClearance: number;
  /** Tilt reached when the outcome saturates at ±1, degrees. */
  readonly maxTiltDeg: number;
}

export interface BalanceSpec {
  /** Net torque (weight·metres) that maps to outcome tanh(1) ≈ 0.76. Lower = more sensitive. */
  readonly torqueScale: number;
}

export interface PhaseSpec {
  readonly id: string;
  readonly title: string;
}

export interface SideSpec {
  readonly label: string;
}

export interface StudyConfig {
  readonly version: string;
  readonly sides: Readonly<Record<Side, SideSpec>>;
  readonly outcomes: Readonly<Record<Side, string>>;
  readonly sizes: readonly SizeSpec[];
  readonly beam: BeamSpec;
  readonly balance: BalanceSpec;
  readonly phases: readonly PhaseSpec[];
  readonly labelMaxLength: number;
}
