import { useState } from 'react';
import type { SessionSnapshot } from '@/session/types';
import { COPY } from './copy';

const TEXT = COPY.devPanel;

interface DevPanelProps {
  readonly snapshot: SessionSnapshot;
  readonly onExport: () => void;
  readonly onReset: () => void;
}

/** Researcher/demo panel: live model values and data export. Not meant for participants. */
export function DevPanel({ snapshot, onExport, onReset }: DevPanelProps) {
  const [open, setOpen] = useState(false);
  const { balance, events } = snapshot;

  return (
    <aside className={`dev-panel${open ? ' dev-panel--open' : ''}`} aria-label={TEXT.label}>
      <button
        type="button"
        className="dev-panel__toggle"
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
        }}
      >
        {open ? TEXT.hide : TEXT.show}
      </button>
      {open && (
        <div className="dev-panel__body">
          <dl className="dev-panel__stats">
            <dt>{TEXT.outcome}</dt>
            <dd>{balance.outcome.toFixed(3)}</dd>
            <dt>{TEXT.netTorque}</dt>
            <dd>{balance.netTorque.toFixed(2)}</dd>
            <dt>{TEXT.totals}</dt>
            <dd>
              {balance.totals.negative} / {balance.totals.positive}
            </dd>
            <dt>{TEXT.events}</dt>
            <dd>{events.length}</dd>
          </dl>
          <div className="dev-panel__actions">
            <button type="button" className="button button--small" onClick={onExport}>
              {TEXT.export}
            </button>
            <button type="button" className="button button--small" onClick={onReset}>
              {TEXT.reset}
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
