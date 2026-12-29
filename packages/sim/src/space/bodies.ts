// Planetary systems (AR-0071, 0094 G3, 0054 8a): each system's bodies in orbit order, from its seed.
//
// Orbits are spaced geometrically between an inner edge (set by the central brightness, the star's
// size and any close companion) and an outer edge (set by the main star's mass, and cut short by a
// wide companion). Each orbit may hold a body whose type follows its zone: hot inside the habitable
// zone, temperate out to the snow line, cold beyond. Each body then sizes itself, its moons and its
// rings from its own seed, so one body never shifts another.
//
// Units: orbits in astronomical units (around the system's stars, or around the planet for moons),
// radius in Earth radii, mass in Earth masses. Periods are game time (0013).

import type { Seed } from '../rng/index.js';
import { gameYears, type GameDuration } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import type { GenerationTools } from './shape.js';
import type { SystemStars } from './stellar.js';

export const BODY_TYPES = [
  'rocky',
  'super-earth',
  'ocean',
  'ice',
  'gas-giant',
  'ice-giant',
  'dwarf',
  'asteroid-belt',
  'comet',
] as const;
export type BodyType = (typeof BODY_TYPES)[number];

/** Types that can sit in an orbit slot (comets come separately). */
const SLOT_TYPES = BODY_TYPES.slice(0, 8) as readonly Exclude<BodyType, 'comet'>[];

/** Bodies that are planets: what "large planets" (0054 8a) are chosen from. */
export const PLANET_TYPES: readonly BodyType[] = [
  'rocky',
  'super-earth',
  'ocean',
  'ice',
  'gas-giant',
  'ice-giant',
];

export type OrbitZone = 'hot' | 'temperate' | 'cold';

export interface Body {
  /** Stable within the system: `b<n>` for planets and belts, `b<n>-m<k>` for moons, `c<n>` for comets. */
  readonly id: string;
  readonly type: BodyType;
  /** The planet a moon circles; null for bodies circling the system's stars. */
  readonly parentId: string | null;
  /** Orbit distance in AU: from the stars, or from the planet for a moon. A comet's is its average. */
  readonly orbit: number;
  readonly orbitalPeriod: GameDuration;
  /** The zone of the orbit (a moon shares its planet's). */
  readonly zone: OrbitZone;
  /** Earth radii; 0 for a belt. */
  readonly radius: number;
  /** Earth masses; a belt's is its total. */
  readonly mass: number;
  readonly rings: boolean;
  /** Known on arrival: the large planets. Everything else must be found by scanning (0054 8a). */
  readonly knownOnArrival: boolean;
  readonly moons: readonly Body[];
}

export interface PlanetarySystem {
  /** Planets, belts and comets circling the stars, nearest first; moons hang off their planets. */
  readonly bodies: readonly Body[];
  readonly innerEdge: number;
  readonly outerEdge: number;
  readonly snowLine: number;
}

type Range = readonly [number, number];
type Weights = Readonly<Record<Exclude<BodyType, 'comet'>, number>>;

export interface BodyParams {
  readonly orbitInnerEdge: number;
  readonly orbitInnerEdgeMin: number;
  readonly orbitOuterEdge: number;
  readonly orbitSpacing: Range;
  readonly orbitFillChance: number;
  readonly maxPlanets: number;
  readonly emptySystemChance: number;
  readonly snowLine: number;
  readonly typeWeights: Readonly<Record<OrbitZone, Weights>>;
  readonly radius: Readonly<
    Record<'rocky' | 'super-earth' | 'ocean' | 'ice' | 'dwarf' | 'comet', Range>
  >;
  readonly mass: Readonly<Record<'gas-giant' | 'ice-giant' | 'asteroid-belt', Range>>;
  readonly moonCount: Readonly<Record<Exclude<BodyType, 'asteroid-belt' | 'comet'>, Range>>;
  readonly giantMoonRadius: Range;
  readonly moonRadiusShare: Range;
  readonly ringChance: {
    readonly gasGiant: number;
    readonly iceGiant: number;
    readonly other: number;
  };
  readonly cometSlots: number;
  readonly cometChance: number;
  readonly cometOrbit: Range;
  readonly knownOnArrivalMinRadius: number;
  readonly iceMoonChance: number;
}

let fromTuning: BodyParams | undefined;

/** The body numbers from the tuning module (made once: tuning is frozen). */
export function bodyParamsFromTuning(): BodyParams {
  fromTuning ??= readTuning();
  return fromTuning;
}

