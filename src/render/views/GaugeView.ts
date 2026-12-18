import { Container, Graphics, Text } from 'pixi.js';
import type { StudyConfig } from '@/domain/types';
import { clamp } from '@/shared/math';
import { SCENE } from '../constants';
import { theme } from '../theme';
import type { Viewport } from '../Viewport';

const GAUGE = SCENE.gauge;

/** Outcome dial behind the fulcrum: red (negative) half, green (positive) half and a needle. */
export class GaugeView {
  readonly container = new Container();
  readonly #ring = new Graphics();
  readonly #needle = new Graphics();
  readonly #negativeLabel: Text;
  readonly #positiveLabel: Text;

  constructor(config: StudyConfig) {
    const label = (text: string, fill: number, anchorX: number) =>
      new Text({
        text: text.toUpperCase(),
        anchor: { x: anchorX, y: 1 },
        style: { fontFamily: theme.fontFamily, fill, fontWeight: '600' },
      });
    this.#negativeLabel = label(config.outcomes.negative, theme.gauge.negative, 1);
    this.#positiveLabel = label(config.outcomes.positive, theme.gauge.positive, 0);
    this.container.addChild(this.#ring, this.#needle, this.#negativeLabel, this.#positiveLabel);
  }

  layout(viewport: Viewport): void {
    const scale = viewport.scale;
    this.#drawRing(scale);
    this.#drawNeedle(scale);
    this.#placeLabels(scale);
    this.container.position.copyFrom(viewport.toScreen({ x: 0, y: 0 }));
  }

  /**
   * Each half is one thick stroked arc. In screen angles (y down) arcs run clockwise, so
   * bottom → top passes the left (negative) side and top → bottom the right (positive) side.
   */
  #drawRing(scale: number): void {
    const outer = GAUGE.outerRadius * scale;
    const inner = GAUGE.innerRadius * scale;
    const radius = (outer + inner) / 2;
    const width = outer - inner;

    const drawHalf = (startAngle: number, color: number) => {
      const startX = radius * Math.cos(startAngle);
      const startY = radius * Math.sin(startAngle);
      this.#ring
        .moveTo(startX, startY)
        .arc(0, 0, radius, startAngle, startAngle + Math.PI)
        .stroke({ width, color, cap: 'butt' });
    };

    this.#ring.clear();
    drawHalf(Math.PI / 2, theme.gauge.negative);
    drawHalf(-Math.PI / 2, theme.gauge.positive);
  }

  /** A thin triangle pointing up with a round hub; rotated by `setOutcome`. */
  #drawNeedle(scale: number): void {
    const halfWidth = GAUGE.needleHalfWidth * scale;
    const tipY = -GAUGE.innerRadius * GAUGE.needleReach * scale;
    this.#needle
      .clear()
      .poly([-halfWidth, 0, halfWidth, 0, 0, tipY])
      .fill(theme.gauge.needle)
      .circle(0, 0, halfWidth)
      .fill(theme.gauge.needle);
  }

  /** Outcome names sit above the ring, either side of its top. */
  #placeLabels(scale: number): void {
    const { size, minPx, gap } = GAUGE.label;
    const fontSize = Math.max(minPx, size * scale);
    const offsetX = gap * scale;
    const y = -GAUGE.outerRadius * scale - gap * scale;

    this.#negativeLabel.style.fontSize = fontSize;
    this.#negativeLabel.position.set(-offsetX, y);
    this.#positiveLabel.style.fontSize = fontSize;
    this.#positiveLabel.position.set(offsetX, y);
  }

  /** @param outcome - visual outcome in [-1, 1]. */
  setOutcome(outcome: number): void {
    this.#needle.rotation = clamp(outcome, -1, 1) * GAUGE.needleSwing;
  }
}
