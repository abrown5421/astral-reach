// The refinery view part (AR-0158): the settings and their steps, the Nutrillium ore in the hold
// by grade, and the Commander's recent test batches with their spectra (the board the next try
// is planned from). It shows nothing of the hidden landscape itself.

import { z } from 'zod';
import { departmentsOf } from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { cargoAmount, gradedOre } from '../materials/index.js';
import { NUTRILLIUM_IDS, NutrilliumIdSchema } from '../nutrillium/index.js';
import { ORE_GRADES } from '../space/index.js';
import { toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { viewPart } from '../views/index.js';
import {
  ProcessVariantSchema,
  REFINERY_SETTINGS,
  SETTING_NAMES,
  SettingsSchema,
  STEPS,
} from './landscape.js';
import { batchLimit, processesOf, runOutput } from './processes.js';
import { hintsFor, readoutLevel, refineryOf } from './test-batch.js';
import { landscapeOf } from './galaxy-landscape.js';

export const RefineryPartSchema = z.strictObject({
  settings: z.array(z.strictObject({ id: z.enum(REFINERY_SETTINGS), name: z.string() })),
  steps: z.number().int().positive(),
  /** Real ms a test batch takes before department factors. */
  testBatchTime: z.number().nonnegative(),
  /** kg of ore one production run takes at most at the department's level. */
  batchLimit: z.number().positive(),
  /** Processes the Commander can run: the A.R.I. Standard Protocols, then theirs. */
  processes: z.array(
    z.strictObject({
      id: z.string(),
      name: z.string(),
      behavior: NutrilliumIdSchema,
      variant: ProcessVariantSchema.nullable(),
      settings: SettingsSchema.nullable(),
      standard: z.boolean(),
      /** kg of standard ore per kg of its behavior. */
      orePerKg: z.number().positive(),
    }),
  ),
  /** kg of Nutrillium ore in the hold, by grade. */
  ore: z.array(z.strictObject({ grade: z.enum(ORE_GRADES), kg: z.number().min(0) })),
  /** Recent test batches, newest first. */
  tests: z.array(
    z.strictObject({
      settings: SettingsSchema,
      target: NutrilliumIdSchema,
      grade: z.enum(ORE_GRADES),
      ore: z.number().positive(),
      spectrum: z.array(z.strictObject({ behavior: NutrilliumIdSchema, share: z.number() })),
      /** The readout's hints toward the target, as sharp as the department levels now allow. */
      hints: z.array(z.string()),
      incident: z.boolean(),
      at: z.number().int(),
    }),
  ),
});
export type RefineryPart = z.infer<typeof RefineryPartSchema>;

export function refineryPart(state: GalaxyState, commanderId: string): RefineryPart {
  const level = readoutLevel(state, commanderId);
  return {
    settings: REFINERY_SETTINGS.map((id) => ({ id, name: SETTING_NAMES[id] })),
    steps: STEPS,
    testBatchTime: toRealMs(tuning.refining.testBatch.value.time),
    batchLimit: batchLimit(departmentsOf(state, commanderId)?.['mining-and-refining'].level ?? 1),
    processes: processesOf(state, commanderId).map((p) => {
      const made = runOutput(state, p, 100, 'standard').find((l) => l.behavior === p.behavior);
      return {
        id: p.id,
        name: p.name,
        behavior: p.behavior,
        variant: p.variant,
        settings: p.settings,
        standard: p.standard,
        orePerKg: Math.round((100 / Math.max(made?.kg ?? 0, 1e-6)) * 10) / 10,
      };
    }),
    ore: ORE_GRADES.map((grade) => ({
      grade,
      kg: cargoAmount(state, commanderId, gradedOre(grade)),
    })),
    tests: [...refineryOf(state, commanderId).tests].reverse().map((t) => ({
      settings: t.settings,
      target: t.target,
      grade: t.grade,
      ore: t.ore,
      spectrum: NUTRILLIUM_IDS.map((behavior, i) => ({ behavior, share: t.shares[i] ?? 0 })),
      hints: hintsFor(landscapeOf(state), t.settings, t.target, level),
      incident: t.incident,
      at: t.at,
    })),
  };
}

export const refineryViewPart = viewPart(RefineryPartSchema, (state, commanderId) =>
  refineryPart(state, commanderId),
);
