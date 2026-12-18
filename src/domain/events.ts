import { z } from 'zod';
import { SIDES } from './types';

/**
 * The session is event-sourced: the append-only event log is the research record, and every
 * piece of state is derived by replaying it. Schemas double as validation for persisted data.
 */

const sideSchema = z.enum(SIDES);

export const MOVE_CAUSES = ['participant', 'settle'] as const;
export type MoveCause = (typeof MOVE_CAUSES)[number];

export const boxSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  side: sideSchema,
  sizeId: z.string().min(1),
  distance: z.number().nonnegative(),
});

const eventMeta = {
  /** Monotonic sequence number, starting at 0. */
  seq: z.number().int().nonnegative(),
  /** Milliseconds of active session time since start (monotonic clock, excludes reloads). */
  t: z.number().nonnegative(),
  /** Wall-clock timestamp, ISO 8601. */
  at: z.string(),
  /** Index of the phase the event happened in. */
  phase: z.number().int().nonnegative(),
};

export const sessionEventSchema = z.discriminatedUnion('type', [
  z.object({
    ...eventMeta,
    type: z.literal('session_started'),
    sessionId: z.string().min(1),
    configVersion: z.string(),
  }),
  z.object({ ...eventMeta, type: z.literal('session_resumed') }),
  z.object({ ...eventMeta, type: z.literal('box_created'), box: boxSchema }),
  z.object({
    ...eventMeta,
    type: z.literal('box_updated'),
    id: z.string(),
    changes: boxSchema.omit({ id: true }).partial(),
  }),
  z.object({
    ...eventMeta,
    type: z.literal('box_moved'),
    id: z.string(),
    from: z.number(),
    distance: z.number().nonnegative(),
    /** `participant` = dragged or nudged; `settle` = auto-shifted off an unstable overhang. */
    cause: z.enum(MOVE_CAUSES).default('participant'),
  }),
  z.object({ ...eventMeta, type: z.literal('box_removed'), id: z.string() }),
  z.object({ ...eventMeta, type: z.literal('phase_finished'), phaseId: z.string() }),
  z.object({ ...eventMeta, type: z.literal('visibility_changed'), visible: z.boolean() }),
]);

export const sessionLogSchema = z.array(sessionEventSchema);

export type SessionEvent = z.infer<typeof sessionEventSchema>;
export type SessionEventType = SessionEvent['type'];
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** An event before the store stamps it with sequence, timing and phase. */
export type SessionEventInput = DistributiveOmit<SessionEvent, keyof typeof eventMeta>;
