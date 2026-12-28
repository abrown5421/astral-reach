import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import {
  createStarField,
  distance,
  generateGalaxyShape,
  sectorAt,
  systemSeedFor,
  type Point,
  type StarField,
  type StarSystem,
} from './index.js';

declare const performance: { now(): number };

const tools = GENERATOR_V1;

/** An array item that must exist. */
function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`no item at ${index}`);
  return item;
}
const fieldFor = (text: string): StarField => {
  const seed = tools.seeds.root(text);
  return createStarField(seed, tools, generateGalaxyShape(seed, tools));
};
const SPACING = fieldFor('astral-reach').shape.params.minStarSpacing;

/** Every star in the sub-cells overlapping a square, generated cell by cell in the given order. */
function starsInSquare(field: StarField, center: Point, half: number, reverse = false) {
  const lo = field.subCellAt({ x: center.x - half, y: center.y - half });
  const hi = field.subCellAt({ x: center.x + half, y: center.y + half });
  const cells = [];
  for (let gy = lo.gy; gy <= hi.gy; gy++)
    for (let gx = lo.gx; gx <= hi.gx; gx++) cells.push({ gx, gy });
  if (reverse) cells.reverse();
  return cells.flatMap((cell) => field.subCell(cell));
}

const byId = (stars: readonly StarSystem[]) => [...stars].sort((a, b) => (a.id < b.id ? -1 : 1));

describe('star placement (AR-0069)', () => {
  it('is the same for the same seed', () => {
    const a = fieldFor('fixture-2');
    const b = fieldFor('fixture-2');
    expect(a.sector('s-6-6')).toEqual(b.sector('s-6-6'));
    expect(a.sector('s-6-6').length).toBeGreaterThan(1000);
  });

  it('does not depend on the order cells are generated in', () => {
    for (const text of ['astral-reach', 'fixture-2', 'galaxy-7']) {
      const center = at(fieldFor(text).shape.startCenters, 3);
      const forward = starsInSquare(fieldFor(text), center, 160);
      const backward = starsInSquare(fieldFor(text), center, 160, true);
      expect(byId(backward)).toEqual(byId(forward));
      // One cell alone, in a fresh field, matches the same cell after all its neighbors.
      const warm = fieldFor(text);
      starsInSquare(warm, center, 160);
      const cell = warm.subCellAt(center);
      expect(fieldFor(text).subCell(cell)).toEqual(warm.subCell(cell));
    }
  });

  it('keeps the minimum spacing across sub-cell and sector borders', () => {
    for (const text of ['astral-reach', 'fixture-2', 'galaxy-3']) {
      const field = fieldFor(text);
      // (0, 0) is the densest point and the corner of four sectors; (0, 500) crosses a sector edge.
      for (const center of [
        { x: 0, y: 0 },
        { x: 0, y: 500 },
        { x: 1000, y: -1000 },
      ]) {
        const stars = field.systemsWithin(center, 90);
        const sectors = new Set(stars.map((s) => s.sectorId));
        expect(sectors.size).toBeGreaterThan(1);
        let closest = Infinity;
        for (let i = 0; i < stars.length; i++) {
          for (let j = i + 1; j < stars.length; j++) {
            closest = Math.min(closest, distance(at(stars, i).position, at(stars, j).position));
          }
        }
        expect(closest).toBeGreaterThanOrEqual(SPACING);
      }
    }
  });

  it('places stars 5–10 ly apart where density peaks and sparser away from it', () => {
    const field = fieldFor('astral-reach');
    const meanNearest = (center: Point) => {
      const stars = field.systemsWithin(center, 200);
      const inner = stars.filter((s) => distance(s.position, center) < 150);
      const sum = inner.reduce((total, a) => {
        let m = Infinity;
        for (const b of stars) if (a !== b) m = Math.min(m, distance(a.position, b.position));
        return total + m;
      }, 0);
      return sum / inner.length;
    };
    const core = meanNearest({ x: 0, y: 0 });
    expect(core).toBeGreaterThan(5);
    expect(core).toBeLessThan(10);
    expect(meanNearest(at(field.shape.startCenters, 0))).toBeGreaterThan(core * 1.3);
    // Nothing outside the disc.
    expect(field.systemsWithin({ x: field.shape.radius + 300, y: 0 }, 250)).toEqual([]);
  });

  it('gives stable, unique IDs from sector, sub-cell and index', () => {
    const field = fieldFor('astral-reach');
    const stars = field.sector('s-6-6');
    const ids = new Set(stars.map((s) => s.id));
    expect(ids.size).toBe(stars.length);
    for (const star of stars) {
      expect(star.id).toMatch(/^s-6-6:\d+-\d+:\d+$/);
      expect(sectorAt(field.shape.params, star.position)?.id).toBe(star.sectorId);
    }
    const seed = tools.seeds.root('astral-reach');
    const seeds = new Set(stars.slice(0, 50).map((s) => systemSeedFor(seed, tools, s)));
    expect(seeds.size).toBe(50);
  });
});

