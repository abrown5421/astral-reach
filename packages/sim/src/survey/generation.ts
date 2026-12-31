// Generated content for surveying (AR-0132): a galaxy's generation, found from its pinned generator
// version (CLAUDE.md architecture rule 9), and lookups by system and body ID.
//
// Generation is pure, so a small cache of recent galaxies is only a speed-up: a request that reads
// the same galaxy twice doesn't regenerate its star field or starting regions. Nothing is stored
// (architecture rule 6).

import type { GalaxyState } from '../galaxy/index.js';
import { GENERATORS } from '../generators/index.js';
import type { GalaxyLife } from '../life/galaxy-life.js';
import type { Rng } from '../rng/index.js';
import { seedToHex } from '../seed/index.js';
import {
  allBodies,
  type Body,
  type BodyDetail,
  type GalaxyGeneration,
  type GenerationTools,
  type StarSystem,
  type SystemDetail,
} from '../space/index.js';

const CACHE_SIZE = 4;
const cache = new Map<string, GalaxyGeneration>();
const lives = new Map<string, GalaxyLife>();

/** The galaxy's generation, from its seed and pinned generator version. */
export function galaxyOf(state: Pick<GalaxyState, 'seed' | 'generatorVersion'>): GalaxyGeneration {
  const key = `${String(state.generatorVersion)}:${seedToHex(state.seed)}`;
  const hit = cache.get(key);
  if (hit !== undefined) {
    // Most recently used last.
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const found = GENERATORS.generatorFor(state.generatorVersion);
  if (!found.ok) throw new Error(found.error.message);
  const galaxy = found.generator.space.galaxy(state.seed);
  cache.set(key, galaxy);
  while (cache.size > CACHE_SIZE) {
    const oldest = cache.keys().next().value as string;
    cache.delete(oldest);
    lives.delete(oldest);
  }
  return galaxy;
}

/**
 * The galaxy's life (E08: Enclave placements and more). Slow to work out (it needs the starting
 * regions), so read it only when a rule needs it, such as an Enclave home world's people.
 */
export function lifeOf(state: Pick<GalaxyState, 'seed' | 'generatorVersion'>): GalaxyLife {
  const galaxy = galaxyOf(state);
  const key = `${String(state.generatorVersion)}:${seedToHex(state.seed)}`;
  let life = lives.get(key);
  if (life === undefined) {
    const found = GENERATORS.generatorFor(state.generatorVersion);
    if (!found.ok) throw new Error(found.error.message);
    life = found.generator.life.galaxy(state.seed, galaxy);
    lives.set(key, life);
  }
  return life;
}

const SYSTEM_ID = /^(s-\d+-\d+):(\d+-\d+):(\d+)$/;

/** Whether a string has the shape of a system ID (`s-3-4:2-1:0`). */
export function isSystemId(id: string): boolean {
  return SYSTEM_ID.test(id);
}

/** The star system with this ID, or undefined. */
export function systemById(galaxy: GalaxyGeneration, systemId: string): StarSystem | undefined {
  const match = SYSTEM_ID.exec(systemId);
  if (match === null) return undefined;
  return galaxy.field.sector(match[1] as string).find((s) => s.id === systemId);
}

/** Everything generated about one system that surveying reads. */
export interface SurveyedSystem {
  readonly system: StarSystem;
  readonly detail: SystemDetail;
  /** Every body, planets first in orbit order, each followed by its moons. */
  readonly bodies: readonly Body[];
  readonly designations: ReturnType<GalaxyGeneration['designations']>;
  /** Regions and deposits per body (generated on first use). */
  readonly bodyDetail: (bodyId: string) => BodyDetail | undefined;
}

/** A system's generated content, or undefined for an unknown system ID. */
export function surveyedSystem(
  galaxy: GalaxyGeneration,
  systemId: string,
): SurveyedSystem | undefined {
  const system = systemById(galaxy, systemId);
  if (system === undefined) return undefined;
  const detail = galaxy.system(system);
  let details: ReadonlyMap<string, BodyDetail> | undefined;
  return {
    system,
    detail,
    bodies: allBodies(detail.planets),
    designations: galaxy.designations(system),
    bodyDetail: (bodyId) => (details ??= galaxy.bodies(system)).get(bodyId),
  };
}

/**
 * A body's entity path for stored changes (AR-0008): `sector:s-3-4/system:2-1-0/body:b2`. A system
 * ID's colons aren't allowed in a path segment, so its local part and number join with a hyphen.
 */
export function bodyEntityPath(systemId: string, bodyId: string): string {
  const match = SYSTEM_ID.exec(systemId);
  if (match === null) throw new Error(`Not a system ID: ${systemId}`);
  return `sector:${match[1] as string}/system:${match[2] as string}-${match[3] as string}/body:${bodyId}`;
}

/** The generation tools (RNG and seed rules) of the galaxy's generator version. */
export function toolsOf(state: Pick<GalaxyState, 'generatorVersion'>): GenerationTools {
  const found = GENERATORS.generatorFor(state.generatorVersion);
  if (!found.ok) throw new Error(found.error.message);
  return { rng: found.generator.rng, seeds: found.generator.seeds };
}

/** A random stream for one surveying roll, from the galaxy seed (`kind` and `id` name it). */
export function surveyRng(
  state: Pick<GalaxyState, 'seed' | 'generatorVersion'>,
  kind: string,
  id: string,
): Rng {
  const tools = toolsOf(state);
  return tools.rng(tools.seeds.stream(state.seed, kind, id));
}
