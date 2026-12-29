import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import {
  allBodies,
  generateBodyPhysics,
  generateBodyRegions,
  generatePlanetarySystem,
  generateSystemStars,
  type SystemDetail,
} from '../space/index.js';
import { tuning } from '../tuning/index.js';
import { generateBiosphere } from './biosphere.js';
import { generateBodyPopulations, overArrivalCap } from './populations.js';
import type { Population, Species } from './schemas.js';
import { generateBodySpecies } from './species.js';

const tools = GENERATOR_V1;

interface Row {
  readonly bodyId: string;
  readonly surfaceLife: boolean;
  readonly spaceLife: boolean;
  readonly species: readonly Species[];
  readonly populations: readonly Population[];
}

/** Life and populations for every body of a system. */
function systemLife(
  seed: SystemDetail['seed'],
  stars: SystemDetail['stars'],
  planets: SystemDetail['planets'],
  physics: SystemDetail['physics'],
  arrival: boolean,
): Row[] {
  return allBodies(planets).map((body) => {
    const p = physics.get(body.id);
    if (!p) throw new Error(`no physics for ${body.id}`);
    const biosphere = generateBiosphere(seed, tools, body, p);
    const species = generateBodySpecies(seed, tools, { stars, body, conditions: p, biosphere });
    const regions = generateBodyRegions(seed, tools, body, p);
    const populations = generateBodyPopulations(seed, tools, {
      body,
      regions,
      biosphere,
      species,
      arrival,
    });
    return {
      bodyId: body.id,
      surfaceLife: biosphere.surface !== null,
      spaceLife: biosphere.space !== null,
      species,
      populations,
    };
  });
}

const ROWS: Row[] = [];
for (let i = 0; i < 1200; i++) {
  const seed = tools.seeds.root(`populations-${i}`);
  const stars = generateSystemStars(seed, tools);
  const planets = generatePlanetarySystem(seed, tools, stars);
  const physics = generateBodyPhysics(seed, tools, stars, planets);
  ROWS.push(...systemLife(seed, stars, planets, physics, false));
}
const LIVING = ROWS.filter((r) => r.surfaceLife || r.spaceLife);

const placeKey = (p: Population) => `${p.bodyId}/${JSON.stringify(p.place)}`;

describe('populations (AR-0084)', () => {
  it('places populations wherever a biosphere is', () => {
    const problems: string[] = [];
    for (const row of LIVING) {
      const surface = row.populations.filter((p) => p.place.kind === 'region');
      const space = row.populations.filter((p) => p.place.kind !== 'region');
      if (row.surfaceLife && surface.length === 0) problems.push(`${row.bodyId}: no surface life`);
      if (row.spaceLife && space.length === 0) problems.push(`${row.bodyId}: no space life`);
    }
    expect(problems.slice(0, 10)).toEqual([]);
    expect(
      ROWS.filter((r) => !r.surfaceLife && !r.spaceLife).every((r) => r.populations.length === 0),
    ).toBe(true);
  });

  it('keeps food chains consistent: every consumer eats something in its own place', () => {
    const problems: string[] = [];
    for (const row of LIVING) {
      const byId = new Map(row.species.map((s) => [s.id, s]));
      const inPlace = new Map<string, Set<string>>();
      for (const p of row.populations) {
        const set = inPlace.get(placeKey(p)) ?? new Set<string>();
        set.add(p.speciesId);
        inPlace.set(placeKey(p), set);
      }
      for (const p of row.populations) {
        const role = byId.get(p.speciesId)?.metabolism.trophicRole;
        const here = inPlace.get(placeKey(p)) ?? new Set<string>();
        if (
          (role === 'predator' || role === 'grazer' || role === 'omnivore') &&
          p.preyIds.length === 0
        ) {
          problems.push(`${p.id}: a ${String(role)} with nothing to eat`);
        }
        for (const prey of p.preyIds) {
          if (!here.has(prey)) problems.push(`${p.id}: eats ${prey}, which doesn't live there`);
          if (prey === p.speciesId) problems.push(`${p.id}: eats itself`);
        }
        if (
          role === 'grazer' &&
          p.preyIds.some((id) => byId.get(id)?.metabolism.trophicRole !== 'producer')
        ) {
          problems.push(`${p.id}: a grazer eating animals`);
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
  });

  it('sizes populations within bounds, smaller animals more numerous', () => {
    const t = tuning.life.populations.value;
    const problems: string[] = [];
    for (const row of LIVING) {
      for (const p of row.populations) {
        if (p.territory < t.territory[0] || p.territory > t.territory[1])
          problems.push(`${p.id}: territory`);
        if (
          !Number.isSafeInteger(p.baselineCount) ||
          p.baselineCount < 1 ||
          p.baselineCount > t.maxCount
        ) {
          problems.push(`${p.id}: count ${String(p.baselineCount)}`);
        }
      }
    }
    expect(problems.slice(0, 10)).toEqual([]);
    const counts = LIVING.flatMap((r) => r.populations.map((p) => p.baselineCount));
    expect(counts.reduce((a, b) => Math.max(a, b), 0)).toBeGreaterThan(1_000_000);
  });

  it('caps hostile UL in every arrival system', () => {
    const problems: string[] = [];
    let arrivals = 0;
    for (const text of ['arrival-cap-1', 'arrival-cap-2']) {
      const galaxy = tools.space.galaxy(tools.seeds.root(text));
      for (const region of galaxy.starts()) {
        const system = galaxy.field
          .systemsWithin(region.center, 800)
          .find((s) => s.id === region.arrivalSystemId);
        if (!system) throw new Error(`no arrival system for region ${String(region.index)}`);
        arrivals++;
        const d = galaxy.system(system);
        for (const row of systemLife(d.seed, d.stars, d.planets, d.physics, true)) {
          const byId = new Map(row.species.map((s) => [s.id, s]));
          for (const p of row.populations) {
            const species = byId.get(p.speciesId);
            if (species && overArrivalCap(species)) {
              problems.push(
                `${text} ${system.id}: ${species.id} (threat ${String(species.unclassified?.threat)})`,
              );
            }
          }
        }
      }
    }
    expect(arrivals).toBe(50);
    expect(problems.slice(0, 10)).toEqual([]);
    // Elsewhere the cap would bite: hostile UL above it lives in ordinary systems.
    const dangerous = LIVING.some((r) => {
      const byId = new Map(r.species.map((s) => [s.id, s]));
      return r.populations.some((p) => {
        const s = byId.get(p.speciesId);
        return s !== undefined && overArrivalCap(s);
      });
    });
    expect(dangerous).toBe(true);
  }, 120_000);

  it('is deterministic and produces known populations for known seeds', () => {
    const seed = tools.seeds.root('populations-0');
    const stars = generateSystemStars(seed, tools);
    const planets = generatePlanetarySystem(seed, tools, stars);
    const physics = generateBodyPhysics(seed, tools, stars, planets);
    const again = systemLife(seed, stars, planets, physics, false);
    const first = ROWS.slice(0, again.length);
    expect(again).toEqual(first);
    const sample = LIVING.slice(0, 3).map((r) => r.populations.slice(0, 4));
    expect(sample).toMatchSnapshot();
  });
});
