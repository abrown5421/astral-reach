// Solvability checks for generation (AR-0080, AR-0090, design rule 11, 0022, 0061, 0062): invariants
// that must hold for every seed, not just the fixtures, life included. Each problem names the seed
// text and the invariant, so a failure can be reproduced with `galaxyProblems(generator, seedText)`.
//
// The CI test runs a fast seed set plus every permanent case; `npm run sweep:galaxies` runs a large
// sweep on demand (tools/sweep-galaxies.mjs, the `sim:sweep` target), for generator changes.

import type { Generator } from '../generators/index.js';
import type { Rng } from '../rng/index.js';
import { tuning } from '../tuning/index.js';
import { arrivalShortfalls } from './arrival.js';
import { NUTRILLIUM_ORE } from './deposits.js';
import { distance, distanceToNearestStart, STARTING_REGION_COUNT, type Point } from './shape.js';
import type { StarSystem } from './stars.js';
import { arrivalProblems, candidateFor } from './starts.js';

/** Seeds checked in every CI run. */
export const SOLVABILITY_SEEDS: readonly string[] = ['solvable-1', 'solvable-3', 'solvable-4'];

/**
 * Seeds that once broke an invariant, kept forever (AR-0080). Add the seed text of any generation
 * bug here when it's fixed.
 */
export const PERMANENT_CASES: readonly string[] = [
  // Region 21's Nutrillium ore summed a few units in the last place under its floor (AR-0080).
  'solvable-2',
];

/** One broken invariant: the seed text, the invariant's name and what went wrong. */
export interface SolvabilityProblem {
  readonly seed: string;
  readonly invariant: string;
  readonly detail: string;
}

/** The fewest kg of residual ore a system may hold: one 0.5 kg jump the crude way (0062 92d). */
export const WORST_CASE_JUMP_ORE = 180;

export function formatProblem(p: SolvabilityProblem): string {
  return `[seed "${p.seed}"] ${p.invariant}: ${p.detail}`;
}

/**
 * Every generation invariant for the galaxy grown from `seedText`. `sampleSystems` systems spread
 * over the disc are checked for residual ore. Returns no problems when the galaxy is sound.
 */
export function galaxyProblems(
  generator: Generator,
  seedText: string,
  sampleSystems = 60,
): SolvabilityProblem[] {
  const problems: SolvabilityProblem[] = [];
  const fail = (invariant: string, detail: string) =>
    problems.push({ seed: seedText, invariant, detail });
  const galaxySeed = generator.seeds.root(seedText);
  let galaxy;
  try {
    galaxy = generator.space.galaxy(galaxySeed);
    galaxy.starts();
    galaxy.sites();
  } catch (error) {
    fail('generation', error instanceof Error ? error.message : String(error));
    return problems;
  }
  const { shape, field } = galaxy;
  const g = tuning.generation;

  // 25 starting regions, spaced.
  const starts = galaxy.starts();
  if (starts.length !== STARTING_REGION_COUNT) fail('starting regions', `${starts.length} regions`);
  starts.forEach((a, i) =>
    starts.slice(i + 1).forEach((b) => {
      const d = distance(a.center, b.center);
      if (d < shape.params.startMinSpacing) {
        fail('start spacing', `regions ${a.index} and ${b.index} are ${d.toFixed(0)} ly apart`);
      }
    }),
  );

  // Every arrival system: stage-one guarantees, deposit floors, a derelict.
  const sites = galaxy.sites();
  const maxSearch = g.arrivalSearchRadius.value.at(-1) ?? 0;
  for (const region of starts) {
    const where = `region ${region.index} (${region.arrivalSystemId})`;
    const system = field
      .systemsWithin(region.center, maxSearch)
      .find((s) => s.id === region.arrivalSystemId);
    if (!system) {
      fail('arrival system', `${where} isn't near its center`);
      continue;
    }
    for (const p of arrivalProblems(candidateFor(galaxySeed, generator, field, system))) {
      fail('arrival guarantees', `${where}: ${p}`);
    }
    for (const p of arrivalShortfalls(galaxy.bodies(system))) {
      fail('arrival deposits', `${where}: ${p}`);
    }
    if (!sites.inSystem(system).some((s) => s.kind === 'derelict')) {
      fail('derelict', `${where} has no derelict`);
    }
  }

  // A.R.I. Stations: count and distance from every start.
  const s = g.sites.value;
  const stations = sites.stations;
  if (stations.length < s.stationCount[0] || stations.length > s.stationCount[1]) {
    fail('stations', `${stations.length} Stations`);
  }
  for (const station of stations) {
    const d = distanceToNearestStart(shape, station.position);
    if (d < s.stationStartClearance) {
      fail('station clearance', `${station.id} is ${d.toFixed(0)} ly from a start`);
    }
  }

  // Residual Nutrillium ore in every system sampled, enough for the worst-case jump.
  const rng = generator.rng(generator.seeds.stream(galaxySeed, 'solvability', 'sample'));
  const samples = sampleSystemsOf(rng, field, shape.radius, sampleSystems);
  for (const system of samples) {
    const residual = [...galaxy.bodies(system).values()]
      .flatMap((b) => b.deposits)
      .filter((d) => d.material === NUTRILLIUM_ORE && d.grade === 'residual');
    const amount = residual.reduce((n, d) => n + d.amount, 0);
    if (residual.length === 0 || amount < WORST_CASE_JUMP_ORE) {
      fail('residual ore', `${system.id} holds ${amount.toFixed(0)} kg`);
    }
  }

  // Life (AR-0090): Enclaves, their stance, the starting-region limits, the arrival hostile-UL cap,
  // Nutrillium-Bonded Species and UL dispositions over the arrival systems and the same samples.
  for (const p of generator.life.galaxy(galaxySeed, galaxy).problems(samples)) {
    fail(p.invariant, p.detail);
  }
  return problems;
}

/** Systems nearest seeded points over the disc (fewer if the galaxy is sparse there). */
function sampleSystemsOf(
  rng: Rng,
  field: { readonly nearest: (point: Point, count: number) => StarSystem[] },
  radius: number,
  count: number,
): StarSystem[] {
  const seen = new Map<string, StarSystem>();
  for (let i = 0; i < count * 2 && seen.size < count; i++) {
    const r = radius * Math.sqrt(rng.nextFloat());
    const a = rng.nextFloat() * Math.PI * 2;
    const [system] = field.nearest({ x: r * Math.cos(a), y: r * Math.sin(a) }, 1);
    if (system) seen.set(system.id, system);
  }
  return [...seen.values()];
}
