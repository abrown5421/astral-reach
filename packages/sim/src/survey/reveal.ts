// What each survey level reveals about a body (AR-0134; 0054 8b–8d), worked out from the seed:
//
// 1. Orbital scan: type, gravity, temperature and atmosphere.
// 2. Detailed survey: the regions and their hazards, the deposits, and signs of life.
// 3. Ground survey: the species and the landing sites.
//
// Each level includes those below it. Nothing here is stored (CLAUDE.md architecture rule 6).

import { z } from 'zod';
import type { GalaxyState } from '../galaxy/index.js';
import {
  BIOSPHERE_RICHNESS,
  generateBiosphere,
  generateBodySpecies,
  type Biosphere,
  type Species,
} from '../life/index.js';
import { tuning } from '../tuning/index.js';
import {
  WATER_TERRAINS,
  type Body,
  type BodyPhysics,
  type Deposit,
  type DepositPlace,
  type Region,
} from '../space/index.js';
import { EstimateSchema, type Estimate } from './estimates.js';
import { lifeOf, toolsOf, type SurveyedSystem } from './generation.js';

/** Hazards that make a region no place to set down a landing party (Q105). */
const UNSAFE_LANDING = new Set(['volcanism', 'storms', 'flooding']);

export const OrbitalFactsSchema = z.strictObject({
  type: z.string(),
  /** Surface gravity (g); a giant's at its cloud tops. */
  gravity: z.number().nonnegative(),
  /** Mean temperature (K). */
  temperature: z.number().nonnegative(),
  atmosphere: z.strictObject({
    kind: z.string(),
    /** Bars. */
    pressure: z.number().nonnegative(),
    /** The main gas, if any. */
    gas: z.string().nullable(),
  }),
});
export type OrbitalFacts = z.infer<typeof OrbitalFactsSchema>;

export const DepositPlaceViewSchema = z.strictObject({
  kind: z.enum(['region', 'layer', 'body', 'atmosphere']),
  /** The region or layer ID; null for a whole belt or comet, or a world's air. */
  id: z.string().nullable(),
});

export const DetailedFactsSchema = z.strictObject({
  regions: z.array(
    z.strictObject({
      id: z.string(),
      terrain: z.string(),
      climate: z.string(),
      hazards: z.array(z.string()),
    }),
  ),
  deposits: z.array(
    z.strictObject({
      id: z.string(),
      material: z.string(),
      place: DepositPlaceViewSchema,
      /** How much it holds, as a range that narrows with level and capability (0100 S3). */
      estimate: EstimateSchema,
    }),
  ),
  /** Any native life on or around the body. */
  lifeSigns: z.boolean(),
});
export type DetailedFacts = z.infer<typeof DetailedFactsSchema>;

export const GroundFactsSchema = z.strictObject({
  species: z.array(
    z.strictObject({
      id: z.string(),
      form: z.string(),
      habitat: z.string(),
      /** An Enclave's people rather than Unclassified Life. */
      sapient: z.boolean(),
      /** Whether the Hunting department can hunt it (AR-0166). */
      huntable: z.boolean(),
    }),
  ),
  /** Regions where a landing party can set down safely. */
  landingSites: z.array(z.string()),
});
export type GroundFacts = z.infer<typeof GroundFactsSchema>;

const round = (value: number, places: number): number => {
  const f = 10 ** places;
  return Math.round(value * f) / f;
};

export function placeView(place: DepositPlace): z.infer<typeof DepositPlaceViewSchema> {
  if (place.kind === 'region') return { kind: 'region', id: place.regionId };
  if (place.kind === 'layer') return { kind: 'layer', id: place.layerId };
  return { kind: place.kind, id: null };
}

