import { toDistance } from '@/domain/geometry';
import { findBox } from '@/domain/session';
import type { Box, BoxDraft, BoxId } from '@/domain/types';
import { select } from '@/game/interactionStore';
import { buildSessionExport, exportFileName } from '@/session/exporter';
import { confirmFinishPhaseText, COPY } from '@/ui/copy';
import type { AppServices } from './services';

/** Browser side effects, injected so commands stay testable. */
export interface CommandEffects {
  readonly confirm: (message: string) => boolean;
  readonly now: () => string;
  readonly download: (data: unknown, fileName: string) => void;
}

export interface AppCommands {
  /** The selected box as it is now (never a stale render snapshot). */
  readonly selectedBox: () => Box | undefined;
  readonly select: (id: BoxId | null) => void;
  readonly createBox: (draft: BoxDraft) => void;
  readonly updateBox: (id: BoxId, draft: BoxDraft) => void;
  readonly removeSelected: () => void;
  /** Nudges the selected box along the screen x axis (positive = right), metres. */
  readonly nudgeSelected: (dx: number) => void;
  readonly finishPhase: () => void;
  readonly exportData: () => void;
  readonly resetSession: () => void;
}

/**
 * User intents shared by the toolbar, dialogs and keyboard shortcuts. Every command reads the
 * stores at call time, so two quick clicks within one render can never act on stale data.
 */
export function createAppCommands(
  { config, session, interaction }: AppServices,
  effects: CommandEffects,
): AppCommands {
  const selectedBox = () => {
    const id = interaction.getState().selectedId;
    return id ? findBox(session.state, id) : undefined;
  };
  const deselect = () => {
    select(interaction, null);
  };

  return {
    selectedBox,
    select: (id) => {
      select(interaction, id);
    },
    createBox: (draft) => {
      select(interaction, session.createBox(draft));
    },
    updateBox: (id, draft) => {
      session.updateBox(id, draft);
    },
    removeSelected: () => {
      const box = selectedBox();
      if (box && !session.state.completed) {
        session.removeBox(box.id);
      }
    },
    nudgeSelected: (dx) => {
      const box = selectedBox();
      if (!box || session.state.completed) {
        return;
      }
      // Screen direction → distance along the box's own arm (the left arm grows leftwards).
      session.moveBox(box.id, box.distance + toDistance(box.side, dx));
    },
    finishPhase: () => {
      if (!effects.confirm(confirmFinishPhaseText(session.state, config))) {
        return;
      }
      deselect();
      session.finishPhase();
    },
    exportData: () => {
      const { events, state } = session.getState();
      effects.download(
        buildSessionExport(events, config, effects.now()),
        exportFileName(state.sessionId),
      );
    },
    resetSession: () => {
      if (!effects.confirm(COPY.confirmReset)) {
        return;
      }
      deselect();
      session.reset();
    },
  };
}
