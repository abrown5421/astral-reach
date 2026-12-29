// Civilization placement (AR-0085, 0095 L1, L4, L6): the galaxy's Enclaves, placed at galaxy level
// because Interstellar Powers span sectors. About 50–80 per galaxy: about 60% pre-spacefaring, 30%
// Local Spacefarers and 4–8 Interstellar Powers (Q116).
//
// Each Enclave's home is a world with complex life; its founder is that world's first species,
// generated as sapient (AR-0083 `enclaveHome`). Enclaves gather around seeded clusters, so some
// regions are crowded and others empty, and some pre-spacefaring peoples live near the starts so
// most starting regions have an Enclave within sector range.
//
// Starting-region limits (L6): no spacefaring territory in any arrival system or inside any
// starting region (within `startingRegionRadius` of its center); Local Spacefarers may border one;
// Interstellar Powers hold whole sectors that touch no starting region, with their homes far from
// every start. Pre-spacefaring Enclaves hold one world and may live anywhere, an arrival system or
// a Power's sphere included (0085 61d). Spacefaring territories never overlap at the start.

import type { Rng, Seed } from '../rng/index.js';
import { allBodies, type Body } from '../space/bodies.js';
import type { GalaxyGeneration } from '../space/galaxy.js';
import {
  sectorAt,
  sectorById,
  sectorId,
  sectorsInDisc,
  type SectorCell,
} from '../space/sectors.js';
import { distance, type GenerationTools, type Point } from '../space/shape.js';
import type { StarSystem } from '../space/stars.js';
import { tuning } from '../tuning/index.js';
import { BIOSPHERE_RICHNESS, generateBiosphere } from './biosphere.js';
import type { EnclaveType, Species } from './schemas.js';
import { generateBodySpecies } from './species.js';

/** Where an Enclave lives and what it holds when the galaxy begins. */
export interface EnclavePlacement {
  /** `enclave-<n>`, stable for the galaxy. */
  readonly id: string;
  readonly type: EnclaveType;
  readonly homeSystemId: string;
  /** The home system's position (light-years from the galaxy center). */
  readonly homePosition: Point;
  readonly homeBodyId: string;
  /** The sapient founding species of the home world (its first species). */
  readonly founder: Species;
  /** Systems held: the home system for pre-spacefaring Enclaves (their one world), one or a few for Local Spacefarers, the home system for Powers (which hold sectors). */
  readonly systemIds: readonly string[];
  /** Sectors held: only Interstellar Powers hold sectors. */
  readonly sectorIds: readonly string[];
  /** The cluster it was placed around, or null for a lone Enclave or one placed near a start. */
  readonly cluster: number | null;
}

/** True when a point lies inside a starting region. */
export function insideStartingRegion(galaxy: GalaxyGeneration, point: Point): boolean {
  const radius = tuning.life.enclaves.value.startingRegionRadius;
  return galaxy.starts().some((s) => distance(s.center, point) <= radius);
}

/** True when any part of a sector lies inside a starting region. */
export function sectorTouchesStartingRegion(galaxy: GalaxyGeneration, cell: SectorCell): boolean {
  const radius = tuning.life.enclaves.value.startingRegionRadius;
  return galaxy.starts().some((s) => {
    const x = Math.max(cell.min.x, Math.min(s.center.x, cell.max.x));
    const y = Math.max(cell.min.y, Math.min(s.center.y, cell.max.y));
    return distance(s.center, { x, y }) <= radius;
  });
}

/** A system's best Enclave home world, with its sapient founder, or null. */
export function enclaveHomeIn(
  galaxy: GalaxyGeneration,
  tools: GenerationTools,
  system: StarSystem,
): { readonly body: Body; readonly founder: Species } | null {
  const minimum = BIOSPHERE_RICHNESS.indexOf(tuning.life.enclaves.value.homeRichness);
  const detail = galaxy.system(system);
  for (const body of allBodies(detail.planets)) {
    const physics = detail.physics.get(body.id);
    if (!physics?.surface) continue;
    const biosphere = generateBiosphere(detail.seed, tools, body, physics);
    const life = biosphere.surface;
    if (!life || life.hardy || BIOSPHERE_RICHNESS.indexOf(life.richness) < minimum) continue;
    const [founder] = generateBodySpecies(detail.seed, tools, {
      stars: detail.stars,
      body,
      conditions: physics,
      biosphere,
      enclaveHome: true,
    });
    if (founder) return { body, founder };
  }
  return null;
}

