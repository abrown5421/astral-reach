// A Commander's injured crew, as stored (AR-0167; 0041 79c, 0042 80i): groups of crew from one
// department with one severity and cause, each with the timer that marks its next change.
//
// Leaf imports only, so the galaxy state schema can use it.

import { z } from 'zod';
import { DepartmentIdSchema } from '../departments/schema.js';

export const INJURY_SEVERITIES = ['minor', 'serious', 'critical'] as const;
export const InjurySeveritySchema = z.enum(INJURY_SEVERITIES);
export type InjurySeverity = z.infer<typeof InjurySeveritySchema>;

/** What hurt them (0041 79c): incidents, accidents, hazardous worlds, prey, toxic meat. */
export const INJURY_CAUSES = [
  'containment-incident',
  'refining-accident',
  'landing',
  'hunting',
  'poisoning',
] as const;
export const InjuryCauseSchema = z.enum(INJURY_CAUSES);
export type InjuryCause = z.infer<typeof InjuryCauseSchema>;

export const InjurySchema = z.strictObject({
  id: z.string().min(1),
  department: DepartmentIdSchema,
  count: z.number().int().min(1),
  severity: InjurySeveritySchema,
  cause: InjuryCauseSchema,
  /** Medical treated them: they heal at `changesAt`. */
  treated: z.boolean(),
  /** The `injury-course` timer for the next change. */
  timerId: z.string().nullable(),
  /** When it next changes: heals, worsens or kills (epoch ms). */
  changesAt: z.number().int(),
});
export type Injury = z.infer<typeof InjurySchema>;

export const CommanderInjuriesSchema = z.strictObject({
  /** The next injury's number. */
  nextId: z.number().int().min(1),
  list: z.array(InjurySchema),
});
export type CommanderInjuries = z.infer<typeof CommanderInjuriesSchema>;
