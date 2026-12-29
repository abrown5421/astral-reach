// Biospheres (AR-0082, 0095 L1, L4): whether a body bears life, how rich it is, and how many species
// live on it, in each of its regions and in its Atmosphere Layers. Generated per body, on demand,
// from the body's physics and its own `('life', …)` streams, so it never shifts other generation.
//
// Physics shapes life (principle 7): a world's mean temperature picks its Biochemistry, and its air,
// water, radiation and gravity set the odds. Airless worlds rarely hold life, and then only hardy
// kinds: microbes in liquid water under ice, on bare rock, or energy life in fierce radiation.
// Giants, belts and rings can hold space-dwelling Unclassified Life. Richness sets the native-life
// habitability factor (0065 10a).

import type { Seed } from '../rng/index.js';
import { bodySeedFor, type Body } from '../space/bodies.js';
import type { HabitabilityTier, NativeLife } from '../space/habitability.js';
import type { BodyPhysics } from '../space/physics.js';
import type { AtmosphereLayer, Climate, Terrain } from '../space/regions.js';
import type { GenerationTools } from '../space/shape.js';
import { tuning } from '../tuning/index.js';
import type { Biochemistry, Habitat } from './schemas.js';

export const BIOSPHERE_RICHNESS = ['microbial', 'sparse', 'moderate', 'rich', 'teeming'] as const;
export type BiosphereRichness = (typeof BIOSPHERE_RICHNESS)[number];

/** What life reads of a body's physics: everything but the habitability ratings. */
export type LifeConditions = Pick<
  BodyPhysics,
  'bodyId' | 'surface' | 'gravity' | 'temperature' | 'atmosphere' | 'water' | 'radiation'
>;

/** Life on a world's surface (and under it). */
export interface SurfaceLife {
  readonly richness: BiosphereRichness;
  /** The world's dominant Biochemistry. */
  readonly biochemistry: Biochemistry;
  /** Microbes under ice or rock, or energy life: never richer than `hardyMax`. */
  readonly hardy: boolean;
  readonly speciesCount: number;
  /** Where its species can live. */
  readonly habitats: readonly Habitat[];
}

/** Space-dwelling Unclassified Life in a giant's atmosphere, a belt, or a planet's rings. */
export interface SpaceLife {
  readonly place: 'atmosphere' | 'belt' | 'rings';
  readonly speciesCount: number;
}

export interface Biosphere {
  readonly bodyId: string;
  /** Null for a lifeless surface (and for bodies without one). */
  readonly surface: SurfaceLife | null;
  readonly space: SpaceLife | null;
  /** The native-life habitability factor this biosphere gives. */
  readonly nativeLife: NativeLife;
}

/** The region fields species presence reads (a region before its hazards and life are set). */
export interface RegionConditions {
  readonly id: string;
  readonly areaShare: number;
  readonly terrain: Terrain;
  readonly climate: Climate;
  /** Kelvin. */
  readonly temperature: number;
}

/** The Biochemistry a world's mean temperature favors (for worlds with air). */
export function biochemistryFor(
  temperature: number,
): Exclude<Biochemistry, 'synthetic' | 'energy'> {
  const b = tuning.life.chemistryBands.value;
  if (temperature >= b.silicon[0]) return 'silicon';
  if (temperature >= b.carbonWater[0]) return 'carbon-water';
  if (temperature >= b.carbonAmmonia[0]) return 'carbon-ammonia';
  return 'carbon-methane';
}

/** The chemistry's thriving band, in kelvin (energy and synthetic life ignore temperature). */
function bandOf(chemistry: Biochemistry): readonly [number, number] | null {
  const b = tuning.life.chemistryBands.value;
  switch (chemistry) {
    case 'carbon-water':
      return b.carbonWater;
    case 'carbon-ammonia':
      return b.carbonAmmonia;
    case 'carbon-methane':
      return b.carbonMethane;
    case 'silicon':
      return b.silicon;
    default:
      return null;
  }
}

