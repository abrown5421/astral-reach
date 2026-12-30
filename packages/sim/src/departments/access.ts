// Reading a Commander's departments.

import type { GalaxyState } from '../galaxy/index.js';
import { GAME_MS_PER_YEAR, toGameDuration } from '../time/index.js';
import type { CommanderDepartments } from './schema.js';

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
