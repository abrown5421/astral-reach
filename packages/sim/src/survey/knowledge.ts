// Each Commander's knowledge (AR-0132; 0100 S1, 0054 8a, 8e).
//
// What's stored is only what the Commander did: bodies found and surveyed, systems visited or
// charted. What follows from those facts is worked out when read: the system the vessel is in
// counts as visited, and a visited or charted system's star and large planets are known.

import type { GalaxyState } from '../galaxy/index.js';
import { surveyCapabilityTier } from '../milestones/unlocks.js';
import type { Body } from '../space/index.js';
import type { SurveyedSystem } from './generation.js';
import type { LocationProvider } from './location.js';
import type { BodyKnowledge, CommanderKnowledge, SurveyLevel, SystemKnowledge } from './schema.js';

const EMPTY: CommanderKnowledge = Object.freeze({ systems: {} }) as CommanderKnowledge;

const emptySystem = (): SystemKnowledge => ({
  visited: false,
  charted: false,
  sweeps: 0,
  bodies: {},
});

/** A Commander's stored knowledge (none if they have no entry). */
export function knowledgeOf(state: GalaxyState, commanderId: string): CommanderKnowledge {
  return Object.hasOwn(state.knowledge, commanderId)
    ? (state.knowledge[commanderId] as CommanderKnowledge)
    : EMPTY;
}

/** The state with a Commander's knowledge replaced. */
export function withKnowledge(
  state: GalaxyState,
  commanderId: string,
  knowledge: CommanderKnowledge,
): GalaxyState {
  return { ...state, knowledge: { ...state.knowledge, [commanderId]: knowledge } };
}

/** The stored knowledge of one system (an empty record if there's none). */
export function storedSystem(knowledge: CommanderKnowledge, systemId: string): SystemKnowledge {
  return Object.hasOwn(knowledge.systems, systemId)
    ? (knowledge.systems[systemId] as SystemKnowledge)
    : emptySystem();
}

/** The state with one system's stored knowledge changed by `update`. */
export function updateSystem(
  state: GalaxyState,
  commanderId: string,
  systemId: string,
  update: (system: SystemKnowledge) => SystemKnowledge,
): GalaxyState {
  const knowledge = knowledgeOf(state, commanderId);
  return withKnowledge(state, commanderId, {
    ...knowledge,
    systems: { ...knowledge.systems, [systemId]: update(storedSystem(knowledge, systemId)) },
  });
}

/** The survey capability tier now (0054 8g): from milestones; Science's level adds to it (AR-0135). */
export function currentCapability(state: GalaxyState, commanderId: string): number {
  return surveyCapabilityTier(state, commanderId);
}

/** The better of two records of one body: the higher level, then the higher capability. */
export function betterBody(a: BodyKnowledge, b: BodyKnowledge): BodyKnowledge {
  if (a.level !== b.level) return a.level > b.level ? a : b;
  return a.capability >= b.capability ? a : b;
}

/** Records bodies as found (level 0), keeping anything already known about them. */
export function recordFound(
  state: GalaxyState,
  commanderId: string,
  systemId: string,
  bodyIds: readonly string[],
): GalaxyState {
  return updateSystem(state, commanderId, systemId, (system) => {
    const bodies = { ...system.bodies };
    for (const id of bodyIds) {
      if (!Object.hasOwn(bodies, id)) bodies[id] = { level: 0, capability: 1 };
    }
    return { ...system, bodies };
  });
}

/**
 * Records a finished survey of a body at `level` with `capability`: the stored level rises, and
 * re-surveying at the same level with better capability raises the capability (0054 re-surveying).
 */
