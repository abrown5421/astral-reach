// Starting regions (AR-0076, 0009, 0056 38i, 0065 10c): each of the galaxy's 25 starting-region
// centers (AR-0068) gets a stable index (1–25) and an arrival system, the star where a Commander's
// vessel wakes.
//
// Candidates are tried nearest the center first. A candidate is accepted only when what no top-up
// can fix holds: a steady main-sequence star, a body to land on, another system within stage-one
// range, and a Habitable-or-better home world candidate within that range. Deposits that fall short
// are topped up by the arrival guarantees (AR-0077), the default `accept` check: a system where no
// top-up can meet them is refused too.

import type { Seed } from '../rng/index.js';
import { tuning } from '../tuning/index.js';
import { arrivalGuarantees } from './arrival.js';
import { allBodies } from './bodies.js';
import { distance, GenerationError, type GalaxyShape, type GenerationTools } from './shape.js';
import type { StarField, StarSystem } from './stars.js';
import { MAIN_SEQUENCE_CLASSES } from './stellar.js';
import { bestWorld, generateSystemDetail, type SystemDetail } from './system-detail.js';

export interface StartingRegion {
  /** 1–25, stable for the galaxy: used when Commanders are placed (E09). */
  readonly index: number;
  readonly center: { readonly x: number; readonly y: number };
  readonly arrivalSystemId: string;
  /** The guaranteed Habitable-or-better home world candidate within stage-one range. */
  readonly homeCandidate: { readonly systemId: string; readonly bodyId: string };
  /** The nearest other system, within stage-one range. */
  readonly nearestSystemId: string;
}

/** An arrival candidate and the systems within stage-one range of it, nearest first. */
export interface ArrivalCandidate {
  readonly arrival: SystemDetail;
  readonly nearby: readonly SystemDetail[];
}

/** Extra acceptance checks (AR-0077): return problems, or none to accept. */
export type ArrivalCheck = (candidate: ArrivalCandidate) => readonly string[];

/** What makes a system unfit to arrive in, whatever top-ups do: none means it's fit. */
export function arrivalProblems(candidate: ArrivalCandidate): string[] {
  const { arrival, nearby } = candidate;
  const problems: string[] = [];
  const star = arrival.stars.primary;
  if (!MAIN_SEQUENCE_CLASSES.includes(star.starClass) || star.highRadiation) {
    problems.push(`unsteady star (${star.starClass})`);
  }
  const solid = allBodies(arrival.planets).some((b) => arrival.physics.get(b.id)?.surface);
  if (!solid) problems.push('no body to land on');
  if (nearby.length === 0) problems.push('no other system within stage-one range');
  if (homeCandidateOf(candidate) === null) {
    problems.push('no Habitable-or-better world within stage-one range');
  }
  return problems;
}

/** The best Habitable-or-better world in the arrival system or within stage-one range. */
export function homeCandidateOf(
  candidate: ArrivalCandidate,
): { readonly systemId: string; readonly bodyId: string } | null {
  let best: { systemId: string; bodyId: string; rank: number } | null = null;
  // Nearest systems first (the arrival system is nearest), so ties go to the closer world.
  for (const detail of [candidate.arrival, ...candidate.nearby]) {
    const world = bestWorld(detail, 'habitable');
    if (world === null) continue;
    const rank = world.tier === 'ideal' ? 0 : 1;
    if (best === null || rank < best.rank) {
      best = { systemId: detail.system.id, bodyId: world.body.id, rank };
    }
  }
  return best === null ? null : { systemId: best.systemId, bodyId: best.bodyId };
}

/** The 25 starting regions, in the order of the shape's centers. Throws if one has no fit system. */
export function generateStartingRegions(
  galaxySeed: Seed,
  tools: GenerationTools,
  shape: GalaxyShape,
  field: StarField,
  accept: ArrivalCheck = arrivalGuarantees(tools, shape),
): StartingRegion[] {
  const g = tuning.generation;
  const range = g.stageOneRange.value;
  return shape.startCenters.map((center, i) => {
    const tried = new Set<string>();
    for (const radius of g.arrivalSearchRadius.value) {
      for (const system of field.systemsWithin(center, radius)) {
        if (tried.has(system.id)) continue;
        tried.add(system.id);
        const candidate = candidateFor(galaxySeed, tools, field, system, range);
        if (arrivalProblems(candidate).length > 0 || accept(candidate).length > 0) continue;
        const home = homeCandidateOf(candidate);
        const nearest = candidate.nearby[0];
        if (home === null || nearest === undefined) continue;
        return {
          index: i + 1,
          center,
          arrivalSystemId: system.id,
          homeCandidate: home,
          nearestSystemId: nearest.system.id,
        };
      }
    }
    throw new GenerationError(
      `Starting region ${String(i + 1)} has no fit arrival system: check Q115 numbers.`,
    );
  });
}

/** An arrival candidate with its stage-one neighbors generated. */
export function candidateFor(
  galaxySeed: Seed,
  tools: GenerationTools,
  field: StarField,
  system: StarSystem,
  range: number = tuning.generation.stageOneRange.value,
): ArrivalCandidate {
  const nearby = field
    .systemsWithin(system.position, range)
    .filter((s) => s.id !== system.id && distance(s.position, system.position) <= range)
    .map((s) => generateSystemDetail(galaxySeed, tools, s));
  return { arrival: generateSystemDetail(galaxySeed, tools, system), nearby };
}
