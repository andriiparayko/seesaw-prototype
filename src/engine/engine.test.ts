import { describe, expect, it } from 'vitest';
import { BeamMotion } from './BeamMotion';
import { FixedStepLoop, type FrameScheduler } from './FixedStepLoop';

function manualScheduler() {
  let pending: ((t: number) => void) | null = null;
  const scheduler: FrameScheduler = {
    request: (cb) => {
      pending = cb;
      return 1;
    },
    cancel: () => {
      pending = null;
    },
  };
  return {
    scheduler,
    frame(time: number) {
      const cb = pending;
      pending = null;
      cb?.(time);
    },
    get hasPending() {
      return pending !== null;
    },
  };
}

describe('FixedStepLoop', () => {
  it('runs a fixed number of steps regardless of the display refresh rate', () => {
    const frames = manualScheduler();
    let steps = 0;
    const alphas: number[] = [];
    const loop = new FixedStepLoop({
      stepMs: 10,
      maxStepsPerFrame: 5,
      step: () => steps++,
      render: (alpha) => alphas.push(alpha),
      isIdle: () => false,
      scheduler: frames.scheduler,
    });
    loop.wake();
    frames.frame(0); // first frame always runs one step
    frames.frame(25);
    frames.frame(30);
    expect(steps).toBe(1 + 2 + 1);
    expect(alphas.at(-1)).toBeCloseTo(0);
    loop.dispose();
  });

  it('caps catch-up after a long stall', () => {
    const frames = manualScheduler();
    let steps = 0;
    const loop = new FixedStepLoop({
      stepMs: 10,
      maxStepsPerFrame: 5,
      step: () => steps++,
      render: () => undefined,
      isIdle: () => false,
      scheduler: frames.scheduler,
    });
    loop.wake();
    frames.frame(0);
    frames.frame(10_000);
    expect(steps).toBe(1 + 5);
    loop.dispose();
  });

  it('sleeps when idle and resumes on wake', () => {
    const frames = manualScheduler();
    let idle = true;
    const loop = new FixedStepLoop({
      stepMs: 10,
      maxStepsPerFrame: 5,
      step: () => undefined,
      render: () => undefined,
      isIdle: () => idle,
      scheduler: frames.scheduler,
    });
    loop.wake();
    frames.frame(0);
    expect(frames.hasPending).toBe(false);
    idle = false;
    loop.wake();
    expect(frames.hasPending).toBe(true);
    loop.dispose();
    expect(frames.hasPending).toBe(false);
  });
});

describe('BeamMotion', () => {
  const create = () => new BeamMotion({ stiffness: 40, dampingRatio: 0.55, limit: 0.5 });

  it('converges to the target and reports settled', () => {
    const motion = create();
    motion.setTarget(-0.2);
    for (let i = 0; i < 600; i++) {
      motion.step(1 / 60);
    }
    expect(motion.angle).toBeCloseTo(-0.2, 4);
    expect(motion.settled).toBe(true);
  });

  it('clamps the target to the safety limit', () => {
    const motion = create();
    motion.setTarget(3);
    expect(motion.target).toBe(0.5);
  });

  it('wobbles after a kick and then returns', () => {
    const motion = create();
    motion.kick(1);
    motion.step(1 / 60);
    expect(motion.settled).toBe(false);
    for (let i = 0; i < 600; i++) {
      motion.step(1 / 60);
    }
    expect(motion.angle).toBeCloseTo(0, 4);
  });
});
