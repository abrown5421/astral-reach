// Populations (AR-0084, 0095 L6, 0061): the seeded baseline of where each species lives, how many,
// and who eats whom. Coarse on purpose: the game needs presence and threat, not ecology. Changes
// from play (hunting, extermination) are stored changes laid over this baseline, never regenerated.
//
// A world's species are spread over its regions (as many per region as `regionSpeciesCounts`
// says), fitted to each region by habitat; space-dwelling species live in a giant's upper layers,
// a belt or a planet's rings. Every consumer eats something in its own place: a predator without
// prey there isn't placed. In an arrival system, hostile UL whose Threat passes the cap is never
// placed, so it can hurt a new Commander but never trap one (design rule 11).

import type { Seed } from '../rng/index.js';
import { bodySeedFor, type Body } from '../space/bodies.js';
import type { BodyRegions, Region, Terrain } from '../space/regions.js';
import type { GenerationTools } from '../space/shape.js';
import { tuning } from '../tuning/index.js';
import { layerSpeciesCounts, regionSpeciesCounts, type Biosphere } from './biosphere.js';
import type { Population, PopulationPlace, Species } from './schemas.js';

export interface PopulationInput {
  readonly body: Body;
  readonly regions: BodyRegions;
  readonly biosphere: Biosphere;
  /** Every species of the body (`generateBodySpecies`). */
  readonly species: readonly Species[];
  /** True in an arrival system: hostile UL over the Threat cap isn't placed. */
  readonly arrival?: boolean;
}

const EARTH_RADIUS_KM = 6371;
const WATER: ReadonlySet<Terrain> = new Set(['ocean', 'ocean-shelf']);

/** Whether a species can live in a region. */
export function fitsRegion(species: Species, region: Pick<Region, 'terrain'>): boolean {
  const water = WATER.has(region.terrain) || region.terrain === 'wetlands';
  switch (species.habitat) {
    case 'water':
      return water;
    case 'land':
      return !WATER.has(region.terrain);
    case 'space':
      return false;
    default:
      return true;
  }
}

/** True for hostile UL too dangerous for an arrival system. */
export function overArrivalCap(species: Species): boolean {
  const ul = species.unclassified;
  return (
    ul !== null &&
    ul.disposition === 'hostile' &&
    ul.threat > tuning.life.populations.value.arrivalHostileThreat
  );
}

