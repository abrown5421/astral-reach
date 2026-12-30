// The departments' starting part (AR-0101, AR-0106).

import type { StartingPart } from '../commanders/starting-state.js';
import { nextId } from '../galaxy/index.js';
import { headRngFor, scheduleHeadDepartures } from './heads.js';
import { withHeadTraits } from './heads-build.js';
import { DEPARTMENTS_PART_ID, startingDepartments } from './starting.js';

/**
 * Adds the Commander's departments: the seeded crew split and a seeded head for each, with their
 * traits, and schedules when each head will leave.
 */
export const DEPARTMENTS_PART: StartingPart = {
  id: DEPARTMENTS_PART_ID,
  apply: (state, { commanderId, now, rng }) => {
    let next = state;
    const departments = startingDepartments(rng, now, () => {
      const made = nextId(next, 'head');
      next = made.state;
      return made.id;
    });
    next = {
      ...next,
      departments: {
        ...next.departments,
        [commanderId]: withHeadTraits(departments, headRngFor(next)),
      },
    };
    return scheduleHeadDepartures(next, commanderId, now);
  },
};
