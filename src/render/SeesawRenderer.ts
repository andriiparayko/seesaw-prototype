import { Application, Container, EventsTicker, type FederatedPointerEvent } from 'pixi.js';
import { sizeOf } from '@/domain/geometry';
import type { Box, StudyConfig } from '@/domain/types';
import type { Vec2 } from '@/shared/math';
import { MAX_RESOLUTION, SCENE } from './constants';
import { theme } from './theme';
import { Viewport } from './Viewport';
import { BeamView } from './views/BeamView';
import { type BoxAppearance, BoxView } from './views/BoxView';
import { FulcrumView } from './views/FulcrumView';
import type { FrameState, RendererInput } from './types';
import { GaugeView } from './views/GaugeView';

const screenPointOf = (event: FederatedPointerEvent): Vec2 => ({
  x: event.global.x,
  y: event.global.y,
});

/**
 * Pixi scene: owns the canvas and the display objects, knows nothing about physics or the
 * session. It is told what to draw (`draw`) and reports raw pointer input back.
 */
export class SeesawRenderer {
  readonly viewport: Viewport;
  readonly #app: Application;
  readonly #host: HTMLElement;
  readonly #config: StudyConfig;
  readonly #beam: BeamView;
  readonly #fulcrum = new FulcrumView();
  readonly #gauge: GaugeView;
  readonly #boxLayer = new Container();
  readonly #boxes = new Map<string, BoxView>();
  readonly #resizeObserver: ResizeObserver;
  #input: RendererInput | null = null;
  #selectedId: string | null = null;
  readonly #screenPoint: Vec2 = { x: 0, y: 0 };

  static async create(host: HTMLElement, config: StudyConfig): Promise<SeesawRenderer> {
    const app = new Application();
    await app.init({
      width: Math.max(1, host.clientWidth),
      height: Math.max(1, host.clientHeight),
      background: theme.background,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, MAX_RESOLUTION),
      // The game loop decides when to render; Pixi must not run its own ticker.
      autoStart: false,
      sharedTicker: false,
      preference: 'webgl',
    });
    return new SeesawRenderer(app, host, config);
  }

  private constructor(app: Application, host: HTMLElement, config: StudyConfig) {
    this.#app = app;
    this.#host = host;
    this.#config = config;
    this.#beam = new BeamView(config);
    this.#gauge = new GaugeView(config);

    const { sideMargin, top, bottom } = SCENE.world;
    this.viewport = new Viewport({ width: config.beam.length + sideMargin * 2, top, bottom });

    // Pixi re-runs hit tests every few ms under a still pointer (for hover on moving objects).
    // Nothing here needs that, so the idle page does no scene traversal at all. (Pixi's own
    // texture-GC scheduler still ticks, but it only compares two timestamps per frame.)
    EventsTicker.removeTickerListener();

    app.canvas.style.display = 'block';
    app.canvas.style.touchAction = 'none';
    app.canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(app.canvas);

    app.stage.addChild(
      this.#gauge.container,
      this.#fulcrum.container,
      this.#beam.container,
      this.#fulcrum.pivot,
      this.#boxLayer,
    );
    this.#bindStageEvents();

    this.#resizeObserver = new ResizeObserver(() => {
      this.#resize();
    });
    this.#resizeObserver.observe(host);
    this.#resize();
  }

  setInput(input: RendererInput): void {
    this.#input = input;
  }

  /** Creates, updates and removes box views to mirror the domain boxes. */
  syncBoxes(boxes: readonly Box[]): void {
    for (const box of boxes) {
      const appearance = this.#appearanceOf(box);
      const view = this.#boxes.get(box.id);
      if (view) {
        view.setAppearance(appearance);
      } else {
        this.#addBoxView(box.id, appearance);
      }
    }

    const alive = new Set(boxes.map((box) => box.id));
    for (const id of this.#boxes.keys()) {
      if (!alive.has(id)) {
        this.#removeBoxView(id);
      }
    }
  }

  setSelected(id: string | null): void {
    this.#selectedId = id;
    for (const view of this.#boxes.values()) {
      view.setSelected(view.id === id);
    }
  }

  draw(frame: FrameState): void {
    this.#beam.setAngle(frame.beamAngle);
    this.#beam.setTotals(frame.totals);
    this.#gauge.setOutcome(frame.needle);

    for (const view of this.#boxes.values()) {
      this.#drawBox(view, frame);
    }
    this.#bringToFront(frame.liftedId);
    this.#app.render();
  }

  dispose(): void {
    this.#resizeObserver.disconnect();
    this.#boxes.clear();
    this.#app.destroy({ removeView: true }, { children: true });
    this.#input = null;
  }

  #appearanceOf(box: Box): BoxAppearance {
    return { label: box.label, side: box.side, edge: sizeOf(this.#config, box.sizeId).edge };
  }

  #addBoxView(id: string, appearance: BoxAppearance): void {
    const view = new BoxView(id, appearance);
    view.layout(this.viewport);
    view.setSelected(id === this.#selectedId);
    view.container.visible = false; // until the first pose arrives
    view.container.on('pointerdown', (event: FederatedPointerEvent) => {
      event.stopPropagation();
      this.#input?.onBoxPointerDown(id, screenPointOf(event));
    });
    this.#boxes.set(id, view);
    this.#boxLayer.addChild(view.container);
  }

  #removeBoxView(id: string): void {
    this.#boxes.get(id)?.container.destroy({ children: true });
    this.#boxes.delete(id);
  }

  /** Boxes without a pose this frame (e.g. not yet spawned) stay hidden. */
  #drawBox(view: BoxView, frame: FrameState): void {
    const pose = frame.boxes.get(view.id);
    view.container.visible = pose !== undefined;
    if (!pose) {
      return;
    }
    const screen = this.viewport.toScreen(pose, this.#screenPoint);
    view.setPose(screen.x, screen.y, -pose.angle);
    view.setLifted(view.id === frame.liftedId);
  }

  /** The dragged box is always drawn above the others. */
  #bringToFront(id: string | null): void {
    const view = id === null ? undefined : this.#boxes.get(id);
    const isOnTop = this.#boxLayer.children.at(-1) === view?.container;
    if (view && !isOnTop) {
      this.#boxLayer.addChild(view.container);
    }
  }

  #bindStageEvents(): void {
    const stage = this.#app.stage;
    stage.eventMode = 'static';
    stage.hitArea = this.#app.screen;
    stage.on('pointerdown', () => this.#input?.onBackgroundPointerDown());
    stage.on('globalpointermove', (event: FederatedPointerEvent) => {
      this.#input?.onPointerMove(screenPointOf(event));
    });
    const up = () => this.#input?.onPointerUp();
    stage.on('pointerup', up);
    stage.on('pointerupoutside', up);
    stage.on('pointercancel', up);
  }

  #resize(): void {
    const width = Math.max(1, this.#host.clientWidth);
    const height = Math.max(1, this.#host.clientHeight);
    this.#app.renderer.resize(width, height);
    this.viewport.resize(width, height);

    this.#gauge.layout(this.viewport);
    this.#fulcrum.layout(this.viewport);
    this.#beam.layout(this.viewport);
    for (const view of this.#boxes.values()) {
      view.layout(this.viewport);
    }

    this.#input?.onResize();
  }
}
