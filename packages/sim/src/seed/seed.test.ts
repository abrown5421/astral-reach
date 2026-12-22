import { describe, expect, it } from 'vitest';
import { createRng, type Seed } from '../rng/index.js';
import {
  bodySeed,
  bodySeedFromGalaxy,
  childSeed,
  levelSeed,
  rootSeed,
  sectorSeed,
  SeedError,
  SeedHexSchema,
  SeedSchema,
  seedFromHex,
  seedToHex,
  streamSeed,
  systemSeed,
} from './index.js';
import { SEED_FIXTURES } from './fixtures/seed.fixtures.js';

const asSeed = (words: readonly number[]): Seed => words as unknown as Seed;

function expectSeedError(fn: () => unknown, code: SeedError['code']): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(SeedError);
    expect((error as SeedError).code).toBe(code);
    return;
  }
  expect.fail(`expected SeedError ${code}`);
}

describe('seed regression (fixtures from an independent implementation)', () => {
  for (const f of SEED_FIXTURES) {
    describe(`galaxy "${f.text}"`, () => {
      const galaxy = rootSeed(f.text);

      it('derives the root seed and its hex form', () => {
        expect(galaxy).toEqual(f.galaxy);
        expect(seedToHex(galaxy)).toBe(f.galaxyHex);
      });

      it('derives each spatial level', () => {
        const sector = sectorSeed(galaxy, 's-0-0');
        const system = systemSeed(sector, 'sys-17');
        expect(sector).toEqual(f.sector);
        expect(system).toEqual(f.system);
        expect(bodySeed(system, 'b-3')).toEqual(f.body);
        expect(childSeed(galaxy, 'anything')).toEqual(f.child);
      });

      it('derives a body straight from the galaxy seed and its path', () => {
        const path = { sectorId: 's-0-0', systemId: 'sys-17', bodyId: 'b-3' };
        expect(bodySeedFromGalaxy(asSeed(f.galaxy), path)).toEqual(f.body);
      });

      it('derives named streams', () => {
        expect(streamSeed(galaxy, 'battle', 'b-42')).toEqual(f.streams.battle);
        expect(streamSeed(asSeed(f.system), 'puzzle', 'p-1')).toEqual(f.streams.puzzle);
        expect(streamSeed(galaxy, 'timer', 't-9')).toEqual(f.streams.timer);
        expect(streamSeed(galaxy, 'route-risk', 'x')).toEqual(f.streams['route-risk']);
      });
    });
  }
});

describe('separation', () => {
  const galaxy = rootSeed('separation');

  it('gives siblings different seeds', () => {
    expect(sectorSeed(galaxy, 'a')).not.toEqual(sectorSeed(galaxy, 'b'));
    expect(systemSeed(galaxy, '1')).not.toEqual(systemSeed(galaxy, '2'));
  });

  it('keeps levels, children and streams apart for the same id', () => {
    const id = 'same-id';
    const seeds = [
      childSeed(galaxy, id),
      levelSeed(galaxy, 'sector', id),
      levelSeed(galaxy, 'system', id),
      levelSeed(galaxy, 'body', id),
      streamSeed(galaxy, 'battle', id),
      streamSeed(galaxy, 'puzzle', id),
      streamSeed(galaxy, 'timer', id),
    ].map(seedToHex);
    expect(new Set(seeds).size).toBe(seeds.length);
  });

  it('is not fooled by ids containing separators or quotes', () => {
    expect(childSeed(galaxy, 'a","b')).not.toEqual(childSeed(galaxy, 'a'));
    expect(streamSeed(galaxy, 'battle', 'x')).not.toEqual(childSeed(galaxy, 'stream:battle'));
  });

  it('has no collisions over 100,000 generated ids', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 50_000; i++) {
      seen.add(seedToHex(sectorSeed(galaxy, `s-${i}`)));
      seen.add(seedToHex(streamSeed(galaxy, 'battle', `s-${i}`)));
    }
    expect(seen.size).toBe(100_000);
  });
});

describe('independence from random sequences', () => {
  it('never consumes or changes a parent RNG', () => {
    const parent = rootSeed('independence');
    const untouched = createRng(parent);
    const expected = Array.from({ length: 20 }, () => untouched.nextUint32());

    const rng = createRng(parent);
    const drawn: number[] = [];
    for (let i = 0; i < 20; i++) {
      sectorSeed(parent, `s-${i}`);
      streamSeed(parent, 'timer', `t-${i}`);
      drawn.push(rng.nextUint32());
    }
    expect(drawn).toEqual(expected);
  });

  it('derived seeds feed createRng', () => {
    const rng = createRng(bodySeed(rootSeed('feed'), 'b-1'));
    expect(rng.nextInt(1, 6)).toBeGreaterThanOrEqual(1);
  });
});

describe('serialization', () => {
  it('round-trips through the Zod schemas', () => {
    const seed = sectorSeed(rootSeed('serialize'), 's-1');
    const json = JSON.parse(JSON.stringify(seed)) as unknown;
    expect(SeedSchema.parse(json)).toEqual(seed);
    const hex = seedToHex(seed);
    expect(SeedHexSchema.parse(hex)).toBe(hex);
    expect(seedFromHex(hex)).toEqual(seed);
    expect(seedFromHex(hex.toUpperCase())).toEqual(seed);
    expect(seedToHex([0, 0, 0, 0])).toBe('0'.repeat(32));
  });

  it('rejects malformed seeds', () => {
    expect(SeedSchema.safeParse([1, 2, 3]).success).toBe(false);
    expect(SeedSchema.safeParse([1, 2, 3, -1]).success).toBe(false);
    expect(SeedSchema.safeParse([1, 2, 3, 2 ** 32]).success).toBe(false);
    expect(SeedSchema.safeParse(['1', 2, 3, 4]).success).toBe(false);
    expect(SeedHexSchema.safeParse('abc').success).toBe(false);
  });
});

describe('input guards', () => {
  const galaxy = rootSeed('guards');

  it('rejects invalid parent seeds', () => {
    expectSeedError(() => sectorSeed(asSeed([1, 2, 3]), 'a'), 'INVALID_SEED');
    expectSeedError(() => childSeed(asSeed([1, 2, 3, 1.5]), 'a'), 'INVALID_SEED');
    expectSeedError(() => seedFromHex('xyz'), 'INVALID_SEED');
  });

  it('rejects empty identifiers', () => {
    expectSeedError(() => sectorSeed(galaxy, ''), 'INVALID_ID');
    expectSeedError(() => rootSeed(''), 'INVALID_ID');
  });

  it('rejects malformed stream kinds', () => {
    expectSeedError(() => streamSeed(galaxy, '', 'a'), 'INVALID_STREAM_KIND');
    expectSeedError(() => streamSeed(galaxy, 'Battle', 'a'), 'INVALID_STREAM_KIND');
    expectSeedError(() => streamSeed(galaxy, 'a:b', 'a'), 'INVALID_STREAM_KIND');
  });
});
