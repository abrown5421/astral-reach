// Body physics (AR-0072, 0094 G3): real physics, simplified. Starlight and orbit set a bare
// temperature; size and type set gravity and how much atmosphere a body keeps; the atmosphere adds
// greenhouse warming and shields radiation; temperature decides whether water is ice or liquid.
// The six habitability factors and their hidden terraforming ceilings follow (0065 10a–10d).

import { generateBiosphere, type LifeConditions } from '../life/biosphere.js';
import type { Seed } from '../rng/index.js';
import { tuning } from '../tuning/index.js';
import {
  allBodies,
  bodySeedFor,
  type Body,
  type OrbitZone,
  type PlanetarySystem,
} from './bodies.js';
import {
  habitabilityParamsFromTuning,
  habitabilityTier,
  HABITABILITY_FACTORS,
  improveTier,
  rateAtmosphere,
  rateGravity,
  rateNativeLife,
  rateRadiation,
  rateTemperature,
  rateWater,
  tierIndex,
  type AtmosphereKind,
  type FactorRatings,
  type HabitabilityParams,
  type HabitabilityTier,
  type NativeLife,
  type WaterLevel,
} from './habitability.js';
import type { GenerationTools } from './shape.js';
import type { SystemStars } from './stellar.js';

export const GASES = [
  'nitrogen-oxygen',
  'nitrogen',
  'carbon-dioxide',
  'methane',
  'sulfur-dioxide',
  'hydrogen-helium',
] as const;
export type Gas = (typeof GASES)[number];

export const COMPOSITIONS = [
  'metal-rich',
  'silicate',
  'carbon-rich',
  'ice-rich',
  'gaseous',
] as const;
export type Composition = (typeof COMPOSITIONS)[number];

export interface Atmosphere {
  readonly kind: AtmosphereKind;
  /** Surface pressure in bars (Earth = 1). */
  readonly pressure: number;
  /** The main gas mix; absent when there is no atmosphere. */
  readonly gas: Gas | null;
}

export interface BodyPhysics {
  readonly bodyId: string;
  /** Bodies people could stand on; giants, belts and comets have none and are Hostile. */
  readonly surface: boolean;
  /** Surface gravity, Earth = 1 (0 for a belt). */
  readonly gravity: number;
  /** Mean surface temperature in kelvin. */
  readonly temperature: number;
  readonly atmosphere: Atmosphere;
  readonly water: WaterLevel;
  /** Surface radiation, Earth = 1. */
  readonly radiation: number;
  readonly composition: Composition;
  readonly factors: FactorRatings;
  readonly habitability: HabitabilityTier;
  /** Hidden terraforming ceilings (0065 10d): never shown directly, never worse than the factor now. */
  readonly ceilings: FactorRatings;
}

type Range = readonly [number, number];

/** Breathable needs a nitrogen-oxygen mix in this pressure range (bars). */
const BREATHABLE_PRESSURE: Range = [0.5, 3];
/** Below this pressure (bars) there is no atmosphere to speak of, and no liquid water. */
const NO_ATMOSPHERE = 0.01;
/**
 * Below this mean temperature (kelvin) a world's water is all ice; above it the warmer regions keep
 * some liquid (a mean, so set below water's 273 K freezing point). Water boils away above BOILING.
 */
const FREEZING = 253;
const BOILING = 373;
/** The bare (no greenhouse, no albedo) temperature at 1 AU from the Sun, in kelvin. */
const BARE_TEMPERATURE_AT_1AU = 278.6;

const ICY_TYPES = new Set(['ice', 'comet', 'ice-giant']);

/** Physics and habitability for every body in a planetary system, by body ID. */
export function generateBodyPhysics(
  systemSeed: Seed,
  tools: GenerationTools,
  stars: SystemStars,
  system: PlanetarySystem,
  /** The native-life factor from a body's conditions: its biosphere (AR-0082) unless replaced. */
  nativeLife: (body: Body, conditions: LifeConditions) => NativeLife = (body, conditions) =>
    generateBiosphere(systemSeed, tools, body, conditions).nativeLife,
  habitability: HabitabilityParams = habitabilityParamsFromTuning(),
): Map<string, BodyPhysics> {
  const out = new Map<string, BodyPhysics>();
  for (const planet of system.bodies) {
    out.set(
      planet.id,
      bodyPhysics(systemSeed, tools, stars, planet, planet, nativeLife, habitability),
    );
    for (const moon of planet.moons) {
      out.set(
        moon.id,
        bodyPhysics(systemSeed, tools, stars, moon, planet, nativeLife, habitability),
      );
    }
  }
  if (out.size !== allBodies(system).length) throw new Error('duplicate body IDs');
  return out;
}

