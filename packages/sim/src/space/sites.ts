// Sites (AR-0078, 0094 G5–G6, 0057, 0080 55d): seeded places of interest. Each has its own seed;
// what's inside is up to its own system (E19 derelicts, E26 Stations, later epics for ruins and
// anomalies). Sites are generated, never stored: only changes to them are.
//
// - A derelict orbits a body in every arrival system.
// - Ruins (on a body with a surface) and anomalies turn up system by system, more often farther
//   from the starts (by Rarity Zone).
// - 7–12 A.R.I. Stations spread over the disc, at least a clearance from every start and a spacing
//   from each other, each at a real system.

import type { Rng, Seed } from '../rng/index.js';
import { tuning } from '../tuning/index.js';
import { allBodies, type Body } from './bodies.js';
import { RARITY_ZONES, rarityZoneFor } from './deposits.js';
import {
  distance,
  distanceToNearestStart,
  GenerationError,
  type GalaxyShape,
  type GenerationTools,
  type Point,
} from './shape.js';
import { systemSeedFor, type StarField, type StarSystem } from './stars.js';
import type { StartingRegion } from './starts.js';
import { generateSystemDetail } from './system-detail.js';

export const SITE_KINDS = ['derelict', 'ruin', 'anomaly', 'station'] as const;
export type SiteKind = (typeof SITE_KINDS)[number];

/** What a ruin was: no precursor race, only fallen civilizations and old wars (0095). */
export const RUIN_KINDS = ['settlement', 'outpost', 'wreck-field'] as const;
export const ANOMALY_KINDS = ['gravitational', 'radiation', 'signal'] as const;

export interface Site {
  /** `derelict:<systemId>`, `ruin:<systemId>`, `anomaly:<systemId>` or `station-<n>`. */
  readonly id: string;
  readonly kind: SiteKind;
  /** A ruin's or anomaly's kind; null for derelicts and Stations. */
  readonly variety: string | null;
  readonly systemId: string;
  /** The body it sits on or orbits; null for an anomaly in open space. */
  readonly bodyId: string | null;
  readonly position: Point;
  /** The site's own seed, for the system that fills it. */
  readonly seed: Seed;
}

export interface SiteMap {
  /** The A.R.I. Stations, `station-1` first. */
  readonly stations: readonly Site[];
  /** One derelict per starting region, in region order. */
  readonly derelicts: readonly Site[];
  /** Every site in a system. */
  readonly inSystem: (system: StarSystem) => Site[];
  /** Every site within `radius` light-years of `point`, nearest system first. */
  readonly within: (point: Point, radius: number) => Site[];
}

/** The galaxy's sites. Make one per request, like the star field it reads. */
export function createSiteMap(
  galaxySeed: Seed,
  tools: GenerationTools,
  shape: GalaxyShape,
  field: StarField,
  starts: readonly StartingRegion[],
): SiteMap {
  const derelicts = starts.map((region) => {
    const system = findSystem(field, region.center, region.arrivalSystemId);
    const detail = generateSystemDetail(galaxySeed, tools, system);
    const seed = tools.seeds.stream(detail.seed, 'site', 'derelict');
    const bodies = allBodies(detail.planets);
    const body = tools.rng(seed).pick(bodies);
    return site('derelict', null, system, body.id, seed, `derelict:${system.id}`);
  });
  const stations = placeStations(galaxySeed, tools, shape, field);
  const byId = new Map<string, Site[]>();
  for (const s of [...derelicts, ...stations]) {
    byId.set(s.systemId, [...(byId.get(s.systemId) ?? []), s]);
  }

  const inSystem = (system: StarSystem): Site[] => [
    ...(byId.get(system.id) ?? []),
    ...scatteredSites(galaxySeed, tools, shape, system),
  ];
  return {
    stations,
    derelicts,
    inSystem,
    within: (point, radius) => field.systemsWithin(point, radius).flatMap(inSystem),
  };
}

