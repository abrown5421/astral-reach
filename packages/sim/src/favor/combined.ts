// Combined favor (0033 59e, 0079): your people's overall favor is the influence-weighted average of
// your internal factions' favor. It is the only favor that can end the game (0079 63d, 0082).
//
// Influence is 60% population share and 40% role clout (0099 F5). Population shares arrive with
// jobs and locations (AR-0121, E21); until then influence comes from role clout alone.

import { internalFactionType, roleClout } from './holders.js';
import type { FavorRecord } from './schema.js';

/**
 * Each internal faction's influence, as fractions summing to 1 (none without internal factions).
 * If no faction has clout, they weigh the same.
 */
export function influenceWeights(
  holders: Readonly<Record<string, FavorRecord>>,
): Readonly<Record<string, number>> {
  const factions = Object.entries(holders)
    .filter(([, record]) => record.kind === 'internal-faction')
    .map(([id]) => {
      const type = internalFactionType(id);
      if (type === null) throw new Error(`"${id}" is not an internal faction.`);
      return { id, clout: roleClout(type) };
    });
  const total = factions.reduce((sum, f) => sum + f.clout, 0);
  return Object.fromEntries(
    factions.map((f) => [f.id, total === 0 ? 1 / factions.length : f.clout / total]),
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
