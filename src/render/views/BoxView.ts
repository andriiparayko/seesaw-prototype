import { Container, Graphics, Text } from 'pixi.js';
import type { Side } from '@/domain/types';
import { BOX_STYLE } from '../constants';
import { fitTextStyle } from '../text';
import { theme } from '../theme';
import type { Viewport } from '../Viewport';

export interface BoxAppearance {
  readonly label: string;
  readonly side: Side;
  /** Edge length, metres. */
  readonly edge: number;
}

const isSameAppearance = (a: BoxAppearance, b: BoxAppearance): boolean =>
  a.label === b.label && a.side === b.side && a.edge === b.edge;

/** A labelled box. Geometry and text are rebuilt only when appearance or layout change. */
export class BoxView {
  readonly container = new Container();
  readonly #shadow = new Graphics();
  readonly #body = new Graphics();
  readonly #text = new Text({ text: '', anchor: 0.5 });
  #appearance: BoxAppearance;
  #selected = false;
  #lifted = false;
  #scale = 1;

  readonly id: string;

  constructor(id: string, appearance: BoxAppearance) {
    this.id = id;
    this.#appearance = appearance;
    this.container.eventMode = 'static';
    this.container.cursor = 'grab';
    this.container.label = `box:${id}`;
    this.container.addChild(this.#shadow, this.#body, this.#text);
  }

  setAppearance(appearance: BoxAppearance): void {
    if (isSameAppearance(this.#appearance, appearance)) {
      return;
    }
    this.#appearance = appearance;
    this.#redraw();
  }

  setSelected(selected: boolean): void {
    if (this.#selected === selected) {
      return;
    }
    this.#selected = selected;
    this.#drawBody();
  }

  /** Visual state while being dragged: raised shadow, slightly transparent. */
  setLifted(lifted: boolean): void {
    if (this.#lifted === lifted) {
      return;
    }
    this.#lifted = lifted;
    this.container.alpha = lifted ? BOX_STYLE.liftedAlpha : 1;
    this.container.cursor = lifted ? 'grabbing' : 'grab';
    this.#drawShadow();
  }

  layout(viewport: Viewport): void {
    this.#scale = viewport.scale;
    this.#redraw();
  }

  setPose(x: number, y: number, rotation: number): void {
    this.container.position.set(x, y);
    this.container.rotation = rotation;
  }

  #redraw(): void {
    this.#drawShadow();
    this.#drawBody();
    this.#drawText();
  }

  get #edgePx(): number {
    return this.#appearance.edge * this.#scale;
  }

  #drawBody(): void {
    const edge = this.#edgePx;
    const half = edge / 2;
    this.#body
      .clear()
      .roundRect(-half, -half, edge, edge, edge * BOX_STYLE.cornerRadius)
      .fill(theme.box.fill)
      .stroke(this.#borderStyle(edge));
  }

  #borderStyle(edge: number): { width: number; color: number } {
    if (this.#selected) {
      const { ratio, minPx } = BOX_STYLE.selectedBorder;
      return { width: Math.max(minPx, edge * ratio), color: theme.box.selected };
    }
    const { ratio, minPx } = BOX_STYLE.border;
    return { width: Math.max(minPx, edge * ratio), color: theme.box.border };
  }

  #drawShadow(): void {
    const edge = this.#edgePx;
    const shadow = this.#lifted ? BOX_STYLE.shadow.lifted : BOX_STYLE.shadow.resting;
    const corner = -edge / 2 + edge * shadow.offset;
    this.#shadow
      .clear()
      .roundRect(corner, corner, edge, edge, edge * BOX_STYLE.cornerRadius)
      .fill({ color: theme.box.shadow, alpha: shadow.alpha });
  }

  #drawText(): void {
    const edge = this.#edgePx;
    const area = edge * BOX_STYLE.labelArea;
    const { label, side } = this.#appearance;
    const baseStyle = {
      fontFamily: theme.fontFamily,
      fontWeight: '600',
      fill: theme.box.text[side],
    } as const;
    this.#text.text = label;
    this.#text.style = fitTextStyle(label, baseStyle, {
      maxWidth: area,
      maxHeight: area,
      maxFontSize: edge * BOX_STYLE.maxFontSize,
      minFontSize: BOX_STYLE.minFontSizePx,
    });
  }
}
