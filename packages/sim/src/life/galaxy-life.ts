// A galaxy's life (AR-0090, 0032, 0095 L6, 0061): the galaxy-level life a generator version builds
// from the seed (Enclave placements, Enclaves, seeded history and Nutrillium-Bonded Species), each
// built once on first use, and the life invariants every seed must pass.
//
// Invariants: at least one Enclave; Enclaves are neither all Hostile nor all Friendly toward
// outsiders (a deterministic fallback stream moves one Enclave when a seed would break this); the
// starting-region limits (L6: no spacefaring territory in an arrival system or a starting region,
// no Power sector touching one); the arrival hostile-UL cap; Bonded Species in range and far from
// the starts; and Unclassified Life, sampled over the arrival systems and other systems, is not all
// one Disposition. Per-body species rolls make a one-Disposition galaxy vanishingly unlikely, so the
// sampled check guards it rather than an adjustment.

import { allBodies } from '../space/bodies.js';
import type { GalaxyGeneration } from '../space/galaxy.js';
import { fingerprintHash } from '../space/fingerprint.js';
import { sectorById } from '../space/sectors.js';
import { distanceToNearestStart, type GenerationTools } from '../space/shape.js';
import type { StarSystem } from '../space/stars.js';
import type { Seed } from '../rng/index.js';
import { tuning } from '../tuning/index.js';
import { generateBiosphere } from './biosphere.js';
import { placeBondedSpecies, type BondedSpeciesPlacement } from './bonded.js';
import {
  insideStartingRegion,
  placeEnclaves,
  sectorTouchesStartingRegion,
  type EnclavePlacement,
} from './enclaves.js';
import { galaxyAt, historyEvents, seededHistory, type SeededHistory } from './history.js';
import { generateEnclaves } from './identity.js';
import { generateBodyPopulations, overArrivalCap } from './populations.js';
import { EnclaveSchema, type Disposition, type Enclave } from './schemas.js';
import { generateBodySpecies } from './species.js';

/** One broken life invariant. */
export interface LifeProblem {
  readonly invariant: string;
  readonly detail: string;
}

/** A galaxy's life. Build one per request; each part is generated once, on first use. */
export interface GalaxyLife {
  readonly placements: () => readonly EnclavePlacement[];
  readonly enclaves: () => readonly Enclave[];
  readonly history: () => SeededHistory;
  readonly bonded: () => readonly BondedSpeciesPlacement[];
  /** Every life invariant, with UL sampled in the arrival systems and `samples`. */
  readonly problems: (samples: readonly StarSystem[]) => LifeProblem[];
}

const once = <T>(make: () => T): (() => T) => {
  let made = false;
  let value: T | undefined;
  return () => {
    if (!made) {
      value = make();
      made = true;
    }
    return value as T;
  };
};

export function createGalaxyLife(
  galaxySeed: Seed,
  tools: GenerationTools,
  galaxy: GalaxyGeneration,
): GalaxyLife {
  const placements = once(() => placeEnclaves(galaxySeed, tools, galaxy));
  const enclaves = once(() =>
    balanceDispositions(
      galaxySeed,
      tools,
      generateEnclaves(galaxySeed, tools, galaxy, placements()),
    ),
  );
  const history = once(() => seededHistory(galaxySeed, tools, enclaves(), placements()));
  const bonded = once(() => placeBondedSpecies(galaxySeed, tools, galaxy, placements()));
  const life: GalaxyLife = {
    placements,
    enclaves,
    history,
    bonded,
    problems: (samples) => lifeProblems(galaxy, tools, life, samples),
  };
  return life;
}

/** Where an Enclave's disposition toward outsiders falls. */
export function enclaveStance(enclave: Enclave): Disposition {
  const i = tuning.life.invariants.value;
  const d = enclave.civilization.diplomaticDisposition;
  return d < i.hostileBelow ? 'hostile' : d > i.friendlyAbove ? 'friendly' : 'neutral';
}

/**
 * Keeps a galaxy's Enclaves from all being Hostile or all Friendly: when every one is, one picked
 * from a fixed fallback stream takes the other stance. Any other seed is left as generated.
 */
export function balanceDispositions(
  galaxySeed: Seed,
  tools: GenerationTools,
  enclaves: readonly Enclave[],
): Enclave[] {
  const out = [...enclaves];
  if (out.length < 2) return out;
  const stances = new Set(out.map(enclaveStance));
  if (stances.size !== 1 || stances.has('neutral')) return out;
  const [toward] = stances.has('hostile')
    ? tuning.life.invariants.value.fallback.toFriendly
    : tuning.life.invariants.value.fallback.toHostile;
  const rng = tools.rng(tools.seeds.stream(galaxySeed, 'life', 'disposition-fallback'));
  const index = rng.nextInt(0, out.length - 1);
  const chosen = out[index];
  if (!chosen) return out;
  out[index] = EnclaveSchema.parse({
    ...chosen,
    civilization: { ...chosen.civilization, diplomaticDisposition: toward },
  });
  return out;
}

