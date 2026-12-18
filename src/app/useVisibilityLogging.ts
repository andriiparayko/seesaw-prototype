import { useEffect } from 'react';
import type { SessionStore } from '@/session/SessionStore';
import { listen } from '@/shared/dom';

/** Records when the participant leaves and returns to the tab (relevant for timing data). */
export function useVisibilityLogging(session: SessionStore): void {
  useEffect(
    () =>
      listen(document, 'visibilitychange', () => {
        session.recordVisibility(!document.hidden);
      }),
    [session],
  );
}
