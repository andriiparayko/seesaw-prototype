import { computeBalance } from '@/domain/balance';
import { tryCommand } from '@/domain/errors';
import { findBox } from '@/domain/session';
import type { Box, StudyConfig } from '@/domain/types';
import { BeamMotion } from '@/engine/BeamMotion';
import { FixedStepLoop } from '@/engine/FixedStepLoop';
import { loadRapier } from '@/physics/rapier/loadRapier';
import { RapierSeesawPhysics } from '@/physics/rapier/RapierSeesawPhysics';
import type { Landing, SeesawPhysics } from '@/physics/types';
import { SeesawRenderer } from '@/render/SeesawRenderer';
import type { SessionStore } from '@/session/SessionStore';
import { degToRad, lerp } from '@/shared/math';
import type { Unsubscribe } from '@/shared/store';
import { BEAM_SPRING, MAX_STEPS_PER_FRAME, STEP_SECONDS } from './constants';
import { DragController } from './DragController';
import { FrameComposer } from './FrameComposer';
import { type InteractionStore, select, setDragging } from './interactionStore';
import { PhysicsSync } from './PhysicsSync';
import { impactKick, outcomeToAngle, settledDistance } from './rules';
import type { DragHost, GameServices } from './types';

/**
 * Composition root of the canvas: keeps physics and rendering in sync with the session (the
 * single source of truth), runs the fixed-step loop and turns pointer input into commands.
 */
export class SeesawGame {
  readonly #session: SessionStore;
  readonly #interaction: InteractionStore;
  readonly #config: StudyConfig;
  readonly #physics: SeesawPhysics;
  readonly #renderer: SeesawRenderer;
  readonly #sync: PhysicsSync;
  readonly #frames: FrameComposer;
  readonly #motion: BeamMotion;
  readonly #loop: FixedStepLoop;
  readonly #drag: DragController;
  readonly #maxTilt: number;
  readonly #subscriptions: Unsubscribe[] = [];
  #previousBeamAngle = 0;
  /** Last box list synced to physics; session events that leave it untouched are skipped. */
  #syncedBoxes: readonly Box[] | null = null;

  static async create(host: HTMLElement, services: GameServices): Promise<SeesawGame> {
    const { config } = services.session;
    const [rapier, renderer] = await Promise.all([
      loadRapier(),
      SeesawRenderer.create(host, config),
    ]);
    const physics = new RapierSeesawPhysics(rapier, {
      beamLength: config.beam.length,
      beamThickness: config.beam.thickness,
      fulcrumOffset: config.beam.fulcrumOffset,
      timestep: STEP_SECONDS,
    });
    return new SeesawGame(services, physics, renderer);
  }

