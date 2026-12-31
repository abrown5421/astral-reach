// A Commander's outbreaks among the crew, as stored (AR-0168; 0041, 0042): each names its seeded
// pathogen (generated from the seed, never stored), its severity step and its next half-step.
//
// Leaf imports only, so the galaxy state schema can use it.

import { z } from 'zod';

/** What exposed the crew (0041 79b, 0042 80a). */
export const EXPOSURE_SOURCES = ['landing', 'hunting', 'eating', 'enclave', 'trade'] as const;
export const ExposureSourceSchema = z.enum(EXPOSURE_SOURCES);
export type ExposureSource = z.infer<typeof ExposureSourceSchema>;

export const OutbreakSchema = z.strictObject({
  id: z.string().min(1),
  /** The seeded pathogen (unknown to the player until identified, AR-0170). */
  pathogenId: z.string().min(1),
  /** Severity in half-steps: 1–2 Mild, 3–4 Serious, 5–6 Severe, 7–8 Critical (0042 80b). */
  step: z.number().int().min(1).max(8),
  source: ExposureSourceSchema,
  startedAt: z.number().int(),
  /** Held at Serious while the Commander was away (0062 92f). */
  held: z.boolean(),
  /** The `outbreak-course` timer for the next half-step. */
  timerId: z.string().nullable(),
  /** When the next half-step comes (epoch ms). */
  changesAt: z.number().int(),
});
export type Outbreak = z.infer<typeof OutbreakSchema>;

export const CommanderOutbreaksSchema = z.strictObject({
  nextId: z.number().int().min(1),
  list: z.array(OutbreakSchema),
});
export type CommanderOutbreaks = z.infer<typeof CommanderOutbreaksSchema>;
