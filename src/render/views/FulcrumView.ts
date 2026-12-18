import { Container, Graphics } from 'pixi.js';
import { SCENE } from '../constants';
import { theme } from '../theme';
import type { Viewport } from '../Viewport';

const FULCRUM = SCENE.fulcrum;

/** Triangular stand under the beam with the pivot cap on top. */
export class FulcrumView {
  readonly container = new Container();
  readonly #stand = new Graphics();
  readonly #pivot = new Graphics();

  constructor() {
    this.container.addChild(this.#stand);
  }

  /** The pivot cap is drawn above the beam, so it is exposed as its own display object. */
  get pivot(): Graphics {
    return this.#pivot;
  }

  layout(viewport: Viewport): void {
    const scale = viewport.scale;
    this.#drawStand(scale);
    this.#drawPivot(scale);

    const origin = viewport.toScreen({ x: 0, y: 0 });
    this.container.position.copyFrom(origin);
    this.#pivot.position.copyFrom(origin);
  }

  /** Outer triangle with a lighter, inset inner triangle (screen y points down). */
  #drawStand(scale: number): void {
    const height = FULCRUM.height * scale;
    const halfBase = FULCRUM.halfBase * scale;
    const inset = FULCRUM.inset * scale;
    const innerTop = inset * 1.9;
    const innerBottom = height - inset * 0.6;
    const innerHalfBase = halfBase - inset;

    this.#stand
      .clear()
      .poly([0, 0, halfBase, height, -halfBase, height])
      .fill(theme.fulcrum.fill)
      .poly([0, innerTop, innerHalfBase, innerBottom, -innerHalfBase, innerBottom])
      .fill(theme.fulcrum.inner);
  }

  #drawPivot(scale: number): void {
    this.#pivot
      .clear()
      .circle(0, 0, FULCRUM.pivotRadius * scale)
      .fill(theme.fulcrum.pivot);
  }
}
