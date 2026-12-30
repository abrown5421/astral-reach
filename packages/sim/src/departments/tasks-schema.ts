// Stored tasks (AR-0102; 0055, 0067). A Task is an order given to a department, running on a timer;
// a joint task holds a slot in its lead and its supporting department. Running tasks keep what they
// took (so cancelling can refund it, 0097 D2) and their duration breakdown (fixed at start,
// AR-0104). Queued tasks take nothing until they start (AR-0103).
//
// Zod and time only, so galaxy/state.ts can use these schemas without an import cycle.

import { z } from 'zod';
import { GameDurationSchema, RealTimestampSchema } from '../time/index.js';
import { DepartmentIdSchema } from './schema.js';

const KebabSchema = z.string().regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);

export const TaskIdSchema = z.string().regex(/^task-\d+$/);

/** One input a task takes when it starts: an amount of something an input kind tracks. */
export const TaskInputSchema = z.strictObject({
  /** The input kind (materials, NT, …), registered with the task system. */
  kind: KebabSchema,
  /** What, within the kind (e.g. a material's ID). */
  id: z.string().min(1),
  amount: z.number().positive(),
});
export type TaskInput = z.infer<typeof TaskInputSchema>;

/**
 * How a task's duration was worked out (0055 46f): the base time and each bounded factor. The
 * duration is base × crew × head × level × morale, fixed when the task starts.
 */
export const DurationBreakdownSchema = z.strictObject({
  base: GameDurationSchema,
  crew: z.number().positive(),
  head: z.number().positive(),
  level: z.number().positive(),
  morale: z.number().positive(),
  duration: GameDurationSchema,
});
export type DurationBreakdown = z.infer<typeof DurationBreakdownSchema>;

const TaskOrderSchema = z.strictObject({
  id: TaskIdSchema,
  /** The task kind's ID. */
  kind: KebabSchema,
  lead: DepartmentIdSchema,
  /** The supporting department of a joint task, or null. */
  support: DepartmentIdSchema.nullable(),
  /** The kind's own parameters, checked by the kind. */
  params: z.unknown(),
});

/** A task waiting in its lead department's queue. */
export const QueuedTaskSchema = TaskOrderSchema.extend({
  queuedAt: RealTimestampSchema,
});
export type QueuedTask = z.infer<typeof QueuedTaskSchema>;

/** A task holding its slots, with its timer running. */
export const RunningTaskSchema = TaskOrderSchema.extend({
  /** What it took when it started; refunded in full if it's cancelled. */
  inputs: z.array(TaskInputSchema),
  timerId: z.string().regex(/^timer-\d+$/),
  startedAt: RealTimestampSchema,
  endsAt: RealTimestampSchema,
  breakdown: DurationBreakdownSchema,
});
export type RunningTask = z.infer<typeof RunningTaskSchema>;

/** A Commander's tasks: those running and those queued (in queue order, per lead department). */
export const CommanderTasksSchema = z.strictObject({
  running: z.array(RunningTaskSchema),
  queued: z.array(QueuedTaskSchema),
});
export type CommanderTasks = z.infer<typeof CommanderTasksSchema>;
