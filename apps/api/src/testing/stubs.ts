// Stand-ins for app dependencies in tests that don't exercise them.

import type { GalaxyState } from '@astral-reach/sim';
import type { GalaxyStore } from '../stores/galaxies.js';

const unused = (what: string) => () =>
  Promise.reject(new Error(`${what} is not used in this test.`));

/** A galaxy store for app tests that never touch galaxies: every call fails. */
export const unusedGalaxyStore: GalaxyStore<GalaxyState> = {
  load: unused('galaxies.load'),
  save: unused('galaxies.save'),
  create: unused('galaxies.create'),
};
