import { GENERATOR_V1_FIXTURE } from './v1.js';

/** Each registered generator version's fixture, keyed by version. Add one with every new version. */
export const GENERATOR_FIXTURES: Readonly<Record<number, unknown>> = {
  1: GENERATOR_V1_FIXTURE,
};
