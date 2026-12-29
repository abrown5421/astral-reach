// The spatial part of a generator version's fingerprint (AR-0079): a short readable summary of one
// galaxy plus hashes of the full generated content, so any change to spatial generation (code or
// the tuning that feeds it) changes the fixture. Numbers are rounded before hashing, so the last
// bits of floating-point math never decide the result.

import { rootSeed, seedToHex } from '../seed/index.js';
import type { GalaxyGeneration } from './galaxy.js';

const round = (n: number) => Number(n.toPrecision(9));

/** JSON with every number rounded to 9 significant digits and Maps as entry lists. */
function stable(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (typeof v === 'number') return Number.isFinite(v) ? round(v) : String(v);
    if (v instanceof Map) return [...(v as Map<unknown, unknown>).entries()];
    if (v instanceof Set) return [...(v as Set<unknown>).values()];
    return v;
  });
}

const hash = (value: unknown) => seedToHex(rootSeed(stable(value)));

/** A short hash of any generated value, numbers rounded first (for fingerprints beyond space). */
export const fingerprintHash = hash;

export function spaceFingerprint(galaxy: GalaxyGeneration): Record<string, unknown> {
  const { shape, field } = galaxy;
  const starts = galaxy.starts();
  const sites = galaxy.sites();
  const first = starts[0];
  if (!first) throw new Error('a galaxy has no starting regions');
  const sector = field.sector(
    field.systemsWithin(first.center, 1000).find((s) => s.id === first.arrivalSystemId)?.sectorId ??
      '',
  );
  const arrival = sector.find((s) => s.id === first.arrivalSystemId);
  if (!arrival) throw new Error('the first arrival system is missing from its sector');
  const detail = galaxy.system(arrival);
  const bodies = galaxy.bodies(arrival);
  const names = galaxy.designations(arrival);

  return {
    shape: {
      radius: round(shape.radius),
      arms: shape.arms.length,
      voids: shape.voids.length,
      hash: hash(shape),
    },
    sector: {
      id: arrival.sectorId,
      systems: sector.length,
      first: sector.slice(0, 3).map((s) => s.id),
      hash: hash(sector),
    },
    system: {
      id: arrival.id,
      code: names.code,
      star: detail.stars.primary.starClass,
      bodies: [...names.bodies.values()],
      deposits: [...bodies.values()].reduce((n, b) => n + b.deposits.length, 0),
      hash: hash({ detail: { ...detail, physics: detail.physics }, bodies, names }),
    },
    starts: {
      arrivals: starts.slice(0, 3).map((r) => r.arrivalSystemId),
      hash: hash(starts),
    },
    sites: {
      stations: sites.stations.map((s) => s.systemId),
      hash: hash({ stations: sites.stations, derelicts: sites.derelicts }),
    },
  };
}
