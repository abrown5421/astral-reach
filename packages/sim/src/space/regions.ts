// Regions (AR-0073, 0065 10e): each world with a surface is split into a handful of seeded regions,
// each with terrain, climate and hazards, and a map of which regions border which. Every body has a
// few Orbital Slots; gas and ice giants have Atmosphere Layers instead of regions.
//
// Regions are generated only when a body is looked at in detail, so this stays cheap: a few dozen
// draws and a small neighbor search per body, from the body's own seed, never stored (rule 6).
//
// Region centers are spread over the globe with a seeded, jittered spiral (even spacing, so the
// latitude bands get their fair share), then each region borders its nearest neighbors. Deposits
// arrive with AR-0074 and native life with E08.

import {
  generateBiosphere,
  regionNativeLife,
  regionSpeciesCounts,
  type RegionConditions,
} from '../life/biosphere.js';
import type { Rng, Seed } from '../rng/index.js';
import { tuning } from '../tuning/index.js';
import { bodySeedFor, type Body } from './bodies.js';
import { tierIndex, type NativeLife } from './habitability.js';
import type { BodyPhysics } from './physics.js';
import type { GenerationTools } from './shape.js';

export const TERRAINS = [
  'plains',
  'highlands',
  'mountains',
  'desert',
  'ice',
  'wetlands',
  'volcanic',
  'craters',
  'caverns',
  'ocean-shelf',
  'ocean',
] as const;
export type Terrain = (typeof TERRAINS)[number];

/** Terrain a colony can't build on directly; every world keeps at least one other region. */
export const WATER_TERRAINS: ReadonlySet<Terrain> = new Set(['ocean-shelf', 'ocean']);

export const CLIMATES = ['frozen', 'cold', 'temperate', 'hot', 'scorching'] as const;
export type Climate = (typeof CLIMATES)[number];

export const LATITUDE_BANDS = ['equatorial', 'mid-latitude', 'polar'] as const;
export type LatitudeBand = (typeof LATITUDE_BANDS)[number];

export const HAZARDS = [
  'quakes',
  'volcanism',
  'storms',
  'flooding',
  'cave-ins',
  'radiation',
  'toxic-air',
  'extreme-heat',
  'extreme-cold',
] as const;
export type Hazard = (typeof HAZARDS)[number];

export const LAYER_DEPTHS = ['upper', 'middle', 'deep'] as const;
export type LayerDepth = (typeof LAYER_DEPTHS)[number];

export interface Region {
  /** `r1`, `r2`, … within the body. */
  readonly id: string;
  /** Share of the body's surface, 0 to 1; a body's shares sum to 1. */
  readonly areaShare: number;
  /** Latitude of the region's center in degrees (−90 to 90). */
  readonly latitude: number;
  readonly band: LatitudeBand;
  readonly terrain: Terrain;
  /** Typical temperature in kelvin. */
  readonly temperature: number;
  readonly climate: Climate;
  /** In HAZARDS order. */
  readonly hazards: readonly Hazard[];
  readonly nativeLife: NativeLife;
  /** IDs of the regions this one borders, in ID order. */
  readonly neighbors: readonly string[];
}

export interface OrbitalSlot {
  /** `o1`, `o2`, … within the body. */
  readonly id: string;
}

export interface AtmosphereLayer {
  /** `l1` (upper) to `l3` (deep). */
  readonly id: string;
  readonly depth: LayerDepth;
  /** Bars. */
  readonly pressure: number;
  /** Kelvin. */
  readonly temperature: number;
}

export interface BodyRegions {
  readonly bodyId: string;
  /** Empty for bodies without a surface (giants, belts, comets). */
  readonly regions: readonly Region[];
  readonly orbitalSlots: readonly OrbitalSlot[];
  /** Only gas and ice giants have these. */
  readonly atmosphereLayers: readonly AtmosphereLayer[];
}

/**
 * A giant's temperature rises with pressure roughly as P^0.28 (adiabatic, for a hydrogen mix),
 * starting from its mean (cloud-top) temperature at 1 bar.
 */
const ADIABATIC_EXPONENT = 0.28;

/** Regions, Orbital Slots and Atmosphere Layers for one body. */
export function generateBodyRegions(
  systemSeed: Seed,
  tools: GenerationTools,
  body: Body,
  physics: BodyPhysics,
  /** Each region's native-life factor, in region order: from the body's biosphere (AR-0082) unless replaced. */
  nativeLife: (regions: readonly RegionConditions[]) => readonly NativeLife[] = (regions) => {
    const biosphere = generateBiosphere(systemSeed, tools, body, physics);
    return regionNativeLife(biosphere, regionSpeciesCounts(systemSeed, tools, biosphere, regions));
  },
): BodyRegions {
  if (physics.bodyId !== body.id) throw new Error('physics belongs to another body');
  const rng = tools.rng(
    tools.seeds.stream(bodySeedFor(systemSeed, tools, body.id), 'body', 'regions'),
  );
  const giant = body.type === 'gas-giant' || body.type === 'ice-giant';
  const orbitalSlots = slots(rng, body, giant);
  const atmosphereLayers = giant ? layers(rng, physics) : [];
  const regions = physics.surface ? surfaceRegions(rng, body, physics, nativeLife) : [];
  return { bodyId: body.id, regions, orbitalSlots, atmosphereLayers };
}

