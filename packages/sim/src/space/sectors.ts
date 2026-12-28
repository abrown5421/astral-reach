// The sector grid (AR-0068, 0094 G1): square cells about 1,000 ly on a side over the disc. Sector
// IDs come from grid coordinates, so they're stable for a generator version: `s-<column>-<row>`,
// counted from the grid's south-west corner. The grid always spans the largest radius the version
// allows, so a sector's ID never depends on one galaxy's seeded radius.

import type { Seed } from '../rng/index.js';
import type { GalaxyShape, GenerationTools, Point, ShapeParams } from './shape.js';

export interface SectorCell {
  readonly id: string;
  readonly column: number;
  readonly row: number;
  /** The cell's south-west corner, in light-years from the galaxy center. */
  readonly min: Point;
  /** The cell's north-east corner. */
  readonly max: Point;
}

/** Cells from the center to the grid's edge on each side: enough for the largest seeded radius. */
export function sectorGridHalfWidth(params: ShapeParams): number {
  return Math.ceil((params.discRadius * (1 + params.discRadiusVariation)) / params.sectorSize);
}

/** The ID of the sector at grid coordinates. */
export function sectorId(column: number, row: number): string {
  return `s-${column}-${row}`;
}

/** The cell at grid coordinates. */
export function sectorCell(params: ShapeParams, column: number, row: number): SectorCell {
  const half = sectorGridHalfWidth(params);
  const size = params.sectorSize;
  const min = { x: (column - half) * size, y: (row - half) * size };
  return { id: sectorId(column, row), column, row, min, max: { x: min.x + size, y: min.y + size } };
}

/** The sector containing a point, or undefined outside the grid. */
export function sectorAt(params: ShapeParams, point: Point): SectorCell | undefined {
  const half = sectorGridHalfWidth(params);
  const column = Math.floor(point.x / params.sectorSize) + half;
  const row = Math.floor(point.y / params.sectorSize) + half;
  if (column < 0 || row < 0 || column >= half * 2 || row >= half * 2) return undefined;
  return sectorCell(params, column, row);
}

/** The cell for a sector ID, or undefined if it isn't one of this grid's IDs. */
export function sectorById(params: ShapeParams, id: string): SectorCell | undefined {
  const match = /^s-(\d+)-(\d+)$/.exec(id);
  if (!match) return undefined;
  const column = Number(match[1]);
  const row = Number(match[2]);
  const half = sectorGridHalfWidth(params);
  if (column >= half * 2 || row >= half * 2) return undefined;
  return sectorCell(params, column, row);
}

/** Every sector that overlaps the galaxy's disc, row by row from the south-west. */
export function sectorsInDisc(shape: GalaxyShape): SectorCell[] {
  const half = sectorGridHalfWidth(shape.params);
  const cells: SectorCell[] = [];
  for (let row = 0; row < half * 2; row++) {
    for (let column = 0; column < half * 2; column++) {
      const cell = sectorCell(shape.params, column, row);
      const nearX = Math.max(cell.min.x, Math.min(0, cell.max.x));
      const nearY = Math.max(cell.min.y, Math.min(0, cell.max.y));
      if (Math.hypot(nearX, nearY) < shape.radius) cells.push(cell);
    }
  }
  return cells;
}

/** A sector's seed, from the galaxy seed and the sector ID (AR-0002). */
export function sectorSeedFor(galaxySeed: Seed, tools: GenerationTools, id: string): Seed {
  return tools.seeds.sector(galaxySeed, id);
}
