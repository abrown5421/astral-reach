// Department levels (AR-0107; 0055 46e, 0069 72f, 0066). A department grows from level 1 to 5.
// Raising a level is a task Engineering leads, as it builds the department's level structure (a
// lab, a sickbay, a refinery, …), and it needs two things, each a small hook later epics fill in:
//
// - a milestone: the Commander's milestones cap each department's level (E11). Until milestones
//   exist the game allows no raises; dev tools and tests use a placeholder cap of level 2.
// - the structure's materials, taken as the task's inputs when it starts (E15, E21 recipes). None
//   until recipes exist.
//
// A level adds task slots and speed (the level factor, duration.ts) and quality, all at once when
// the raise completes: a slot that opens starts the next queued task straight away.

import { z } from 'zod';
import { defineCommand, reject } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameDays, type GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { departmentsOf } from './access.js';
import {
  DEPARTMENT_NAMES,
  DepartmentIdSchema,
  MAX_DEPARTMENT_LEVEL,
  type Department,
  type DepartmentId,
} from './schema.js';
import type { TaskInput } from './tasks-schema.js';
import { headEffects } from './traits.js';
import {
  startOrQueueTask,
  taskKind,
  taskSlots,
  tasksOf,
  type TaskKind,
  type TaskSystem,
} from './tasks.js';

/** What raising a department's level needs, as hooks later epics fill in. */
export interface DepartmentLevelHooks {
  /** The highest level the Commander's milestones allow the department (E11; at least 1). */
  readonly milestoneCap: (
    state: GalaxyState,
    commanderId: string,
    department: DepartmentId,
  ) => number;
  /** What building the structure for `level` takes, as the raise task's inputs (E15, E21). */
  readonly structure: (
    state: GalaxyState,
    commanderId: string,
    department: DepartmentId,
    level: number,
  ) => readonly TaskInput[];
}

/** Before milestones (E11): no department can be raised. */
export const NO_LEVEL_MILESTONES: DepartmentLevelHooks = {
  milestoneCap: () => 1,
  structure: () => [],
};

/** The placeholder for dev tools and tests until E11: level 2 allowed, structures free. */
export const PLACEHOLDER_LEVEL_HOOKS: DepartmentLevelHooks = {
  milestoneCap: () => 2,
  structure: () => [],
};

/** The task kind that raises a department's level. */
export const RAISE_LEVEL_TASK = 'raise-department-level';

const RaiseParamsSchema = z.strictObject({
  department: DepartmentIdSchema,
  /** The level it rises to: one above the current level. */
  level: z.number().int().min(2).max(MAX_DEPARTMENT_LEVEL),
});
type RaiseParams = z.infer<typeof RaiseParamsSchema>;

/** The base time to raise a department to `level` (2–5), before the duration factors (Q118). */
export function raiseTime(level: number): GameDuration {
  return (tuning.departments.levelRaiseTime.value[level - 2] ?? gameDays(1)) as GameDuration;
}

/** A department's quality multiplier: its level's, times its head's trait (1 for a Deputy). */
export function departmentQuality(department: Department): number {
  const levelQuality = tuning.departments.levelQuality.value[department.level - 1] as number;
  return levelQuality * headEffects(department.head?.trait ?? null).quality;
}

/** A department's risk multiplier: its head's trait (1 for a Deputy). */
export function departmentRisk(department: Department): number {
  return headEffects(department.head?.trait ?? null).risk;
}

const raising = (state: GalaxyState, commanderId: string, department: DepartmentId): boolean =>
  tasksOf(state, commanderId).running.some(
    (t) => t.kind === RAISE_LEVEL_TASK && (t.params as RaiseParams).department === department,
  );

/** Why the department can't be raised to `level` now, or undefined if it can. */
export function levelBlocker(
  state: GalaxyState,
  commanderId: string,
  department: DepartmentId,
  level: number,
  hooks: DepartmentLevelHooks,
): string | undefined {
  const own = departmentsOf(state, commanderId);
  if (own === undefined) return 'You have no departments.';
  const current = own[department];
  const name = DEPARTMENT_NAMES[department];
  if (!current.unlocked) return `${name} isn't open yet.`;
  if (current.level >= MAX_DEPARTMENT_LEVEL) return `${name} is at the highest level.`;
  if (level !== current.level + 1) {
    return `${name} is at level ${current.level}: it can only rise to level ${current.level + 1}.`;
  }
  if (level > hooks.milestoneCap(state, commanderId, department)) {
    return `${name} needs a milestone to reach level ${level}.`;
  }
  if (raising(state, commanderId, department)) return `${name} is already being raised.`;
  return undefined;
}

/** The raise-department-level task kind, with the given requirement hooks. */
export function raiseLevelKind(hooks: DepartmentLevelHooks): TaskKind {
  return taskKind({
    id: RAISE_LEVEL_TASK,
    name: 'Raise department level',
    lead: 'engineering',
    params: RaiseParamsSchema,
    baseDuration: ({ level }) => raiseTime(level),
    inputs: (state, commanderId, { department, level }) =>
      hooks.structure(state, commanderId, department, level),
    check: (state, commanderId, { department, level }) =>
      levelBlocker(state, commanderId, department, level, hooks),
    complete: (state, commanderId, task) => {
      const { department, level } = task.params;
      const own = departmentsOf(state, commanderId);
      const current = own?.[department];
      // Only ever one level at a time; anything else leaves the department as it is.
      if (own === undefined || current === undefined || current.level !== level - 1) {
        return { state, readouts: { department: DEPARTMENT_NAMES[department], raised: false } };
      }
      const raised: Department = { ...current, level };
      return {
        state: {
          ...state,
          departments: { ...state.departments, [commanderId]: { ...own, [department]: raised } },
        },
        readouts: {
          department: DEPARTMENT_NAMES[department],
          raised: true,
          level,
          slots: taskSlots(raised),
        },
        events: [{ kind: 'department-level-raised', data: { department, level } }],
      };
    },
  });
}

/** `raise-department-level` {department}: starts (or queues) Engineering's raise to the next level. */
export function raiseLevelCommand(system: TaskSystem) {
  return defineCommand(
    'raise-department-level',
    { department: DepartmentIdSchema },
    (state, { department }, { commanderId, now }) => {
      const own = departmentsOf(state, commanderId);
      if (own === undefined) return reject('NOT_FOUND', 'You have no departments.');
      if (!Object.hasOwn(system.kinds, RAISE_LEVEL_TASK)) {
        return reject('NOT_FOUND', `No task kind "${RAISE_LEVEL_TASK}".`);
      }
      const level = Math.min(MAX_DEPARTMENT_LEVEL, own[department].level + 1);
      const result = startOrQueueTask(
        state,
        system,
        commanderId,
        { kind: RAISE_LEVEL_TASK, params: { department, level } },
        now,
      );
      return result.ok ? result : { rejected: result.rejection };
    },
  );
}