export function recordSurvey(
  state: GalaxyState,
  commanderId: string,
  systemId: string,
  bodyId: string,
  level: SurveyLevel,
  capability: number,
): GalaxyState {
  return updateSystem(state, commanderId, systemId, (system) => {
    const before: BodyKnowledge = Object.hasOwn(system.bodies, bodyId)
      ? (system.bodies[bodyId] as BodyKnowledge)
      : { level: 0, capability: 1 };
    return {
      ...system,
      bodies: { ...system.bodies, [bodyId]: betterBody(before, { level, capability }) },
    };
  });
}

/** Records the vessel's arrival in a system (E14 calls this when it travels). */
export function recordSystemVisit(
  state: GalaxyState,
  commanderId: string,
  systemId: string,
): GalaxyState {
  return updateSystem(state, commanderId, systemId, (system) => ({ ...system, visited: true }));
}

/** The better of two knowledge records, system by system and body by body (Survey Charts, AR-0140). */
export function mergeKnowledge(a: CommanderKnowledge, b: CommanderKnowledge): CommanderKnowledge {
  const systems: Record<string, SystemKnowledge> = { ...a.systems };
  for (const [id, theirs] of Object.entries(b.systems)) {
    const ours = Object.hasOwn(systems, id) ? (systems[id] as SystemKnowledge) : undefined;
    if (ours === undefined) {
      systems[id] = theirs;
      continue;
    }
    const bodies: Record<string, BodyKnowledge> = { ...ours.bodies };
    for (const [bodyId, body] of Object.entries(theirs.bodies)) {
      const mine = Object.hasOwn(bodies, bodyId) ? (bodies[bodyId] as BodyKnowledge) : undefined;
      bodies[bodyId] = mine === undefined ? body : betterBody(mine, body);
    }
    systems[id] = {
      visited: ours.visited || theirs.visited,
      charted: ours.charted || theirs.charted,
      sweeps: Math.max(ours.sweeps, theirs.sweeps),
      bodies,
    };
  }
  return { systems };
}

/** What a Commander knows about one system now: stored facts plus what follows from them. */
export interface SystemView {
  readonly systemId: string;
  readonly visited: boolean;
  readonly charted: boolean;
  readonly sweeps: number;
  /** Every known body, by ID. */
  readonly bodies: ReadonlyMap<string, BodyKnowledge>;
}

/** The IDs of the systems a Commander knows: the vessel's, then every stored one in ID order. */
export function knownSystemIds(
  state: GalaxyState,
  commanderId: string,
  location: LocationProvider,
): string[] {
  const here = location.locate(state, commanderId).systemId;
  const stored = Object.keys(knowledgeOf(state, commanderId).systems)
    .filter((id) => id !== here)
    .sort();
  return [here, ...stored];
}

/**
 * What a Commander knows about a system: the vessel's current system counts as visited, and a
 * visited or charted system's large planets are known (0054 8a, 0100 S8).
 */
export function systemView(
  state: GalaxyState,
  commanderId: string,
  system: SurveyedSystem,
  location: LocationProvider,
): SystemView {
  const systemId = system.system.id;
  const stored = storedSystem(knowledgeOf(state, commanderId), systemId);
  const visited = stored.visited || location.locate(state, commanderId).systemId === systemId;
  const bodies = new Map<string, BodyKnowledge>();
  if (visited || stored.charted) {
    for (const body of system.bodies) {
      if (body.knownOnArrival) bodies.set(body.id, { level: 0, capability: 1 });
    }
  }
  for (const [id, body] of Object.entries(stored.bodies)) {
    const implied = bodies.get(id);
    bodies.set(id, implied === undefined ? body : betterBody(implied, body));
  }
  return { systemId, visited, charted: stored.charted, sweeps: stored.sweeps, bodies };
}

/** The coarse kind of a body, plain to see once it's found: planet, moon, belt or comet. */
export function bodyKind(body: Body): 'planet' | 'moon' | 'belt' | 'comet' {
  if (body.type === 'asteroid-belt') return 'belt';
  if (body.type === 'comet') return 'comet';
  return body.parentId === null ? 'planet' : 'moon';
}
