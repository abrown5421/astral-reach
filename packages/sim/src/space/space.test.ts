import { describe, expect, it } from 'vitest';
import { GENERATOR_V1 } from '../generators/index.js';
import { createRng } from '../rng/index.js';
import {
  distance,
  distanceToNearestStart,
  generateGalaxyShape,
  minSpacing,
  sectorAt,
  sectorById,
  sectorSeedFor,
  sectorsInDisc,
  starDensity,
  STARTING_REGION_COUNT,
  type GalaxyShape,
  type Point,
} from './index.js';

const shapeFor = (text: string) => generateGalaxyShape(GENERATOR_V1.seeds.root(text), GENERATOR_V1);
const SEEDS = Array.from({ length: 200 }, (_, i) => `galaxy-${i}`);
const SHAPES = SEEDS.map(shapeFor);

const round = (n: number) => Math.round(n * 10) / 10;

/** A plain, rounded summary for regression fixtures. */
function summary(shape: GalaxyShape) {
  const pt = (p: Point) => [round(p.x), round(p.y)];
  return {
    radius: round(shape.radius),
    coreRadius: round(shape.coreRadius),
    armTwist: round(shape.armTwist * 1000) / 1000,
    arms: shape.arms.map((a) => round(a.phase * 1000) / 1000),
    voids: shape.voids.map((v) => [...pt(v.center), round(v.radius)]),
    starts: shape.startCenters.slice(0, 5).map(pt),
    sectors: sectorsInDisc(shape).length,
  };
}

/** A point on an arm's center line, at radius r. */
function onArm(shape: GalaxyShape, armIndex: number, r: number): Point {
  const arm = shape.arms[armIndex];
  if (arm === undefined) throw new Error('no arm');
  const angle = arm.phase + shape.armTwist * Math.log(r / shape.coreRadius);
  return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
}