function bodyPhysics(
  systemSeed: Seed,
  tools: GenerationTools,
  stars: SystemStars,
  body: Body,
  /** The body itself, or a moon's planet: what sets the distance from the stars. */
  orbiter: Body,
  nativeLife: (body: Body, conditions: LifeConditions) => NativeLife,
  habitability: HabitabilityParams,
): BodyPhysics {
  const g = tuning.generation;
  const rng = tools.rng(
    tools.seeds.stream(bodySeedFor(systemSeed, tools, body.id), 'body', 'physics'),
  );
  const logRange = ([min, max]: Range) => Math.exp(rng.range(Math.log(min), Math.log(max)));
  const isGiant = body.type === 'gas-giant' || body.type === 'ice-giant';
  const surface = !isGiant && body.type !== 'asteroid-belt' && body.type !== 'comet';
  const icy = ICY_TYPES.has(body.type);

  // Starlight: brightness over distance squared (Earth = 1).
  const flux = stars.centralBrightness / orbiter.orbit ** 2;
  const albedo = rng.range(...(icy ? g.albedo.value.icy : g.albedo.value.rocky));
  const bare = BARE_TEMPERATURE_AT_1AU * flux ** 0.25 * (1 - albedo) ** 0.25;

  const gravity = body.radius > 0 ? body.mass / body.radius ** 2 : 0;
  const water = waterAbundance(body, rng.range.bind(rng), g.waterAbundance.value);

  const zone = stars.habitableZone;
  const inHabitableZone = orbiter.orbit >= zone.inner && orbiter.orbit <= zone.outer;
  const atmosphere = makeAtmosphere(
    body,
    orbiter.zone,
    inHabitableZone,
    bare,
    water,
    rng,
    logRange,
  );
  const greenhouse = g.greenhouse.value;
  const gasFactor = atmosphere.gas === null ? 0 : greenhouse[GAS_KEYS[atmosphere.gas]];
  const temperature =
    bare * (1 + greenhouse.strength * gasFactor * Math.log(1 + atmosphere.pressure));

  const r = g.radiation.value;
  const activity = stars.primary.highRadiation
    ? r.highRadiation
    : stars.primary.flares
      ? r.flares
      : 1;
  const field = body.mass >= r.magneticFieldMass ? 0.5 : 1;
  // Earth (flux 1, a field, 1 bar) comes out at 1.
  const radiation = 4 * activity * flux * field * (1 / (1 + atmosphere.pressure));

  const waterLevel = levelOf(water, temperature, atmosphere.pressure, g.waterLevels.value);
  const composition = compositionOf(body, rng);

  const life = nativeLife(body, {
    bodyId: body.id,
    surface,
    gravity,
    temperature,
    atmosphere,
    water: waterLevel,
    radiation,
  });
  const factors: FactorRatings = surface
    ? {
        gravity: rateGravity(gravity, habitability),
        temperature: rateTemperature(temperature, habitability),
        atmosphere: rateAtmosphere(atmosphere.kind, atmosphere.pressure, habitability),
        water: rateWater(waterLevel),
        radiation: rateRadiation(radiation, habitability),
        nativeLife: rateNativeLife(life),
      }
    : allHostile();
  const tier = habitabilityTier(factors);

  // Hidden ceilings: seeded steps better than now. Gravity can't be terraformed; bodies without
  // a surface stay Hostile.
  const ceilings = Object.fromEntries(
    HABITABILITY_FACTORS.map((factor) => {
      const steps = rng.weightedPick([0, 1, 2, 3, 4], (n) => habitability.ceilingSteps[n] ?? 0);
      const now = factors[factor];
      return [factor, !surface || factor === 'gravity' ? now : improveTier(now, steps)];
    }),
  ) as Record<keyof FactorRatings, HabitabilityTier>;

  return {
    bodyId: body.id,
    surface,
    gravity,
    temperature,
    atmosphere,
    water: waterLevel,
    radiation,
    composition,
    factors,
    habitability: tier,
    ceilings,
  };
}

const GAS_KEYS = {
  'nitrogen-oxygen': 'nitrogenOxygen',
  nitrogen: 'nitrogen',
  'carbon-dioxide': 'carbonDioxide',
  methane: 'methane',
  'sulfur-dioxide': 'sulfurDioxide',
  'hydrogen-helium': 'hydrogenHelium',
} as const;

