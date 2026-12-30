// The departments' starting part (AR-0101).

import type { StartingPart } from '../commanders/starting-state.js';
import { nextId } from '../galaxy/index.js';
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