describe('galaxy shape (AR-0068)', () => {
  it('is the same for the same seed: shape, density and sectors', () => {
    const a = shapeFor('repeat-me');
    const b = shapeFor('repeat-me');
    expect(b).toEqual(a);
    expect(sectorsInDisc(b)).toEqual(sectorsInDisc(a));
    const rng = createRng([1, 2, 3, 4]);
    for (let i = 0; i < 200; i++) {
      const p = { x: rng.range(-6000, 6000), y: rng.range(-6000, 6000) };
      expect(starDensity(b, p)).toBe(starDensity(a, p));
    }
  });

  it('differs between seeds: arm count, twist and voids', () => {
    expect(new Set(SHAPES.map((s) => s.arms.length)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(SHAPES.map((s) => round(s.armTwist))).size).toBeGreaterThan(10);
    const firstVoids = SHAPES.map((s) => JSON.stringify(s.voids[0]?.center));
    expect(new Set(firstVoids).size).toBe(SHAPES.length);
  });

  it('keeps every number in its tuned range', () => {
    for (const s of SHAPES) {
      const p = s.params;
      expect(s.radius).toBeGreaterThanOrEqual(p.discRadius * (1 - p.discRadiusVariation));
      expect(s.radius).toBeLessThanOrEqual(p.discRadius * (1 + p.discRadiusVariation));
      expect(s.coreRadius / s.radius).toBeGreaterThanOrEqual(p.coreRadiusMin);
      expect(s.coreRadius / s.radius).toBeLessThanOrEqual(p.coreRadiusMax);
      expect(s.arms.length).toBeGreaterThanOrEqual(p.armCountMin);
      expect(s.arms.length).toBeLessThanOrEqual(p.armCountMax);
      expect(s.voids.length).toBeLessThanOrEqual(p.voidCountMax);
    }
  });
});

describe('the star-density field (AR-0068)', () => {
  it('stays in [0, 1] and is zero outside the disc, for every seed', () => {
    const rng = createRng([9, 8, 7, 6]);
    for (const s of SHAPES.slice(0, 60)) {
      for (let i = 0; i < 300; i++) {
        const p = { x: rng.range(-6000, 6000), y: rng.range(-6000, 6000) };
        const d = starDensity(s, p);
        expect(d).toBeGreaterThanOrEqual(0);
        expect(d).toBeLessThanOrEqual(1);
        if (Math.hypot(p.x, p.y) >= s.radius) expect(d).toBe(0);
      }
    }
  });

  it('is highest in the core, high on the arms, low between them and in voids', () => {
    for (const s of SHAPES.slice(0, 60)) {
      const center = starDensity(s, { x: 0, y: 0 });
      expect(center).toBeGreaterThan(0.95);
      const r = s.radius * 0.5;
      // Measured without voids: a void may sit on an arm.
      const arm = starDensity({ ...s, voids: [] }, onArm(s, 0, r));
      // Halfway between two arms, on the same circle.
      const between =
        s.arms.length > 1
          ? starDensity(s, {
              x: r * Math.cos(((s.arms[0]?.phase ?? 0) + (s.arms[1]?.phase ?? 0)) / 2),
              y: 0,
            })
          : 0;
      expect(arm).toBeLessThan(center);
      expect(arm).toBeGreaterThan(s.params.interArmDensity);
      expect(between).toBeLessThan(center);
      // Voids don't overlap, so at a void's center only that void thins the stars.
      const withoutVoids = { ...s, voids: [] };
      for (const v of s.voids) {
        expect(starDensity(s, v.center)).toBeCloseTo(
          starDensity(withoutVoids, v.center) * (1 - s.params.voidDepth),
          12,
        );
      }
    }
  });

  it('has denser arms than the gaps between them, on average', () => {
    for (const s of SHAPES.slice(0, 60)) {
      let onArms = 0;
      let off = 0;
      for (let r = s.radius * 0.3; r < s.radius * 0.8; r += 200) {
        const p = onArm(s, 0, r);
        onArms += starDensity(s, p);
        const a = Math.atan2(p.y, p.x) + Math.PI / s.arms.length;
        off += starDensity(s, { x: r * Math.cos(a), y: r * Math.sin(a) });
      }
      expect(onArms).toBeGreaterThan(off);
    }
  });
});

describe('the sector grid (AR-0068)', () => {
  it('covers the disc with about 80 cells of 1,000 ly', () => {
    for (const s of SHAPES) {
      const cells = sectorsInDisc(s);
      // Cells whose center lies inside: the disc's area in cells (about 80, 0094 G1).
      const centered = cells.filter((c) => Math.hypot(c.min.x + 500, c.min.y + 500) < s.radius);
      expect(centered.length).toBeGreaterThanOrEqual(65);
      expect(centered.length).toBeLessThanOrEqual(95);
      // Every cell that touches the disc, including partial ones at the rim.
      expect(cells.length).toBeGreaterThanOrEqual(centered.length);
      expect(cells.length).toBeLessThanOrEqual(120);
      expect(new Set(cells.map((c) => c.id)).size).toBe(cells.length);
    }
  });

  it('gives stable IDs from grid coordinates that round-trip', () => {
    const s = shapeFor('grid');
    const p = { x: 1234, y: -2345 };
    const cell = sectorAt(s.params, p);
    expect(cell?.id).toBe('s-7-3');
    expect(sectorById(s.params, 's-7-3')).toEqual(cell);
    expect(cell && p.x >= cell.min.x && p.x < cell.max.x).toBe(true);
    expect(sectorById(s.params, 'nope')).toBeUndefined();
    expect(sectorById(s.params, 's-99-0')).toBeUndefined();
    // The same IDs in every galaxy of this version, whatever its radius.
    expect(sectorAt(shapeFor('other').params, p)?.id).toBe('s-7-3');
  });

  it('seeds each sector from the galaxy seed and its ID', () => {
    const galaxy = GENERATOR_V1.seeds.root('sector-seeds');
    const a = sectorSeedFor(galaxy, GENERATOR_V1, 's-7-3');
    expect(a).toEqual(GENERATOR_V1.seeds.sector(galaxy, 's-7-3'));
    expect(sectorSeedFor(galaxy, GENERATOR_V1, 's-7-4')).not.toEqual(a);
  });
});

describe('the starting-region centers (AR-0068)', () => {
  it('places 25 centers at the minimum spacing for every tested seed', () => {
    for (const s of SHAPES) {
      expect(s.startCenters).toHaveLength(STARTING_REGION_COUNT);
      expect(minSpacing(s.startCenters)).toBeGreaterThanOrEqual(s.params.startMinSpacing);
    }
  });

  it('keeps them out of the densest core, off the rim and out of every void', () => {
    for (const s of SHAPES) {
      for (const c of s.startCenters) {
        const r = Math.hypot(c.x, c.y);
        expect(r).toBeGreaterThanOrEqual(s.coreRadius * s.params.startCoreClearance - 1e-6);
        expect(r).toBeLessThanOrEqual(s.radius * s.params.startRimLimit + 1e-6);
        for (const v of s.voids) {
          expect(distance(c, v.center)).toBeGreaterThanOrEqual(
            v.radius + s.params.voidStartClearance,
          );
        }
      }
    }
  });

  it('spreads them across the disc, in every direction', () => {
    for (const s of SHAPES) {
      const quadrants = new Set(s.startCenters.map((c) => `${c.x >= 0}${c.y >= 0}`));
      expect(quadrants.size).toBe(4);
    }
  });

  it('measures the distance to the nearest center', () => {
    const s = shapeFor('nearest');
    const first = s.startCenters[0] as Point;
    expect(distanceToNearestStart(s, first)).toBe(0);
    const far = { x: s.radius * 3, y: 0 };
    expect(distanceToNearestStart(s, far)).toBe(
      Math.min(...s.startCenters.map((c) => distance(far, c))),
    );
  });
});

describe('galaxy shape regression (AR-0068)', () => {
  it('produces known output for known seeds', () => {
    expect(summary(shapeFor('astral-reach'))).toMatchInlineSnapshot(`
      {
        "armTwist": 1.5499,
        "arms": [
          1.4157,
          -2.9576,
          -0.7906,
        ],
        "coreRadius": 488.5,
        "radius": 5083.8,
        "sectors": 104,
        "starts": [
          [
            4310.2,
            -1103.9,
          ],
          [
            -4678.2,
            975.4,
          ],
          [
            554.6,
            4746.5,
          ],
          [
            -618.3,
            -4738.6,
          ],
          [
            -885.6,
            -585,
          ],
        ],
        "voids": [
          [
            2395.5,
            1048,
            289.4,
          ],
          [
            3222.7,
            -2379.5,
            381.3,
          ],
          [
            4605.1,
            -70.6,
            302.9,
          ],
          [
            3142.4,
            -1277,
            569.8,
          ],
          [
            -1610.7,
            -1818.9,
            356.6,
          ],
        ],
      }
    `);
    expect(summary(shapeFor('fixture-2'))).toMatchInlineSnapshot(`
      {
        "armTwist": 2.5376,
        "arms": [
          -2.1825,
          -0.7601,
          0.3347,
          1.6253,
          2.7345,
        ],
        "coreRadius": 575.1,
        "radius": 5072.6,
        "sectors": 104,
        "starts": [
          [
            992.2,
            -3761.9,
          ],
          [
            -1766.7,
            4428.9,
          ],
          [
            4527.6,
            1495.6,
          ],
          [
            -4688.5,
            -868.4,
          ],
          [
            527,
            861.2,
          ],
        ],
        "voids": [
          [
            -1714.1,
            -3163.6,
            265.6,
          ],
          [
            -1040.2,
            3016.7,
            370.2,
          ],
          [
            -3127.5,
            -2064.6,
            319.4,
          ],
          [
            2558.3,
            -1796.9,
            268.1,
          ],
          [
            -2398.2,
            135.2,
            350.1,
          ],
        ],
      }
    `);
  });
});
