// The refinery's stored shape (AR-0158): the settings, and each Commander's recent test batches
// so the board can show their spectra and Science can analyze them. Kept apart from the rules,
// with only leaf imports, so the galaxy state can import it.

import { z } from 'zod';
import { NutrilliumIdSchema } from '../nutrillium/behaviors.js';
import { RealTimestampSchema } from '../time/duration.js';

/** The refinery's three settings (0060 R1). */
export const REFINERY_SETTINGS = ['temperature', 'fieldStrength', 'gravityGradient'] as const;
export type RefinerySetting = (typeof REFINERY_SETTINGS)[number];

/** Steps 1 to 7 on each setting. */
export const STEPS = 7;
const StepSchema = z.number().int().min(1).max(STEPS);

export const SettingsSchema = z.strictObject({
  temperature: StepSchema,
  fieldStrength: StepSchema,
  gravityGradient: StepSchema,
});
export type Settings = z.infer<typeof SettingsSchema>;

/** The kinds of Process (0060 40a): each peak is one. */
export const PROCESS_VARIANTS = ['high-yield', 'fast', 'clean', 'dirty'] as const;
export const ProcessVariantSchema = z.enum(PROCESS_VARIANTS);
export type ProcessVariant = z.infer<typeof ProcessVariantSchema>;

/** Ore grades, as space/deposits.ts's ORE_GRADES (a test keeps them the same). */
export const RefineryGradeSchema = z.enum(['residual', 'poor', 'standard', 'rich']);

export const TestBatchRecordSchema = z.strictObject({
  settings: SettingsSchema,
  /** The behavior the Commander was looking for. */
  target: NutrilliumIdSchema,
  grade: RefineryGradeSchema,
  ore: z.number().positive(),
  /** Each behavior's share of the output, NT-1 to NT-9 (0 to 1). */
  shares: z.array(z.number().min(0).max(1)).length(9),
  /** True when an incident lost the batch. */
  incident: z.boolean(),
  at: RealTimestampSchema,
});
export type TestBatchRecord = z.infer<typeof TestBatchRecordSchema>;

export const CommanderRefinerySchema = z.strictObject({
  /** The most recent test batches, oldest first. */
  tests: z.array(TestBatchRecordSchema),
});
export type CommanderRefinery = z.infer<typeof CommanderRefinerySchema>;
