// The departments view part (AR-0101): the API ↔ web contract for the Commander's departments. Zod
// only, shared by the API and the web client (architecture rule 8).

import { z } from 'zod';
import {
  DepartmentIdSchema,
  HEAD_CANDIDATE_COUNT,
  HeadTraitIdSchema,
  MAX_DEPARTMENT_LEVEL,
} from '../departments/schema.js';
import { DurationBreakdownSchema, TaskInputSchema } from '../departments/tasks-schema.js';
import { GameDurationSchema, RealTimestampSchema } from '../time/index.js';

const HeadTraitAxisSchema = z.enum(['speed', 'quality', 'risk']);

/** A head's trait at a glance: one benefit, one drawback (0055 46c). */
export const HeadTraitViewSchema = z.strictObject({
  id: HeadTraitIdSchema,
  name: z.string(),
  benefit: z.strictObject({ axis: HeadTraitAxisSchema, text: z.string() }),
  drawback: z.strictObject({ axis: HeadTraitAxisSchema, text: z.string() }),
});
export type HeadTraitView = z.infer<typeof HeadTraitViewSchema>;

/** A crew candidate for a vacant head's post. Their bio is the `head-bio` text of their ID. */
export const HeadCandidateViewSchema = z.strictObject({
  id: z.string(),
  /** Whole game years. */
  age: z.number().int().min(0),
  trait: HeadTraitViewSchema,
});
export type HeadCandidateView = z.infer<typeof HeadCandidateViewSchema>;

/** A Department Head as the Commander sees them. Their bio is the `head-bio` text of their ID. */
export const DepartmentHeadViewSchema = z.strictObject({
  id: z.string(),
  /** Whole game years. */
  age: z.number().int().min(0),
  appointedAt: RealTimestampSchema,
  trait: HeadTraitViewSchema,
});
export type DepartmentHeadView = z.infer<typeof DepartmentHeadViewSchema>;

/** A running task as one of its departments shows it (a joint task shows in both). */
export const TaskViewSchema = z.strictObject({
  id: z.string(),
  kind: z.string(),
  /** The task kind's name. */
  name: z.string(),
  /** Whether this department leads the task or supports it. */
  role: z.enum(['lead', 'support']),
  /** The other department of a joint task, or null. */
  partner: DepartmentIdSchema.nullable(),
  startedAt: RealTimestampSchema,
  endsAt: RealTimestampSchema,
  /** Every factor of its duration (0055 46f). */
  breakdown: DurationBreakdownSchema,
});
export type TaskView = z.infer<typeof TaskViewSchema>;

/** A task waiting in a department's queue. */
export const QueuedTaskViewSchema = z.strictObject({
  id: z.string(),
  kind: z.string(),
  name: z.string(),
  /** The supporting department of a joint task, or null. */
  partner: DepartmentIdSchema.nullable(),
  queuedAt: RealTimestampSchema,
});
export type QueuedTaskView = z.infer<typeof QueuedTaskViewSchema>;

/** A task kind a department can start. */
export const TaskKindViewSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  /** The supporting department of a joint task, or null. */
  support: DepartmentIdSchema.nullable(),
});
export type TaskKindView = z.infer<typeof TaskKindViewSchema>;

/** What raising a department to its next level takes (AR-0107), and why it can't yet. */
export const LevelRaiseViewSchema = z.strictObject({
  level: z.number().int().min(2).max(MAX_DEPARTMENT_LEVEL),
  /** Engineering's base time for it, before the duration factors. */
  baseDuration: GameDurationSchema,
  /** The structure's materials, taken when the raise starts. */
  inputs: z.array(TaskInputSchema),
  /** Why it can't start now (a milestone, a raise under way, …), or null if it can. */
  blocked: z.string().nullable(),
});
export type LevelRaiseView = z.infer<typeof LevelRaiseViewSchema>;

/** One department as the Commander sees it. */
export const DepartmentViewSchema = z.strictObject({
  id: DepartmentIdSchema,
  /** The glossary name, e.g. "Mining and Refining". */
  name: z.string(),
  unlocked: z.boolean(),
  level: z.number().int().min(1).max(MAX_DEPARTMENT_LEVEL),
  /** The highest level its milestones allow now (E11). */
  levelCap: z.number().int().min(1).max(MAX_DEPARTMENT_LEVEL),
  /** Raising it to the next level, or null at the highest level. */
  nextLevel: LevelRaiseViewSchema.nullable(),
  /** Its quality multiplier: its level's, times its head's trait. */
  quality: z.number().positive(),
  crew: z.number().int().min(0),
  /** Its head, or null while a Deputy (no benefit, no drawback) runs it. */
  head: DepartmentHeadViewSchema.nullable(),
  /** While a Deputy runs it, the candidates to choose from (`choose-head`); otherwise empty. */
  candidates: z.array(HeadCandidateViewSchema).max(HEAD_CANDIDATE_COUNT),
  /** How many tasks it can run at once. */
  slots: z.number().int().min(1),
  /** Its running tasks, as lead or support. */
  running: z.array(TaskViewSchema),
  /** Tasks waiting to start, in order (it leads them). */
  queue: z.array(QueuedTaskViewSchema),
  /** How many tasks its queue holds. */
  queueLength: z.number().int().min(1),
  /** The task kinds it leads. */
  taskKinds: z.array(TaskKindViewSchema),
});
export type DepartmentView = z.infer<typeof DepartmentViewSchema>;

/** Crew moving between departments (AR-0105): they count for neither until they arrive. */
export const CrewTransferViewSchema = z.strictObject({
  from: DepartmentIdSchema,
  to: DepartmentIdSchema,
  count: z.number().int().min(1),
  arrivesAt: RealTimestampSchema,
});
export type CrewTransferView = z.infer<typeof CrewTransferViewSchema>;

/** Every department of the Commander's vessel, in display order, locked ones included. */
export const DepartmentsPartSchema = z.strictObject({
  departments: z.array(DepartmentViewSchema),
  /** Crew assigned to departments, in total (not counting crew in transfer). */
  crewTotal: z.number().int().min(0),
  /** Transfers in progress, soonest first. */
  transfers: z.array(CrewTransferViewSchema),
  /** Crew in transfer, in total. */
  crewInTransfer: z.number().int().min(0),
});
export type DepartmentsPart = z.infer<typeof DepartmentsPartSchema>;
