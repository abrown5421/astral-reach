// A galaxy's refining landscape, from its seed and generator version (AR-0157), cached like the
// rest of its generation.

import type { GalaxyState } from '../galaxy/index.js';
import { GENERATORS } from '../generators/index.js';
import { seedToHex } from '../seed/index.js';
import type { RefiningLandscape } from './landscape.js';

const cache = new Map<string, RefiningLandscape>();
const MOST = 16;

/** The galaxy's refining landscape (the same for every Commander in it). */
export function landscapeOf(
  state: Pick<GalaxyState, 'seed' | 'generatorVersion'>,
): RefiningLandscape {
  const key = `${String(state.generatorVersion)}:${seedToHex(state.seed)}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const found = GENERATORS.generatorFor(state.generatorVersion);
  if (!found.ok) throw new Error(found.error.message);
  const landscape = found.generator.refining.landscape(state.seed);
  if (cache.size >= MOST) cache.delete(cache.keys().next().value as string);
  cache.set(key, landscape);
  return landscape;
}
