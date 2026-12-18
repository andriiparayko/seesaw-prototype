import { useMemo, useState } from 'react';
import { findBox } from '@/domain/session';
import { type BoxDraft, type BoxId, SIDES, type StudyConfig } from '@/domain/types';
import { isoNow } from '@/session/ports';
import { downloadJson } from '@/shared/dom';
import { BoxDialog } from '@/ui/BoxDialog';
import { BoxList } from '@/ui/BoxList';
import { balanceSummary, COPY, phaseLabel } from '@/ui/copy';
import { DevPanel } from '@/ui/DevPanel';
import { GameCanvas } from '@/ui/GameCanvas';
import { Toolbar } from '@/ui/Toolbar';
import { useKeyboardShortcuts } from '@/ui/useKeyboardShortcuts';
import { useStore } from '@/ui/useStore';
import { createAppCommands } from './commands';
import type { AppServices } from './services';
import { useVisibilityLogging } from './useVisibilityLogging';

type DialogState =
  | { readonly mode: 'create'; readonly initial: BoxDraft }
  | { readonly mode: 'update'; readonly id: BoxId; readonly initial: BoxDraft };

/** Starting values of the create dialog: empty label, first side and smallest size. */
function emptyDraft(config: StudyConfig): BoxDraft {
  const firstSize = config.sizes[0];
  return { label: '', side: SIDES[0], sizeId: firstSize ? firstSize.id : '' };
}

const browserEffects = {
  confirm: (message: string) => window.confirm(message),
  now: isoNow,
  download: downloadJson,
};

export function App({ services }: { services: AppServices }) {
  const { config, session, interaction } = services;
  const snapshot = useStore(session);
  const selectedId = useStore(interaction, (s) => s.selectedId);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const commands = useMemo(() => createAppCommands(services, browserEffects), [services]);

  const { state, balance } = snapshot;
  const hasSelection = selectedId !== null && findBox(state, selectedId) !== undefined;

  useKeyboardShortcuts(commands, dialog === null);
  useVisibilityLogging(session);

  const openCreate = () => {
    setDialog({ mode: 'create', initial: emptyDraft(config) });
  };

  const openUpdate = () => {
    const box = commands.selectedBox();
    if (!box) {
      return;
    }
    const { id, label, side, sizeId } = box;
    setDialog({ mode: 'update', id, initial: { label, side, sizeId } });
  };

  const submitDialog = (draft: BoxDraft) => {
    if (dialog?.mode === 'create') {
      commands.createBox(draft);
    } else if (dialog?.mode === 'update') {
      commands.updateBox(dialog.id, draft);
    }
    setDialog(null);
  };

  return (
    <div className="app">
      <Toolbar
        canEdit={!state.completed}
        hasSelection={hasSelection}
        phaseLabel={phaseLabel(state, config)}
        onCreate={openCreate}
        onUpdate={openUpdate}
        onRemove={commands.removeSelected}
        onFinishPhase={commands.finishPhase}
      />

      <main className="app__main">
        <p className="visually-hidden" aria-live="polite">
          {balanceSummary(balance, config)}
        </p>
        <BoxList
          config={config}
          boxes={state.boxes}
          selectedId={selectedId}
          onSelect={commands.select}
        />
        <GameCanvas services={services} />
        <p className="rotate-hint" aria-hidden="true">
          {COPY.rotateHint}
        </p>
        {state.completed && (
          <div className="completion" role="status">
            <h2>{COPY.completed.title}</h2>
            <p>{COPY.completed.body}</p>
          </div>
        )}
        <DevPanel
          snapshot={snapshot}
          onExport={commands.exportData}
          onReset={commands.resetSession}
        />
      </main>

      {dialog && (
        <BoxDialog
          key={dialog.mode === 'update' ? dialog.id : 'create'}
          mode={dialog.mode}
          config={config}
          initial={dialog.initial}
          onSubmit={submitDialog}
          onClose={() => {
            setDialog(null);
          }}
        />
      )}
    </div>
  );
}
