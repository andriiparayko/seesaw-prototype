/**
 * Game rules that connect the domain to physics: how outcome maps to tilt, how hard a landing
 * kicks the beam and where an overhanging box settles. Pure functions, unit-tested.
 */
import { halfEdgeOf, localXRange, sizeOf, toDistance, toLocalX } from '@/domain/geometry';
import type { Box, StudyConfig } from '@/domain/types';
import { isStableAt, nearestStableX, type Stack } from '@/physics/stacking';
import type { Landing, PhysicsBoxSpec } from '@/physics/types';
import { clamp } from '@/shared/math';
import { IMPACT_GAIN, MAX_IMPACT_KICK } from './constants';

/** Physics description of a domain box. */
export function physicsSpecOf(config: StudyConfig, box: Box): PhysicsBoxSpec {
  const size = sizeOf(config, box.sizeId);
  return {
    id: box.id,
    localX: toLocalX(box.side, box.distance),
    half: size.edge / 2,
    mass: size.weight,
  };
}

/** Positive outcome tips the right (positive) arm down, i.e. a clockwise, negative angle. */
export const outcomeToAngle = (outcome: number, maxTilt: number): number => -outcome * maxTilt;

/** Angular velocity a landing adds: heavier, faster and further out hits harder. */
export function impactKick({ mass, localX, impactSpeed }: Landing): number {
  return clamp(-IMPACT_GAIN * mass * localX * impactSpeed, -MAX_IMPACT_KICK, MAX_IMPACT_KICK);
}

/**
 * A box whose centre of mass overhangs the box below would tip over. Instead of simulating the
 * topple (which would desync screen and record), it is moved to the nearest stable spot.
 * @returns the new distance along the arm, or `null` when the box is stable where it is.
 */
export function settledDistance(
  config: StudyConfig,
  box: Box,
  landedAtX: number,
  stack: Stack,
): number | null {
  const others: Stack = { ...stack, boxes: stack.boxes.filter((b) => b.id !== box.id) };
  const footprint = { x: landedAtX, half: halfEdgeOf(config, box.sizeId) };
  if (isStableAt(others, footprint)) {
    return null;
  }

  const allowedRange = localXRange(config, box.side, footprint.half * 2);
  const stableX = nearestStableX(others, footprint, allowedRange);
  return toDistance(box.side, stableX);
}
