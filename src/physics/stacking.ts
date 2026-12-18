/**
 * Engine-agnostic stacking geometry in beam-local coordinates. Pure functions, so they are
 * trivially testable and shared by the physics adapter and the game rules.
 */
import type { Range } from '@/shared/math';
import { findNearest } from '@/shared/search';
import { CONTACT_TOLERANCE, OVERLAP_EPSILON, STABILITY_SEARCH_STEP } from './constants';
import type { RestingBox } from './types';

/** Everything resting on the beam: the boxes and the beam's top face. */
export interface Stack {
  readonly boxes: readonly RestingBox[];
  /** Beam-local y of the beam's top face. */
  readonly surfaceY: number;
}

/** Horizontal extent of a box: centre x and half edge. */
export interface Footprint {
  readonly x: number;
  readonly half: number;
}

const topOf = (box: RestingBox): number => box.y + box.half;

const bottomOf = (box: RestingBox): number => box.y - box.half;

const leftOf = (box: Footprint): number => box.x - box.half;

const rightOf = (box: Footprint): number => box.x + box.half;

/** Overlap tolerance keeps boxes that merely touch side by side from counting as stacked. */
const overlapsHorizontally = (a: Footprint, b: Footprint): boolean =>
  Math.abs(a.x - b.x) < a.half + b.half - OVERLAP_EPSILON;

const isTouching = (upperBottom: number, lowerTop: number): boolean =>
  Math.abs(upperBottom - lowerTop) < CONTACT_TOLERANCE;

/** Height of the highest surface under the footprint: the beam or the top of a box. */
function supportTopUnder(stack: Stack, footprint: Footprint): number {
  let top = stack.surfaceY;
  for (const box of stack.boxes) {
    if (overlapsHorizontally(footprint, box)) {
      top = Math.max(top, topOf(box));
    }
  }
  return top;
}

/** Centre height a box gets when it settles: on the beam or on the highest box below. */
export function restingCentreY(stack: Stack, footprint: Footprint): number {
  return supportTopUnder(stack, footprint) + footprint.half;
}

/**
 * A box is stable when it rests on the beam, or when its centre of mass lies over the boxes it
 * rests on. Otherwise a real box would tip over the edge.
 */
export function isStableAt(stack: Stack, footprint: Footprint): boolean {
  const bottom = supportTopUnder(stack, footprint);
  const restsOnBeam = isTouching(bottom, stack.surfaceY);
  if (restsOnBeam) {
    return true;
  }

  const supports = stack.boxes.filter(
    (box) => overlapsHorizontally(footprint, box) && isTouching(bottom, topOf(box)),
  );
  const supportLeft = Math.min(...supports.map(leftOf));
  const supportRight = Math.max(...supports.map(rightOf));
  return footprint.x >= supportLeft && footprint.x <= supportRight;
}

/** Closest stable x within `range`, searching outwards from the footprint; its own x if none. */
export function nearestStableX(stack: Stack, footprint: Footprint, range: Range): number {
  const isStable = (x: number) => isStableAt(stack, { x, half: footprint.half });
  const found = findNearest(footprint.x, range, STABILITY_SEARCH_STEP, isStable);
  return found ?? footprint.x;
}

/** Whether `box` is held up by the beam or by one of the `standing` boxes. */
function isSupported(box: RestingBox, standing: ReadonlySet<RestingBox>, surfaceY: number) {
  const bottom = bottomOf(box);
  if (isTouching(bottom, surfaceY)) {
    return true;
  }
  for (const other of standing) {
    const isUnderneath = other !== box && overlapsHorizontally(box, other);
    if (isUnderneath && isTouching(bottom, topOf(other))) {
      return true;
    }
  }
  return false;
}

/**
 * Boxes no longer held up by the beam or another box, including everything that was standing
 * on them (cascade). Call after a box was removed from the stack.
 */
export function findUnsupported(stack: Stack): string[] {
  const standing = new Set(stack.boxes);
  const unsupported: string[] = [];

  let changed = true;
  while (changed) {
    changed = false;
    for (const box of standing) {
      if (isSupported(box, standing, stack.surfaceY)) {
        continue;
      }
      standing.delete(box);
      unsupported.push(box.id);
      changed = true;
    }
  }
  return unsupported;
}
