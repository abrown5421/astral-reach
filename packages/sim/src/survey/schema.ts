// Stored knowledge (AR-0132; 0100 S1, 0054 8a, 8e). Each Commander's survey data is private: the
// systems they have visited or charted, the bodies they have found, and the highest survey level
// done on each with the survey capability at the time. Only these facts are stored; estimates and
// revealed details are recomputed from the seed (CLAUDE.md architecture rule 6).
//
// Zod only, so galaxy/state.ts can use these schemas without an import cycle.

import { z } from 'zod';

/** Survey levels (0054 8b–8d): 0 found but not surveyed, 1 orbital scan, 2 detailed, 3 ground. */
export const SurveyLevelSchema = z.number().int().min(0).max(3);
export type SurveyLevel = z.infer<typeof SurveyLevelSchema>;

/** What a Commander knows about one body. */
export const BodyKnowledgeSchema = z.strictObject({
  /** The highest survey level done on it (0: found only). */
  level: SurveyLevelSchema,
  /** The survey capability tier when that level was last done (0054 8g); 1 while level is 0. */
  capability: z.number().int().min(1),
});
export type BodyKnowledge = z.infer<typeof BodyKnowledgeSchema>;

/** What a Commander knows about one system. */
export const SystemKnowledgeSchema = z.strictObject({
  /** The vessel has been here (its large planets became known on arrival, 0054 8a). */
  visited: z.boolean(),
  /** A received chart covers it (0100 S8): its large planets are known without a visit. */
  charted: z.boolean(),
  /** How many System Sweeps have finished here (AR-0133): each finds more small bodies. */
  sweeps: z.number().int().min(0),
  /** Bodies found beyond the large planets, and every body surveyed, by body ID. */
  bodies: z.record(z.string().min(1), BodyKnowledgeSchema),
});
export type SystemKnowledge = z.infer<typeof SystemKnowledgeSchema>;

/** A Commander's knowledge: systems by ID. Systems they know nothing about have no entry. */
export const CommanderKnowledgeSchema = z.strictObject({
  systems: z.record(z.string().min(1), SystemKnowledgeSchema),
});
export type CommanderKnowledge = z.infer<typeof CommanderKnowledgeSchema>;
