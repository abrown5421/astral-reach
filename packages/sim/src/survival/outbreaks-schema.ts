// A Commander's outbreaks among the crew, as stored (AR-0168; 0041, 0042): each names its seeded
// pathogen (generated from the seed, never stored), its severity step and its next half-step.
//
// Leaf imports only, so the galaxy state schema can use it.

import { z } from 'zod';

/** What exposed the crew (0041 79b, 0042 80a). */
export const EXPOSURE_SOURCES = ['landing', 'hunting', 'eating', 'enclave', 'trade'] as const;
export const ExposureSourceSchema = z.enum(EXPOSURE_SOURCES);
export type ExposureSource = z.infer<typeof ExposureSourceSchema>;

/** The lab tests that read a pathogen's signature (0078 98d); the treatment trial names it. */
export const LAB_TESTS = ['culture', 'stain', 'sequencing-panel', 'exposure-tracing'] as const;
export const LabTestSchema = z.enum(LAB_TESTS);
export type LabTest = z.infer<typeof LabTestSchema>;

/** What the lab knows about an outbreak's pathogen (AR-0170). */
export const OutbreakLabSchema = z.strictObject({
  /** Each lab test's result so far. */
  results: z.partialRecord(LabTestSchema, z.string().min(1)),
  /** Candidates a failed treatment trial ruled out. */
  ruledOut: z.array(z.string().min(1)),
  /** Named by a treatment trial, or known from a Pathogen Profile. */
  identified: z.boolean(),
});
export type OutbreakLab = z.infer<typeof OutbreakLabSchema>;

/** An outbreak as stored in versions 37–38, before the lab (AR-0168). */
export const OutbreakV1Schema = z.strictObject({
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

/** An outbreak (version 39, AR-0170): with what the lab knows about it. */
export const OutbreakSchema = z.strictObject({ ...OutbreakV1Schema.shape, lab: OutbreakLabSchema });
export type Outbreak = z.infer<typeof OutbreakSchema>;

export const CommanderOutbreaksV1Schema = z.strictObject({
  nextId: z.number().int().min(1),
  list: z.array(OutbreakV1Schema),
});

export const CommanderOutbreaksSchema = z.strictObject({
  nextId: z.number().int().min(1),
  list: z.array(OutbreakSchema),
});
export type CommanderOutbreaks = z.infer<typeof CommanderOutbreaksSchema>;
