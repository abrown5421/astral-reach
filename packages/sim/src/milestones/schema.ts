// Milestone definitions (AR-0110; 0066, 0098 M1–M3). A milestone has a core requirement and, from
// milestone 6, three path requirements (Expansion, Development, Influence), of which any 2 must be
// met alongside the core. Each requirement is a list of declarative criteria over the civilization
// measures (AR-0111), all of which must hold, so the engine (AR-0112) can check them and the panel
// (AR-0116) can show progress for each one.

import { z } from 'zod';
import { InterfaceStageSchema, UnlockKeySchema } from '../contract/interface.js';

/** The number of milestones, from Expedition to Galactic Empire (0066). */
export const MILESTONE_COUNT = 21;

export const MilestoneNumberSchema = z.number().int().min(1).max(MILESTONE_COUNT);
export type MilestoneNumber = z.infer<typeof MilestoneNumberSchema>;

/** The favor tiers, lowest first (glossary: Favor Tier; 0029). */
export const FAVOR_TIERS = [
  'hated',
  'hostile',
  'unfriendly',
  'neutral',
  'friendly',
  'allied',
  'loved',
] as const;
export const FavorTierSchema = z.enum(FAVOR_TIERS);
export type FavorTier = z.infer<typeof FavorTierSchema>;

/** Measures that are yes-or-no facts about the civilization (AR-0111). */
export const FLAG_MEASURES = [
  'started',
  'arrivalSystemMapped',
  'homeWorldFounded',
  'firstWaveAwake',
  'firstHarvest',
] as const;

/** Measures that count something, with no further parameter (AR-0111). */
export const COUNT_MEASURES = [
  'population',
  'holdings',
  'systemsWithHoldings',
  'sectorsWithHoldings',
  'systemsInBestSector',
  'farthestHoldingLy',
  'structuresWeighted',
  'influencePartners',
] as const;

const FlagCriterionSchema = z.strictObject({ measure: z.enum(FLAG_MEASURES) });

const CountCriterionSchema = z.strictObject({
  measure: z.enum(COUNT_MEASURES),
  atLeast: z.number().positive(),
});

/** Structures on the home world, counting only those at `minMark` or better. */
const HomeWorldStructuresCriterionSchema = z.strictObject({
  measure: z.literal('homeWorldStructures'),
  atLeast: z.number().int().positive(),
  minMark: z.number().int().min(1).max(3),
});

/** Departments at `level` or higher. */
const DepartmentsAtLevelCriterionSchema = z.strictObject({
  measure: z.literal('departmentsAtLevel'),
  atLeast: z.number().int().positive(),
  level: z.number().int().min(1).max(5),
});

/** Influence Partners that are Interstellar Powers, at `minTier` favor or better (null: any partner). */
const InterstellarPowerPartnersCriterionSchema = z.strictObject({
  measure: z.literal('interstellarPowerPartners'),
  atLeast: z.number().int().positive(),
  minTier: FavorTierSchema.nullable(),
});

/** One declarative condition over a civilization measure. */
export const CriterionSchema = z.union([
  FlagCriterionSchema,
  CountCriterionSchema,
  HomeWorldStructuresCriterionSchema,
  DepartmentsAtLevelCriterionSchema,
  InterstellarPowerPartnersCriterionSchema,
]);
export type Criterion = z.infer<typeof CriterionSchema>;
export type MeasureId = Criterion['measure'];

/** A requirement: every one of its criteria must hold. */
export const RequirementSchema = z.array(CriterionSchema).min(1);
export type Requirement = z.infer<typeof RequirementSchema>;

/** The three paths to a milestone (glossary: Path Requirements). */
export const PATH_IDS = ['expansion', 'development', 'influence'] as const;
export const PathIdSchema = z.enum(PATH_IDS);
export type PathId = z.infer<typeof PathIdSchema>;

/** How many of the three paths a milestone needs. */
export const PATHS_NEEDED = 2;

export const MilestonePathsSchema = z.strictObject({
  expansion: RequirementSchema,
  development: RequirementSchema,
  influence: RequirementSchema,
});
export type MilestonePaths = z.infer<typeof MilestonePathsSchema>;

/** One milestone of the ladder. */
export const MilestoneSchema = z.strictObject({
  number: MilestoneNumberSchema,
  /** The milestone's ID: its name in kebab case, e.g. `small-colony`. */
  id: z.string().regex(/^[a-z]+(-[a-z]+)*$/),
  /** The glossary name, e.g. "Small Colony". */
  name: z.string().min(1),
  /** The interface stage the milestone belongs to. */
  stage: InterfaceStageSchema,
  core: RequirementSchema,
  /** Any 2 of 3; null for milestones 1–5, the guided opening (0098 M1). */
  paths: MilestonePathsSchema.nullable(),
  /** What it unlocks (the registry is AR-0113). */
  unlocks: z.array(UnlockKeySchema),
});
export type Milestone = z.infer<typeof MilestoneSchema>;
