import { clampDistance, toDistance } from '@/domain/geometry';
import type { Box } from '@/domain/types';
import { rotate, type Vec2 } from '@/shared/math';
import { DRAG_THRESHOLD_PX } from './constants';
import type { DragHost, DragPreview } from './types';

interface ActiveDrag {
  readonly id: string;
  /** Box centre minus pointer, along the arm, captured at pickup (no jump on grab). */
  readonly grabOffset: number;
  distance: number;
}

interface PendingPress {
  readonly id: string;
  readonly start: Vec2;
}

const travel = (a: Vec2, b: Vec2): number => Math.hypot(b.x - a.x, b.y - a.y);

/** Click-to-select and drag-along-the-arm interaction, independent of rendering details. */
export class DragController {
  readonly #host: DragHost;
  #pending: PendingPress | null = null;
  #active: ActiveDrag | null = null;

  constructor(host: DragHost) {
    this.#host = host;
  }

  get active(): DragPreview | null {
    return this.#active;
  }

  pointerDown(id: string, screen: Vec2): void {
    this.#host.select(id);
    if (this.#host.canEdit()) {
      this.#pending = { id, start: screen };
    }
  }

  backgroundDown(): void {
    if (!this.#active) {
      this.#host.select(null);
    }
  }

  pointerMove(screen: Vec2): void {
    if (!this.#active && !this.#tryStartDrag(screen)) {
      return;
    }
    const active = this.#active;
    const box = active && this.#host.findBox(active.id);
    if (!active || !box) {
      return;
    }

    const raw = this.#pointerDistance(box, screen) + active.grabOffset;
    active.distance = clampDistance(this.#host.config, box.side, box.sizeId, raw);
    this.#host.preview();
  }

  pointerUp(): void {
    this.#pending = null;
    const active = this.#active;
    if (!active) {
      return;
    }
    this.#active = null;
    this.#host.drop(active.id, active.distance);
  }

  /** Promotes a pending press to a drag once the pointer travelled far enough. */
  #tryStartDrag(screen: Vec2): boolean {
    const pending = this.#pending;
    if (!pending || travel(pending.start, screen) < DRAG_THRESHOLD_PX) {
      return false;
    }
    this.#pending = null;

    const box = this.#host.findBox(pending.id);
    if (!box) {
      return false;
    }
    this.#active = {
      id: box.id,
      grabOffset: box.distance - this.#pointerDistance(box, pending.start),
      distance: box.distance,
    };
    this.#host.lift(box.id);
    return true;
  }

  /** Pointer position projected onto the box's arm (may be negative across the fulcrum). */
  #pointerDistance(box: Box, screen: Vec2): number {
    const local = rotate(this.#host.toWorld(screen), -this.#host.beamAngle());
    return toDistance(box.side, local.x);
  }
}
