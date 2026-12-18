export interface FrameScheduler {
  request(callback: (timeMs: number) => void): number;
  cancel(handle: number): void;
}

export const animationFrameScheduler: FrameScheduler = {
  request: (cb) => requestAnimationFrame(cb),
  cancel: (handle) => {
    cancelAnimationFrame(handle);
  },
};

export interface FixedStepLoopOptions {
  /** Simulation step, ms. Fixed so the simulation is identical at 60, 120 or 144 Hz. */
  readonly stepMs: number;
  /** Upper bound of catch-up steps per frame (avoids the "spiral of death" after a stall). */
  readonly maxStepsPerFrame: number;
  readonly step: () => void;
  /** @param alpha - fraction of a step since the last update, for render interpolation. */
  readonly render: (alpha: number) => void;
  /** When true after a frame, the loop sleeps until `wake()` (no idle CPU/GPU usage). */
  readonly isIdle: () => boolean;
  readonly scheduler?: FrameScheduler;
}

/** Fixed-timestep simulation with interpolated rendering that sleeps while nothing moves. */
export class FixedStepLoop {
  readonly #options: FixedStepLoopOptions;
  readonly #scheduler: FrameScheduler;
  #handle: number | null = null;
  #lastTime: number | null = null;
  #accumulator = 0;
  #disposed = false;

  constructor(options: FixedStepLoopOptions) {
    this.#options = options;
    this.#scheduler = options.scheduler ?? animationFrameScheduler;
  }

  get running(): boolean {
    return this.#handle !== null;
  }

  /** Starts (or keeps) the loop running. Cheap to call on every input. */
  wake(): void {
    if (this.#disposed || this.#handle !== null) {
      return;
    }
    this.#lastTime = null;
    this.#handle = this.#scheduler.request(this.#frame);
  }

  dispose(): void {
    this.#disposed = true;
    if (this.#handle !== null) {
      this.#scheduler.cancel(this.#handle);
    }
    this.#handle = null;
  }

  /** Time since the previous frame; a freshly woken loop counts as exactly one step. */
  #elapsedSince(time: number): number {
    const previous = this.#lastTime;
    this.#lastTime = time;
    if (previous === null) {
      return this.#options.stepMs;
    }
    return time - previous;
  }

  readonly #frame = (time: number): void => {
    this.#handle = null;
    const { stepMs, maxStepsPerFrame, step, render, isIdle } = this.#options;

    // Clamping drops time after a long stall (background tab, debugger) instead of
    // fast-forwarding through hundreds of steps.
    const maxBacklog = stepMs * maxStepsPerFrame;
    this.#accumulator = Math.min(this.#accumulator + this.#elapsedSince(time), maxBacklog);

    while (this.#accumulator >= stepMs) {
      step();
      this.#accumulator -= stepMs;
    }
    render(this.#accumulator / stepMs);

    if (isIdle()) {
      this.#accumulator = 0;
      return;
    }
    this.#handle = this.#scheduler.request(this.#frame);
  };
}
