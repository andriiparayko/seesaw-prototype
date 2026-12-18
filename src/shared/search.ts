import type { Range } from './math';

/**
 * Walks outwards from `origin` in `step` increments (origin, −1 step, +1 step, −2, +2, …)
 * and returns the first value inside `range` that satisfies `accept`.
 * Deterministic: on equal distance the smaller value wins.
 */
export function findNearest(
  origin: number,
  range: Range,
  step: number,
  accept: (value: number) => boolean,
): number | undefined {
  const maxSteps = Math.ceil(Math.max(origin - range.min, range.max - origin) / step);
  for (let i = 0; i <= maxSteps; i++) {
    const below = origin - i * step;
    if (below >= range.min && below <= range.max && accept(below)) {
      return below;
    }
    if (i === 0) {
      continue;
    }
    const above = origin + i * step;
    if (above >= range.min && above <= range.max && accept(above)) {
      return above;
    }
  }
  return undefined;
}
