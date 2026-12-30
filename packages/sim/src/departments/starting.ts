// A Commander's starting departments (AR-0101; 0097 D1): the nine starting departments share the
// vessel's 90 crew by a default split with small seeded variation, and each gets a seeded head.
// Farming, Logistics and Genetics are there from the start, locked, with no crew.
//
// The builder takes its random stream and an ID source, so the starting part and the galaxy
// document's migration (galaxy/document.ts) build the same departments from the same stream.

import { gameMonths, toRealMs } from '../time/index.js';
import type { Rng } from '../rng/index.js';
import { tuning } from '../tuning/index.js';
import {
  DEPARTMENT_IDS,
  STARTING_DEPARTMENT_IDS,
  type CommanderDepartmentsV1,
  type DepartmentId,
} from './schema.js';

/** The name of the departments' starting part, and of its random stream. */
export const DEPARTMENTS_PART_ID = 'departments';

const isStarting = (id: DepartmentId): boolean =>
  (STARTING_DEPARTMENT_IDS as readonly DepartmentId[]).includes(id);

/** The starting crew split: the tuned default, moved a little by seeded one-crew moves. */
export function startingCrew(rng: Rng): Readonly<Record<string, number>> {
  const defaults = tuning.departments.startingCrew.value;
  const variation = tuning.departments.startingCrewVariation.value;
  const crew: Record<string, number> = { ...defaults };
  for (let move = 0; move < tuning.departments.startingCrewMoves.value; move++) {
    const from = rng.pick(STARTING_DEPARTMENT_IDS);
    const to = rng.pick(STARTING_DEPARTMENT_IDS);
    if (from === to) continue;
    const fromCrew = crew[from] as number;
    const toCrew = crew[to] as number;
    if (fromCrew - 1 < Math.max(1, defaults[from] - variation)) continue;
    if (toCrew + 1 > defaults[to] + variation) continue;
    crew[from] = fromCrew - 1;
    crew[to] = toCrew + 1;
  }
  return crew;
}

/**
 * A Commander's departments at `now`: the seeded crew split, then a seeded head for each starting
 * department in order. `nextHeadId` hands out the heads' IDs. In the form before head traits
 * (galaxy schema 7): `withHeadTraits` (heads-build.ts) gives each head their trait.
 */
export function startingDepartments(
  rng: Rng,
  now: number,
  nextHeadId: () => string,
): CommanderDepartmentsV1 {
  const crew = startingCrew(rng);
  const [youngest, oldest] = tuning.departments.headStartingAge.value;
  const departments = {} as Record<DepartmentId, CommanderDepartmentsV1[DepartmentId]>;
  for (const id of DEPARTMENT_IDS) {
    if (!isStarting(id)) {
      departments[id] = { unlocked: false, level: 1, crew: 0, head: null };
      continue;
    }
    const ageMonths = rng.nextInt(Math.round(youngest * 12), Math.round(oldest * 12));
    departments[id] = {
      unlocked: true,
      level: 1,
      crew: crew[id] as number,
      head: { id: nextHeadId(), bornAt: now - toRealMs(gameMonths(ageMonths)), appointedAt: now },
    };
  }
  return departments;
}
