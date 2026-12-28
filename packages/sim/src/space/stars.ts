// Star placement (AR-0069, 0094 G1, 0004): lazy, by fixed sub-cells, so any part of the galaxy can
// be generated without its neighbors' stars.
//
// Each sub-cell draws `starsPerSubCellAtPeak` candidates from its own seed and keeps each with
// probability equal to the star density at that point (thinning). Each candidate also gets a
// seeded priority. A candidate becomes a star only if no candidate of higher priority lies within
// `minStarSpacing`, looking across sub-cell and sector borders. Candidates are a pure function of
// their sub-cell's seed, so the result never depends on which cells were generated first: a
// neighbor's candidates are regenerated, never its stars.
//
// System IDs are `<sectorId>:<column>-<row>:<index>`: the sector, the sub-cell within it, and the
// star's place among that sub-cell's stars. A system's seed comes from its sector's seed and ID.

import type { Seed } from '../rng/index.js';
import { sectorId, sectorGridHalfWidth } from './sectors.js';
import {
  distance,
  GenerationError,
  starDensity,
  type GalaxyShape,
  type GenerationTools,
  type Point,
} from './shape.js';

/** A placed star system: where it is and how to name and seed it. Plain, regenerated data. */
export interface StarSystem {
  readonly id: string;
  readonly sectorId: string;
  readonly position: Point;
}

interface Candidate {
  readonly position: Point;
  readonly priority: number;
  /** Ties broken by place: sub-cell, then index (never happens in practice). */
  readonly order: number;
}

/** A sub-cell's coordinates on the galaxy-wide sub-cell grid. */
export interface SubCellRef {
  readonly gx: number;
  readonly gy: number;
}

/**
 * The stars of one galaxy, generated on demand. It remembers what it has generated (pure, so
 * caching is safe); create one per request, never keep it between requests (rule 4).
 */
export interface StarField {
  readonly shape: GalaxyShape;
  /** The stars in one sub-cell. */
  readonly subCell: (cell: SubCellRef) => readonly StarSystem[];
  /** Every star in a sector, sub-cell by sub-cell. */
  readonly sector: (sectorId: string) => readonly StarSystem[];
  /** Every star within `radius` light-years of `point`, nearest first. */
  readonly systemsWithin: (point: Point, radius: number) => StarSystem[];
  /** The `count` stars nearest `point`, nearest first (fewer if the galaxy runs out). */
  readonly nearest: (point: Point, count: number) => StarSystem[];
  /** The sub-cell containing a point. */
  readonly subCellAt: (point: Point) => SubCellRef;
}