function readTuning(): BodyParams {
  const g = tuning.generation;
  const weights = (w: typeof g.bodyTypeWeights.value.hot): Weights => ({
    rocky: w.rocky,
    'super-earth': w.superEarth,
    ocean: w.ocean,
    ice: w.ice,
    'gas-giant': w.gasGiant,
    'ice-giant': w.iceGiant,
    dwarf: w.dwarf,
    'asteroid-belt': w.asteroidBelt,
  });
  const r = g.bodyRadius.value;
  const m = g.bodyMass.value;
  const moons = g.moonCount.value;
  return {
    orbitInnerEdge: g.orbitInnerEdge.value,
    orbitInnerEdgeMin: g.orbitInnerEdgeMin.value,
    orbitOuterEdge: g.orbitOuterEdge.value,
    orbitSpacing: g.orbitSpacing.value,
    orbitFillChance: g.orbitFillChance.value,
    maxPlanets: g.maxPlanets.value,
    emptySystemChance: g.emptySystemChance.value,
    snowLine: g.snowLine.value,
    typeWeights: {
      hot: weights(g.bodyTypeWeights.value.hot),
      temperate: weights(g.bodyTypeWeights.value.temperate),
      cold: weights(g.bodyTypeWeights.value.cold),
    },
    radius: {
      rocky: r.rocky,
      'super-earth': r.superEarth,
      ocean: r.ocean,
      ice: r.ice,
      dwarf: r.dwarf,
      comet: r.comet,
    },
    mass: { 'gas-giant': m.gasGiant, 'ice-giant': m.iceGiant, 'asteroid-belt': m.asteroidBelt },
    moonCount: {
      rocky: moons.rocky,
      'super-earth': moons.superEarth,
      ocean: moons.ocean,
      ice: moons.ice,
      'gas-giant': moons.gasGiant,
      'ice-giant': moons.iceGiant,
      dwarf: moons.dwarf,
    },
    giantMoonRadius: g.giantMoonRadius.value,
    moonRadiusShare: g.moonRadiusShare.value,
    ringChance: g.ringChance.value,
    cometSlots: g.cometSlots.value,
    cometChance: g.cometChance.value,
    cometOrbit: g.cometOrbit.value,
    knownOnArrivalMinRadius: g.knownOnArrivalMinRadius.value,
    iceMoonChance: g.iceMoonChance.value,
  };
}

/** One solar radius in AU. */
const SOLAR_RADIUS_AU = 0.00465;
/** One Earth radius in AU. */
const EARTH_RADIUS_AU = 4.26e-5;
/** One Earth mass in solar masses. */
const EARTH_MASS_SOLAR = 3.003e-6;

/** Mass (Earth masses) of a solid body from its radius and type: rock is denser than ice. */
export function solidMass(type: BodyType, radius: number): number {
  switch (type) {
    case 'rocky':
    case 'super-earth':
      // Small rocky bodies follow constant density; larger ones compress (Earth-like scaling).
      return radius < 0.5 ? 0.6 * radius ** 3 : radius ** 3.7;
    case 'ocean':
      return 0.7 * radius ** 3.5;
    case 'ice':
      return 0.3 * radius ** 3;
    case 'dwarf':
      return 0.35 * radius ** 3;
    case 'comet':
      return 0.1 * radius ** 3;
    default:
      throw new Error(`${type} is not a solid body type.`);
  }
}

/** Radius (Earth radii) of a giant from its mass: giants barely grow as they gain mass. */
export function giantRadius(type: 'gas-giant' | 'ice-giant', mass: number): number {
  return type === 'gas-giant' ? 11.2 * (mass / 318) ** 0.06 : 3.9 * (mass / 15) ** 0.3;
}

/** Orbital period from orbit (AU) and the mass it circles (solar masses): Kepler's third law. */
export function orbitalPeriodFor(orbit: number, centralMass: number): GameDuration {
  return gameYears(Math.sqrt(orbit ** 3 / centralMass));
}

/** A body's seed, from its system's seed and its ID (AR-0002). */
export function bodySeedFor(systemSeed: Seed, tools: GenerationTools, bodyId: string): Seed {
  return tools.seeds.body(systemSeed, bodyId);
}

/** Every body in a system, moons right after their planet. */
export function allBodies(system: PlanetarySystem): Body[] {
  return system.bodies.flatMap((body) => [body, ...body.moons]);
}

