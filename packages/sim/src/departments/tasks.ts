// The task framework (AR-0102; 0055 46a, 46g, 0067). Every hands-on action is a department task:
// started by a command, run as a timer, and returning readouts that shape the next move.
//
// A task kind declares its lead department, an optional supporting department (a joint task holds
// a slot in both), its parameters, its base duration in game time, the inputs it takes, its own
// checks, and a completion handler. Real kinds arrive with their epics; the game rules register
// them in one task system with the input kinds they use (materials, NT, …).
//
// `start-task` checks that every department involved is unlocked and has a free slot, that the
// parameters and the kind's checks pass and that the inputs are there, then takes the inputs and
// schedules a `department-task` timer for the computed duration. When the timer ends, the handler
// runs at the end time, the slots free up, and a `task-completed` event carries its readouts.
// Each task's randomness comes from its own stream (the galaxy seed and the task's ID).

import { z } from 'zod';
import { defineCommand, reject, type EventInput, type Rejection } from '../commands/index.js';
import { nextId, type GalaxyState } from '../galaxy/index.js';
import { GENERATORS } from '../generators/index.js';
import type { Rng } from '../rng/index.js';
import type { GameDuration } from '../time/index.js';
import { toRealMs } from '../time/index.js';
import {
  cancelTimer,
  defineTimerKinds,
  scheduleTimer,
  timerKind,
  type TimerKinds,
} from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import { taskDuration } from './duration.js';
import { departmentsOf } from './access.js';
import {
  DEPARTMENT_IDS,
  DEPARTMENT_NAMES,
  DepartmentIdSchema,
  type Department,
  type DepartmentId,
} from './schema.js';
import type { CommanderTasks, QueuedTask, RunningTask, TaskInput } from './tasks-schema.js';

/** The timer kind that ends a running task. */
export const TASK_TIMER = 'department-task';

/** What a task's completion handler returns. */
export interface TaskOutcome {
  readonly state: GalaxyState;
  /** What the task found or made: shown to the Commander so it can shape their next move (0067). */
  readonly readouts: Readonly<Record<string, unknown>>;
  /** Any further events (a discovery, a story beat, …). */
  readonly events?: readonly EventInput[];
}

/** What a completion handler is given besides the state and the task. */
export interface TaskContext {
  /** The task's end time (epoch ms). */
  readonly now: number;
  /** The task's own random stream. */
  readonly rng: Rng;
}

/** One kind of department task. */
export interface TaskKind<Params extends z.ZodType = z.ZodType> {
  /** Lowercase words joined by hyphens. */
  readonly id: string;
  /** Shown to the Commander. */
  readonly name: string;
  readonly lead: DepartmentId;
  /** The supporting department of a joint task. */
  readonly support?: DepartmentId;
  readonly params: Params;
  /** The base time, before the duration factors (AR-0104); some depend on the state (a body's size). */
  readonly baseDuration: (
    params: z.output<Params>,
    state: GalaxyState,
    commanderId: string,
  ) => GameDuration;
  /** What the task takes when it starts. */
  readonly inputs?: (
    state: GalaxyState,
    commanderId: string,
    params: z.output<Params>,
  ) => readonly TaskInput[];
  /** The kind's own checks: a reason it can't start now, or undefined. */
  readonly check?: (
    state: GalaxyState,
    commanderId: string,
    params: z.output<Params>,
  ) => string | undefined;
  readonly complete: (
    state: GalaxyState,
    commanderId: string,
    task: RunningTask & { readonly params: z.output<Params> },
    context: TaskContext,
  ) => TaskOutcome;
}

/** Declares a task kind with typed parameters. */
export function taskKind<Params extends z.ZodType>(kind: TaskKind<Params>): TaskKind {
  return kind as unknown as TaskKind;
}

