// Generator version pinning (0004, 0051, CLAUDE.md architecture rule 9).
//
// THE RULE: any change that alters generated output for a given seed needs a NEW generator
// version. Older versions are kept, unchanged, while any galaxy uses them. Each galaxy records the
// version it was created with and keeps generating with it; only a deliberate, separately ticketed
// migration moves a galaxy to a newer generator.
//
// What counts as "generated output": the RNG (rng/), seed derivation (seed/), the game calendar
// (time/), tuning values that feed generation (tuning/), and every generation entry point (E07).
// A version bundles all of them, so a new version can swap any part while old ones keep theirs.
//
// The guard: every registered version has a fixture of its output for known seeds
// (fixtures/vN.ts, checked by registry.test.ts). If a change makes a fixture fail, either revert
// it or add a new version with a new fixture; never edit an existing version's fixture.
//
// Version 1 bundles spatial generation (E07, AR-0068 – AR-0078) through `space.galaxy`. Later
// epics that add galaxy-wide landscapes (refining, fold currents, material signatures, life and
// Enclaves, …) register them under version 1 only while no real galaxy exists, refreshing its
// fixture in the same ticket; once one does, they go into a new version and v1 stays as it is.

import { z } from 'zod';
import { createRng, type Rng, type Seed } from '../rng/index.js';
import {
  bodySeed,
  childSeed,
  rootSeed,
  sectorSeed,
  seedToHex,
  streamSeed,
  systemSeed,
} from '../seed/index.js';
import { createGalaxyLife, lifeFingerprint, type GalaxyLife } from '../life/galaxy-life.js';
import {
  generateRefiningLandscape,
  refiningFingerprint,
  type RefiningLandscape,
} from '../refining/landscape.js';
import { createGalaxyGeneration, spaceFingerprint, type GalaxyGeneration } from '../space/index.js';
import { GeneratorVersionSchema, type GeneratorVersion } from '../storage/index.js';

/** The seed-derivation rules a generator version uses. */
export interface SeedRules {
  readonly root: (text: string) => Seed;
  readonly child: (parent: Seed, id: string) => Seed;
  readonly sector: (galaxy: Seed, sectorId: string) => Seed;
  readonly system: (sector: Seed, systemId: string) => Seed;
  readonly body: (system: Seed, bodyId: string) => Seed;
  readonly stream: (parent: Seed, kind: string, id: string) => Seed;
}

/**
 * Plain, JSON-serializable data summarizing what a generator produces for a seed. Each version's
 * fixture pins it; E07 adds generated galaxy content as generation entry points arrive.
 */
export type GeneratorFingerprint = { readonly [key: string]: unknown };

/** One generator version: everything that decides generated output. */
export interface Generator {
  readonly version: GeneratorVersion;
  /** Creates the RNG for a seed. */
  readonly rng: (seed: Seed) => Rng;
  /** Seed derivation for each level and stream. */
  readonly seeds: SeedRules;
  /** Output for a known root seed text, compared against the version's fixture. */
  readonly fingerprint: (rootText: string) => GeneratorFingerprint;
  /** Spatial generation (E07): everything about a galaxy from its seed. */
  readonly space: {
    readonly galaxy: (galaxySeed: Seed) => GalaxyGeneration;
  };
  /** Galaxy-level life (E08): Enclaves, their history and Nutrillium-Bonded Species. */
  readonly life: {
    readonly galaxy: (galaxySeed: Seed, galaxy: GalaxyGeneration) => GalaxyLife;
  };
  /** The refining landscape (E15): refinery settings to output, the same across a galaxy. */
  readonly refining: {
    readonly landscape: (galaxySeed: Seed) => RefiningLandscape;
  };
}

/** Why a generator lookup failed. */
export interface GeneratorError {
  readonly code: 'INVALID_VERSION' | 'UNKNOWN_VERSION';
  readonly version: unknown;
  readonly message: string;
}

export type GeneratorResult =
  | { readonly ok: true; readonly generator: Generator }
  | { readonly ok: false; readonly error: GeneratorError };

/** A set of generator versions with a lookup. */
export interface GeneratorRegistry {
  readonly versions: readonly GeneratorVersion[];
  /** The generator for a galaxy's recorded version, or a typed error. */
  readonly generatorFor: (version: unknown) => GeneratorResult;
}

