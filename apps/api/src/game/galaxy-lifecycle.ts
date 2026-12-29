// Creating galaxies (AR-0091; 0009, 0096 Y3). The server creates a galaxy when a player begins an
// expedition and none is enrolling. Its seed comes from Node's secure random source (the sim never
// makes seeds) and stays hidden: the galaxy ID is random too, so it reveals nothing, and neither
// responses nor info logs carry the seed. The galaxy pins the current generator and template
// versions and enrolls for one enrollment window (Q117).
//
// Race safety: only one galaxy may enroll at a time (a unique index, stores/galaxies.ts). When two
// requests create at once, one stores its galaxy and the other gets that one instead.

import { randomBytes as secureRandomBytes } from 'node:crypto';
import {
  createEnrollingGalaxy,
  CURRENT_GENERATOR_VERSION,
  galaxyName,
  galaxyNameSeed,
  renderTemplate,
  TEMPLATES,
  tuning,
  type GalaxyState,
  type GalaxySummary,
  type Seed,
} from '@astral-reach/sim';
import type { Logger } from '../logging/logger.js';
import type { GalaxyStore, GalaxySummaryFields } from '../stores/galaxies.js';

export interface GalaxyCreationDeps {
  readonly galaxies: GalaxyStore<GalaxyState>;
  /** Secure random bytes; Node's by default (tests pass their own). */
  readonly randomBytes?: (size: number) => Uint8Array;
}

export type CreatedGalaxy = {
  readonly state: GalaxyState;
  /** False when another request created the enrolling galaxy first: this is that one. */
  readonly created: boolean;
};

/** How many times creation looks again after losing a race to a galaxy it then can't find. */
const ATTEMPTS = 3;

/** A new seed: 128 bits from the secure random source. */
function newSeed(random: (size: number) => Uint8Array): Seed {
  const bytes = random(16);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return [view.getUint32(0), view.getUint32(4), view.getUint32(8), view.getUint32(12)];
}

/** A new galaxy ID, `galaxy-<32 hex>`, unrelated to the seed. */
function newGalaxyId(random: (size: number) => Uint8Array): string {
  return `galaxy-${Buffer.from(random(16)).toString('hex')}`;
}

/**
 * Creates the enrolling galaxy at server time `now`, or answers the one another request created
 * at the same moment (0096 Y3). Callers create only when no galaxy is enrolling.
 */
export async function createGalaxy(
  deps: GalaxyCreationDeps,
  now: number,
  logger: Logger,
): Promise<CreatedGalaxy> {
  const { galaxies, randomBytes = secureRandomBytes } = deps;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const state = createEnrollingGalaxy({
      seed: newSeed(randomBytes),
      galaxyId: newGalaxyId(randomBytes),
      generatorVersion: CURRENT_GENERATOR_VERSION,
      now,
    });
    const stored = await galaxies.create(state);
    if (stored.ok) {
      logger.info('galaxy-created', {
        galaxyId: state.galaxyId,
        generatorVersion: state.generatorVersion,
        templateVersion: state.templateVersion,
        windowEndsAt: state.enrollment.windowEndsAt,
      });
      return { state: stored.state, created: true };
    }
    if (stored.error.code !== 'ENROLLING_EXISTS') {
      // A clash on a random 128-bit ID: astronomically unlikely, but just draw again.
      continue;
    }
    const [enrolling] = await galaxies.summaries({ status: 'enrolling' });
    if (enrolling === undefined) continue; // closed meanwhile: try creating again
    const loaded = await galaxies.load(enrolling.galaxyId);
    if (loaded.ok) return { state: loaded.state, created: false };
  }
  throw new Error(`Could not create or find the enrolling galaxy in ${ATTEMPTS} attempts.`);
}

/** The galaxy's name, as its template writes it (AR-0075). */
export function galaxyNameOf(
  fields: Pick<GalaxySummaryFields, 'seed' | 'templateVersion'>,
): string {
  return renderTemplate(
    galaxyName,
    {},
    galaxyNameSeed(fields.seed),
    fields.templateVersion,
    TEMPLATES,
  );
}

/**
 * A galaxy's summary at server time `now` (AR-0091): what lists show. Never the seed. The status is
 * computed lazily (AR-0094): closed once it's full or past its window, even before a save stores it.
 */
export function galaxySummary(fields: GalaxySummaryFields, now: number): GalaxySummary {
  const count = Object.keys(fields.commanders).length;
  const due =
    count >= tuning.lifecycle.galaxyCapacity.value || now >= fields.enrollment.windowEndsAt;
  return {
    galaxyId: fields.galaxyId,
    name: galaxyNameOf(fields),
    status: due ? 'closed' : fields.enrollment.status,
    commanderCount: count,
    createdAt: fields.createdAt,
    windowEndsAt: fields.enrollment.windowEndsAt,
  };
}