/** How a task's inputs are counted, taken and given back (materials, NT, …). */
export interface TaskInputKind {
  readonly available: (state: GalaxyState, commanderId: string, id: string) => number;
  readonly take: (
    state: GalaxyState,
    commanderId: string,
    id: string,
    amount: number,
    now: number,
  ) => GalaxyState;
  readonly give: (
    state: GalaxyState,
    commanderId: string,
    id: string,
    amount: number,
    now: number,
  ) => GalaxyState;
  /** How players read an input ID (e.g. "NT-4 (Echo)"); the ID itself when absent. */
  readonly label?: (id: string) => string;
}

/** The task kinds and input kinds the game plays with. */
export interface TaskSystem {
  readonly kinds: Readonly<Record<string, TaskKind>>;
  readonly inputs: Readonly<Record<string, TaskInputKind>>;
}

const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** Builds a task system. Throws on a bad or repeated ID, or a joint task led and supported by one department. */
export function defineTaskSystem(system: {
  readonly kinds: readonly TaskKind[];
  readonly inputs?: Readonly<Record<string, TaskInputKind>>;
}): TaskSystem {
  const kinds: Record<string, TaskKind> = {};
  for (const kind of system.kinds) {
    if (!KEBAB.test(kind.id)) throw new Error(`Bad task kind ID "${kind.id}".`);
    if (Object.hasOwn(kinds, kind.id))
      throw new Error(`Task kind "${kind.id}" is registered twice.`);
    if (kind.support === kind.lead) {
      throw new Error(`Task kind "${kind.id}" can't be supported by its own lead department.`);
    }
    kinds[kind.id] = kind;
  }
  const inputs = { ...(system.inputs ?? {}) };
  for (const id of Object.keys(inputs)) {
    if (!KEBAB.test(id)) throw new Error(`Bad task input kind "${id}".`);
  }
  return Object.freeze({ kinds: Object.freeze(kinds), inputs: Object.freeze(inputs) });
}

/** No task kinds: the system before any are registered. */
export const NO_TASKS = defineTaskSystem({ kinds: [] });

const EMPTY_TASKS: CommanderTasks = Object.freeze({ running: [], queued: [] }) as CommanderTasks;

/** A Commander's tasks (none if they have no entry). */
export function tasksOf(state: GalaxyState, commanderId: string): CommanderTasks {
  return Object.hasOwn(state.tasks, commanderId)
    ? (state.tasks[commanderId] as CommanderTasks)
    : EMPTY_TASKS;
}

/** The state with a Commander's tasks replaced. */
export function withTasks(
  state: GalaxyState,
  commanderId: string,
  tasks: CommanderTasks,
): GalaxyState {
  return { ...state, tasks: { ...state.tasks, [commanderId]: tasks } };
}

/**
 * How many tasks a department can run at once, from its level (Q118). With no crew, its head (or a
 * stand-in) still runs one slot, at minimum speed (0062 92a).
 */
export function taskSlots(department: Department): number {
  if (department.crew === 0) return 1;
  return tuning.departments.taskSlotsByLevel.value[department.level - 1] as number;
}

/** How many of a department's slots running tasks hold (as lead or support). */
export function slotsInUse(tasks: CommanderTasks, departmentId: DepartmentId): number {
  return tasks.running.filter((t) => t.lead === departmentId || t.support === departmentId).length;
}

/** The departments a task of this kind involves: its lead, then its support. */
export function departmentsInvolved(kind: Pick<TaskKind, 'lead' | 'support'>): DepartmentId[] {
  return kind.support === undefined ? [kind.lead] : [kind.lead, kind.support];
}

/** An order to start: a new one from a command, or one leaving the queue. */
export interface TaskOrder {
  readonly kind: string;
  readonly params: unknown;
  /** Reuse a queued task's ID; a new one is assigned otherwise. */
  readonly id?: string;
}

type Started =
  | { readonly ok: true; readonly state: GalaxyState; readonly task: RunningTask }
  | { readonly ok: false; readonly rejection: Rejection; readonly blocked: 'slot' | 'other' };

const refused = (
  code: Rejection['code'],
  message: string,
  blocked: 'slot' | 'other' = 'other',
): Started => ({ ok: false, rejection: { code, message }, blocked });

