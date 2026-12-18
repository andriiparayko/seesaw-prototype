import type { BoxDraft, StudyConfig } from './types';

/** Machine-readable reasons; the UI maps them to (translatable) copy. */
export type DraftErrorCode = 'label_required' | 'label_too_long' | 'size_unknown';

export type DraftErrors = Partial<Record<keyof BoxDraft, DraftErrorCode>>;

/** Shared by the UI (inline errors) and the store (guard), so the rules live in one place. */
export function validateDraft(draft: BoxDraft, config: StudyConfig): DraftErrors {
  const errors: DraftErrors = {};
  const label = draft.label.trim();
  if (label.length === 0) {
    errors.label = 'label_required';
  } else if (label.length > config.labelMaxLength) {
    errors.label = 'label_too_long';
  }
  if (!config.sizes.some((s) => s.id === draft.sizeId)) {
    errors.sizeId = 'size_unknown';
  }
  return errors;
}

export const hasErrors = (errors: DraftErrors): boolean => Object.keys(errors).length > 0;

/** Normalises user input before it is recorded. */
export const normaliseDraft = ({ label, side, sizeId }: BoxDraft): BoxDraft => ({
  label: label.trim(),
  side,
  sizeId,
});