describe('star queries (AR-0069)', () => {
  it('finds the stars within a radius exactly as brute force does, nearest first', () => {
    for (const text of ['astral-reach', 'fixture-2']) {
      const field = fieldFor(text);
      const points = [{ x: 0, y: 0 }, at(field.shape.startCenters, 5), { x: -1234.5, y: 987.6 }];
      for (const point of points) {
        for (const radius of [0, 7, 49.9, 120, 250]) {
          const found = field.systemsWithin(point, radius);
          const brute = starsInSquare(fieldFor(text), point, radius + 1)
            .map((star) => ({ star, d: distance(star.position, point) }))
            .filter((x) => x.d <= radius)
            .sort((a, b) => a.d - b.d)
            .map((x) => x.star);
          expect(found.map((s) => s.id)).toEqual(brute.map((s) => s.id));
        }
      }
    }
  });

  it('finds the nearest stars to a point', () => {
    const field = fieldFor('fixture-2');
    for (const point of [{ x: 12.3, y: -45.6 }, at(field.shape.startCenters, 9)]) {
      const nearest = field.nearest(point, 12);
      expect(nearest).toHaveLength(12);
      const brute = field.systemsWithin(point, 400).slice(0, 12);
      expect(nearest).toEqual(brute);
    }
    // From far outside the disc, the search widens until it reaches the rim.
    const outside = field.nearest({ x: field.shape.radius * 1.15, y: 0 }, 3);
    expect(outside).toHaveLength(3);
    expect(field.nearest({ x: 0, y: 0 }, 0)).toEqual([]);
  });

  it('lists a sector as the union of its sub-cells, and nothing for unknown sectors', () => {
    const field = fieldFor('astral-reach');
    const stars = field.sector('s-5-6');
    expect(stars.every((s) => s.sectorId === 's-5-6')).toBe(true);
    expect(field.sector('s-99-0')).toEqual([]);
    expect(field.sector('nonsense')).toEqual([]);
  });

  it('answers a 250 ly query in a fresh field within the request budget', () => {
    // Budget: 100 ms for a cold 250 ly query at the densest point (measured: about 5 ms).
    const BUDGET_MS = 100;
    let worst = 0;
    for (const text of ['astral-reach', 'fixture-2', 'galaxy-11']) {
      const field = fieldFor(text);
      // eslint-disable-next-line no-restricted-properties -- timing the test itself, not game logic
      const start = performance.now();
      const found = field.systemsWithin({ x: 0, y: 0 }, 250);
      // eslint-disable-next-line no-restricted-properties -- timing the test itself, not game logic
      worst = Math.max(worst, performance.now() - start);
      expect(found.length).toBeGreaterThan(500);
    }
    expect(worst).toBeLessThan(BUDGET_MS);
  });
});

describe('star placement regression (AR-0069)', () => {
  it('produces known output for a known seed', () => {
    const field = fieldFor('astral-reach');
    const round = (n: number) => Math.round(n * 100) / 100;
    const cell = field.subCellAt(at(field.shape.startCenters, 0));
    expect({
      cell,
      stars: field.subCell(cell).map((s) => [s.id, round(s.position.x), round(s.position.y)]),
      sector: field.sector('s-6-6').length,
    }).toMatchInlineSnapshot(`
      {
        "cell": {
          "gx": 206,
          "gy": 97,
        },
        "sector": 3680,
        "stars": [
          [
            "s-10-4:6-17:0",
            4306.99,
            -1143.32,
          ],
        ],
      }
    `);
  });
});
