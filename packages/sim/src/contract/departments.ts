// The departments view part (AR-0101): the API ↔ web contract for the Commander's departments. Zod
// only, shared by the API and the web client (architecture rule 8).

import { z } from 'zod';
import { DepartmentIdSchema, MAX_DEPARTMENT_LEVEL } from '../departments/schema.js';
import { RealTimestampSchema } from '../time/index.js';

/** A Department Head as the Commander sees them. */
export const DepartmentHeadViewSchema = z.strictObject({
  id: z.string(),
  /** Whole game years. */
  age: z.number().int().min(0),
  appointedAt: RealTimestampSchema,
});
export type DepartmentHeadView = z.infer<typeof DepartmentHeadViewSchema>;

/** One department as the Commander sees it. */
export const DepartmentViewSchema = z.strictObject({
  id: DepartmentIdSchema,
  /** The glossary name, e.g. "Mining and Refining". */
  name: z.string(),
  unlocked: z.boolean(),
  level: z.number().int().min(1).max(MAX_DEPARTMENT_LEVEL),
  crew: z.number().int().min(0),
  /** Its head, or null while a Deputy runs it. */
  head: DepartmentHeadViewSchema.nullable(),
});
export type DepartmentView = z.infer<typeof DepartmentViewSchema>;

/** Every department of the Commander's vessel, in display order, locked ones included. */
export const DepartmentsPartSchema = z.strictObject({
  departments: z.array(DepartmentViewSchema),
  /** Crew assigned to departments, in total. */
  crewTotal: z.number().int().min(0),
});
export type DepartmentsPart = z.infer<typeof DepartmentsPartSchema>;
