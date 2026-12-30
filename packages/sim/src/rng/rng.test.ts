import { describe, expect, it } from 'vitest';
import { createRng, RngError, type Rng, type Seed } from './index.js';
import { PICK_ITEMS, SFC32_FIXTURES, WEIGHTED_ITEMS, WEIGHTS } from './fixtures/sfc32.fixtures.js';

const weightOf = (item: (typeof WEIGHTED_ITEMS)[number]): number =>
  WEIGHTS[WEIGHTED_ITEMS.indexOf(item)] as number;

function draw<T>(seed: Seed, count: number, fn: (rng: Rng) => T): T[] {
  const rng = createRng(seed);
  return Array.from({ length: count }, () => fn(rng));
}

function expectRngError(fn: () => unknown, code: RngError['code']): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(RngError);
    expect((error as RngError).code).toBe(code);
    return;
  }
  expect.fail(`expected RngError ${code}`);
}

describe('seed regression (fixtures from an independent implementation)', () => {
  for (const fixture of SFC32_FIXTURES) {
    const seed = fixture.seed as unknown as Seed;
    describe(`seed [${seed.join(', ')}]`, () => {
      it('matches the first 1,000 uint32 values', () => {
        expect(draw(seed, 1000, (r) => r.nextUint32())).toEqual(fixture.uint32);
      });
      it('matches nextFloat', () => {
        expect(draw(seed, fixture.float.length, (r) => r.nextFloat())).toEqual(fixture.float);
      });
      it('matches nextInt', () => {
        expect(draw(seed, fixture.intD6.length, (r) => r.nextInt(1, 6))).toEqual(fixture.intD6);
        expect(draw(seed, fixture.intWide.length, (r) => r.nextInt(-1000, 1000))).toEqual(
          fixture.intWide,
        );
      });
      it('matches range', () => {
        expect(draw(seed, fixture.range.length, (r) => r.range(-5, 5))).toEqual(fixture.range);
      });
      it('matches chance', () => {
        expect(draw(seed, fixture.chance30.length, (r) => r.chance(0.3))).toEqual(fixture.chance30);
      });
      it('matches pick', () => {
        expect(draw(seed, fixture.pick.length, (r) => r.pick(PICK_ITEMS))).toEqual(fixture.pick);
      });
      it('matches weightedPick', () => {
        expect(
          draw(seed, fixture.weightedPick.length, (r) => r.weightedPick(WEIGHTED_ITEMS, weightOf)),
        ).toEqual(fixture.weightedPick);
      });
      it('matches shuffle', () => {
        const input = Array.from({ length: 10 }, (_, i) => i);
        expect(draw(seed, fixture.shuffle.length, (r) => r.shuffle(input))).toEqual(
          fixture.shuffle,
        );
      });
    });
  }
});

describe('independence', () => {
  it('gives different sequences for different seeds', () => {
    const sequences = SFC32_FIXTURES.map((f) => f.uint32.join(','));
    expect(new Set(sequences).size).toBe(sequences.length);
    const neighbours = draw([1, 2, 3, 5], 100, (r) => r.nextUint32());
    expect(neighbours).not.toEqual(draw([1, 2, 3, 4], 100, (r) => r.nextUint32()));
  });

  it('keeps no shared state between instances', () => {
    const first = createRng([1, 2, 3, 4]);
    const second = createRng([1, 2, 3, 4]);
    const a = [first.nextUint32(), first.nextUint32()];
    createRng([9, 9, 9, 9]).nextUint32();
    const b = [second.nextUint32(), second.nextUint32()];
    expect(b).toEqual(a);
  });
});

