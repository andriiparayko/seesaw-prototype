import { z } from 'zod';
import type { StudyConfig } from '@/domain/types';

const sideSpec = z.object({ label: z.string().min(1) });

/** Runtime validation for study configs (later these can come from a server or a URL). */
export const studyConfigSchema = z
  .object({
    version: z.string().min(1),
    sides: z.object({ negative: sideSpec, positive: sideSpec }),
    outcomes: z.object({ negative: z.string(), positive: z.string() }),
    sizes: z
      .array(
        z.object({
          id: z.string().min(1),
          label: z.string().min(1),
          weight: z.number().positive(),
          edge: z.number().positive(),
        }),
      )
      .min(1),
    beam: z.object({
      length: z.number().positive(),
      thickness: z.number().positive(),
      fulcrumOffset: z.number(),
      fulcrumClearance: z.number().nonnegative(),
      maxTiltDeg: z.number().positive().max(45),
    }),
    balance: z.object({ torqueScale: z.number().positive() }),
    phases: z.array(z.object({ id: z.string().min(1), title: z.string().min(1) })).min(1),
    labelMaxLength: z.number().int().positive(),
  })
  .refine((c) => Math.abs(c.beam.fulcrumOffset) < c.beam.length / 2 - 1, {
    error: 'Fulcrum must leave at least 1 m of beam on each side',
    path: ['beam', 'fulcrumOffset'],
  }) satisfies z.ZodType<StudyConfig>;

export const DEFAULT_STUDY_CONFIG: StudyConfig = studyConfigSchema.parse({
  version: 'prototype-1',
  sides: {
    negative: { label: 'Negative experiences' },
    positive: { label: 'Positive supports' },
  },
  outcomes: { negative: 'Negative outcome', positive: 'Positive outcome' },
  sizes: [
    { id: 's', label: 'Small', weight: 1, edge: 0.6 },
    { id: 'm', label: 'Medium', weight: 3, edge: 0.8 },
    { id: 'l', label: 'Large', weight: 5, edge: 1.0 },
  ],
  beam: {
    length: 8,
    thickness: 0.24,
    fulcrumOffset: 0,
    fulcrumClearance: 0.35,
    maxTiltDeg: 16,
  },
  balance: { torqueScale: 12 },
  phases: [
    { id: 'phase-1', title: 'Phase 1' },
    { id: 'phase-2', title: 'Phase 2' },
  ],
  labelMaxLength: 40,
} satisfies StudyConfig);