/**
 * Checks an order without starting it: the kind, its departments, the parameters and the kind's
 * own checks. Returns the kind and parsed parameters, or why it can't run.
 */
export function checkTaskOrder(
  state: GalaxyState,
  system: TaskSystem,
  commanderId: string,
  order: Pick<TaskOrder, 'kind' | 'params'>,
):
  | { readonly ok: true; readonly kind: TaskKind; readonly params: unknown }
  | { readonly ok: false; readonly rejection: Rejection } {
  const kind = Object.hasOwn(system.kinds, order.kind) ? system.kinds[order.kind] : undefined;
  if (kind === undefined) {
    return {
      ok: false,
      rejection: { code: 'NOT_FOUND', message: `No task kind "${order.kind}".` },
    };
  }
  const departments = departmentsOf(state, commanderId);
  if (departments === undefined) {
    return { ok: false, rejection: { code: 'NOT_FOUND', message: 'You have no departments.' } };
  }
  for (const id of departmentsInvolved(kind)) {
    if (!departments[id].unlocked) {
      return {
        ok: false,
        rejection: { code: 'NOT_ALLOWED', message: `${DEPARTMENT_NAMES[id]} isn't open yet.` },
      };
    }
  }
  const params = kind.params.safeParse(order.params ?? {});
  if (!params.success) {
    return {
      ok: false,
      rejection: { code: 'VALIDATION', message: `Invalid parameters for ${kind.name}.` },
    };
  }
  const problem = kind.check?.(state, commanderId, params.data);
  if (problem !== undefined) {
    return { ok: false, rejection: { code: 'NOT_ALLOWED', message: problem } };
  }
  return { ok: true, kind, params: params.data };
}

/**
 * Starts a task now if every department involved has a free slot and its inputs are there: takes
 * the inputs, schedules its timer and records it as running. Unchanged state on refusal; `blocked`
 * says whether only a slot was missing.
 */
