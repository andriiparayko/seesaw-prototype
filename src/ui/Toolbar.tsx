import { COPY } from './copy';

const TEXT = COPY.toolbar;

interface ToolbarProps {
  readonly canEdit: boolean;
  readonly hasSelection: boolean;
  readonly phaseLabel: string;
  readonly onCreate: () => void;
  readonly onUpdate: () => void;
  readonly onRemove: () => void;
  readonly onFinishPhase: () => void;
}

export function Toolbar(props: ToolbarProps) {
  const { canEdit, hasSelection, phaseLabel } = props;
  return (
    <header className="toolbar">
      <nav className="toolbar__group" aria-label={TEXT.actionsLabel}>
        <button type="button" className="button" disabled={!canEdit} onClick={props.onCreate}>
          {TEXT.create}
        </button>
        <button
          type="button"
          className="button"
          disabled={!canEdit || !hasSelection}
          onClick={props.onUpdate}
        >
          {TEXT.update}
        </button>
        <button
          type="button"
          className="button"
          disabled={!canEdit || !hasSelection}
          onClick={props.onRemove}
        >
          {TEXT.remove}
        </button>
      </nav>
      <div className="toolbar__group">
        <span className="toolbar__phase" aria-live="polite">
          {phaseLabel}
        </span>
        <button type="button" className="button" disabled={!canEdit} onClick={props.onFinishPhase}>
          {TEXT.finishPhase}
        </button>
      </div>
    </header>
  );
}