/** The baseline populations of one body. */
export function generateBodyPopulations(
  systemSeed: Seed,
  tools: GenerationTools,
  input: PopulationInput,
): Population[] {
  const { body, regions, biosphere } = input;
  if (regions.bodyId !== body.id || biosphere.bodyId !== body.id) {
    throw new Error('regions or biosphere belong to another body');
  }
  const p = tuning.life.populations.value;
  const rng = tools.rng(
    tools.seeds.stream(bodySeedFor(systemSeed, tools, body.id), 'life', 'populations'),
  );
  const allowed = input.species.filter((s) => !(input.arrival === true && overArrivalCap(s)));
  const surface = allowed.filter((s) => s.habitat !== 'space');
  const space = allowed.filter((s) => s.habitat === 'space');
  const out: Population[] = [];
  const add = (species: Species, place: PopulationPlace, areaKm2: number, preyIds: string[]) => {
    const territory = round(rng.range(p.territory[0], p.territory[1]), 1);
    const mass = Math.max(species.body.massKg ?? 1, p.smallestMassKg);
    const density = p.densityAt1Kg * mass ** -p.densityExponent;
    const baselineCount = Math.max(
      1,
      Math.min(p.maxCount, Math.round(areaKm2 * (territory / 100) * density)),
    );
    out.push({
      id: `${body.id}:p${String(out.length + 1)}`,
      speciesId: species.id,
      bodyId: body.id,
      place,
      baselineCount,
      territory,
      preyIds,
    });
  };

  // Surface: each region holds its share of the world's species, fitted by habitat.
  const counts = regionSpeciesCounts(systemSeed, tools, biosphere, regions.regions);
  const bodyArea = 4 * Math.PI * (body.radius * EARTH_RADIUS_KM) ** 2;
  regions.regions.forEach((region, i) => {
    const wanted = counts[i] ?? 0;
    if (wanted === 0) return;
    const fitting = surface.filter((s) => fitsRegion(s, region));
    // A seeded order, producers first so every region's chain has a base.
    const order = fitting
      .map((s) => ({ s, key: rng.nextFloat() - (s.metabolism.trophicRole === 'producer' ? 1 : 0) }))
      .sort((a, b) => a.key - b.key)
      .map(({ s }) => s);
    const chosen = foodChain(order.slice(0, wanted));
    for (const { species, prey } of chosen) {
      add(species, { kind: 'region', regionId: region.id }, bodyArea * region.areaShare, prey);
    }
  });

  // Space: a giant's upper layers, or the whole belt or ring system.
  if (space.length > 0 && biosphere.space) {
    if (biosphere.space.place === 'atmosphere') {
      const layerCounts = layerSpeciesCounts(biosphere, regions.atmosphereLayers);
      regions.atmosphereLayers.forEach((layer, i) => {
        const chosen = foodChain(space.slice(0, layerCounts[i] ?? 0));
        for (const { species, prey } of chosen) {
          add(species, { kind: 'layer', layerId: layer.id }, p.spaceAreaKm2, prey);
        }
      });
    } else {
      for (const { species, prey } of foodChain(space)) {
        add(species, { kind: 'body' }, p.spaceAreaKm2, prey);
      }
    }
  }
  return out;
}

/**
 * Who eats whom among the species sharing one place: grazers eat producers; omnivores eat
 * producers and grazers; predators eat lighter consumers; scavengers live on remains. A predator
 * with no prey in the place is left out.
 */
function foodChain(species: readonly Species[]): { species: Species; prey: string[] }[] {
  const mass = (s: Species) => s.body.massKg ?? 0;
  const producers = species.filter((s) => s.metabolism.trophicRole === 'producer');
  const out: { species: Species; prey: string[] }[] = [];
  for (const s of species) {
    let prey: Species[];
    switch (s.metabolism.trophicRole) {
      case 'grazer':
        prey = producers;
        break;
      case 'omnivore':
        prey = species.filter(
          (o) => o.metabolism.trophicRole === 'producer' || o.metabolism.trophicRole === 'grazer',
        );
        break;
      case 'predator':
        prey = species.filter(
          (o) =>
            o !== s &&
            o.metabolism.trophicRole !== 'producer' &&
            mass(o) <= mass(s) &&
            o.metabolism.trophicRole !== 'predator',
        );
        if (prey.length === 0) continue;
        break;
      default:
        prey = [];
    }
    // Grazers and omnivores need plants too; without any they aren't placed either.
    if (
      (s.metabolism.trophicRole === 'grazer' || s.metabolism.trophicRole === 'omnivore') &&
      prey.length === 0
    ) {
      continue;
    }
    out.push({ species: s, prey: prey.map((o) => o.id) });
  }
  // Dropping one consumer can starve another (a predator whose only prey was a starved grazer):
  // repeat until every consumer left still eats something that's left.
  let kept = out;
  for (;;) {
    const placed = new Set(kept.map((e) => e.species.id));
    const next = kept
      .map((e) => ({ species: e.species, prey: e.prey.filter((id) => placed.has(id)) }))
      .filter((e) => !CONSUMERS.has(e.species.metabolism.trophicRole) || e.prey.length > 0);
    if (next.length === kept.length) return next;
    kept = next;
  }
}

/** Roles that must eat something in their own place. Scavengers live on remains. */
const CONSUMERS: ReadonlySet<string> = new Set(['grazer', 'omnivore', 'predator']);

function round(n: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}