function slots(rng: Rng, body: Body, giant: boolean): OrbitalSlot[] {
  const c = tuning.generation.orbitalSlots.value;
  const [min, max] = giant
    ? c.giant
    : body.type === 'asteroid-belt'
      ? c.belt
      : body.type === 'comet'
        ? c.comet
        : body.parentId !== null
          ? c.moon
          : body.type === 'dwarf'
            ? c.dwarf
            : c.planet;
  const count = rng.nextInt(min, max);
  return Array.from({ length: count }, (_, i) => ({ id: `o${String(i + 1)}` }));
}

function layers(rng: Rng, physics: BodyPhysics): AtmosphereLayer[] {
  const ranges = tuning.generation.atmosphereLayers.value;
  return LAYER_DEPTHS.map((depth, i) => {
    const [min, max] = ranges[i] ?? ranges[0];
    const pressure = Math.exp(rng.range(Math.log(min), Math.log(max)));
    return {
      id: `l${String(i + 1)}`,
      depth,
      pressure,
      temperature: physics.temperature * Math.max(1, pressure) ** ADIABATIC_EXPONENT,
    };
  });
}

/** How many regions a body of this radius has. */
export function regionCountRange(radius: number): readonly [number, number] {
  const bands = tuning.generation.regionCount.value;
  const band = bands.find((b) => radius <= b.maxRadius) ?? bands[bands.length - 1];
  if (band === undefined) throw new Error('no region count bands');
  return band.count;
}

export function bandFor(latitude: number): LatitudeBand {
  const a = Math.abs(latitude);
  return a < 30 ? 'equatorial' : a < 60 ? 'mid-latitude' : 'polar';
}

export function climateFor(temperature: number): Climate {
  const [frozen, cold, temperate, hot] = tuning.generation.climate.value.bands;
  if (temperature < frozen) return 'frozen';
  if (temperature < cold) return 'cold';
  if (temperature <= temperate) return 'temperate';
  if (temperature <= hot) return 'hot';
  return 'scorching';
}

/** A region's typical temperature: the body's mean, shifted by latitude, evened out by thick air. */
export function regionTemperature(physics: BodyPhysics, band: LatitudeBand): number {
  const c = tuning.generation.climate.value;
  const offset = c.latitudeOffset[LATITUDE_BANDS.indexOf(band)] ?? 0;
  const swing = c.airlessSwing / (1 + physics.atmosphere.pressure / c.evenPressure);
  return Math.max(3, physics.temperature + offset * swing);
}

interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

function surfaceRegions(
  rng: Rng,
  body: Body,
  physics: BodyPhysics,
  nativeLife: (regions: readonly RegionConditions[]) => readonly NativeLife[],
): Region[] {
  const g = tuning.generation;
  const [min, max] = regionCountRange(body.radius);
  const count = Math.max(1, rng.nextInt(min, max));

  // A jittered spiral: z evenly spaced (equal-area bands), longitudes by the golden angle.
  const golden = Math.PI * (3 - Math.sqrt(5));
  const spin = rng.range(0, 2 * Math.PI);
  const points: Point[] = [];
  for (let i = 0; i < count; i++) {
    const jitter = count === 1 ? 0 : rng.range(-0.4, 0.4);
    const z = Math.max(-1, Math.min(1, 1 - (2 * (i + 0.5 + jitter)) / count));
    const r = Math.sqrt(1 - z * z);
    const lon = spin + i * golden;
    points.push({ x: r * Math.cos(lon), y: r * Math.sin(lon), z });
  }

  const [areaMin, areaMax] = g.regionArea.value;
  const sizes = points.map(() => rng.range(areaMin, areaMax));
  const totalSize = sizes.reduce((a, b) => a + b, 0);

  const drafts = points.map((p, i) => {
    const latitude = (Math.asin(p.z) * 180) / Math.PI;
    const band = bandFor(latitude);
    const temperature = regionTemperature(physics, band);
    const climate = climateFor(temperature);
    return {
      id: `r${String(i + 1)}`,
      areaShare: (sizes[i] ?? 0) / totalSize,
      latitude,
      band,
      temperature,
      climate,
      terrain: pickTerrain(rng, physics, climate),
    };
  });

  // Every world keeps somewhere to land: the largest region turns to land if all are water.
  if (drafts.every((d) => WATER_TERRAINS.has(d.terrain))) {
    const largest = drafts.reduce((a, b) => (b.areaShare > a.areaShare ? b : a));
    largest.terrain = pickLand(rng, physics, largest.climate);
  }

  const neighbors = adjacency(points, g.regionNeighbors.value);
  const life = nativeLife(drafts);
  return drafts.map((d, i) => ({
    ...d,
    hazards: hazardsFor(rng, physics, d.terrain, d.climate),
    nativeLife: life[i] ?? 'none',
    neighbors: [...(neighbors[i] ?? [])].sort((a, b) => a - b).map((n) => `r${String(n + 1)}`),
  }));
}