/** Level 1: what an orbital scan reads. */
export function orbitalFacts(body: Body, physics: BodyPhysics): OrbitalFacts {
  return {
    type: body.type,
    gravity: round(physics.gravity, 2),
    temperature: Math.round(physics.temperature),
    atmosphere: {
      kind: physics.atmosphere.kind,
      pressure: round(physics.atmosphere.pressure, 2),
      gas: physics.atmosphere.gas,
    },
  };
}

/** The body's biosphere, from its seed. */
export function biosphereOf(
  state: GalaxyState,
  system: SurveyedSystem,
  body: Body,
  physics: BodyPhysics,
): Biosphere {
  return generateBiosphere(system.detail.seed, toolsOf(state), body, physics);
}

/** Level 2: what a detailed survey maps. */
export function detailedFacts(
  biosphere: Biosphere,
  regions: readonly Region[],
  deposits: readonly Deposit[],
  estimateOf: (deposit: Deposit) => Estimate,
): DetailedFacts {
  return {
    regions: regions.map((r) => ({
      id: r.id,
      terrain: r.terrain,
      climate: r.climate,
      hazards: [...r.hazards],
    })),
    deposits: deposits.map((d) => ({
      id: d.id,
      material: d.material,
      place: placeView(d.place),
      estimate: estimateOf(d),
    })),
    lifeSigns: biosphere.surface !== null || biosphere.space !== null,
  };
}

/** Land regions with no hazard that rules out a landing; failing those, the calmest land region. */
export function landingSites(regions: readonly Region[]): string[] {
  const land = regions.filter((r) => !WATER_TERRAINS.has(r.terrain));
  const safe = land.filter((r) => !r.hazards.some((h) => UNSAFE_LANDING.has(h)));
  if (safe.length > 0) return safe.map((r) => r.id);
  const calmest = [...land].sort((a, b) => a.hazards.length - b.hazards.length)[0];
  return calmest === undefined ? [] : [calmest.id];
}

/**
 * Whether the body is an Enclave's home world, so its first species is their sapient people. Only
 * a system's best candidate can be one, so the galaxy's Enclave placements (slow to work out) are
 * read only for that body.
 */
function isEnclaveHome(
  state: GalaxyState,
  system: SurveyedSystem,
  body: Body,
  biosphere: Biosphere,
): boolean {
  const life = biosphere.surface;
  const minimum = BIOSPHERE_RICHNESS.indexOf(tuning.life.enclaves.value.homeRichness);
  if (life === null || life.hardy || BIOSPHERE_RICHNESS.indexOf(life.richness) < minimum) {
    return false;
  }
  return lifeOf(state)
    .placements()
    .some((p) => p.homeSystemId === system.system.id && p.homeBodyId === body.id);
}

/** The species of a body, from its seed: what a ground survey finds (none without physics). */
export function bodySpecies(
  state: GalaxyState,
  system: SurveyedSystem,
  body: Body,
  physics: BodyPhysics | undefined = system.detail.physics.get(body.id),
  biosphere: Biosphere | undefined = physics === undefined
    ? undefined
    : biosphereOf(state, system, body, physics),
): Species[] {
  if (physics === undefined || biosphere === undefined) return [];
  if (biosphere.surface === null && biosphere.space === null) return [];
  return generateBodySpecies(system.detail.seed, toolsOf(state), {
    stars: system.detail.stars,
    body,
    conditions: physics,
    biosphere,
    enclaveHome: isEnclaveHome(state, system, body, biosphere),
  });
}

/** Level 3: what a ground survey finds. */
export function groundFacts(
  state: GalaxyState,
  system: SurveyedSystem,
  body: Body,
  physics: BodyPhysics,
  biosphere: Biosphere,
  regions: readonly Region[],
): GroundFacts {
  const species = bodySpecies(state, system, body, physics, biosphere);
  return {
    species: species.map((s) => ({
      id: s.id,
      form: s.form,
      habitat: s.habitat,
      sapient: s.unclassified === null,
      huntable: s.harvest.huntable,
    })),
    landingSites: landingSites(regions),
  };
}
