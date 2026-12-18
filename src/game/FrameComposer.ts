import { halfEdgeOf, toLocalX } from '@/domain/geometry';
import type { Box, StudyConfig } from '@/domain/types';
import type { SeesawPhysics } from '@/physics/types';
import { lerpPose, type Pose, rotate, type Vec2 } from '@/shared/math';
import { DRAG_LIFT } from './constants';
import type { DragPreview } from './types';

/** Reusable map of pose objects: no per-frame allocations once every box has an entry. */
class PoseBuffer {
  readonly #poses = new Map<string, Pose>();
  readonly #live = new Set<string>();

  get poses(): ReadonlyMap<string, Pose> {
    return this.#poses;
  }

  get(id: string): Pose | undefined {
    return this.#poses.get(id);
  }

  begin(): void {
    this.#live.clear();
  }

  /** Returns the (recycled) pose object for `id`, marking it as present in this frame. */
  slot(id: string): Pose {
    this.#live.add(id);
    let pose = this.#poses.get(id);
    if (!pose) {
      pose = { x: 0, y: 0, angle: 0 };
      this.#poses.set(id, pose);
    }
    return pose;
  }

  /** Drops entries not touched since `begin()`. */
  end(): void {
    for (const id of this.#poses.keys()) {
      if (!this.#live.has(id)) {
        this.#poses.delete(id);
      }
    }
  }
}

/**
 * Builds the world poses of all boxes for a frame. Falling boxes are interpolated between the
 * last two physics steps (smooth motion at any display refresh rate); resting and dragged boxes
 * follow the interpolated beam angle.
 */
export class FrameComposer {
  readonly #config: StudyConfig;
  readonly #physics: SeesawPhysics;
  readonly #previous = new PoseBuffer();
  readonly #current = new PoseBuffer();
  readonly #scratch: Vec2 = { x: 0, y: 0 };

  constructor(config: StudyConfig, physics: SeesawPhysics) {
    this.#config = config;
    this.#physics = physics;
  }

  /** Call before each physics step: remembers where falling boxes were. */
  capture(boxes: readonly Box[]): void {
    this.#previous.begin();
    for (const box of boxes) {
      const pose = this.#physics.pose(box.id);
      if (pose?.kind !== 'falling') {
        continue;
      }
      const slot = this.#previous.slot(box.id);
      slot.x = pose.x;
      slot.y = pose.y;
      slot.angle = pose.angle;
    }
    this.#previous.end();
  }

  compose(
    boxes: readonly Box[],
    beamAngle: number,
    alpha: number,
    drag: DragPreview | null,
  ): ReadonlyMap<string, Pose> {
    const frame = this.#current;
    frame.begin();
    for (const box of boxes) {
      if (drag?.id === box.id) {
        this.#placeOnBeam(frame.slot(box.id), this.#liftedLocal(box, drag), beamAngle);
        continue;
      }
      const pose = this.#physics.pose(box.id);
      if (pose?.kind === 'resting') {
        this.#placeOnBeam(frame.slot(box.id), pose, beamAngle);
      } else if (pose?.kind === 'falling') {
        lerpPose(this.#previous.get(box.id) ?? pose, pose, alpha, frame.slot(box.id));
      }
    }
    frame.end();
    return frame.poses;
  }

  /** Beam-local centre of a dragged box: hovering over its preview spot. */
  #liftedLocal(box: Box, drag: DragPreview): Vec2 {
    const local = this.#scratch;
    local.x = toLocalX(box.side, drag.distance);
    local.y = this.#physics.surfaceY + halfEdgeOf(this.#config, box.sizeId) + DRAG_LIFT;
    return local;
  }

  #placeOnBeam(out: Pose, local: Readonly<Vec2>, beamAngle: number): void {
    rotate(local, beamAngle, out);
    out.angle = beamAngle;
  }
}
