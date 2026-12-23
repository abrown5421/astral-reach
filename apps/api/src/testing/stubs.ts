// Stand-ins for app dependencies in tests that don't exercise them.

import type { GalaxyState } from '@astral-reach/sim';
import type { GalaxyStore } from '../stores/galaxies.js';
import type { RateLimitStore } from '../stores/rate-limits.js';

const unused = (what: string) => () =>
  Promise.reject(new Error(`${what} is not used in this test.`));

/** A galaxy store for app tests that never touch galaxies: every call fails. */
export const unusedGalaxyStore: GalaxyStore<GalaxyState> = {
  load: unused('galaxies.load'),
  save: unused('galaxies.save'),
  create: unused('galaxies.create'),
};

/** Rate-limit counters for app tests without a database: every request is the first one. */
export const uncountedRateLimits: RateLimitStore = { hit: async () => 1 };
