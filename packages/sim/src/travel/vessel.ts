// Where the vessel is (AR-0148, AR-0150): the real location provider for surveying (AR-0134).
//
// A Commander's vessel is stored once it has moved; until then it holds near the stars of its
// arrival system. While a course is under way it orbits nothing; it arrives when the course's task
// ends, and a jump moves it to another system's stars (AR-0150). Detailed and ground surveys, Scan Points and core samples need it orbiting their body
// (0054 8c); an Orbital Scan and a System Sweep work from anywhere in the system.

import { tasksOf, type RunningTask } from '../departments/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import {
  arrivalSystemOf,
  CORE_SAMPLE,
  PLACE_SCAN,
  type LocationProvider,
  type VesselLocation,
} from '../survey/index.js';
import type { Vessel } from './schema.js';

/** The task kind that moves the vessel within a system. */
export const PLOT_COURSE = 'plot-course';

/** The task kind that jumps the vessel to another system (AR-0150). */
export const JUMP = 'jump';

/** The task kinds that need the vessel orbiting their body, the whole time they run. */
export const AT_BODY_TASK_KINDS: readonly string[] = [
  'detailed-survey',
  'ground-survey',
  PLACE_SCAN,
  CORE_SAMPLE,
  // Mining a deposit from orbit (AR-0155).
  'mine-deposit',
];

/** Where a Commander's vessel is, as stored (not counting a course under way). */
export function vesselOf(state: GalaxyState, commanderId: string): Vessel {
  return Object.hasOwn(state.vessels, commanderId)
    ? (state.vessels[commanderId] as Vessel)
    : { systemId: arrivalSystemOf(state, commanderId), bodyId: null };
}

/** The state with a Commander's vessel moved. */
export function withVessel(state: GalaxyState, commanderId: string, vessel: Vessel): GalaxyState {
  return { ...state, vessels: { ...state.vessels, [commanderId]: vessel } };
}

/** The course under way, if any. */
export function courseUnderWay(state: GalaxyState, commanderId: string): RunningTask | undefined {
  return tasksOf(state, commanderId).running.find((t) => t.kind === PLOT_COURSE);
}

/** The course or jump under way, if any: the vessel orbits nothing meanwhile. */
export function underWay(state: GalaxyState, commanderId: string): RunningTask | undefined {
  return tasksOf(state, commanderId).running.find((t) => t.kind === PLOT_COURSE || t.kind === JUMP);
}

/** The vessel's location for surveying: orbiting nothing while a course is under way. */
export const VESSEL_LOCATION: LocationProvider = Object.freeze({
  locate: (state: GalaxyState, commanderId: string): VesselLocation => {
    const vessel = vesselOf(state, commanderId);
    return underWay(state, commanderId) === undefined
      ? vessel
      : { systemId: vessel.systemId, bodyId: null };
  },
  reachProblem: (state: GalaxyState, commanderId: string, systemId: string, bodyId: string) => {
    const vessel = vesselOf(state, commanderId);
    if (vessel.systemId !== systemId) return 'The vessel would have to jump to that system first.';
    if (underWay(state, commanderId) !== undefined) {
      return 'The vessel is under way. Wait until it arrives.';
    }
    if (vessel.bodyId !== bodyId)
      return 'The vessel must be orbiting it first: plot a course there.';
    return undefined;
  },
});
