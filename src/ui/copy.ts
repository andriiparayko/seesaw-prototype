/**
 * Participant-facing copy in one place, ready to be swapped for a translation catalogue.
 * Study-specific wording (side and outcome names, phase titles) comes from the StudyConfig.
 */
import type { DraftErrorCode } from '@/domain/validation';
import type { StudyConfig } from '@/domain/types';
import type { SessionState } from '@/domain/session';
import type { BalanceResult } from '@/domain/balance';
import { leaningSide } from '@/domain/balance';

export const COPY = {
  toolbar: {
    actionsLabel: 'Box actions',
    create: 'Create a new box',
    update: 'Update selected box',
    remove: 'Remove selected box',
    finishPhase: 'Finish current phase',
  },
  dialog: {
    createTitle: 'Create a new box',
    updateTitle: 'Update box',
    label: 'Label',
    side: 'Side',
    size: 'Size',
    cancel: 'Cancel',
    create: 'Create',
    save: 'Save',
  },
  canvas: {
    loading: 'Loading…',
    failed: 'Something went wrong. Please reload the page.',
  },
  boxListLabel: 'Boxes on the scale',
  rotateHint: 'Tip: turn your device sideways for a bigger view.',
  completed: { title: 'Thank you!', body: 'This session is complete.', phase: 'Completed' },
  confirmReset: 'Discard this session and start a new one?',
  devPanel: {
    label: 'Researcher panel',
    show: 'Data',
    hide: 'Hide data',
    outcome: 'Outcome',
    netTorque: 'Net torque',
    totals: 'Totals',
    events: 'Events',
    export: 'Export JSON',
    reset: 'New session',
  },
} as const;

export function draftErrorText(code: DraftErrorCode, config: StudyConfig): string {
  switch (code) {
    case 'label_required':
      return 'Please enter a label.';
    case 'label_too_long':
      return `Keep it under ${config.labelMaxLength} characters.`;
    case 'size_unknown':
      return 'Please choose a size.';
  }
}

export function phaseLabel(state: SessionState, config: StudyConfig): string {
  if (state.completed) {
    return COPY.completed.phase;
  }
  return `Phase ${state.phaseIndex + 1} of ${config.phases.length}`;
}

export function confirmFinishPhaseText(state: SessionState, config: StudyConfig): string {
  const isLastPhase = state.phaseIndex === config.phases.length - 1;
  if (isLastPhase) {
    return 'Finish the last phase? You will not be able to change the boxes afterwards.';
  }
  const phaseTitle = config.phases[state.phaseIndex]?.title ?? 'this phase';
  return `Finish ${phaseTitle} and continue?`;
}

/** One-sentence state of the scale for screen readers. */
export function balanceSummary(balance: BalanceResult, config: StudyConfig): string {
  const { negative, positive } = config.sides;
  const totals = `${negative.label}: ${balance.totals.negative}. ${positive.label}: ${balance.totals.positive}.`;
  return `${totals} The scale ${tiltDescription(balance.outcome, config)}.`;
}

function tiltDescription(outcome: number, config: StudyConfig): string {
  const side = leaningSide(outcome);
  if (side === null) {
    return 'is balanced';
  }
  return `tips towards ${config.sides[side].label.toLowerCase()}`;
}

export const boxDescription = (label: string, sideLabel: string, sizeLabel: string): string =>
  `${label}: ${sideLabel}, ${sizeLabel}`;
