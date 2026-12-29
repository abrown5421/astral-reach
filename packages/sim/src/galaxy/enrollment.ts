// Enrollment (AR-0091; 0007, 0009, 0096): a galaxy made by Begin Expedition takes new Commanders
// until its enrollment window ends or it fills, then closes for good. The API picks the seed and
// the galaxy ID from its secure random source; the sim never makes seeds.

import type { Seed } from '../rng/index.js';
import type { GeneratorVersion, TemplateVersion } from '../storage/index.js';
import { toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { createGalaxyState, type GalaxyState } from './state.js';

export interface EnrollingGalaxyInput {
  readonly seed: Seed;
  /** A random `galaxy-<32 hex>` ID, unrelated to the seed, so the ID never reveals it. */
  readonly galaxyId: string;
  readonly generatorVersion: GeneratorVersion;
  /** The template version to pin; the current one by default. */
  readonly templateVersion?: TemplateVersion;
  /** Server time (epoch ms): the galaxy's start. */
  readonly now: number;
}

/** A new, empty galaxy that is enrolling, its window ending one enrollment window from `now`. */
export function createEnrollingGalaxy(input: EnrollingGalaxyInput): GalaxyState {
  const { seed, galaxyId, generatorVersion, templateVersion, now } = input;
  const windowEndsAt = now + toRealMs(tuning.lifecycle.enrollmentWindow.value);
  return createGalaxyState(seed, generatorVersion, now, {
    galaxyId,
    ...(templateVersion === undefined ? {} : { templateVersion }),
    enrollment: { status: 'enrolling', windowEndsAt },
  });
}