export function startTask(
  state: GalaxyState,
  system: TaskSystem,
  commanderId: string,
  order: TaskOrder,
  now: number,
): Started {
  const checked = checkTaskOrder(state, system, commanderId, order);
  if (!checked.ok) return { ok: false, rejection: checked.rejection, blocked: 'other' };
  const { kind, params } = checked;
  const departments = departmentsOf(state, commanderId) as NonNullable<
    ReturnType<typeof departmentsOf>
  >;
  const tasks = tasksOf(state, commanderId);
  for (const id of departmentsInvolved(kind)) {
    if (slotsInUse(tasks, id) >= taskSlots(departments[id])) {
      return refused('CONFLICT', `${DEPARTMENT_NAMES[id]} has no free task slot.`, 'slot');
    }
  }

  const inputs = [...(kind.inputs?.(state, commanderId, params) ?? [])];
  let next = state;
  for (const input of inputs) {
    const inputKind = Object.hasOwn(system.inputs, input.kind)
      ? system.inputs[input.kind]
      : undefined;
    if (inputKind === undefined) throw new Error(`No task input kind "${input.kind}".`);
    if (inputKind.available(next, commanderId, input.id) < input.amount) {
      return refused(
        'NOT_ALLOWED',
        `Not enough ${inputKind.label?.(input.id) ?? input.id} for ${kind.name}.`,
      );
    }
    next = inputKind.take(next, commanderId, input.id, input.amount, now);
  }

  let id = order.id;
  if (id === undefined) {
    const made = nextId(next, 'task');
    next = made.state;
    id = made.id;
  }
  const breakdown = taskDuration(
    next,
    commanderId,
    kind.lead,
    kind.baseDuration(params, next, commanderId),
    now,
  );
  const scheduled = scheduleTimer(
    next,
    { kind: TASK_TIMER, duration: breakdown.duration, payload: { taskId: id }, owner: commanderId },
    now,
    SCHEDULING_KINDS,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  const task: RunningTask = {
    id,
    kind: kind.id,
    lead: kind.lead,
    support: kind.support ?? null,
    params,
    inputs,
    timerId: scheduled.timer.id,
    startedAt: now,
    endsAt: now + toRealMs(breakdown.duration),
    breakdown,
  };
  const current = tasksOf(scheduled.state, commanderId);
  return {
    ok: true,
    state: withTasks(scheduled.state, commanderId, {
      ...current,
      running: [...current.running, task],
    }),
    task,
  };
}

/** A task kind's name for events (its ID if the system no longer has it). */
export function taskKindName(system: TaskSystem, kind: string): string {
  return Object.hasOwn(system.kinds, kind) ? (system.kinds[kind]?.name ?? kind) : kind;
}

/** The `task-started` event for a task. */
export function taskStartedEvent(task: RunningTask, name: string): EventInput {
  return {
    kind: 'task-started',
    data: {
      taskId: task.id,
      kind: task.kind,
      name,
      lead: task.lead,
      support: task.support,
      endsAt: task.endsAt,
    },
  };
}

function taskRng(state: GalaxyState, taskId: string): Rng {
  const found = GENERATORS.generatorFor(state.generatorVersion);
  if (!found.ok) throw new Error(found.error.message);
  return found.generator.rng(found.generator.seeds.stream(state.seed, 'task', taskId));
}

/** How many tasks can wait in one department's queue (Q118). */
export function queueLength(): number {
  return tuning.departments.queueLength.value;
}

/** A department's queue: the queued tasks it leads, in order. */
export function queueOf(tasks: CommanderTasks, departmentId: DepartmentId): QueuedTask[] {
  return tasks.queued.filter((t) => t.lead === departmentId);
}

/** The `task-skipped` event: a queued task couldn't start when its turn came. */
function taskSkippedEvent(task: QueuedTask, reason: string, name: string): EventInput {
  return {
    kind: 'task-skipped',
    data: {
      taskId: task.id,
      kind: task.kind,
      name,
      lead: task.lead,
      support: task.support,
      reason,
    },
  };
}

/**
 * Starts queued tasks wherever slots are free, department by department, each queue in order. A
 * queue waits while its first task lacks a slot; a first task that can't start for another reason
 * (missing inputs, a failed check) is skipped with a readout, and the next one is tried. Runs after
 * every task ends or is cancelled, so queues chain correctly while the Commander is away.
 */
export function startQueuedTasks(
  state: GalaxyState,
  system: TaskSystem,
  commanderId: string,
  now: number,
): { readonly state: GalaxyState; readonly events: readonly EventInput[] } {
  let next = state;
  const events: EventInput[] = [];
  for (const departmentId of DEPARTMENT_IDS) {
    for (;;) {
      const [first] = queueOf(tasksOf(next, commanderId), departmentId);
      if (first === undefined) break;
      const withoutFirst = (from: GalaxyState): GalaxyState => {
        const tasks = tasksOf(from, commanderId);
        return withTasks(from, commanderId, {
          ...tasks,
          queued: tasks.queued.filter((t) => t.id !== first.id),
        });
      };
      const started = startTask(
        withoutFirst(next),
        system,
        commanderId,
        { id: first.id, kind: first.kind, params: first.params },
        now,
      );
      if (started.ok) {
        next = started.state;
        events.push(taskStartedEvent(started.task, taskKindName(system, started.task.kind)));
        continue;
      }
      if (started.blocked === 'slot') break;
      next = withoutFirst(next);
      events.push(
        taskSkippedEvent(first, started.rejection.message, taskKindName(system, first.kind)),
      );
    }
  }
  return { state: next, events };
}

/**
 * The `department-task` timer kind for a task system: runs the task's completion handler at its
 * end time, frees its slots, then starts queued tasks. Register it in the game rules.
 */
export function taskTimerKinds(system: TaskSystem): TimerKinds {
  return defineTimerKinds({
    [TASK_TIMER]: timerKind(z.strictObject({ taskId: z.string() }), (state, timer, { now }) => {
      const commanderId = timer.owner;
      if (commanderId === null) return { state, events: [] };
      const tasks = tasksOf(state, commanderId);
      const task = tasks.running.find((t) => t.id === timer.payload.taskId);
      if (task === undefined) return { state, events: [] };
      const freed = withTasks(state, commanderId, {
        ...tasks,
        running: tasks.running.filter((t) => t.id !== task.id),
      });
      const kind = Object.hasOwn(system.kinds, task.kind) ? system.kinds[task.kind] : undefined;
      const outcome: TaskOutcome =
        kind === undefined
          ? { state: freed, readouts: {} }
          : kind.complete(freed, commanderId, task, { now, rng: taskRng(state, task.id) });
      const then = startQueuedTasks(outcome.state, system, commanderId, now);
      return {
        state: then.state,
        events: [
          {
            kind: 'task-completed',
            data: {
              taskId: task.id,
              kind: task.kind,
              name: taskKindName(system, task.kind),
              lead: task.lead,
              support: task.support,
              readouts: outcome.readouts,
            },
          },
          ...(outcome.events ?? []),
          ...then.events,
        ],
      };
    }),
  });
}

// Scheduling checks only the kind and payload, so it doesn't need the real system.
const SCHEDULING_KINDS = taskTimerKinds(NO_TASKS);

/**
 * Starts a task, or queues it in its lead department: when a slot it needs is taken, or when tasks
 * are already waiting there (the queue keeps its order). Queuing checks the order now and takes
 * nothing; the inputs are checked and taken when it starts.
 */
export function startOrQueueTask(
  state: GalaxyState,
  system: TaskSystem,
  commanderId: string,
  order: Pick<TaskOrder, 'kind' | 'params'>,
  now: number,
):
  | { readonly ok: true; readonly state: GalaxyState; readonly events: readonly EventInput[] }
  | { readonly ok: false; readonly rejection: Rejection } {
  const checked = checkTaskOrder(state, system, commanderId, order);
  if (!checked.ok) return checked;
  const { kind, params } = checked;
  const waiting = queueOf(tasksOf(state, commanderId), kind.lead);
  if (waiting.length === 0) {
    const started = startTask(state, system, commanderId, order, now);
    if (started.ok)
      return {
        ok: true,
        state: started.state,
        events: [taskStartedEvent(started.task, kind.name)],
      };
    if (started.blocked !== 'slot') return { ok: false, rejection: started.rejection };
  }
  if (waiting.length >= queueLength()) {
    return {
      ok: false,
      rejection: { code: 'CONFLICT', message: `${DEPARTMENT_NAMES[kind.lead]}'s queue is full.` },
    };
  }
  const made = nextId(state, 'task');
  const queued: QueuedTask = {
    id: made.id,
    kind: kind.id,
    lead: kind.lead,
    support: kind.support ?? null,
    params,
    queuedAt: now,
  };
  const tasks = tasksOf(made.state, commanderId);
  return {
    ok: true,
    state: withTasks(made.state, commanderId, { ...tasks, queued: [...tasks.queued, queued] }),
    events: [
      {
        kind: 'task-queued',
        data: {
          taskId: queued.id,
          kind: queued.kind,
          name: kind.name,
          lead: queued.lead,
          support: queued.support,
          position: waiting.length + 1,
        },
      },
    ],
  };
}

/**
 * Cancels a running task (0097 D2): its time is lost, its inputs come back in full, its slots free
 * up and queued tasks start.
 */
export function cancelTask(
  state: GalaxyState,
  system: TaskSystem,
  commanderId: string,
  taskId: string,
  now: number,
):
  | { readonly ok: true; readonly state: GalaxyState; readonly events: readonly EventInput[] }
  | { readonly ok: false; readonly rejection: Rejection } {
  const tasks = tasksOf(state, commanderId);
  const task = tasks.running.find((t) => t.id === taskId);
  if (task === undefined) {
    return { ok: false, rejection: { code: 'NOT_FOUND', message: `No running task ${taskId}.` } };
  }
  let next = cancelTimer(state, task.timerId).state;
  next = withTasks(next, commanderId, {
    ...tasksOf(next, commanderId),
    running: tasks.running.filter((t) => t.id !== taskId),
  });
  for (const input of task.inputs) {
    const inputKind = Object.hasOwn(system.inputs, input.kind)
      ? system.inputs[input.kind]
      : undefined;
    if (inputKind === undefined) throw new Error(`No task input kind "${input.kind}".`);
    next = inputKind.give(next, commanderId, input.id, input.amount, now);
  }
  const then = startQueuedTasks(next, system, commanderId, now);
  return {
    ok: true,
    state: then.state,
    events: [
      {
        kind: 'task-cancelled',
        data: {
          taskId: task.id,
          kind: task.kind,
          name: taskKindName(system, task.kind),
          lead: task.lead,
          support: task.support,
          refunded: task.inputs,
        },
      },
      ...then.events,
    ],
  };
}

const TaskRefSchema = z.string().regex(/^task-\d+$/);

/**
 * The task commands for a task system: `start-task` (starts or queues), `cancel-task` (a running
 * task, refunded in full), `remove-queued-task` and `reorder-queue` (free).
 */
export function taskCommands(system: TaskSystem) {
  const startTaskCommand = defineCommand(
    'start-task',
    {
      kind: z.string().regex(KEBAB),
      params: z.unknown().optional(),
    },
    (state, command, { commanderId, now }) => {
      const result = startOrQueueTask(
        state,
        system,
        commanderId,
        { kind: command.kind, params: command.params },
        now,
      );
      return result.ok ? result : { rejected: result.rejection };
    },
  );

  const cancelTaskCommand = defineCommand(
    'cancel-task',
    { taskId: TaskRefSchema },
    (state, { taskId }, { commanderId, now }) => {
      const result = cancelTask(state, system, commanderId, taskId, now);
      return result.ok ? result : { rejected: result.rejection };
    },
  );

  const removeQueuedTaskCommand = defineCommand(
    'remove-queued-task',
    { taskId: TaskRefSchema },
    (state, { taskId }, { commanderId }) => {
      const tasks = tasksOf(state, commanderId);
      const task = tasks.queued.find((t) => t.id === taskId);
      if (task === undefined) return reject('NOT_FOUND', `No queued task ${taskId}.`);
      return {
        state: withTasks(state, commanderId, {
          ...tasks,
          queued: tasks.queued.filter((t) => t.id !== taskId),
        }),
        events: [
          {
            kind: 'task-removed',
            data: {
              taskId,
              kind: task.kind,
              name: taskKindName(system, task.kind),
              lead: task.lead,
            },
          },
        ],
      };
    },
  );

  const reorderQueueCommand = defineCommand(
    'reorder-queue',
    {
      department: DepartmentIdSchema,
      /** The department's queued task IDs, every one of them, in the new order. */
      taskIds: z.array(TaskRefSchema).max(20),
    },
    (state, { department, taskIds }, { commanderId }) => {
      const tasks = tasksOf(state, commanderId);
      const queue = queueOf(tasks, department);
      const same =
        taskIds.length === queue.length &&
        new Set(taskIds).size === taskIds.length &&
        taskIds.every((id) => queue.some((t) => t.id === id));
      if (!same) {
        return reject(
          'CONFLICT',
          `List every task in ${DEPARTMENT_NAMES[department]}'s queue, each once.`,
        );
      }
      const reordered = taskIds.map((id) => queue.find((t) => t.id === id) as QueuedTask);
      const others = tasks.queued.filter((t) => t.lead !== department);
      return {
        state: withTasks(state, commanderId, { ...tasks, queued: [...others, ...reordered] }),
        events: [{ kind: 'queue-reordered', data: { department, taskIds } }],
      };
    },
  );

  return [
    startTaskCommand,
    cancelTaskCommand,
    removeQueuedTaskCommand,
    reorderQueueCommand,
  ] as const;
}
