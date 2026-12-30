// Departments (AR-0101; 0023, 0024, 0045, 0055, 0097): the Commander acts through the expedition
// vessel's departments. Nine exist from the start; Farming and Logistics join at founding (E20,
// E22) and Genetics at a later milestone (E32). Every department is stored from the start, locked
// until its unlock, so later epics only flip the flag.
//
// Kept apart from the rest of departments/ so galaxy/state.ts can use these schemas without an
// import cycle: Zod and time only.

import { z } from 'zod';
import { RealTimestampSchema } from '../time/index.js';

/** Every department, in the order they're shown (glossary names, kebab case). */
export const DEPARTMENT_IDS = [
  'engineering',
  'science',
  'medical',
  'telemetry',
  'admin',
  'communications',
  'mining-and-refining',
  'tactical',
  'hunting',
  'farming',
  'logistics',
  'genetics',
] as const;

export const DepartmentIdSchema = z.enum(DEPARTMENT_IDS);
export type DepartmentId = z.infer<typeof DepartmentIdSchema>;

/** The nine departments unlocked from the start (0045). */
export const STARTING_DEPARTMENT_IDS = [
  'engineering',
  'science',
  'medical',
  'telemetry',
  'admin',
  'communications',
  'mining-and-refining',
  'tactical',
  'hunting',
] as const satisfies readonly DepartmentId[];

/** Each department's glossary name, for text and the interface. */
export const DEPARTMENT_NAMES: Readonly<Record<DepartmentId, string>> = {
  engineering: 'Engineering',
  science: 'Science',
  medical: 'Medical',
  telemetry: 'Telemetry',
  admin: 'Admin',
  communications: 'Communications',
  'mining-and-refining': 'Mining and Refining',
  tactical: 'Tactical',
  hunting: 'Hunting',
  farming: 'Farming',
  logistics: 'Logistics',
  genetics: 'Genetics',
};

/** The highest department level (0055 46e). */
export const MAX_DEPARTMENT_LEVEL = 5;

/**
 * A head's trait (AR-0106; 0055 46c): one clear benefit and one clear drawback, each on speed,
 * quality or risk. The trait data (departments/traits.ts) says what each does.
 */
export const HEAD_TRAIT_IDS = [
  'driven',
  'pragmatic',
  'meticulous',
  'daring',
  'cautious',
  'conventional',
] as const;
export const HeadTraitIdSchema = z.enum(HEAD_TRAIT_IDS);
export type HeadTraitId = z.infer<typeof HeadTraitIdSchema>;

const HeadIdSchema = z.string().regex(/^head-\d+$/);

/** A crew candidate for a vacant head's post (0055 46c): who they are, not yet in charge. */
export const HeadCandidateSchema = z.strictObject({
  id: HeadIdSchema,
  trait: HeadTraitIdSchema,
  /** When they were born (epoch ms): their age advances with game time (1 game year a real day). */
  bornAt: RealTimestampSchema,
  /** When the game first named them (a starting head, or a candidate): the moment their bio describes. */
  introducedAt: RealTimestampSchema,
});
export type HeadCandidate = z.infer<typeof HeadCandidateSchema>;

/** A Department Head: a character leading a department (0055 46c). */
export const DepartmentHeadSchema = HeadCandidateSchema.extend({
  /** When they took charge of the department. */
  appointedAt: RealTimestampSchema,
});
export type DepartmentHead = z.infer<typeof DepartmentHeadSchema>;

/** How many crew candidates a vacancy offers (0055 46c). */
export const HEAD_CANDIDATE_COUNT = 3;

/** One department of a Commander's vessel. */
export const DepartmentSchema = z.strictObject({
  /** False until the department's unlock (founding, a milestone); a locked department runs no tasks. */
  unlocked: z.boolean(),
  level: z.number().int().min(1).max(MAX_DEPARTMENT_LEVEL),
  /** Crew assigned to it (not counting crew in transfer). */
  crew: z.number().int().min(0),
  /** Its head, or null while a Deputy runs it (0097 D3). */
  head: DepartmentHeadSchema.nullable(),
  /** While a Deputy runs it, the crew candidates the Commander chooses from; otherwise empty. */
  candidates: z.array(HeadCandidateSchema).max(HEAD_CANDIDATE_COUNT),
});
export type Department = z.infer<typeof DepartmentSchema>;

/** A Commander's departments: every department, locked or not. */
export const CommanderDepartmentsSchema = z.record(DepartmentIdSchema, DepartmentSchema);
export type CommanderDepartments = z.infer<typeof CommanderDepartmentsSchema>;

// Galaxy schema versions 7 and 8 (AR-0101): heads had no trait and no department had candidates.

export const DepartmentHeadV1Schema = z.strictObject({
  id: HeadIdSchema,
  bornAt: RealTimestampSchema,
  appointedAt: RealTimestampSchema,
});
export const DepartmentV1Schema = z.strictObject({
  unlocked: z.boolean(),
  level: z.number().int().min(1).max(MAX_DEPARTMENT_LEVEL),
  crew: z.number().int().min(0),
  head: DepartmentHeadV1Schema.nullable(),
});
export const CommanderDepartmentsV1Schema = z.record(DepartmentIdSchema, DepartmentV1Schema);
export type CommanderDepartmentsV1 = z.infer<typeof CommanderDepartmentsV1Schema>;