function lifeProblems(
  galaxy: GalaxyGeneration,
  tools: GenerationTools,
  life: GalaxyLife,
  samples: readonly StarSystem[],
): LifeProblem[] {
  const problems: LifeProblem[] = [];
  const fail = (invariant: string, detail: string) => problems.push({ invariant, detail });
  const { shape, field } = galaxy;
  const placements = life.placements();
  const enclaves = life.enclaves();
  const starts = galaxy.starts();
  const arrivals = new Set(starts.map((s) => s.arrivalSystemId));

  // Enclaves: at least one, and not all of one stance.
  if (enclaves.length === 0) fail('enclaves', 'the galaxy has no Enclaves');
  const stances = new Set(enclaves.map(enclaveStance));
  if (enclaves.length > 1 && stances.size === 1 && !stances.has('neutral')) {
    fail('enclave stance', `every Enclave is ${[...stances].join()}`);
  }

  // L6: no spacefaring territory in an arrival system or a starting region.
  const reach = tuning.life.enclaves.value.localReach;
  for (const p of placements) {
    if (p.type === 'pre-spacefaring') continue;
    for (const id of p.systemIds) {
      if (arrivals.has(id)) fail('arrival territory', `${p.id} holds arrival system ${id}`);
    }
    if (p.type === 'local-spacefarer') {
      const held = new Set(p.systemIds);
      for (const s of field.systemsWithin(p.homePosition, reach + 1)) {
        if (held.has(s.id) && insideStartingRegion(galaxy, s.position)) {
          fail('starting region territory', `${p.id} holds ${s.id} inside a starting region`);
        }
      }
    } else {
      for (const id of p.sectorIds) {
        const cell = sectorById(shape.params, id);
        if (!cell || sectorTouchesStartingRegion(galaxy, cell)) {
          fail('power sector', `${p.id} holds ${id}, which touches a starting region`);
        }
      }
    }
  }
  // At the galaxy's start, no Enclave's territory in its history holds an arrival system.
  for (const state of galaxyAt(life.history(), 0)) {
    for (const id of state.systemIds) {
      if (arrivals.has(id) && state.era !== 'pre-spacefaring') {
        fail('arrival territory', `${state.enclaveId} holds arrival system ${id} at the start`);
      }
    }
  }

  // Nutrillium-Bonded Species: in range, far from every start.
  const b = tuning.life.bonded.value;
  const bonded = life.bonded();
  if (bonded.length < b.count[0] || bonded.length > b.count[1]) {
    fail('bonded species', `${bonded.length} Nutrillium-Bonded Species`);
  }
  for (const x of bonded) {
    if (distanceToNearestStart(shape, x.position) < b.startClearance) {
      fail('bonded clearance', `${x.id} is near a start`);
    }
  }

  // The arrival hostile-UL cap, and UL dispositions sampled across the galaxy.
  const maxSearch = tuning.generation.arrivalSearchRadius.value.at(-1) ?? 0;
  const arrivalSystems = starts.flatMap((r) => {
    const s = field.systemsWithin(r.center, maxSearch).find((x) => x.id === r.arrivalSystemId);
    return s ? [s] : [];
  });
  const seen = new Map<Disposition, number>();
  const visit = (system: StarSystem, arrival: boolean) => {
    const detail = galaxy.system(system);
    const bodies = galaxy.bodies(system);
    for (const body of allBodies(detail.planets)) {
      const physics = detail.physics.get(body.id);
      const regions = bodies.get(body.id)?.regions;
      if (!physics || !regions) continue;
      const biosphere = generateBiosphere(detail.seed, tools, body, physics);
      if (!biosphere.surface && !biosphere.space) continue;
      const species = generateBodySpecies(detail.seed, tools, {
        stars: detail.stars,
        body,
        conditions: physics,
        biosphere,
        enclaveHome: placements.some(
          (p) => p.homeSystemId === system.id && p.homeBodyId === body.id,
        ),
      });
      for (const s of species) {
        if (s.unclassified)
          seen.set(s.unclassified.disposition, (seen.get(s.unclassified.disposition) ?? 0) + 1);
      }
      if (!arrival) continue;
      const populations = generateBodyPopulations(detail.seed, tools, {
        body,
        regions,
        biosphere,
        species,
        arrival: true,
      });
      const byId = new Map(species.map((s) => [s.id, s]));
      for (const p of populations) {
        const s = byId.get(p.speciesId);
        if (s && overArrivalCap(s)) {
          fail('arrival hostile UL', `${system.id} ${body.id} holds ${s.id} over the Threat cap`);
        }
      }
    }
  };
  for (const s of arrivalSystems) visit(s, true);
  for (const s of samples) if (!arrivals.has(s.id)) visit(s, false);
  const total = [...seen.values()].reduce((n, c) => n + c, 0);
  if (total >= tuning.life.invariants.value.minUnclassified && seen.size === 1) {
    fail('UL dispositions', `every sampled UL is ${[...seen.keys()].join()}`);
  }
  return problems;
}

/** The life part of a generator version's fingerprint (AR-0090): counts, a few IDs and hashes. */
export function lifeFingerprint(life: GalaxyLife): Record<string, unknown> {
  const placements = life.placements();
  const enclaves = life.enclaves();
  const bonded = life.bonded();
  const events = historyEvents(life.history(), -3000, 0);
  const types: Record<string, number> = {};
  for (const e of enclaves) types[e.civilization.type] = (types[e.civilization.type] ?? 0) + 1;
  return {
    enclaves: {
      count: enclaves.length,
      types,
      first: enclaves.slice(0, 3).map((e) => [e.id, e.civilization.archetype]),
      hash: fingerprintHash({ placements, enclaves }),
    },
    history: { events: events.length, hash: fingerprintHash(events) },
    bonded: { count: bonded.length, hash: fingerprintHash(bonded) },
  };
}
