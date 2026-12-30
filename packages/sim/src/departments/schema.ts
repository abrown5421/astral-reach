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

/** A Department Head: a character leading a department (0055 46c). */
export const DepartmentHeadSchema = z.strictObject({
  id: z.string().regex(/^head-\d+$/),
  /** When the head was born (epoch ms): their age advances with game time (1 game year a real day). */
  bornAt: RealTimestampSchema,
  /** When they took charge of the department. */
  appointedAt: RealTimestampSchema,
});
export type DepartmentHead = z.infer<typeof DepartmentHeadSchema>;

/** One department of a Commander's vessel. */
export const DepartmentSchema = z.strictObject({
  /** False until the department's unlock (founding, a milestone); a locked department runs no tasks. */
  unlocked: z.boolean(),
  level: z.number().int().min(1).max(MAX_DEPARTMENT_LEVEL),
  /** Crew assigned to it (not counting crew in transfer). */
  crew: z.number().int().min(0),
  /** Its head, or null while a Deputy runs it (0097 D3). */
  head: DepartmentHeadSchema.nullable(),
});
export type Department = z.infer<typeof DepartmentSchema>;

/** A Commander's departments: every department, locked or not. */
export const CommanderDepartmentsSchema = z.record(DepartmentIdSchema, DepartmentSchema);
export type CommanderDepartments = z.infer<typeof CommanderDepartmentsSchema>;
