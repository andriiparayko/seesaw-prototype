/**
 * Lazily loads the deterministic Rapier build (cross-platform identical results, which matters
 * for reproducible research sessions). Loaded via dynamic import so the ~1.3 MB (gzip) engine
 * is a separate, cacheable chunk and never blocks the first paint.
 */
import type RAPIER from '@dimforge/rapier2d-deterministic-compat';

export type Rapier = typeof RAPIER;

let loading: Promise<Rapier> | null = null;

export function loadRapier(): Promise<Rapier> {
  loading ??= import('@dimforge/rapier2d-deterministic-compat')
    .then(async (module) => {
      const rapier = module.default;
      await rapier.init();
      return rapier;
    })
    .catch((error: unknown) => {
      loading = null; // allow a retry instead of caching the failure forever
      throw error;
    });
  return loading;
}
