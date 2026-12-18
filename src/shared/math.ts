export interface Vec2 {
  x: number;
  y: number;
}

/** Position plus rotation (radians, counter-clockwise, y up). */
export interface Pose extends Vec2 {
  angle: number;
}

export interface Range {
  readonly min: number;
  readonly max: number;
}

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;

export const degToRad = (deg: number): number => (deg * Math.PI) / 180;

export const midpoint = ({ min, max }: Range): number => (min + max) / 2;

/** Mirrors a range around zero: [a, b] → [−b, −a]. */
export const mirrorRange = ({ min, max }: Range): Range => ({ min: -max, max: -min });

/** Rotates a point around the origin (counter-clockwise for positive angles, y up). */
export function rotate(point: Readonly<Vec2>, angle: number, out: Vec2 = { x: 0, y: 0 }): Vec2 {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const { x, y } = point;
  out.x = x * cos - y * sin;
  out.y = x * sin + y * cos;
  return out;
}

/** Interpolates two poses into `out` (allocation-free for per-frame use). */
export function lerpPose(from: Readonly<Pose>, to: Readonly<Pose>, t: number, out: Pose): Pose {
  out.x = lerp(from.x, to.x, t);
  out.y = lerp(from.y, to.y, t);
  out.angle = lerp(from.angle, to.angle, t);
  return out;
}
