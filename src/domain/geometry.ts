import { clamp, midpoint, mirrorRange, type Range } from '@/shared/math';
import { findNearest } from '@/shared/search';
import { PLACEMENT_GAP, PLACEMENT_STEP } from './constants';
import { DomainError } from './errors';
import {
  type Box,
  SIDE_SIGN,
  type Side,
  type SizeId,
  type SizeSpec,
  type StudyConfig,
} from './types';

/*
 * Two coordinate conventions are used:
 *  - distance: unsigned, measured from the fulcrum along the box's own arm (domain records);
 *  - local x:  signed beam-local x, fulcrum at 0, negative arm to the left (physics, rendering).
 */

export function sizeOf(config: StudyConfig, sizeId: SizeId): SizeSpec {
  const size = config.sizes.find((s) => s.id === sizeId);
  if (!size) {
    throw new DomainError(`Unknown box size "${sizeId}"`);
  }
  return size;
}

export const halfEdgeOf = (config: StudyConfig, sizeId: SizeId): number =>
  sizeOf(config, sizeId).edge / 2;

export const toLocalX = (side: Side, distance: number): number => SIDE_SIGN[side] * distance;

export const toDistance = (side: Side, localX: number): number => SIDE_SIGN[side] * localX;

/** Length of an arm, from the fulcrum to the beam end. */
export function armLength(config: StudyConfig, side: Side): number {
  const { length, fulcrumOffset } = config.beam;
  return length / 2 - SIDE_SIGN[side] * fulcrumOffset;
}

/** Valid centre distances for a box of the given edge so it stays fully on its arm. */
export function distanceRange(config: StudyConfig, side: Side, edge: number): Range {
  const half = edge / 2;
  const min = config.beam.fulcrumClearance + half;
  const max = Math.max(min, armLength(config, side) - half);
  return { min, max };
}

/** The same range expressed in signed beam-local x. */
export function localXRange(config: StudyConfig, side: Side, edge: number): Range {
  const range = distanceRange(config, side, edge);
  return SIDE_SIGN[side] > 0 ? range : mirrorRange(range);
}

export function clampDistance(
  config: StudyConfig,
  side: Side,
  sizeId: SizeId,
  distance: number,
): number {
  const { min, max } = distanceRange(config, side, sizeOf(config, sizeId).edge);
  return clamp(distance, min, max);
}

/**
 * Picks a free spot on the arm, preferring its middle. Falls back to the middle (the box then
 * stacks on top of others) when the arm is full.
 */
export function findFreeDistance(
  config: StudyConfig,
  boxes: readonly Box[],
  side: Side,
  sizeId: SizeId,
): number {
  const half = halfEdgeOf(config, sizeId);
  const range = distanceRange(config, side, half * 2);
  const neighbours = boxes
    .filter((b) => b.side === side)
    .map((b) => ({ distance: b.distance, half: halfEdgeOf(config, b.sizeId) }));

  const isFree = (distance: number) =>
    neighbours.every((n) => Math.abs(distance - n.distance) >= half + n.half + PLACEMENT_GAP);

  return findNearest(midpoint(range), range, PLACEMENT_STEP, isFree) ?? midpoint(range);
}
