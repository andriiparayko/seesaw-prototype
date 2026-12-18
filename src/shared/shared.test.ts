import { describe, expect, it, vi } from 'vitest';
import { lerpPose, mirrorRange, rotate } from './math';
import { findNearest } from './search';
import { createStore, patchStore } from './store';

describe('findNearest', () => {
  const range = { min: 0, max: 10 };

  it('returns the origin when it is accepted', () => {
    expect(findNearest(5, range, 1, () => true)).toBe(5);
  });

  it('prefers the smaller value on a tie', () => {
    expect(findNearest(5, range, 1, (v) => v === 4 || v === 6)).toBe(4);
  });

  it('keeps searching past one end of the range', () => {
    expect(findNearest(1, range, 1, (v) => v === 9)).toBe(9);
  });

  it('returns undefined when nothing is accepted', () => {
    expect(findNearest(5, range, 1, () => false)).toBeUndefined();
  });
});

describe('math', () => {
  it('rotates into a reused output object', () => {
    const out = { x: 0, y: 0 };
    const result = rotate({ x: 1, y: 0 }, Math.PI / 2, out);
    expect(result).toBe(out);
    expect(out.x).toBeCloseTo(0);
    expect(out.y).toBeCloseTo(1);
  });

  it('interpolates poses', () => {
    const out = { x: 0, y: 0, angle: 0 };
    lerpPose({ x: 0, y: 0, angle: 0 }, { x: 2, y: 4, angle: 1 }, 0.5, out);
    expect(out).toEqual({ x: 1, y: 2, angle: 0.5 });
  });

  it('mirrors ranges around zero', () => {
    expect(mirrorRange({ min: 1, max: 3 })).toEqual({ min: -3, max: -1 });
  });
});

describe('patchStore', () => {
  it('notifies only when a field actually changes', () => {
    const store = createStore({ a: 1, b: 'x' });
    const listener = vi.fn();
    store.subscribe(listener);
    patchStore(store, { a: 1 });
    expect(listener).not.toHaveBeenCalled();
    patchStore(store, { a: 2 });
    expect(listener).toHaveBeenCalledOnce();
    expect(store.getState()).toEqual({ a: 2, b: 'x' });
  });
});
