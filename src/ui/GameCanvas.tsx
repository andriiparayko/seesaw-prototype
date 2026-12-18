import { useEffect, useRef, useState } from 'react';
import { SeesawGame } from '@/game/SeesawGame';
import type { GameServices } from '@/game/types';
import { COPY } from './copy';

type Status = 'loading' | 'ready' | 'error';

/** Hosts the Pixi canvas. The game loop lives outside React; this only manages its lifetime. */
export function GameCanvas({ services }: { services: GameServices }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>('loading');

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    let game: SeesawGame | null = null;
    let cancelled = false;

    SeesawGame.create(host, services).then(
      (created) => {
        // StrictMode mounts effects twice: dispose a game whose effect was already cleaned up.
        if (cancelled) {
          created.dispose();
        } else {
          game = created;
          setStatus('ready');
        }
      },
      (error: unknown) => {
        console.error('Failed to start the seesaw', error);
        if (!cancelled) {
          setStatus('error');
        }
      },
    );

    return () => {
      cancelled = true;
      game?.dispose();
    };
  }, [services]);

  return (
    <div className="stage" ref={hostRef}>
      {status !== 'ready' && (
        <div className="stage__status" role="status">
          {status === 'loading' ? COPY.canvas.loading : COPY.canvas.failed}
        </div>
      )}
    </div>
  );
}