/** The galaxy's Enclaves at its start, Powers first, then Local Spacefarers, then the rest. */
export function placeEnclaves(
  galaxySeed: Seed,
  tools: GenerationTools,
  galaxy: GalaxyGeneration,
): EnclavePlacement[] {
  const e = tuning.life.enclaves.value;
  const rng = tools.rng(tools.seeds.stream(galaxySeed, 'life', 'enclaves'));
  const { shape, field } = galaxy;
  const starts = galaxy.starts();
  const arrivals = new Set(starts.map((s) => s.arrivalSystemId));

  const total = rng.nextInt(e.count[0], e.count[1]);
  const powers = rng.nextInt(e.powers[0], e.powers[1]);
  const locals = Math.round(total * e.localShare);
  const others = total - powers - locals;

  const clusterCount = rng.nextInt(e.clusters[0], e.clusters[1]);
  const clusters = Array.from({ length: clusterCount }, () => discPoint(rng, shape.radius * 0.85));

  const discSectors = new Map(sectorsInDisc(shape).map((c) => [c.id, c]));
  const powerSectors = new Set<string>();
  const heldSystems = new Set<string>();
  const homes = new Set<string>();
  const out: EnclavePlacement[] = [];
  const eligibleForPower = (cell: SectorCell | undefined): cell is SectorCell =>
    cell !== undefined &&
    discSectors.has(cell.id) &&
    !powerSectors.has(cell.id) &&
    !sectorTouchesStartingRegion(galaxy, cell);
  const inPowerSector = (system: StarSystem) => powerSectors.has(system.sectorId);
  const farFromStarts = (point: Point, clearance: number) =>
    starts.every((s) => distance(s.center, point) >= clearance);

  /** Tries seeded points until a system near one has a home world that passes `ok`. */
  const place = (
    point: () => { point: Point; cluster: number | null },
    ok: (system: StarSystem) => boolean,
  ): { system: StarSystem; body: Body; founder: Species; cluster: number | null } | null => {
    for (let attempt = 0; attempt < e.attempts; attempt++) {
      const { point: p, cluster } = point();
      for (const system of field.nearest(p, e.candidatesPerPoint)) {
        if (homes.has(system.id) || heldSystems.has(system.id) || !ok(system)) continue;
        const home = enclaveHomeIn(galaxy, tools, system);
        if (home) return { system, ...home, cluster };
      }
    }
    return null;
  };
  const anywhere = () => ({ point: discPoint(rng, shape.radius), cluster: null });
  const clustered = () => {
    if (clusters.length === 0 || rng.nextFloat() >= e.clusteredShare) return anywhere();
    const cluster = rng.nextInt(0, clusters.length - 1);
    const c = clusters[cluster] ?? { x: 0, y: 0 };
    return {
      point: { x: c.x + gaussian(rng) * e.clusterSpread, y: c.y + gaussian(rng) * e.clusterSpread },
      cluster,
    };
  };
  const nearStart = () => {
    const s = starts[rng.nextInt(0, starts.length - 1)];
    if (!s) return anywhere();
    const angle = rng.range(0, 2 * Math.PI);
    const reach = rng.range(e.startingRegionRadius, e.sectorRange * 0.9);
    return {
      point: { x: s.center.x + Math.cos(angle) * reach, y: s.center.y + Math.sin(angle) * reach },
      cluster: null,
    };
  };
  const record = (
    type: EnclaveType,
    found: { system: StarSystem; body: Body; founder: Species; cluster: number | null },
    systemIds: string[],
    sectorIds: string[],
  ) => {
    homes.add(found.system.id);
    if (type !== 'pre-spacefaring') for (const id of systemIds) heldSystems.add(id);
    out.push({
      id: `enclave-${String(out.length + 1)}`,
      type,
      homeSystemId: found.system.id,
      homePosition: found.system.position,
      homeBodyId: found.body.id,
      founder: found.founder,
      systemIds,
      sectorIds,
      cluster: found.cluster,
    });
  };

  // Interstellar Powers: whole sectors clear of every starting region, homes far from the starts.
  const powerPoint = () => {
    for (let i = 0; i < 50; i++) {
      const p = discPoint(rng, shape.radius * 0.9);
      if (farFromStarts(p, e.powerStartClearance) && eligibleForPower(sectorAt(shape.params, p))) {
        return { point: p, cluster: null };
      }
    }
    return anywhere();
  };
  for (let i = 0; i < powers; i++) {
    const found = place(powerPoint, (system) => {
      return (
        !arrivals.has(system.id) &&
        farFromStarts(system.position, e.powerStartClearance) &&
        eligibleForPower(sectorById(shape.params, system.sectorId))
      );
    });
    if (!found) continue;
    const home = sectorById(shape.params, found.system.sectorId);
    if (!home) continue;
    const wanted = rng.nextInt(e.powerSectors[0], e.powerSectors[1]);
    const sectors = [home.id];
    powerSectors.add(home.id);
    const neighbors = rng.shuffle(
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].map(([dc, dr]) => sectorById(shape.params, neighborId(home, dc ?? 0, dr ?? 0))),
    );
    for (const cell of neighbors) {
      if (sectors.length >= wanted) break;
      if (eligibleForPower(cell)) {
        sectors.push(cell.id);
        powerSectors.add(cell.id);
      }
    }
    record('interstellar-power', found, [found.system.id], sectors);
  }

  // Local Spacefarers: one or a few systems, outside every starting region (they may border one).
  const localSystem = (system: StarSystem) =>
    !arrivals.has(system.id) &&
    !insideStartingRegion(galaxy, system.position) &&
    !inPowerSector(system);
  for (let i = 0; i < locals; i++) {
    const found = place(clustered, localSystem);
    if (!found) continue;
    const extra = rng.nextInt(e.localExtraSystems[0], e.localExtraSystems[1]);
    const nearby = field
      .systemsWithin(found.system.position, e.localReach)
      .filter((s) => s.id !== found.system.id && !homes.has(s.id) && !heldSystems.has(s.id))
      .filter(localSystem)
      .slice(0, extra);
    record('local-spacefarer', found, [found.system.id, ...nearby.map((s) => s.id)], []);
  }

  // Pre-spacefaring peoples: one world each, anywhere outside spacefaring systems.
  for (let i = 0; i < others; i++) {
    const near = rng.nextFloat() < e.nearStartShare;
    const found = place(near ? nearStart : clustered, () => true);
    if (!found) continue;
    record('pre-spacefaring', found, [found.system.id], []);
  }
  // Every galaxy has an Enclave (AR-0090): if the seeded search placed none, the nearest home world
  // to the galaxy's center (searched outward, no rolls) holds one pre-spacefaring people.
  if (out.length === 0) {
    for (const system of field.nearest({ x: 0, y: 0 }, e.fallbackSystems)) {
      const home = enclaveHomeIn(galaxy, tools, system);
      if (home) {
        record('pre-spacefaring', { system, ...home, cluster: null }, [system.id], []);
        break;
      }
    }
  }
  return out;
}

function neighborId(cell: SectorCell, dc: number, dr: number): string {
  return sectorId(cell.column + dc, cell.row + dr);
}

function discPoint(rng: Rng, radius: number): Point {
  const r = radius * Math.sqrt(rng.nextFloat());
  const a = rng.range(0, 2 * Math.PI);
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

function gaussian(rng: Rng): number {
  const u = 1 - rng.nextFloat();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng.nextFloat());
}
