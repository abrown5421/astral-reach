import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  checkMigrationChain,
  defineDocumentType,
  migrate,
  migration,
  StoredDocumentBaseSchema,
  versionedSchema,
  type MigrationResult,
} from './index.js';
import { DOCUMENT_TYPES } from '../documents.js';

// A sample document type, kept in tests only (AR-0005 notes).
// v1: { name, credits }
// v2: credits → treasury, adds discovered (empty to start)
// v3: name → commanderName
const SampleV1 = versionedSchema(1, { name: z.string().min(1), credits: z.number().int().min(0) });
const SampleV2 = versionedSchema(2, {
  name: z.string().min(1),
  treasury: z.number().int().min(0),
  discovered: z.array(z.string()),
});
const SampleV3 = versionedSchema(3, {
  commanderName: z.string().min(1),
  treasury: z.number().int().min(0),
  discovered: z.array(z.string()),
});
type SampleV3 = z.infer<typeof SampleV3>;

const sample = defineDocumentType({
  name: 'sample',
  currentVersion: 3,
  current: SampleV3,
  versions: { 1: SampleV1, 2: SampleV2, 3: SampleV3 },
  migrations: {
    1: migration(SampleV1, SampleV2, ({ credits, ...doc }) => ({
      ...doc,
      schemaVersion: 2 as const,
      treasury: credits,
      discovered: [],
    })),
    2: migration(SampleV2, SampleV3, ({ name, ...doc }) => ({
      ...doc,
      schemaVersion: 3 as const,
      commanderName: name,
    })),
  },
});

const v1 = { schemaVersion: 1, generatorVersion: 1, name: 'Vega', credits: 40 };
const v2 = {
  schemaVersion: 2 as const,
  generatorVersion: 1,
  name: 'Vega',
  treasury: 40,
  discovered: ['sys-1'],
};
const v3: SampleV3 = {
  schemaVersion: 3 as const,
  generatorVersion: 1,
  commanderName: 'Vega',
  treasury: 40,
  discovered: ['sys-1'],
};

function expectError<T>(result: MigrationResult<T>, code: string, version?: number) {
  expect(result.ok).toBe(false);
  if (result.ok) return;
  expect(result.error.code).toBe(code);
  expect(result.error.documentType).toBe('sample');
  if (version !== undefined) expect(result.error.version).toBe(version);
}

describe('the base schema', () => {
  it('requires schemaVersion and generatorVersion', () => {
    expect(
      StoredDocumentBaseSchema.safeParse({ schemaVersion: 1, generatorVersion: 1 }).success,
    ).toBe(true);
    expect(
      StoredDocumentBaseSchema.safeParse({ schemaVersion: 1, generatorVersion: 'g-2026' }).success,
    ).toBe(false);
    expect(
      StoredDocumentBaseSchema.safeParse({ schemaVersion: 0, generatorVersion: 1 }).success,
    ).toBe(false);
    expect(
      StoredDocumentBaseSchema.safeParse({ schemaVersion: 1.5, generatorVersion: 1 }).success,
    ).toBe(false);
    expect(
      StoredDocumentBaseSchema.safeParse({ schemaVersion: 1, generatorVersion: '' }).success,
    ).toBe(false);
    expect(StoredDocumentBaseSchema.safeParse({ schemaVersion: 1 }).success).toBe(false);
  });

  it('fixes schemaVersion in each version schema', () => {
    expect(SampleV2.safeParse({ ...v2, schemaVersion: 3 }).success).toBe(false);
  });
});

