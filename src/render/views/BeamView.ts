import { Container, Graphics, Text } from 'pixi.js';
import { armLength } from '@/domain/geometry';
import { SIDE_SIGN, SIDES, type Side, type StudyConfig } from '@/domain/types';
import { SCENE } from '../constants';
import { theme } from '../theme';
import type { Viewport } from '../Viewport';

const BEAM = SCENE.beam;

/** The plank with its side captions and totals; rotates around the fulcrum. */
export class BeamView {
  readonly container = new Container();
  readonly #config: StudyConfig;
  readonly #plank = new Graphics();
  readonly #captions: Record<Side, Text>;
  readonly #totals: Record<Side, Text>;

  constructor(config: StudyConfig) {
    this.#config = config;
    const makeText = (text: string, fill: number, fontWeight: '500' | '600') =>
      new Text({ text, anchor: 0.5, style: { fontFamily: theme.fontFamily, fill, fontWeight } });

    this.#captions = {
      negative: makeText(config.sides.negative.label.toUpperCase(), theme.beam.label, '500'),
      positive: makeText(config.sides.positive.label.toUpperCase(), theme.beam.label, '500'),
    };
    this.#totals = {
      negative: makeText('0', theme.beam.total, '600'),
      positive: makeText('0', theme.beam.total, '600'),
    };
    this.container.addChild(this.#plank, ...SIDES.map((s) => this.#captions[s]));
    this.container.addChild(...SIDES.map((s) => this.#totals[s]));
  }

  layout(viewport: Viewport): void {
    const scale = viewport.scale;
    this.#drawPlank(scale);
    for (const side of SIDES) {
      this.#placeCaption(side, scale);
      this.#placeTotal(side, scale);
    }
    this.container.position.copyFrom(viewport.toScreen({ x: 0, y: 0 }));
  }

  /** The plank is offset when the fulcrum is not at the beam centre. */
  #drawPlank(scale: number): void {
    const { length, thickness, fulcrumOffset } = this.#config.beam;
    const left = (-length / 2 - fulcrumOffset) * scale;
    const top = (-thickness / 2) * scale;
    const cornerRadius = (thickness / 2) * scale;
    const stroke = BEAM.stroke;

    this.#plank
      .clear()
      .roundRect(left, top, length * scale, thickness * scale, cornerRadius)
      .fill(theme.beam.fill)
      .stroke({ width: Math.max(stroke.minPx, stroke.width * scale), color: theme.beam.stroke });
  }

  /** Side name near the outer end of its arm. */
  #placeCaption(side: Side, scale: number): void {
    const { sizeRatio, minPx, endInset, letterSpacing } = BEAM.caption;
    const caption = this.#captions[side];
    const distance = armLength(this.#config, side) - endInset;

    caption.style.fontSize = Math.max(minPx, this.#config.beam.thickness * sizeRatio * scale);
    caption.style.letterSpacing = letterSpacing * scale;
    caption.position.set(SIDE_SIGN[side] * distance * scale, 0);
  }

  /** Weight total close to the fulcrum. */
  #placeTotal(side: Side, scale: number): void {
    const { size, minPx, offset } = BEAM.total;
    const total = this.#totals[side];
    total.style.fontSize = Math.max(minPx, size * scale);
    total.position.set(SIDE_SIGN[side] * offset * scale, 0);
  }

  /** @param angle - world angle in radians (counter-clockwise, y up). */
  setAngle(angle: number): void {
    this.container.rotation = -angle;
  }

  setTotals(totals: Readonly<Record<Side, number>>): void {
    for (const side of SIDES) {
      const text = formatTotal(totals[side]);
      if (this.#totals[side].text !== text) {
        this.#totals[side].text = text;
      }
    }
  }
}

/** Whole numbers as is, fractional weights with one decimal. */
function formatTotal(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }
  return value.toFixed(1);
}
