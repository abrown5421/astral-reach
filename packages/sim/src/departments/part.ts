// The departments' starting part and view part (AR-0101).

import type { StartingPart } from '../commanders/starting-state.js';
import { DepartmentsPartSchema } from '../contract/departments.js';
import { nextId, type GalaxyState } from '../galaxy/index.js';
import { GAME_MS_PER_YEAR, toGameDuration } from '../time/index.js';
import { viewPart } from '../views/view.js';
import { DEPARTMENT_IDS, DEPARTMENT_NAMES, type CommanderDepartments } from './schema.js';
import { DEPARTMENTS_PART_ID, startingDepartments } from './starting.js';

/** Adds the Commander's departments: the seeded crew split and a seeded head for each. */
export const DEPARTMENTS_PART: StartingPart = {
  id: DEPARTMENTS_PART_ID,
  apply: (state, { commanderId, now, rng }) => {
    let next = state;
    const departments = startingDepartments(rng, now, () => {
      const made = nextId(next, 'head');
      next = made.state;
      return made.id;
    });
    return { ...next, departments: { ...next.departments, [commanderId]: departments } };
  },
};

/** A Commander's departments, or undefined if they have none (not in the galaxy). */
export function departmentsOf(
  state: GalaxyState,
  commanderId: string,
): CommanderDepartments | undefined {
  return Object.hasOwn(state.departments, commanderId) ? state.departments[commanderId] : undefined;
}

/** Whole game years between two real times. */
export function gameYearsBetween(from: number, to: number): number {
  return Math.max(0, Math.floor(toGameDuration(Math.max(0, to - from)) / GAME_MS_PER_YEAR));
}

/** The Commander's departments, in display order. */
export const DEPARTMENTS_VIEW_PART = viewPart(DepartmentsPartSchema, (state, commanderId, now) => {
  const own = departmentsOf(state, commanderId);
  if (own === undefined) return { departments: [], crewTotal: 0 };
  const departments = DEPARTMENT_IDS.map((id) => {
    const department = own[id];
    return {
      id,
      name: DEPARTMENT_NAMES[id],
      unlocked: department.unlocked,
      level: department.level,
      crew: department.crew,
      head:
        department.head === null
          ? null
          : {
              id: department.head.id,
              age: gameYearsBetween(department.head.bornAt, now),
              appointedAt: department.head.appointedAt,
            },
    };
  });
  return { departments, crewTotal: departments.reduce((sum, d) => sum + d.crew, 0) };
});
