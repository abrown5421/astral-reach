// Combined favor (0033 59e, 0079 63c): your people's overall favor is the influence-weighted average
// of your internal factions' favor. It is the only favor that can end the game (0079 63d, 0082):
// a single faction in trouble causes local trouble (AR-0122), never collapse.
//
// Influence is 60% population share and 40% role clout (0099 F5). Population comes from sources
// that later epics add (jobs and locations, E21); until any source gives people to the Commander's
// factions, the population part follows role clout, so influence is role clout alone.

import type { GalaxyState } from '../galaxy/index.js';
import { tuning } from '../tuning/index.js';
import { internalFactionType, roleClout } from './holders.js';
import type { FavorRecord } from './schema.js';

/** People per internal faction (holder ID), from one source. */
export type PopulationSource = (
  state: GalaxyState,
  commanderId: string,
) => Readonly<Record<string, number>>;

/** Where faction populations come from. Lists add up; E21 adds jobs and locations. */
export const FAVOR_POPULATION_SOURCES: readonly PopulationSource[] = Object.freeze([]);

/** The Commander's people per internal faction, summed over the sources. */
export function factionPopulation(
  state: GalaxyState,
  commanderId: string,
  sources: readonly PopulationSource[] = FAVOR_POPULATION_SOURCES,
): Readonly<Record<string, number>> {
  const total: Record<string, number> = {};
  for (const source of sources) {
    for (const [id, people] of Object.entries(source(state, commanderId))) {
      total[id] = (total[id] ?? 0) + people;
    }
  }
  return total;
}

/** Shares of a total; equal shares if the total is zero. */
function shares(amounts: readonly number[]): number[] {
  const total = amounts.reduce((sum, n) => sum + n, 0);
  return amounts.map((n) => (total === 0 ? 1 / amounts.length : n / total));
}

/**
 * Each internal faction's influence, as fractions summing to 1 (none without internal factions):
 * 60% its share of the people, 40% its share of the role clout (0099 F5). People of factions the
 * Commander doesn't have don't count; without any people, the population part follows clout.
 */
export function influenceWeights(
  holders: Readonly<Record<string, FavorRecord>>,
  population: Readonly<Record<string, number>> = {},
  /** Factions weighing less than their type says: the underground's share (AR-0123). */
  scale: Readonly<Record<string, number>> = {},
): Readonly<Record<string, number>> {
  const ids = Object.entries(holders)
    .filter(([, record]) => record.kind === 'internal-faction')
    .map(([id]) => id);
  if (ids.length === 0) return {};
  const clout = shares(
    ids.map((id) => {
      const type = internalFactionType(id);
      if (type === null) throw new Error(`"${id}" is not an internal faction.`);
      return roleClout(type) * (scale[id] ?? 1);
    }),
  );
  const people = ids.map((id) => Math.max(0, population[id] ?? 0) * (scale[id] ?? 1));
  const peopleShares = people.some((n) => n > 0) ? shares(people) : clout;
  const { population: popWeight, clout: cloutWeight } = tuning.favor.influenceShares.value;
  return Object.fromEntries(
    ids.map((id, i) => [
      id,
      popWeight * (peopleShares[i] as number) + cloutWeight * (clout[i] as number),
    ]),
  );
}

/** The influence-weighted average of the internal factions' values, or null without any. */
export function combinedFavor(
  weights: Readonly<Record<string, number>>,
  valueOf: (holderId: string) => number,
): number | null {
  const ids = Object.keys(weights);
  if (ids.length === 0) return null;
  return ids.reduce((sum, id) => sum + (weights[id] as number) * valueOf(id), 0);
}
