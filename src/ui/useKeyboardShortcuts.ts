import { useEffect } from 'react';
import type { AppCommands } from '@/app/commands';
import { isEditableTarget, listen } from '@/shared/dom';

/** Arrow-key nudge distances, metres. */
const NUDGE = 0.1;
const NUDGE_LARGE = 0.5;

const ARROW_DIRECTION: Readonly<Record<string, -1 | 1>> = { ArrowLeft: -1, ArrowRight: 1 };

/**
 * Arrow keys (Shift for bigger steps) move the selected box along the beam, Delete/Backspace
 * removes it, Escape deselects. Disabled while a dialog is open.
 */
export function useKeyboardShortcuts(commands: AppCommands, enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    return listen(window, 'keydown', (event) => {
      if (event.defaultPrevented || isEditableTarget(event.target)) {
        return;
      }

      const direction = ARROW_DIRECTION[event.key];
      if (event.key === 'Escape') {
        commands.select(null);
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        if (!commands.selectedBox()) {
          return;
        }
        event.preventDefault();
        commands.removeSelected();
      } else if (direction !== undefined) {
        if (!commands.selectedBox()) {
          return;
        }
        event.preventDefault();
        commands.nudgeSelected(direction * (event.shiftKey ? NUDGE_LARGE : NUDGE));
      }
    });
  }, [commands, enabled]);
}
