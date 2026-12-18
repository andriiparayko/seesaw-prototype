import type { Side } from '@/domain/types';
import type { Pose, Vec2 } from '@/shared/math';

/** Everything the renderer needs to draw one frame. World units: metres, radians, y up. */
export interface FrameState {
  readonly beamAngle: number;
  /** Outcome shown by the needle, [-1, 1]. */
  readonly needle: number;
  readonly totals: Readonly<Record<Side, number>>;
  readonly boxes: ReadonlyMap<string, Readonly<Pose>>;
  readonly liftedId: string | null;
}

/** Raw pointer input reported back by the renderer (screen pixels). */
export interface RendererInput {
  readonly onBoxPointerDown: (id: string, screen: Vec2) => void;
  readonly onBackgroundPointerDown: () => void;
  readonly onPointerMove: (screen: Vec2) => void;
  readonly onPointerUp: () => void;
  readonly onResize: () => void;
}
