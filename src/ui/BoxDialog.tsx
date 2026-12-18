import { type SubmitEvent, useEffect, useId, useRef, useState } from 'react';
import { type BoxDraft, SIDES, type StudyConfig } from '@/domain/types';
import { type DraftErrors, hasErrors, normaliseDraft, validateDraft } from '@/domain/validation';
import { COPY, draftErrorText } from './copy';

interface BoxDialogProps {
  readonly mode: 'create' | 'update';
  readonly config: StudyConfig;
  readonly initial: BoxDraft;
  readonly onSubmit: (draft: BoxDraft) => void;
  readonly onClose: () => void;
}

/** Modal form for creating or editing a box. Mount it to open it; unmount to close it. */
export function BoxDialog({ mode, config, initial, onSubmit, onClose }: BoxDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<BoxDraft>(initial);
  const [errors, setErrors] = useState<DraftErrors>({});
  const ids = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    return () => {
      dialog?.close();
    };
  }, []);

  const update = (patch: Partial<BoxDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors({});
  };

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalised = normaliseDraft(draft);
    const found = validateDraft(normalised, config);
    if (hasErrors(found)) {
      setErrors(found);
    } else {
      onSubmit(normalised);
    }
  };

  const title = mode === 'create' ? COPY.dialog.createTitle : COPY.dialog.updateTitle;

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby={`${ids}-title`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <form className="dialog__form" onSubmit={submit} noValidate>
        <h2 id={`${ids}-title`} className="dialog__title">
          {title}
        </h2>

        <label className="field">
          <span className="field__label">{COPY.dialog.label}</span>
          <input
            className="field__input"
            value={draft.label}
            maxLength={config.labelMaxLength}
            autoFocus
            autoComplete="off"
            aria-invalid={errors.label ? true : undefined}
            aria-describedby={errors.label ? `${ids}-label-error` : undefined}
            onChange={(e) => {
              update({ label: e.target.value });
            }}
          />
          {errors.label && (
            <span id={`${ids}-label-error`} className="field__error">
              {draftErrorText(errors.label, config)}
            </span>
          )}
        </label>

        <fieldset className="field">
          <legend className="field__label">{COPY.dialog.side}</legend>
          <div className="choices">
            {SIDES.map((side) => (
              <label key={side} className={`choice choice--${side}`}>
                <input
                  type="radio"
                  name="side"
                  value={side}
                  checked={draft.side === side}
                  onChange={() => {
                    update({ side });
                  }}
                />
                {config.sides[side].label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="field">
          <legend className="field__label">{COPY.dialog.size}</legend>
          <div className="choices">
            {config.sizes.map((size) => (
              <label key={size.id} className="choice">
                <input
                  type="radio"
                  name="size"
                  value={size.id}
                  checked={draft.sizeId === size.id}
                  onChange={() => {
                    update({ sizeId: size.id });
                  }}
                />
                {size.label} <span className="choice__hint">({size.weight})</span>
              </label>
            ))}
          </div>
          {errors.sizeId && (
            <span className="field__error">{draftErrorText(errors.sizeId, config)}</span>
          )}
        </fieldset>

        <div className="dialog__actions">
          <button type="button" className="button button--ghost" onClick={onClose}>
            {COPY.dialog.cancel}
          </button>
          <button type="submit" className="button button--primary">
            {mode === 'create' ? COPY.dialog.create : COPY.dialog.save}
          </button>
        </div>
      </form>
    </dialog>
  );
}