/** Builds a registry. Throws if versions are invalid or repeated (a programming error, caught by tests). */
export function defineGeneratorRegistry(generators: readonly Generator[]): GeneratorRegistry {
  const byVersion = new Map<number, Generator>();
  for (const generator of generators) {
    if (!GeneratorVersionSchema.safeParse(generator.version).success) {
      throw new Error(`Generator version ${String(generator.version)} is not a positive integer.`);
    }
    if (byVersion.has(generator.version)) {
      throw new Error(`Generator version ${generator.version} is registered twice.`);
    }
    byVersion.set(generator.version, Object.freeze({ ...generator }));
  }
  const versions = Object.freeze([...byVersion.keys()].sort((a, b) => a - b));

  const generatorFor = (version: unknown): GeneratorResult => {
    const parsed = GeneratorVersionSchema.safeParse(version);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'INVALID_VERSION',
          version,
          message: `A generator version is a positive integer (got ${String(version)}).`,
        },
      };
    }
    const generator = byVersion.get(parsed.data);
    if (!generator) {
      return {
        ok: false,
        error: {
          code: 'UNKNOWN_VERSION',
          version,
          message: `Generator version ${parsed.data} is not registered (known: ${versions.join(', ') || 'none'}).`,
        },
      };
    }
    return { ok: true, generator };
  };

  return Object.freeze({ versions, generatorFor });
}

/** Fingerprint shared by versions whose only generated output so far is seeds and RNG draws. */
function seedAndRngFingerprint(seeds: SeedRules, rng: (seed: Seed) => Rng) {
  return (rootText: string): GeneratorFingerprint => {
    const galaxy = seeds.root(rootText);
    const sector = seeds.sector(galaxy, 's-0');
    const system = seeds.system(sector, 'sys-0');
    const body = seeds.body(system, 'b-0');
    const draws = rng(body);
    return {
      galaxy: seedToHex(galaxy),
      sector: seedToHex(sector),
      system: seedToHex(system),
      body: seedToHex(body),
      child: seedToHex(seeds.child(galaxy, 'c-0')),
      stream: seedToHex(seeds.stream(galaxy, 'battle', 'x-0')),
      rng: Array.from({ length: 8 }, () => draws.nextUint32()),
    };
  };
}

const V1_SEEDS: SeedRules = {
  root: rootSeed,
  child: childSeed,
  sector: sectorSeed,
  system: systemSeed,
  body: bodySeed,
  stream: streamSeed,
};

/** Caches a pure fingerprint per seed text: generating whole galaxies takes about a second each. */
function memoize(
  fingerprint: (rootText: string) => GeneratorFingerprint,
): (rootText: string) => GeneratorFingerprint {
  const cache = new Map<string, GeneratorFingerprint>();
  return (rootText) => {
    let out = cache.get(rootText);
    if (out === undefined) {
      out = fingerprint(rootText);
      cache.set(rootText, out);
    }
    return out;
  };
}

const V1_TOOLS = { rng: createRng, seeds: V1_SEEDS };
const v1Galaxy = (galaxySeed: Seed) => createGalaxyGeneration(galaxySeed, V1_TOOLS);
const v1SeedAndRng = seedAndRngFingerprint(V1_SEEDS, createRng);

/**
 * Generator version 1: sfc32 (AR-0001), the cyrb128 seed hierarchy (AR-0002), spatial generation
 * (E07: shape, stars, bodies, physics, regions, deposits, designations, starting regions, arrival
 * guarantees and sites) and galaxy-level life (E08: Enclaves, seeded history, Nutrillium-Bonded
 * Species; body life is generated per body on demand) and the refining landscape (E15).
 */
export const GENERATOR_V1: Generator = {
  version: 1,
  rng: createRng,
  seeds: V1_SEEDS,
  fingerprint: memoize((rootText) => {
    const seed = V1_SEEDS.root(rootText);
    const galaxy = v1Galaxy(seed);
    return {
      ...v1SeedAndRng(rootText),
      space: spaceFingerprint(galaxy),
      life: lifeFingerprint(createGalaxyLife(seed, V1_TOOLS, galaxy)),
      refining: refiningFingerprint(generateRefiningLandscape(seed, V1_TOOLS)),
    };
  }),
  space: { galaxy: v1Galaxy },
  life: { galaxy: (galaxySeed, galaxy) => createGalaxyLife(galaxySeed, V1_TOOLS, galaxy) },
  refining: { landscape: (galaxySeed) => generateRefiningLandscape(galaxySeed, V1_TOOLS) },
};

/** Every generator version the game can run. Never remove a version a galaxy may still use. */
export const GENERATORS = defineGeneratorRegistry([GENERATOR_V1]);

/** The generator version new galaxies are created with. */
export const CURRENT_GENERATOR_VERSION: GeneratorVersion = 1;

/** Known root seed texts every version's fixture covers. */
export const FINGERPRINT_SEEDS: readonly string[] = ['astral-reach', 'galaxy-0001', 'Sol ☉'];

/** The schema of a fingerprint fixture file. */
export const GeneratorFixtureSchema = z.record(z.string(), z.record(z.string(), z.unknown()));