describe('distribution (100,000 draws, fixed seed)', () => {
  const N = 100_000;
  const seed: Seed = [0x2545f491, 0x4f6cdd1d, 0x9e3779b9, 0x7f4a7c15];

  // The loops check plain values and assert once: 100,000 expect calls can pass 5 s on a slow CI runner.
  it('nextInt stays in bounds and is uniform', { timeout: 30_000 }, () => {
    const counts = new Map<number, number>();
    const outOfBounds: number[] = [];
    for (const value of draw(seed, N, (r) => r.nextInt(1, 6))) {
      if (value < 1 || value > 6) outOfBounds.push(value);
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    expect(outOfBounds).toEqual([]);
    expect(counts.size).toBe(6);
    for (const count of counts.values()) {
      expect(Math.abs(count / N - 1 / 6)).toBeLessThan(0.01);
    }
  });

  it('nextInt handles the full 2^32 span and single values', () => {
    const rng = createRng(seed);
    expect(rng.nextInt(7, 7)).toBe(7);
    const value = rng.nextInt(-(2 ** 31), 2 ** 31 - 1);
    expect(value).toBeGreaterThanOrEqual(-(2 ** 31));
    expect(value).toBeLessThanOrEqual(2 ** 31 - 1);
  });

  it('nextFloat and range stay in [min, max)', { timeout: 30_000 }, () => {
    const rng = createRng(seed);
    let sum = 0;
    const outOfBounds: number[] = [];
    for (let i = 0; i < N; i++) {
      const f = rng.nextFloat();
      if (!(f >= 0 && f < 1)) outOfBounds.push(f);
      const r = rng.range(-2, 3);
      if (!(r >= -2 && r < 3)) outOfBounds.push(r);
      sum += f;
    }
    expect(outOfBounds).toEqual([]);
    expect(Math.abs(sum / N - 0.5)).toBeLessThan(0.01);
    expect(rng.range(4, 4)).toBe(4);
  });

  it('chance matches its probability, with exact edges', () => {
    const hits = draw(seed, N, (r) => r.chance(0.3)).filter(Boolean).length;
    expect(Math.abs(hits / N - 0.3)).toBeLessThan(0.01);
    expect(draw(seed, 1000, (r) => r.chance(0)).some(Boolean)).toBe(false);
    expect(draw(seed, 1000, (r) => r.chance(1)).every(Boolean)).toBe(true);
  });

  it('weightedPick respects weights and never picks zero-weight items', () => {
    const counts = { common: 0, uncommon: 0, rare: 0 };
    for (const item of draw(seed, N, (r) => r.weightedPick(WEIGHTED_ITEMS, weightOf))) {
      counts[item]++;
    }
    expect(Math.abs(counts.common / N - 0.7)).toBeLessThan(0.01);
    expect(Math.abs(counts.uncommon / N - 0.2)).toBeLessThan(0.01);
    expect(Math.abs(counts.rare / N - 0.1)).toBeLessThan(0.01);

    const picks = draw(seed, 10_000, (r) =>
      r.weightedPick(['never', 'always'], (x) => (x === 'never' ? 0 : 1)),
    );
    expect(picks.every((p) => p === 'always')).toBe(true);
  });

  it('shuffle returns a permutation and leaves the input alone', () => {
    const rng = createRng(seed);
    const input = Object.freeze(Array.from({ length: 50 }, (_, i) => i));
    const shuffled = rng.shuffle(input);
    expect(shuffled).not.toBe(input);
    expect([...shuffled].sort((x, y) => x - y)).toEqual(input);
    expect(rng.shuffle([])).toEqual([]);
  });
});

describe('input guards', () => {
  const rng = createRng([1, 2, 3, 4]);

  it('rejects invalid seeds', () => {
    expectRngError(() => createRng([1, 2, 3] as unknown as Seed), 'INVALID_SEED');
    expectRngError(() => createRng([1, 2, 3, -1]), 'INVALID_SEED');
    expectRngError(() => createRng([1, 2, 3, 2 ** 32]), 'INVALID_SEED');
    expectRngError(() => createRng([1, 2, 3, 0.5]), 'INVALID_SEED');
    expectRngError(() => createRng([1, 2, 3, Number.NaN]), 'INVALID_SEED');
  });

  it('rejects empty arrays', () => {
    expectRngError(() => rng.pick([]), 'EMPTY_ARRAY');
    expectRngError(() => rng.weightedPick([], () => 1), 'EMPTY_ARRAY');
  });

  it('rejects bad ranges', () => {
    expectRngError(() => rng.nextInt(5, 4), 'INVALID_RANGE');
    expectRngError(() => rng.nextInt(0.5, 4), 'INVALID_RANGE');
    expectRngError(() => rng.nextInt(0, Number.POSITIVE_INFINITY), 'INVALID_RANGE');
    expectRngError(() => rng.nextInt(0, 2 ** 32), 'INVALID_RANGE');
    expectRngError(() => rng.range(2, 1), 'INVALID_RANGE');
    expectRngError(() => rng.range(0, Number.NaN), 'INVALID_RANGE');
  });

  it('rejects bad probabilities', () => {
    expectRngError(() => rng.chance(-0.1), 'INVALID_PROBABILITY');
    expectRngError(() => rng.chance(1.1), 'INVALID_PROBABILITY');
    expectRngError(() => rng.chance(Number.NaN), 'INVALID_PROBABILITY');
  });

  it('rejects bad weights', () => {
    expectRngError(() => rng.weightedPick([1, 2], (x) => (x === 1 ? -1 : 1)), 'INVALID_WEIGHT');
    expectRngError(() => rng.weightedPick([1, 2], () => Number.NaN), 'INVALID_WEIGHT');
    expectRngError(
      () => rng.weightedPick([1, 2], () => Number.POSITIVE_INFINITY),
      'INVALID_WEIGHT',
    );
    expectRngError(() => rng.weightedPick([1, 2], () => 0), 'ZERO_TOTAL_WEIGHT');
  });
});
