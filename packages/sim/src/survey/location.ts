// Where the Commander's vessel is (AR-0132, AR-0134): surveying reads it from a provider. In-system
// travel (E14, AR-0148) supplies the real one; until then the stand-in keeps the vessel in the
// system it arrived in, able to reach any body there (there's no travel to pay for yet).
// Placed Commanders (dev tools, scenarios) arrive in a stand-in system near starting region 1.

import type { GalaxyState } from '../galaxy/index.js';
import { allBodies } from '../space/index.js';
import { distance } from '../space/shape.js';
import { tuning } from '../tuning/index.js';
import { galaxyOf } from './generation.js';

export interface VesselLocation {
  /** The system the vessel is in. */
  readonly systemId: string;
  /** The body it orbits, or null when it's elsewhere in the system. */
  readonly bodyId: string | null;
}

export interface LocationProvider {
  /** Where the Commander's vessel is now. */
  readonly locate: (state: GalaxyState, commanderId: string) => VesselLocation;
  /**
   * Why the vessel can't be at this body for a detailed or ground survey (0054 8c), or undefined
   * if it can. E14 makes this a trip that costs NT-8.
   */
  readonly reachProblem: (
    state: GalaxyState,
    commanderId: string,
    systemId: string,
    bodyId: string,
  ) => string | undefined;
}

/** How many stars near starting region 1's center the stand-in looks through. */
const PLACED_SEARCH = 30;

/**
 * The stand-in arrival system for Commanders placed by dev tools and scenarios (no region): near
 * starting region 1's center, the first star with a large planet, a moon or belt and a small body
 * to find, so surveying has something to do, and, like a real arrival, another star within the
 * stage-one jump range, so the local star chart has something on it (AR-0142). Working out the real
 * arrival systems takes seconds; this takes milliseconds.
 */
function placedArrivalSystem(state: GalaxyState): string {
  const galaxy = galaxyOf(state);
  const center = galaxy.shape.startCenters[0];
  if (center === undefined) throw new Error('The galaxy has no starting regions.');
  const nearby = galaxy.field.nearest(center, PLACED_SEARCH);
  const range = tuning.generation.stageOneRange.value;
  const fit = nearby.find((system) => {
    const bodies = allBodies(galaxy.system(system).planets);
    return (
      bodies.some((b) => b.knownOnArrival) &&
      bodies.some((b) => b.parentId !== null || b.type === 'asteroid-belt') &&
      bodies.some((b) => b.parentId === null && !b.knownOnArrival && b.type !== 'asteroid-belt') &&
      galaxy.field
        .systemsWithin(system.position, range)
        .some((s) => s.id !== system.id && distance(s.position, system.position) <= range)
    );
  });
  const chosen = fit ?? nearby[0];
  if (chosen === undefined) throw new Error('The galaxy has no stars.');
  return chosen.id;
}

/**
 * The system a Commander arrived in: their starting region's arrival system, or a stand-in near
 * starting region 1 for Commanders placed by dev tools and scenarios.
 */
export function arrivalSystemOf(state: GalaxyState, commanderId: string): string {
  const start = state.commanders[commanderId]?.start;
  return start !== undefined ? start.arrivalSystemId : placedArrivalSystem(state);
}

/** The stand-in until E14: the vessel stays in its arrival system and can reach any body there. */
export const STAND_IN_LOCATION: LocationProvider = Object.freeze({
  locate: (state: GalaxyState, commanderId: string): VesselLocation => ({
    systemId: arrivalSystemOf(state, commanderId),
    bodyId: null,
  }),
  reachProblem: (state: GalaxyState, commanderId: string, systemId: string) =>
    systemId === arrivalSystemOf(state, commanderId)
      ? undefined
      : 'The vessel would have to travel to that system first.',
});