/** The planetary system of a star system, from its seed and its stars (`generateSystemStars`). */
export function generatePlanetarySystem(
  systemSeed: Seed,
  tools: GenerationTools,
  stars: SystemStars,
  params: BodyParams = bodyParamsFromTuning(),
): PlanetarySystem {
  const layout = tools.rng(tools.seeds.stream(systemSeed, 'bodies', 'layout'));
  const brightnessRoot = Math.sqrt(stars.centralBrightness);
  const centralMass =
    stars.primary.mass +
    stars.companions.filter((c) => c.close).reduce((sum, c) => sum + c.mass, 0);
  const closest = stars.companions.find((c) => c.close)?.separation ?? 0;
  const widest = stars.companions.find((c) => !c.close)?.separation ?? Infinity;

  const innerEdge = Math.max(
    params.orbitInnerEdgeMin,
    params.orbitInnerEdge * brightnessRoot,
    3 * stars.primary.radius * SOLAR_RADIUS_AU,
    3 * closest,
  );
  const outerEdge = Math.min(params.orbitOuterEdge * stars.primary.mass, widest / 3);
  const snowLine = params.snowLine * brightnessRoot;
  const zoneOf = (orbit: number): OrbitZone =>
    orbit < stars.habitableZone.inner ? 'hot' : orbit < snowLine ? 'temperate' : 'cold';

  const bodies: Body[] = [];
  const empty = layout.chance(params.emptySystemChance);
  let orbit = innerEdge;
  let index = 0;
  while (!empty && orbit <= outerEdge && index < params.maxPlanets) {
    if (layout.chance(params.orbitFillChance)) {
      const zone = zoneOf(orbit);
      const weights = params.typeWeights[zone];
      const type = layout.weightedPick(SLOT_TYPES, (t) => weights[t]);
      index++;
      const id = `b${index}`;
      bodies.push(makeBody(systemSeed, tools, params, { id, type, orbit, zone, centralMass }));
    }
    orbit *= layout.range(...params.orbitSpacing);
  }

  const comets: Body[] = [];
  for (let slot = 0; slot < params.cometSlots; slot++) {
    // Every system keeps at least one body (a lone comet), so residual Nutrillium ore always has
    // somewhere to be (0022). The chance is drawn either way, so no other system changes.
    const lone = slot === params.cometSlots - 1 && bodies.length === 0 && comets.length === 0;
    if (!layout.chance(params.cometChance) && !lone) continue;
    const cometOrbit = Math.max(innerEdge, outerEdge) * layout.range(...params.cometOrbit);
    const id = `c${comets.length + 1}`;
    comets.push(
      makeBody(systemSeed, tools, params, {
        id,
        type: 'comet',
        orbit: cometOrbit,
        zone: zoneOf(cometOrbit),
        centralMass,
      }),
    );
  }

  return {
    bodies: [...bodies, ...comets].sort((a, b) => a.orbit - b.orbit || (a.id < b.id ? -1 : 1)),
    innerEdge,
    outerEdge,
    snowLine,
  };
}

interface Placement {
  readonly id: string;
  readonly type: BodyType;
  readonly orbit: number;
  readonly zone: OrbitZone;
  readonly centralMass: number;
}

function makeBody(
  systemSeed: Seed,
  tools: GenerationTools,
  params: BodyParams,
  { id, type, orbit, zone, centralMass }: Placement,
): Body {
  const rng = tools.rng(tools.seeds.stream(bodySeedFor(systemSeed, tools, id), 'body', 'main'));
  const logRange = ([min, max]: Range) => Math.exp(rng.range(Math.log(min), Math.log(max)));

  let radius: number;
  let mass: number;
  if (type === 'gas-giant' || type === 'ice-giant') {
    mass = logRange(params.mass[type]);
    radius = giantRadius(type, mass);
  } else if (type === 'asteroid-belt') {
    mass = logRange(params.mass['asteroid-belt']);
    radius = 0;
  } else {
    radius = rng.range(...params.radius[type]);
    mass = solidMass(type, radius);
  }

  const isGiant = type === 'gas-giant' || type === 'ice-giant';
  const rings =
    type !== 'asteroid-belt' &&
    type !== 'comet' &&
    rng.chance(
      type === 'gas-giant'
        ? params.ringChance.gasGiant
        : type === 'ice-giant'
          ? params.ringChance.iceGiant
          : params.ringChance.other,
    );

  const moons: Body[] = [];
  if (type !== 'asteroid-belt' && type !== 'comet') {
    const [fewest, most] = params.moonCount[type];
    const count = rng.nextInt(fewest, most);
    const planetMassSolar = mass * EARTH_MASS_SOLAR;
    // Moons start a few planet radii out (past any rings) and spread out geometrically.
    let moonOrbit = radius * EARTH_RADIUS_AU * (isGiant ? 4 : 10);
    for (let k = 1; k <= count; k++) {
      moonOrbit *= rng.range(...params.orbitSpacing);
      const moonRadius = isGiant
        ? rng.range(...params.giantMoonRadius)
        : radius * rng.range(...params.moonRadiusShare);
      const moonType: BodyType =
        zone === 'cold' || rng.chance(params.iceMoonChance) ? 'ice' : 'rocky';
      moons.push({
        id: `${id}-m${k}`,
        type: moonType,
        parentId: id,
        orbit: moonOrbit,
        orbitalPeriod: orbitalPeriodFor(moonOrbit, planetMassSolar),
        zone,
        radius: moonRadius,
        mass: solidMass(moonType, moonRadius),
        rings: false,
        knownOnArrival: false,
        moons: [],
      });
    }
  }

  return {
    id,
    type,
    parentId: null,
    orbit,
    orbitalPeriod: orbitalPeriodFor(orbit, centralMass),
    zone,
    radius,
    mass,
    rings,
    knownOnArrival: PLANET_TYPES.includes(type) && radius >= params.knownOnArrivalMinRadius,
    moons,
  };
}