describe('migrating the sample type', () => {
  it('migrates version 1 to 3', () => {
    expect(migrate(sample, v1)).toEqual({
      ok: true,
      fromVersion: 1,
      value: {
        schemaVersion: 3 as const,
        generatorVersion: 1,
        commanderName: 'Vega',
        treasury: 40,
        discovered: [],
      },
    });
  });

  it('migrates version 2 to 3', () => {
    expect(migrate(sample, v2)).toEqual({ ok: true, fromVersion: 2, value: v3 });
  });

  it('passes the current version through, validated', () => {
    expect(migrate(sample, v3)).toEqual({ ok: true, fromVersion: 3, value: v3 });
  });

  it('keeps the generator version', () => {
    const result = migrate(sample, { ...v1, generatorVersion: 7 });
    expect(result.ok && result.value.generatorVersion).toBe(7);
  });

  it('does not change its input and gives the same output every time', () => {
    const input = JSON.parse(JSON.stringify(v1)) as typeof v1;
    const first = migrate(sample, input);
    expect(input).toEqual(v1);
    expect(migrate(sample, input)).toEqual(first);
  });
});

describe('rejection', () => {
  it('rejects future versions', () => {
    expectError(migrate(sample, { ...v3, schemaVersion: 4 }), 'FUTURE_VERSION', 4);
  });

  it('rejects unknown versions', () => {
    const noV1 = defineDocumentType({
      ...sample,
      versions: { 2: SampleV2, 3: SampleV3 },
      migrations: { 2: sample.migrations[2] as never },
    });
    expectError(migrate(noV1, v1), 'UNKNOWN_VERSION', 1);
  });

  it('rejects invalid data before migration', () => {
    expectError(migrate(sample, null), 'INVALID_DOCUMENT');
    expectError(migrate(sample, { name: 'no versions' }), 'INVALID_DOCUMENT');
    expectError(migrate(sample, { ...v1, credits: -5 }), 'INVALID_DOCUMENT', 1);
    expectError(migrate(sample, { ...v2, discovered: 'sys-1' }), 'INVALID_DOCUMENT', 2);
    const result = migrate(sample, { ...v1, name: '' });
    expect(!result.ok && result.error.issues?.length).toBeGreaterThan(0);
  });

  it('rejects invalid data after migration', () => {
    const broken = defineDocumentType({
      ...sample,
      migrations: {
        ...sample.migrations,
        2: migration(SampleV2, SampleV3, (doc) => ({
          ...doc,
          schemaVersion: 3 as const,
          commanderName: '',
        })),
      },
    });
    expectError(migrate(broken, v1), 'INVALID_RESULT', 3);
  });

  it('reports a migration that throws', () => {
    const throwing = defineDocumentType({
      ...sample,
      migrations: {
        ...sample.migrations,
        1: migration(SampleV1, SampleV2, () => {
          throw new Error('boom');
        }),
      },
    });
    expectError(migrate(throwing, v1), 'MIGRATION_FAILED', 1);
  });

  it('reports a gap when migrating across it', () => {
    const gap = defineDocumentType({ ...sample, migrations: { 2: sample.migrations[2] as never } });
    expectError(migrate(gap, v1), 'MISSING_MIGRATION', 1);
    expect(migrate(gap, v2).ok).toBe(true);
  });
});

describe('migration chain completeness', () => {
  it('passes for every shipped document type', () => {
    for (const type of DOCUMENT_TYPES) {
      expect(checkMigrationChain(type), type.name).toEqual([]);
    }
  });

  it('passes for the complete sample type', () => {
    expect(checkMigrationChain(sample)).toEqual([]);
  });

  it('fails on a gap in the chain', () => {
    const gap = defineDocumentType({ ...sample, migrations: { 2: sample.migrations[2] as never } });
    expect(checkMigrationChain(gap)).toEqual(['sample: no migration path from version 1 to 2.']);
  });

  it('fails on a missing intermediate schema, stray versions and mismatched current schema', () => {
    const noV2 = defineDocumentType({ ...sample, versions: { 1: SampleV1, 3: SampleV3 } });
    expect(checkMigrationChain(noV2)).toContain('sample: no migration path from version 1 to 2.');
    const stray = defineDocumentType({ ...sample, versions: { ...sample.versions, 5: SampleV3 } });
    expect(checkMigrationChain(stray)).toContain(
      'sample: version 5 is newer than currentVersion 3.',
    );
    const mismatch = defineDocumentType({ ...sample, current: SampleV2 });
    expect(checkMigrationChain(mismatch)).toContain(
      'sample: versions[3] must be the current schema.',
    );
  });
});