/** A system's ruin and anomaly, if it has them. Cheap: it needs no starting regions. */
export function scatteredSites(
  galaxySeed: Seed,
  tools: GenerationTools,
  shape: GalaxyShape,
  system: StarSystem,
): Site[] {
  const s = tuning.generation.sites.value;
  const zone = RARITY_ZONES.indexOf(rarityZoneFor(distanceToNearestStart(shape, system.position)));
  const systemSeed = systemSeedFor(galaxySeed, tools, system);
  const out: Site[] = [];

  const ruinSeed = tools.seeds.stream(systemSeed, 'site', 'ruin');
  const ruinRng = tools.rng(ruinSeed);
  // Draw the roll and the kind first, so a ruin's kind never depends on its zone.
  const ruinRoll = ruinRng.nextFloat();
  const ruinKind = ruinRng.pick(RUIN_KINDS);
  if (ruinRoll < (s.ruinChance[zone] ?? 0)) {
    const detail = generateSystemDetail(galaxySeed, tools, system);
    const surfaces = allBodies(detail.planets).filter((b) => detail.physics.get(b.id)?.surface);
    if (surfaces.length > 0) {
      const body = ruinRng.pick(surfaces);
      out.push(site('ruin', ruinKind, system, body.id, ruinSeed, `ruin:${system.id}`));
    }
  }

  const anomalySeed = tools.seeds.stream(systemSeed, 'site', 'anomaly');
  const anomalyRng = tools.rng(anomalySeed);
  const anomalyRoll = anomalyRng.nextFloat();
  const anomalyKind = anomalyRng.pick(ANOMALY_KINDS);
  if (anomalyRoll < (s.anomalyChance[zone] ?? 0)) {
    out.push(site('anomaly', anomalyKind, system, null, anomalySeed, `anomaly:${system.id}`));
  }
  return out;
}

function placeStations(
  galaxySeed: Seed,
  tools: GenerationTools,
  shape: GalaxyShape,
  field: StarField,
): Site[] {
  const s = tuning.generation.sites.value;
  const rng = tools.rng(tools.seeds.stream(galaxySeed, 'sites', 'stations'));
  const count = rng.nextInt(s.stationCount[0], s.stationCount[1]);
  const clear = (p: Point) => distanceToNearestStart(shape, p) >= s.stationStartClearance;

  // Spread them out: each attempt draws candidate points and keeps those far enough from every
  // start and from the Stations already kept; the spacing relaxes if an attempt falls short.
  let spacing = s.stationMinSpacing;
  for (let attempt = 0; attempt < 20; attempt++, spacing *= 0.9) {
    const kept: { system: StarSystem }[] = [];
    for (let i = 0; i < 400 && kept.length < count; i++) {
      const point = diskPoint(rng, shape.radius * s.stationDiscReach);
      if (!clear(point)) continue;
      const [system] = field.nearest(point, 1);
      if (!system || !clear(system.position)) continue;
      if (kept.some((k) => distance(k.system.position, system.position) < spacing)) continue;
      kept.push({ system });
    }
    if (kept.length === count) {
      return kept.map(({ system }, i) => {
        const detail = generateSystemDetail(galaxySeed, tools, system);
        const seed = tools.seeds.stream(detail.seed, 'site', 'station');
        const host = largest(allBodies(detail.planets));
        return site('station', null, system, host?.id ?? null, seed, `station-${String(i + 1)}`);
      });
    }
  }
  throw new GenerationError('No layout of A.R.I. Stations fits: check Q115 numbers.');
}

function site(
  kind: SiteKind,
  variety: string | null,
  system: StarSystem,
  bodyId: string | null,
  seed: Seed,
  id: string,
): Site {
  return { id, kind, variety, systemId: system.id, bodyId, position: system.position, seed };
}

/** The body a Station orbits: the largest one. */
function largest(bodies: readonly Body[]): Body | undefined {
  return bodies.reduce<Body | undefined>(
    (a, b) => (a === undefined || b.radius > a.radius ? b : a),
    undefined,
  );
}

function diskPoint(rng: Rng, radius: number): Point {
  const r = radius * Math.sqrt(rng.nextFloat());
  const angle = rng.nextFloat() * Math.PI * 2;
  return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
}

function findSystem(field: StarField, center: Point, id: string): StarSystem {
  const max = tuning.generation.arrivalSearchRadius.value.at(-1) ?? 0;
  const found = field.systemsWithin(center, max).find((s) => s.id === id);
  if (!found) throw new GenerationError(`arrival system ${id} isn't near its center`);
  return found;
}
