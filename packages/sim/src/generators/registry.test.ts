import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createRng } from '../rng/index.js';
import { rootSeed, seedToHex } from '../seed/index.js';
import { versionedSchema } from '../storage/index.js';
import { GENERATOR_FIXTURES } from './fixtures/index.js';
import {
  CURRENT_GENERATOR_VERSION,
  defineGeneratorRegistry,
  FINGERPRINT_SEEDS,
  GENERATOR_V1,
  GeneratorFixtureSchema,
  GENERATORS,
  type Generator,
  type GeneratorRegistry,
} from './index.js';

/** Each version's output for the known seeds, in fixture form. */
const outputOf = (generator: Generator) =>
  Object.fromEntries(FINGERPRINT_SEEDS.map((text) => [text, generator.fingerprint(text)]));

/** The regression guard, applied to any registry and fixture set. */
function fixtureProblems(
  registry: GeneratorRegistry,
  fixtures: Readonly<Record<number, unknown>>,
): string[] {
  const problems: string[] = [];
  for (const version of registry.versions) {
    const fixture = fixtures[version];
    if (!GeneratorFixtureSchema.safeParse(fixture).success) {
      problems.push(`generator ${version} has no fixture`);
      continue;
    }
    const result = registry.generatorFor(version);
    if (!result.ok) continue;
    if (JSON.stringify(outputOf(result.generator)) !== JSON.stringify(fixture)) {
      problems.push(`generator ${version} output changed`);
    }
  }
  return problems;
}

describe('the shipped registry', () => {
  it('matches every registered version against its fixture', () => {
    expect(fixtureProblems(GENERATORS, GENERATOR_FIXTURES)).toEqual([]);
    for (const version of GENERATORS.versions) {
      const result = GENERATORS.generatorFor(version);
      expect(result.ok && outputOf(result.generator)).toEqual(GENERATOR_FIXTURES[version]);
    }
    // Fingerprints generate whole galaxies (about a second each): generous for slow CI runners.
  }, 120_000);

  it('registers the current version, and it is the newest', () => {
    expect(GENERATORS.generatorFor(CURRENT_GENERATOR_VERSION).ok).toBe(true);
    expect(Math.max(...GENERATORS.versions)).toBe(CURRENT_GENERATOR_VERSION);
  });

  it('has a fixture for every version and no fixture without a version', () => {
    expect(Object.keys(GENERATOR_FIXTURES).map(Number)).toEqual([...GENERATORS.versions]);
  });

  it('version 1 uses the sfc32 RNG and the cyrb128 seed hierarchy', () => {
    const v1 = GENERATORS.generatorFor(1);
    if (!v1.ok) return;
    const seed = rootSeed('astral-reach');
    expect(seedToHex(v1.generator.seeds.root('astral-reach'))).toBe(seedToHex(seed));
    expect(v1.generator.rng(seed).nextUint32()).toBe(createRng(seed).nextUint32());
  });
});

describe('lookup', () => {
  it("selects the generator from a galaxy record's version", () => {
    const GalaxyRecord = versionedSchema(1, { name: z.string() });
    const record = GalaxyRecord.parse({ schemaVersion: 1, generatorVersion: 1, name: 'Vega' });
    const result = GENERATORS.generatorFor(record.generatorVersion);
    expect(result.ok && result.generator.version).toBe(1);
  });

  it('returns a typed error for unknown or invalid versions', () => {
    const unknown = GENERATORS.generatorFor(99);
    expect(unknown.ok).toBe(false);
    expect(!unknown.ok && unknown.error.code).toBe('UNKNOWN_VERSION');
    for (const bad of [0, -1, 1.5, '1', null, undefined]) {
      const result = GENERATORS.generatorFor(bad);
      expect(!result.ok && result.error.code, String(bad)).toBe('INVALID_VERSION');
    }
  });

  it('rejects bad registries', () => {
    expect(() => defineGeneratorRegistry([GENERATOR_V1, GENERATOR_V1])).toThrow(/twice/);
    expect(() => defineGeneratorRegistry([{ ...GENERATOR_V1, version: 0 }])).toThrow(
      /positive integer/,
    );
  });
});

describe('the regression guard (stand-in generators)', () => {
  // A stand-in v2 changes the RNG: different output for the same seeds.
  const standInV2: Generator = {
    ...GENERATOR_V1,
    version: 2,
    rng: (seed) => createRng([seed[1], seed[2], seed[3], seed[0]]),
    fingerprint: (text) => {
      const rng = createRng(rootSeed(text));
      return { draws: [rng.nextUint32(), rng.nextUint32()] };
    },
  };
  const v2Fixture = outputOf(standInV2);

  it('fails when a registered version changes its output', () => {
    const changedV1: Generator = {
      ...GENERATOR_V1,
      fingerprint: (text) => ({ ...GENERATOR_V1.fingerprint(text), extra: 1 }),
    };
    expect(fixtureProblems(defineGeneratorRegistry([changedV1]), GENERATOR_FIXTURES)).toEqual([
      'generator 1 output changed',
    ]);
  });

  it('fails when a version has no fixture', () => {
    expect(
      fixtureProblems(defineGeneratorRegistry([GENERATOR_V1, standInV2]), GENERATOR_FIXTURES),
    ).toEqual(['generator 2 has no fixture']);
  });

  it('adding a new version leaves older fixtures passing', () => {
    const registry = defineGeneratorRegistry([GENERATOR_V1, standInV2]);
    expect(fixtureProblems(registry, { ...GENERATOR_FIXTURES, 2: v2Fixture })).toEqual([]);
    expect(registry.versions).toEqual([1, 2]);
    const v1 = registry.generatorFor(1);
    const v2 = registry.generatorFor(2);
    expect(v1.ok && v2.ok).toBe(true);
    if (v1.ok && v2.ok) {
      const seed = rootSeed('pinned');
      expect(v1.generator.rng(seed).nextUint32()).not.toBe(v2.generator.rng(seed).nextUint32());
    }
  });
});
