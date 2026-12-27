import { createRng, rootSeed } from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { SpatialIndex, type MapObject } from './spatial';

function objects(count: number): MapObject[] {
  const rng = createRng(rootSeed('spatial-test'));
  return Array.from({ length: count }, (_, i) => ({
    id: `o${i}`,
    x: rng.range(0, 1000),
    y: rng.range(0, 1000),
    radius: rng.range(1, 5),
    label: `O${i}`,
  }));
}

describe('SpatialIndex', () => {
  const all = objects(3000);
  const index = new SpatialIndex(all, 1000 / 64);

  it('finds exactly the objects in a rectangle, as a full scan would', () => {
    const rng = createRng(rootSeed('spatial-rects'));
    for (let i = 0; i < 50; i++) {
      const x = rng.range(-100, 1000);
      const y = rng.range(-100, 1000);
      const rect = { minX: x, minY: y, maxX: x + rng.range(0, 400), maxY: y + rng.range(0, 400) };
      const expected = all
        .filter((o) => o.x >= rect.minX && o.x <= rect.maxX && o.y >= rect.minY && o.y <= rect.maxY)
        .map((o) => o.id)
        .sort();
      expect(
        index
          .query(rect, 0)
          .map((o) => o.id)
          .sort(),
      ).toEqual(expected);
    }
  });

  it('answers a view larger than the map with every object in it', () => {
    expect(index.query({ minX: -1e6, minY: -1e6, maxX: 1e6, maxY: 1e6 }, 0)).toHaveLength(3000);
  });

  it('hits the nearest object under the point, honoring a minimum radius', () => {
    const small = new SpatialIndex(
      [
        { id: 'a', x: 10, y: 10, radius: 2, label: 'A' },
        { id: 'b', x: 13, y: 10, radius: 2, label: 'B' },
        { id: 'far', x: 500, y: 500, radius: 1, label: 'Far' },
      ],
      16,
    );
    expect(small.hitTest({ x: 10.5, y: 10 })?.id).toBe('a');
    expect(small.hitTest({ x: 12, y: 10 })?.id).toBe('b');
    expect(small.hitTest({ x: 30, y: 30 })).toBeNull();
    expect(small.hitTest({ x: 503, y: 500 })).toBeNull();
    expect(small.hitTest({ x: 503, y: 500 }, 4)?.id).toBe('far');
  });

  it('finds every object hit by brute force too', () => {
    const rng = createRng(rootSeed('spatial-hits'));
    for (let i = 0; i < 200; i++) {
      const p = { x: rng.range(0, 1000), y: rng.range(0, 1000) };
      const hits = all.filter((o) => Math.hypot(o.x - p.x, o.y - p.y) <= o.radius);
      const hit = index.hitTest(p);
      if (hits.length === 0) expect(hit).toBeNull();
      else expect(hits.map((o) => o.id)).toContain(hit?.id);
    }
  });
});
