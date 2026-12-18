import type { Vec2 } from '@/shared/math';

/** Region of the world (metres, y up) that must always be visible. */
export interface WorldBounds {
  readonly width: number;
  readonly top: number;
  readonly bottom: number;
}

/**
 * Maps world metres (y up, fulcrum at the origin) to screen pixels (y down), fitting the
 * world bounds into the canvas while keeping the aspect ratio.
 */
export class Viewport {
  readonly #bounds: WorldBounds;
  #scale = 1;
  #originX = 0;
  #originY = 0;

  constructor(bounds: WorldBounds) {
    this.#bounds = bounds;
  }

  /** Pixels per metre. */
  get scale(): number {
    return this.#scale;
  }

  resize(width: number, height: number): void {
    const { width: worldWidth, top, bottom } = this.#bounds;
    this.#scale = Math.max(1e-3, Math.min(width / worldWidth, height / (top - bottom)));
    this.#originX = width / 2;
    this.#originY = height / 2 + ((top + bottom) / 2) * this.#scale;
  }

  /** Converts metres to pixels. */
  px(metres: number): number {
    return metres * this.#scale;
  }

  /** World → screen. Pass `out` to avoid an allocation in per-frame code. */
  toScreen(point: Readonly<Vec2>, out: Vec2 = { x: 0, y: 0 }): Vec2 {
    out.x = this.#originX + point.x * this.#scale;
    out.y = this.#originY - point.y * this.#scale;
    return out;
  }

  toWorld(point: Vec2): Vec2 {
    return {
      x: (point.x - this.#originX) / this.#scale,
      y: (this.#originY - point.y) / this.#scale,
    };
  }
}