function allHostile(): FactorRatings {
  return {
    gravity: 'hostile',
    temperature: 'hostile',
    atmosphere: 'hostile',
    water: 'hostile',
    radiation: 'hostile',
    nativeLife: 'hostile',
  };
}

function waterAbundance(
  body: Body,
  range: (min: number, max: number) => number,
  ranges: typeof tuning.generation.waterAbundance.value,
): number {
  if (body.type === 'gas-giant' || body.type === 'ice-giant') return 0;
  if (body.type === 'ocean') return range(...ranges.ocean);
  if (ICY_TYPES.has(body.type)) return range(...ranges.icy);
  return range(...ranges[body.zone]);
}

interface Draws {
  readonly range: (min: number, max: number) => number;
  readonly chance: (p: number) => boolean;
  readonly weightedPick: <T>(items: readonly T[], weight: (item: T) => number) => T;
}

function makeAtmosphere(
  body: Body,
  zone: OrbitZone,
  inHabitableZone: boolean,
  bare: number,
  water: number,
  rng: Draws,
  logRange: (range: Range) => number,
): Atmosphere {
  const a = tuning.generation.atmosphere.value;
  if (body.type === 'gas-giant' || body.type === 'ice-giant') {
    return { kind: 'toxic', pressure: 1000, gas: 'hydrogen-helium' };
  }
  if (body.type === 'asteroid-belt' || body.type === 'comet' || body.mass < a.minMass) {
    return { kind: 'none', pressure: 0, gas: null };
  }
  let pressure = body.mass ** 1.3 * logRange(a.pressureSpread);
  if (bare > a.stripTemperature) pressure *= 0.1;
  if (pressure < NO_ATMOSPHERE) return { kind: 'none', pressure: 0, gas: null };

  const oxygen = inHabitableZone && water >= 0.15 && rng.chance(a.oxygenChance);
  if (oxygen) {
    const kind: AtmosphereKind =
      pressure < BREATHABLE_PRESSURE[0]
        ? 'thin'
        : pressure <= BREATHABLE_PRESSURE[1]
          ? 'breathable'
          : 'toxic';
    return { kind, pressure, gas: 'nitrogen-oxygen' };
  }
  const mix = tuning.generation.atmosphereMix.value[zone];
  const gas = rng.weightedPick(
    ['nitrogen', 'carbon-dioxide', 'methane', 'sulfur-dioxide'] as const,
    (g) => mix[GAS_KEYS[g] as keyof typeof mix],
  );
  // Thin inert nitrogen is only thin; anything else without oxygen can't be breathed.
  const kind: AtmosphereKind =
    gas === 'nitrogen' && pressure < BREATHABLE_PRESSURE[0] ? 'thin' : 'toxic';
  return { kind, pressure, gas };
}

function levelOf(
  abundance: number,
  temperature: number,
  pressure: number,
  [none, trace, lakes, seas]: readonly [number, number, number, number],
): WaterLevel {
  if (abundance < none) return 'none';
  if (temperature < FREEZING) return abundance < trace ? 'trace' : 'frozen';
  // Too hot, or too little air to keep it liquid: only traces remain.
  if (temperature > BOILING || pressure < NO_ATMOSPHERE) return 'trace';
  if (abundance < trace) return 'trace';
  if (abundance < lakes) return 'lakes';
  if (abundance < seas) return 'seas';
  return 'oceans';
}

function compositionOf(body: Body, rng: Draws): Composition {
  if (body.type === 'gas-giant' || body.type === 'ice-giant') return 'gaseous';
  if (ICY_TYPES.has(body.type) || body.type === 'ocean') return 'ice-rich';
  const c = tuning.generation.composition.value;
  const weights =
    body.parentId === null && body.type !== 'dwarf' && body.type !== 'asteroid-belt'
      ? c.rocky
      : c.small;
  return rng.weightedPick(['metal-rich', 'silicate', 'carbon-rich'] as const, (k) =>
    k === 'metal-rich'
      ? weights.metalRich
      : k === 'silicate'
        ? weights.silicate
        : weights.carbonRich,
  );
}

/** True when every factor's ceiling is at least as good as the factor now. */
export function ceilingsHold(physics: BodyPhysics): boolean {
  return HABITABILITY_FACTORS.every(
    (factor) => tierIndex(physics.ceilings[factor]) <= tierIndex(physics.factors[factor]),
  );
}
