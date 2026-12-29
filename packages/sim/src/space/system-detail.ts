// A star system in full (AR-0076): its seed, stars, bodies and body physics, generated together.
// Regions and deposits are added per body when needed (generateSystemDeposits), since they cost more.

import type { Seed } from '../rng/index.js';
import { allBodies, generatePlanetarySystem, type Body, type PlanetarySystem } from './bodies.js';
import { atLeast, tierIndex, type HabitabilityTier } from './habitability.js';
import { generateBodyPhysics, type BodyPhysics } from './physics.js';
import type { GenerationTools } from './shape.js';
import { systemSeedFor, type StarSystem } from './stars.js';
import { generateSystemStars, type SystemStars } from './stellar.js';

export interface SystemDetail {
  readonly system: StarSystem;
  readonly seed: Seed;
  readonly stars: SystemStars;
  readonly planets: PlanetarySystem;
  readonly physics: ReadonlyMap<string, BodyPhysics>;
}

export function generateSystemDetail(
  galaxySeed: Seed,
  tools: GenerationTools,
  system: StarSystem,
): SystemDetail {
  const seed = systemSeedFor(galaxySeed, tools, system);
  const stars = generateSystemStars(seed, tools);
  const planets = generatePlanetarySystem(seed, tools, stars);
  const physics = generateBodyPhysics(seed, tools, stars, planets);
  return { system, seed, stars, planets, physics };
}

/** The system's best world at or above `floor`: best tier first, then nearest the star. */
export function bestWorld(
  detail: SystemDetail,
  floor: HabitabilityTier,
): { readonly body: Body; readonly tier: HabitabilityTier } | null {
  let best: { body: Body; tier: HabitabilityTier } | null = null;
  for (const body of allBodies(detail.planets)) {
    const tier = detail.physics.get(body.id)?.habitability;
    if (tier === undefined || !atLeast(tier, floor)) continue;
    if (best === null || tierIndex(tier) < tierIndex(best.tier)) best = { body, tier };
  }
  return best;
}