const CHEMISTRY_KEYS = {
  'carbon-water': 'carbonWater',
  'carbon-ammonia': 'carbonAmmonia',
  'carbon-methane': 'carbonMethane',
  silicon: 'silicon',
} as const;

/** A world's surface-life odds and the kind of life it would hold. */
export function surfaceLifeOdds(conditions: LifeConditions): {
  readonly chance: number;
  /** The chance an ideal world of the same chemistry has: for richness. */
  readonly best: number;
  readonly biochemistry: Biochemistry;
  readonly hardy: boolean;
} {
  const l = tuning.life.lifeChance.value;
  if (!conditions.surface) return { chance: 0, best: 1, biochemistry: 'carbon-water', hardy: true };
  const { atmosphere, water, radiation, gravity, temperature } = conditions;
  const gravityFactor = gravity >= l.heavyGravity ? l.heavyGravityFactor : 1;

  // Fierce radiation, with air or without: only exotic energy life.
  if (radiation >= l.energyRadiation) {
    return {
      chance: l.chemistry.energy,
      best: l.chemistry.energy,
      biochemistry: 'energy',
      hardy: true,
    };
  }

  if (atmosphere.kind === 'none') {
    // Hardy life only: microbes in the liquid beneath frozen water, or, rarely, in bare rock.
    const chance = (water === 'frozen' ? l.subsurfaceIce : l.bareRock) * gravityFactor;
    return { chance, best: l.subsurfaceIce, biochemistry: 'carbon-water', hardy: true };
  }

  const chemistry = biochemistryFor(temperature);
  const base = l.chemistry[CHEMISTRY_KEYS[chemistry]];
  const air = l.atmosphere[atmosphere.kind];
  const wet = chemistry === 'carbon-water' ? l.water[water] : 1;
  const radiationFactor = radiation >= l.strongRadiation ? l.strongRadiationFactor : 1;
  return {
    chance: base * air * wet * radiationFactor * gravityFactor,
    best: base,
    biochemistry: chemistry,
    hardy: false,
  };
}

/** The biosphere of one body, on demand. */
export function generateBiosphere(
  systemSeed: Seed,
  tools: GenerationTools,
  body: Body,
  conditions: LifeConditions,
): Biosphere {
  if (conditions.bodyId !== body.id) throw new Error('conditions belong to another body');
  const rng = tools.rng(
    tools.seeds.stream(bodySeedFor(systemSeed, tools, body.id), 'life', 'biosphere'),
  );
  const r = tuning.life.richness.value;
  const s = tuning.life.spaceLife.value;

  // Every body draws the same numbers in the same order, whatever it ends up holding.
  const lifeRoll = rng.nextFloat();
  const richnessRoll = rng.nextFloat();
  const countRoll = rng.nextFloat();
  const spaceRoll = rng.nextFloat();
  const spaceCountRoll = rng.nextFloat();

  let surface: SurfaceLife | null = null;
  const odds = surfaceLifeOdds(conditions);
  if (lifeRoll < odds.chance) {
    // Hardy life is always poor life; otherwise the nearer the world is to ideal, the richer.
    const suitability = odds.hardy ? 0 : Math.min(1, odds.chance / odds.best);
    const weights = r.poor.map((p, i) => p + ((r.good[i] ?? 0) - p) * suitability);
    let index = pickIndex(weights, richnessRoll);
    if (odds.hardy) index = Math.min(index, r.hardyMax);
    const richness = BIOSPHERE_RICHNESS[index] ?? 'microbial';
    const [min, max] = r.species[index] ?? [1, 1];
    surface = {
      richness,
      biochemistry: odds.biochemistry,
      hardy: odds.hardy,
      speciesCount: min + Math.floor(countRoll * (max - min + 1)),
      habitats: habitatsFor(conditions, odds.hardy),
    };
  }

  let space: SpaceLife | null = null;
  const place = spacePlaceFor(body);
  if (place !== null) {
    const chance = place === 'atmosphere' ? s.giant : place === 'belt' ? s.belt : s.rings;
    if (spaceRoll < chance) {
      const [min, max] = s.species;
      space = { place, speciesCount: min + Math.floor(spaceCountRoll * (max - min + 1)) };
    }
  }

  const nativeLife: NativeLife =
    surface === null
      ? 'none'
      : { rating: r.nativeLife[BIOSPHERE_RICHNESS.indexOf(surface.richness)] as HabitabilityTier };
  return { bodyId: body.id, surface, space, nativeLife };
}