export function createStarField(
  galaxySeed: Seed,
  tools: GenerationTools,
  shape: GalaxyShape,
): StarField {
  const params = shape.params;
  const size = params.subCellSize;
  const perSector = Math.round(params.sectorSize / size);
  if (Math.abs(perSector * size - params.sectorSize) > 1e-9) {
    throw new GenerationError('subCellSize must divide sectorSize: check Q115 numbers.');
  }
  if (params.minStarSpacing >= size / 2) {
    throw new GenerationError('minStarSpacing must be under half a sub-cell: check Q115 numbers.');
  }
  const half = sectorGridHalfWidth(params);
  const cellsPerSide = half * 2 * perSector;
  const origin = -half * params.sectorSize;
  const sectorSeeds = new Map<string, Seed>();
  const candidateCache = new Map<number, readonly Candidate[]>();
  const starCache = new Map<number, readonly StarSystem[]>();

  const key = (gx: number, gy: number) => gy * cellsPerSide + gx;
  const inGrid = (gx: number, gy: number) =>
    gx >= 0 && gy >= 0 && gx < cellsPerSide && gy < cellsPerSide;

  const sectorSeedOf = (id: string): Seed => {
    let seed = sectorSeeds.get(id);
    if (seed === undefined) {
      seed = tools.seeds.sector(galaxySeed, id);
      sectorSeeds.set(id, seed);
    }
    return seed;
  };

  const describe = (gx: number, gy: number) => {
    const column = Math.floor(gx / perSector);
    const row = Math.floor(gy / perSector);
    return {
      sector: sectorId(column, row),
      local: `${gx - column * perSector}-${gy - row * perSector}`,
      min: { x: origin + gx * size, y: origin + gy * size },
    };
  };

  const candidates = (gx: number, gy: number): readonly Candidate[] => {
    if (!inGrid(gx, gy)) return [];
    const k = key(gx, gy);
    const cached = candidateCache.get(k);
    if (cached !== undefined) return cached;
    const { sector, local, min } = describe(gx, gy);
    // Skip cells wholly outside the disc: their density is zero everywhere.
    const nearX = Math.max(min.x, Math.min(0, min.x + size));
    const nearY = Math.max(min.y, Math.min(0, min.y + size));
    const list: Candidate[] = [];
    if (Math.hypot(nearX, nearY) < shape.radius) {
      const rng = tools.rng(tools.seeds.child(sectorSeedOf(sector), `cell-${local}`));
      for (let i = 0; i < params.starsPerSubCellAtPeak; i++) {
        const position = { x: min.x + rng.nextFloat() * size, y: min.y + rng.nextFloat() * size };
        const keep = rng.nextFloat() < starDensity(shape, position);
        const priority = rng.nextUint32();
        if (keep) list.push({ position, priority, order: k * params.starsPerSubCellAtPeak + i });
      }
    }
    candidateCache.set(k, list);
    return list;
  };

  const beats = (a: Candidate, b: Candidate) =>
    a.priority > b.priority || (a.priority === b.priority && a.order > b.order);

  const subCell = ({ gx, gy }: SubCellRef): readonly StarSystem[] => {
    if (!inGrid(gx, gy)) return [];
    const k = key(gx, gy);
    const cached = starCache.get(k);
    if (cached !== undefined) return cached;
    const own = candidates(gx, gy);
    const { sector, local, min } = describe(gx, gy);
    const spacing = params.minStarSpacing;
    const stars: StarSystem[] = [];
    for (const c of own) {
      // Only neighbors whose edge is within the spacing can hold a conflicting candidate.
      const left = c.position.x - min.x < spacing;
      const right = min.x + size - c.position.x < spacing;
      const down = c.position.y - min.y < spacing;
      const up = min.y + size - c.position.y < spacing;
      let blocked = false;
      for (let dy = down ? -1 : 0; dy <= (up ? 1 : 0) && !blocked; dy++) {
        for (let dx = left ? -1 : 0; dx <= (right ? 1 : 0) && !blocked; dx++) {
          for (const other of dx === 0 && dy === 0 ? own : candidates(gx + dx, gy + dy)) {
            if (other !== c && beats(other, c) && distance(other.position, c.position) < spacing) {
              blocked = true;
              break;
            }
          }
        }
      }
      if (!blocked) {
        stars.push({
          id: `${sector}:${local}:${stars.length}`,
          sectorId: sector,
          position: c.position,
        });
      }
    }
    starCache.set(k, stars);
    return stars;
  };

  const subCellAt = (point: Point): SubCellRef => ({
    gx: Math.floor((point.x - origin) / size),
    gy: Math.floor((point.y - origin) / size),
  });

  const systemsWithin = (point: Point, radius: number): StarSystem[] => {
    const lo = subCellAt({ x: point.x - radius, y: point.y - radius });
    const hi = subCellAt({ x: point.x + radius, y: point.y + radius });
    const found: { star: StarSystem; d: number }[] = [];
    for (let gy = Math.max(0, lo.gy); gy <= Math.min(cellsPerSide - 1, hi.gy); gy++) {
      for (let gx = Math.max(0, lo.gx); gx <= Math.min(cellsPerSide - 1, hi.gx); gx++) {
        // Skip cells whose nearest point is outside the circle.
        const cx = Math.max(origin + gx * size, Math.min(point.x, origin + (gx + 1) * size));
        const cy = Math.max(origin + gy * size, Math.min(point.y, origin + (gy + 1) * size));
        if (Math.hypot(cx - point.x, cy - point.y) > radius) continue;
        for (const star of subCell({ gx, gy })) {
          const d = distance(star.position, point);
          if (d <= radius) found.push({ star, d });
        }
      }
    }
    return sortByDistance(found);
  };

  const nearest = (point: Point, count: number): StarSystem[] => {
    if (count <= 0) return [];
    // Grow the search radius until it holds enough stars, or covers the whole grid.
    const limit = Math.hypot(Math.abs(point.x) - origin, Math.abs(point.y) - origin);
    for (let radius = size; ; radius *= 2) {
      const found = systemsWithin(point, radius);
      if (found.length >= count || radius >= limit) return found.slice(0, count);
    }
  };

  const sector = (id: string): readonly StarSystem[] => {
    const match = /^s-(\d+)-(\d+)$/.exec(id);
    if (!match) return [];
    const column = Number(match[1]);
    const row = Number(match[2]);
    if (column >= half * 2 || row >= half * 2) return [];
    const stars: StarSystem[] = [];
    for (let y = 0; y < perSector; y++) {
      for (let x = 0; x < perSector; x++) {
        stars.push(...subCell({ gx: column * perSector + x, gy: row * perSector + y }));
      }
    }
    return stars;
  };

  return { shape, subCell, sector, systemsWithin, nearest, subCellAt };
}

function sortByDistance(found: { star: StarSystem; d: number }[]): StarSystem[] {
  return found
    .sort((a, b) => a.d - b.d || (a.star.id < b.star.id ? -1 : a.star.id > b.star.id ? 1 : 0))
    .map((f) => f.star);
}

/** A star system's seed, from its sector's seed and its ID (AR-0002). */
export function systemSeedFor(galaxySeed: Seed, tools: GenerationTools, system: StarSystem): Seed {
  return tools.seeds.system(tools.seeds.sector(galaxySeed, system.sectorId), system.id);
}