function pickTerrain(rng: Rng, physics: BodyPhysics, climate: Climate): Terrain {
  const t = tuning.generation.terrain.value;
  const water = physics.water;
  const chance =
    water === 'frozen' || water === 'lakes' || water === 'seas' || water === 'oceans'
      ? t.waterChance[water]
      : 0;
  if (chance > 0 && rng.chance(chance)) {
    if (water === 'frozen' || climate === 'frozen') return 'ice';
    return rng.chance(t.shelfShare) ? 'ocean-shelf' : 'ocean';
  }
  return pickLand(rng, physics, climate);
}

const LAND = [
  'plains',
  'highlands',
  'mountains',
  'desert',
  'ice',
  'wetlands',
  'volcanic',
  'craters',
  'caverns',
] as const;

function pickLand(rng: Rng, physics: BodyPhysics, climate: Climate): Terrain {
  const t = tuning.generation.terrain.value;
  const airless = physics.atmosphere.kind === 'none';
  const dry = physics.water === 'none' || physics.water === 'trace';
  const liquid =
    physics.water === 'lakes' || physics.water === 'seas' || physics.water === 'oceans';
  const warm = climate === 'hot' || climate === 'scorching';
  const weightOf = (terrain: (typeof LAND)[number]): number => {
    const base = t.weights[terrain];
    switch (terrain) {
      case 'craters':
        return airless ? base * t.airlessCraters : base;
      case 'desert':
        return airless ? 0 : dry ? base * t.dryDesert : base;
      case 'wetlands':
        return liquid && (climate === 'temperate' || climate === 'hot') ? base : 0;
      case 'ice': {
        if (physics.water === 'none' || warm) return 0;
        const frozen = climate === 'frozen' ? t.frozenIce : 1;
        const icy = physics.composition === 'ice-rich' ? t.icyBodyIce : 1;
        return base * frozen * icy;
      }
      case 'volcanic':
        return physics.temperature >= t.volcanicTemperature ? base * t.hotVolcanic : base;
      default:
        return base;
    }
  };
  return rng.weightedPick(LAND, weightOf);
}

function hazardsFor(rng: Rng, physics: BodyPhysics, terrain: Terrain, climate: Climate): Hazard[] {
  const h = tuning.generation.hazards.value;
  const out = new Set<Hazard>();
  const rugged = terrain === 'mountains' || terrain === 'volcanic';
  // Draw every chance in a fixed order so one region's terrain never shifts another's draws.
  const quakes = rng.chance(rugged ? h.quakesRugged : h.quakes);
  const pressure = physics.atmosphere.pressure;
  const storms =
    pressure >= h.stormPressure &&
    rng.chance(pressure >= h.thickAirPressure ? h.stormsThickAir : h.storms);
  const flooding = (terrain === 'wetlands' || terrain === 'ocean-shelf') && rng.chance(h.flooding);
  if (quakes) out.add('quakes');
  if (terrain === 'volcanic') out.add('volcanism');
  if (storms) out.add('storms');
  if (flooding) out.add('flooding');
  if (terrain === 'caverns') out.add('cave-ins');
  if (tierIndex(physics.factors.radiation) >= tierIndex('marginal')) out.add('radiation');
  if (physics.atmosphere.kind === 'toxic') out.add('toxic-air');
  if (climate === 'scorching') out.add('extreme-heat');
  if (climate === 'frozen') out.add('extreme-cold');
  return HAZARDS.filter((hazard) => out.has(hazard));
}

/** Each region borders its k nearest; then separate groups are joined at their closest pair. */
function adjacency(points: readonly Point[], k: number): Set<number>[] {
  const n = points.length;
  const sets = points.map(() => new Set<number>());
  const link = (a: number, b: number) => {
    sets[a]?.add(b);
    sets[b]?.add(a);
  };
  const closeness = (a: number, b: number): number => {
    const p = points[a];
    const q = points[b];
    if (p === undefined || q === undefined) return -Infinity;
    return p.x * q.x + p.y * q.y + p.z * q.z;
  };
  for (let i = 0; i < n; i++) {
    const others = [...Array(n).keys()]
      .filter((j) => j !== i)
      .sort((a, b) => closeness(i, b) - closeness(i, a) || a - b);
    for (const j of others.slice(0, k)) link(i, j);
  }
  // Join groups until one remains: grow from region 0, linking the closest outside region each time.
  for (;;) {
    const reached = new Set<number>([0]);
    const queue = [0];
    for (let q = queue.shift(); q !== undefined; q = queue.shift()) {
      for (const m of sets[q] ?? []) {
        if (!reached.has(m)) {
          reached.add(m);
          queue.push(m);
        }
      }
    }
    if (reached.size >= n) return sets;
    let best: [number, number] | null = null;
    let bestCloseness = -Infinity;
    for (const a of reached) {
      for (let b = 0; b < n; b++) {
        if (reached.has(b)) continue;
        const c = closeness(a, b);
        if (c > bestCloseness) {
          bestCloseness = c;
          best = [a, b];
        }
      }
    }
    if (best === null) return sets;
    link(best[0], best[1]);
  }
}