/**
 * How many of the world's species live in each region, in region order. Regions nearer the
 * chemistry's band and with kinder terrain hold more; the best region always holds at least one
 * species when the world bears life.
 */
export function regionSpeciesCounts(
  systemSeed: Seed,
  tools: GenerationTools,
  biosphere: Biosphere,
  regions: readonly RegionConditions[],
): number[] {
  const life = biosphere.surface;
  if (life === null || regions.length === 0) return regions.map(() => 0);
  const p = tuning.life.regionPresence.value;
  const rng = tools.rng(
    tools.seeds.stream(bodySeedFor(systemSeed, tools, biosphere.bodyId), 'life', 'regions'),
  );
  const band = bandOf(life.biochemistry);
  const presence = regions.map((region) => {
    const jitter = rng.range(p.jitter[0], p.jitter[1]);
    if (life.hardy) return Math.min(1, 0.5 * jitter);
    const terrain = p.terrain[TERRAIN_KEYS[region.terrain]];
    const outside =
      band === null ? 0 : Math.max(0, band[0] - region.temperature, region.temperature - band[1]);
    const climate = Math.exp(-outside / p.bandFalloff);
    return Math.min(1, terrain * climate * jitter);
  });
  const counts = presence.map((share) => Math.round(life.speciesCount * share));
  if (!counts.some((c) => c > 0)) {
    const best = presence.indexOf(Math.max(...presence));
    counts[best] = 1;
  }
  return counts;
}

/** How many space-dwelling species live in each of a giant's Atmosphere Layers, upper first. */
export function layerSpeciesCounts(
  biosphere: Biosphere,
  layers: readonly AtmosphereLayer[],
): number[] {
  const life = biosphere.space;
  if (life?.place !== 'atmosphere' || layers.length === 0) return layers.map(() => 0);
  // The upper and middle layers hold the fauna; the deep layer is too crushing.
  const counts = layers.map((l) => (l.depth === 'deep' ? 0 : Math.ceil(life.speciesCount / 2)));
  return counts;
}

/** The native-life factor of each region: the world's where any species live, else none. */
export function regionNativeLife(biosphere: Biosphere, counts: readonly number[]): NativeLife[] {
  return counts.map((c) => (c > 0 ? biosphere.nativeLife : 'none'));
}

function habitatsFor(conditions: LifeConditions, hardy: boolean): Habitat[] {
  if (hardy) return ['underground'];
  const out: Habitat[] = ['land', 'underground'];
  if (['lakes', 'seas', 'oceans'].includes(conditions.water)) out.splice(1, 0, 'water');
  if (conditions.atmosphere.pressure >= 0.3) out.push('air');
  return out;
}

function spacePlaceFor(body: Body): SpaceLife['place'] | null {
  if (body.type === 'gas-giant' || body.type === 'ice-giant') return 'atmosphere';
  if (body.type === 'asteroid-belt') return 'belt';
  if (body.rings) return 'rings';
  return null;
}

function pickIndex(weights: readonly number[], roll: number): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let left = roll * total;
  for (let i = 0; i < weights.length; i++) {
    left -= weights[i] ?? 0;
    if (left < 0) return i;
  }
  return weights.length - 1;
}

const TERRAIN_KEYS = {
  plains: 'plains',
  highlands: 'highlands',
  mountains: 'mountains',
  desert: 'desert',
  ice: 'ice',
  wetlands: 'wetlands',
  volcanic: 'volcanic',
  craters: 'craters',
  caverns: 'caverns',
  'ocean-shelf': 'oceanShelf',
  ocean: 'ocean',
} as const satisfies Record<Terrain, string>;