  private constructor(services: GameServices, physics: SeesawPhysics, renderer: SeesawRenderer) {
    this.#session = services.session;
    this.#interaction = services.interaction;
    this.#config = services.session.config;
    this.#physics = physics;
    this.#renderer = renderer;
    this.#sync = new PhysicsSync(this.#config, physics);
    this.#frames = new FrameComposer(this.#config, physics);
    this.#maxTilt = degToRad(this.#config.beam.maxTiltDeg);
    this.#motion = new BeamMotion({
      stiffness: BEAM_SPRING.stiffness,
      dampingRatio: BEAM_SPRING.dampingRatio,
      limit: this.#maxTilt * BEAM_SPRING.limitFactor,
    });
    this.#loop = new FixedStepLoop({
      stepMs: STEP_SECONDS * 1000,
      maxStepsPerFrame: MAX_STEPS_PER_FRAME,
      step: () => {
        this.#step();
      },
      render: (alpha) => {
        this.#render(alpha);
      },
      isIdle: () => this.#isIdle(),
    });
    this.#drag = new DragController(this.#dragHost());

    this.#restore();
    this.#bindInput();
    this.#subscriptions.push(
      this.#session.subscribe(() => {
        this.#reconcile();
      }),
      this.#interaction.subscribe(() => {
        this.#showSelection();
      }),
    );
    this.#showSelection();
  }

  dispose(): void {
    for (const unsubscribe of this.#subscriptions) {
      unsubscribe();
    }
    this.#loop.dispose();
    this.#physics.dispose();
    this.#renderer.dispose();
  }

  get #boxes(): readonly Box[] {
    return this.#session.state.boxes;
  }

  /** Restored sessions appear already settled: no replayed falling animation. */
  #restore(): void {
    this.#syncedBoxes = this.#boxes;
    this.#renderer.syncBoxes(this.#boxes);
    this.#sync.place(this.#boxes);
    this.#updateBeamTarget();
    this.#motion.snapToTarget();
    this.#previousBeamAngle = this.#motion.angle;
    this.#physics.setBeamAngle(this.#motion.angle);
  }

  #bindInput(): void {
    const drag = this.#drag;
    this.#renderer.setInput({
      onBoxPointerDown: (id, screen) => {
        drag.pointerDown(id, screen);
      },
      onBackgroundPointerDown: () => {
        drag.backgroundDown();
      },
      onPointerMove: (screen) => {
        drag.pointerMove(screen);
      },
      onPointerUp: () => {
        drag.pointerUp();
      },
      onResize: () => {
        this.#render(1);
      },
    });
  }

  #showSelection(): void {
    this.#renderer.setSelected(this.#interaction.getState().selectedId);
    this.#loop.wake();
  }

  /** Brings physics and views in line with the session. Idempotent. */
  #reconcile(force = false): void {
    const boxes = this.#boxes;
    // Events such as visibility changes keep the same (immutable) box list.
    if (!force && boxes === this.#syncedBoxes) {
      return;
    }
    this.#syncedBoxes = boxes;

    this.#sync.sync(boxes, this.#draggingId);
    this.#renderer.syncBoxes(boxes);

    this.#clearStaleSelection();
    this.#updateBeamTarget();
    this.#loop.wake();
  }

  /** A removed box can no longer be selected. */
  #clearStaleSelection(): void {
    const { selectedId } = this.#interaction.getState();
    const isStale = selectedId !== null && !findBox(this.#session.state, selectedId);
    if (isStale) {
      select(this.#interaction, null);
    }
  }

  /**
   * The beam reacts only to boxes that have actually landed, so it tips when a box touches
   * down rather than while it is still in the air. The recorded outcome is unaffected.
   */
  #updateBeamTarget(): void {
    const landed = this.#boxes.filter((b) => this.#physics.isResting(b.id));
    const { outcome } = computeBalance(landed, this.#config);
    this.#motion.setTarget(outcomeToAngle(outcome, this.#maxTilt));
  }

  #step(): void {
    this.#previousBeamAngle = this.#motion.angle;
    this.#frames.capture(this.#boxes);

    this.#motion.step(STEP_SECONDS);
    this.#physics.setBeamAngle(this.#motion.angle);
    const landings = this.#physics.step();
    if (landings.length > 0) {
      this.#onLandings(landings);
    }
  }

  /** Landed boxes kick the beam, settle if overhanging and start to count towards the tilt. */
  #onLandings(landings: readonly Landing[]): void {
    for (const landing of landings) {
      this.#motion.kick(impactKick(landing));
      this.#settleIfOverhanging(landing);
    }
    this.#updateBeamTarget();
  }

  /** Shifts a box that landed overhanging to a stable spot; logged as a `settle` move. */
  #settleIfOverhanging({ id, localX }: Landing): void {
    const { state } = this.#session;
    const box = findBox(state, id);
    if (!box || state.completed) {
      return;
    }
    const stack = { boxes: this.#physics.restingBoxes(), surfaceY: this.#physics.surfaceY };
    const distance = settledDistance(this.#config, box, localX, stack);
    if (distance !== null) {
      tryCommand(() => this.#session.moveBox(id, distance, 'settle'));
    }
  }

  #render(alpha: number): void {
    const beamAngle = lerp(this.#previousBeamAngle, this.#motion.angle, alpha);
    const drag = this.#drag.active;
    this.#renderer.draw({
      beamAngle,
      needle: -beamAngle / this.#maxTilt,
      totals: this.#session.getState().balance.totals,
      boxes: this.#frames.compose(this.#boxes, beamAngle, alpha, drag),
      liftedId: this.#draggingId,
    });
  }

  get #draggingId(): string | null {
    return this.#drag.active?.id ?? null;
  }

  #isIdle(): boolean {
    const isDragging = this.#drag.active !== null;
    return !isDragging && !this.#physics.hasFallingBoxes && this.#motion.settled;
  }

  #dragHost(): DragHost {
    return {
      config: this.#config,
      beamAngle: () => this.#motion.angle,
      toWorld: (screen) => this.#renderer.viewport.toWorld(screen),
      findBox: (id) => findBox(this.#session.state, id),
      canEdit: () => !this.#session.state.completed,
      select: (id) => {
        select(this.#interaction, id);
      },
      lift: (id) => {
        setDragging(this.#interaction, id);
        this.#physics.removeBox(id);
        this.#updateBeamTarget();
        this.#loop.wake();
      },
      preview: () => {
        this.#loop.wake();
      },
      drop: (id, distance) => {
        tryCommand(() => this.#session.moveBox(id, distance));
        setDragging(this.#interaction, null);
        // Re-drops the box even when the move was a no-op (box list unchanged).
        this.#reconcile(true);
      },
    };
  }
}
