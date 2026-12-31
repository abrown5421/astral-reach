// Each artifact kind's payload schema (AR-0137). A kind's epic adds its entry here, and its
// behavior to the registry: Survey Charts and Signature Profiles (AR-0140), Processes (E15),
// Routes (E14), and so on. A kind without an entry can't be made yet.
//
// Pure Zod and leaf schemas, so the galaxy state schema can check stored payloads without
// importing the rules that use them.

import { z } from 'zod';
import { NutrilliumIdSchema } from '../nutrillium/behaviors.js';
import { ProcessVariantSchema, SettingsSchema } from '../refining/refinery-schema.js';
import { InfectionTypeSchema } from '../survival/medicine-schema.js';
import type { ArtifactKind } from './schema.js';

const PlotSchema = z.strictObject({ x: z.number().int().min(0), y: z.number().int().min(0) });

/** A Survey Chart (0100 S6): what its owner knew about a body when it was made. */
export const SurveyChartPayloadSchema = z.strictObject({
  /** Revised in place when its owner learns more; copies keep the version they were given. */
  version: z.number().int().min(1),
  systemId: z.string().min(1),
  bodyId: z.string().min(1),
  /** The body's catalog designation, for lists. */
  designation: z.string().min(1),
  level: z.number().int().min(0).max(3),
  capability: z.number().int().min(1),
  /** Deposits struck on their cores: exact amounts and best plots. */
  struck: z.array(
    z.strictObject({
      id: z.string().min(1),
      kind: z.enum(['vein', 'hidden-seam', 'trace-deposit']),
      material: z.string().min(1),
      amount: z.number().nonnegative(),
      regionId: z.string().min(1),
      bestPlot: PlotSchema,
    }),
  ),
});
export type SurveyChartPayload = z.infer<typeof SurveyChartPayloadSchema>;

/** A Signature Profile (0100 S5): how a material reads on a type of world. */
export const SignatureProfilePayloadSchema = z.strictObject({
  material: z.string().min(1),
  /** A body type (`ice-world`, …). */
  worldType: z.string().min(1),
  /** Core Sample hits on that pair so far, up to the cap. */
  hits: z.number().int().min(1),
});
export type SignatureProfilePayload = z.infer<typeof SignatureProfilePayloadSchema>;

/** A Process (0060 40a): refinery settings for a behavior, named with the variant of its peak. */
export const ProcessPayloadSchema = z.strictObject({
  behavior: NutrilliumIdSchema,
  /** The kind of peak the settings sit on for the behavior, or null on none (a rough Process). */
  variant: ProcessVariantSchema.nullable(),
  settings: SettingsSchema,
});
export type ProcessPayload = z.infer<typeof ProcessPayloadSchema>;

/** A Pathogen Profile (0078 98d): a saved identification of one of the galaxy's pathogens. */
export const PathogenProfilePayloadSchema = z.strictObject({
  pathogenId: z.string().min(1),
  type: InfectionTypeSchema,
});
export type PathogenProfilePayload = z.infer<typeof PathogenProfilePayloadSchema>;

/** A Treatment Protocol (0078 98d): the targeted treatment for an identified pathogen. */
export const TreatmentProtocolPayloadSchema = z.strictObject({
  pathogenId: z.string().min(1),
  type: InfectionTypeSchema,
});
export type TreatmentProtocolPayload = z.infer<typeof TreatmentProtocolPayloadSchema>;

export const ARTIFACT_PAYLOADS: Partial<Record<ArtifactKind, z.ZodType>> = {
  'survey-chart': SurveyChartPayloadSchema,
  'signature-profile': SignatureProfilePayloadSchema,
  process: ProcessPayloadSchema,
  'pathogen-profile': PathogenProfilePayloadSchema,
  'treatment-protocol': TreatmentProtocolPayloadSchema,
};
