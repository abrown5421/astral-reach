// Nutrillium-Bonded Species (AR-0088, 0064): a few rare species per galaxy that evolved on worlds
// holding rich Nutrillium ore. Each lives in a dangerous place (hostile UL with real Threat on its
// world, or fierce radiation) or inside an Interstellar Power's sectors, far from every start and
// never in a starting region. They're a late-game prize: a hybrid's rare ingredient (E32).
//
// Placement is galaxy-level, from its own `('life', 'bonded')` stream. Species are generated per
// body on demand, so a body's bonded species IDs (`bondedSpeciesOn`) go into `generateBodySpecies`,
// which sets the flag and the genome inputs.

import type { Rng, Seed } from '../rng/index.js';
import { allBodies, type Body } from '../space/bodies.js';
import { NUTRILLIUM_ORE } from '../space/deposits.js';
import type { GalaxyGeneration } from '../space/galaxy.js';
import { sectorById } from '../space/sectors.js';
import { distanceToNearestStart, type GenerationTools, type Point } from '../space/shape.js';
import type { StarSystem } from '../space/stars.js';
import { tuning } from '../tuning/index.js';
import { generateBiosphere } from './biosphere.js';
import { insideStartingRegion, type EnclavePlacement } from './enclaves.js';
import type { Species } from './schemas.js';
import { generateBodySpecies } from './species.js';

/** Why a Nutrillium-Bonded Species is hard to reach. */
export const BONDED_PLACES = ['power', 'danger'] as const;
export type BondedPlace = (typeof BONDED_PLACES)[number];

/** Where a Nutrillium-Bonded Species lives. */
export interface BondedSpeciesPlacement {
  /** `bonded-<n>`, stable for the galaxy. */
  readonly id: string;
  readonly systemId: string;
  readonly position: Point;
  readonly bodyId: string;
  readonly speciesId: string;
  /** The rich Nutrillium ore deposit on its world. */
  readonly depositId: string;
  /** Held by an Interstellar Power, or in a dangerous place. */
  readonly place: BondedPlace;
  /** The Power whose sectors hold it, or null. */
  readonly powerId: string | null;
}

/** The galaxy's Nutrillium-Bonded Species. */
export function placeBondedSpecies(
  galaxySeed: Seed,
  tools: GenerationTools,
  galaxy: GalaxyGeneration,
  placements: readonly EnclavePlacement[],
): BondedSpeciesPlacement[] {
  const b = tuning.life.bonded.value;
  const rng = tools.rng(tools.seeds.stream(galaxySeed, 'life', 'bonded'));
  const { shape, field } = galaxy;
  const count = rng.nextInt(b.count[0], b.count[1]);
  const powers = placements.filter((p) => p.type === 'interstellar-power');
  const homes = new Set(placements.map((p) => p.homeBodyId));
  const arrivals = new Set(galaxy.starts().map((s) => s.arrivalSystemId));
  const used = new Set<string>();
  const out: BondedSpeciesPlacement[] = [];

  // Each slot's kind is decided first, so the held share holds even though held places are easier
  // to find; a slot that finds nothing of its kind tries the other.
  const slots = Array.from(
    { length: count },
    () => powers.length > 0 && rng.nextFloat() < b.heldShare,
  );
  for (const heldFirst of slots) {
    for (const held of [heldFirst, !heldFirst]) {
      if (held && powers.length === 0) continue;
      const found = search(held);
      if (found) {
        out.push({ id: `bonded-${String(out.length + 1)}`, ...found });
        break;
      }
    }
  }
  return out;

  function search(held: boolean): Omit<BondedSpeciesPlacement, 'id'> | null {
    for (let attempt = 0; attempt < b.attempts; attempt++) {
      const power = held ? rng.pick(powers) : null;
      const point = power ? pointInSectors(rng, galaxy, power.sectorIds) : null;
      const target = point ?? disc(rng, shape.radius * 0.95);
      if (distanceToNearestStart(shape, target) < b.startClearance) continue;
      for (const system of field.nearest(target, b.candidatesPerPoint)) {
        if (used.has(system.id) || arrivals.has(system.id)) continue;
        if (power && !power.sectorIds.includes(system.sectorId)) continue;
        if (insideStartingRegion(galaxy, system.position)) continue;
        if (distanceToNearestStart(shape, system.position) < b.startClearance) continue;
        const found = bondedIn(rng, galaxy, tools, system, power === null, homes);
        if (!found) continue;
        used.add(system.id);
        return {
          systemId: system.id,
          position: system.position,
          bodyId: found.body.id,
          speciesId: found.species.id,
          depositId: found.depositId,
          place: power ? 'power' : 'danger',
          powerId: power?.id ?? null,
        };
      }
    }
    return null;
  }
}

/** The IDs of a body's Nutrillium-Bonded Species, for `generateBodySpecies` (body IDs repeat across systems). */
export function bondedSpeciesOn(
  bonded: readonly BondedSpeciesPlacement[],
  systemId: string,
  bodyId: string,
): string[] {
  return bonded
    .filter((x) => x.systemId === systemId && x.bodyId === bodyId)
    .map((x) => x.speciesId);
}

/** A world in the system with rich Nutrillium ore, wild surface life and, if asked, danger. */
function bondedIn(
  rng: Rng,
  galaxy: GalaxyGeneration,
  tools: GenerationTools,
  system: StarSystem,
  needDanger: boolean,
  homes: ReadonlySet<string>,
): { body: Body; species: Species; depositId: string } | null {
  const b = tuning.life.bonded.value;
  const detail = galaxy.system(system);
  let deposits: ReturnType<GalaxyGeneration['bodies']> | null = null;
  for (const body of allBodies(detail.planets)) {
    if (homes.has(body.id)) continue;
    const physics = detail.physics.get(body.id);
    if (!physics?.surface) continue;
    const biosphere = generateBiosphere(detail.seed, tools, body, physics);
    if (!biosphere.surface) continue;
    deposits ??= galaxy.bodies(system);
    const rich = deposits
      .get(body.id)
      ?.deposits.find((d) => d.material === NUTRILLIUM_ORE && d.grade === 'rich');
    if (!rich) continue;
    const species = generateBodySpecies(detail.seed, tools, {
      stars: detail.stars,
      body,
      conditions: physics,
      biosphere,
    });
    const wild = species.filter((s) => s.unclassified !== null && s.habitat !== 'space');
    if (wild.length === 0) continue;
    const danger =
      physics.radiation >= b.hazardRadiation ||
      species.some(
        (s) => s.unclassified?.disposition === 'hostile' && s.unclassified.threat >= b.dangerThreat,
      );
    if (needDanger && !danger) continue;
    return { body, species: rng.pick(wild), depositId: rich.id };
  }
  return null;
}

function pointInSectors(rng: Rng, galaxy: GalaxyGeneration, sectorIds: readonly string[]) {
  const cell = sectorById(galaxy.shape.params, rng.pick(sectorIds));
  if (!cell) return null;
  return {
    x: rng.range(cell.min.x, cell.max.x),
    y: rng.range(cell.min.y, cell.max.y),
  };
}

function disc(rng: Rng, radius: number): Point {
  const r = radius * Math.sqrt(rng.nextFloat());
  const a = rng.range(0, 2 * Math.PI);
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}
