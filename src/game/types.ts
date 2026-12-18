import type { Box, StudyConfig } from '@/domain/types';
import type { SessionStore } from '@/session/SessionStore';
import type { Vec2 } from '@/shared/math';
import type { InteractionStore } from './interactionStore';

export interface GameServices {
  readonly session: SessionStore;
  readonly interaction: InteractionStore;
}

/** A box being dragged and where it would land if dropped now. */
export interface DragPreview {
  readonly id: string;
  /** Distance along the box's own arm, metres. */
  readonly distance: number;
}

/** What the drag controller needs from the game; keeps it free of physics and rendering. */
export interface DragHost {
  readonly config: StudyConfig;
  readonly beamAngle: () => number;
  readonly toWorld: (screen: Vec2) => Vec2;
  readonly findBox: (id: string) => Box | undefined;
  readonly canEdit: () => boolean;
  readonly select: (id: string | null) => void;
  /** The box is picked up: it leaves the physics world until dropped. */
  readonly lift: (id: string) => void;
  /** Called while dragging so the frame gets redrawn. */
  readonly preview: () => void;
  /** Drag ended at `distance` along the box's own arm. */
  readonly drop: (id: string, distance: number) => void;
}
