// The migration registry: for each document type, one schema per version and one pure function
// per step that turns version N into version N+1. Migrations never read the clock or random
// sources; anything they need must already be in the document (architecture rules 1 and 5).

import { z } from 'zod';
import { StoredDocumentBaseSchema } from './document.js';

/** One migration step: takes a valid version-N document and returns version N+1 input. */
export type Migration = (doc: never) => unknown;

/** A stored document type and how to bring any earlier version up to the current one. */
export interface DocumentType<Current extends z.ZodType = z.ZodType> {
  /** The type's name, e.g. `galaxy`. */
  readonly name: string;
  /** The current format version; `versions[currentVersion]` is the current schema. */
  readonly currentVersion: number;
  /** The schema of every registered version, keyed by version. */
  readonly versions: Readonly<Record<number, z.ZodType>>;
  /** `migrations[n]` turns version n into version n + 1. */
  readonly migrations: Readonly<Record<number, Migration>>;
  /** The current schema, for typing. */
  readonly current: Current;
}

/** Declares a document type. Check it with {@link checkMigrationChain} (a test does, for every shipped type). */
export function defineDocumentType<Current extends z.ZodType>(definition: {
  readonly name: string;
  readonly currentVersion: number;
  readonly versions: Readonly<Record<number, z.ZodType>>;
  readonly migrations: Readonly<Record<number, Migration>>;
  readonly current: Current;
}): DocumentType<Current> {
  return Object.freeze({ ...definition });
}

/** A typed step, so each migration's input and output follow the two versions' schemas. */
export function migration<From extends z.ZodType, To extends z.ZodType>(
  _from: From,
  _to: To,
  step: (doc: z.output<From>) => z.input<To>,
): Migration {
  return step as Migration;
}

/** Why a document could not be migrated. */
export type MigrationErrorCode =
  | 'INVALID_DOCUMENT'
  | 'UNKNOWN_VERSION'
  | 'FUTURE_VERSION'
  | 'MISSING_MIGRATION'
  | 'MIGRATION_FAILED'
  | 'INVALID_RESULT';

/** A typed migration failure. `issues` holds Zod's report when validation failed. */
export interface MigrationError {
  readonly code: MigrationErrorCode;
  readonly documentType: string;
  readonly message: string;
  readonly version?: number;
  readonly issues?: readonly z.core.$ZodIssue[];
}

/** The result of {@link migrate}. */
export type MigrationResult<T> =
  | { readonly ok: true; readonly value: T; readonly fromVersion: number }
  | { readonly ok: false; readonly error: MigrationError };

const fail = <T>(error: MigrationError): MigrationResult<T> => ({ ok: false, error });

const versionKeys = (type: DocumentType): number[] =>
  Object.keys(type.versions)
    .map(Number)
    .sort((a, b) => a - b);

/**
 * Validates a stored document, migrates it step by step to the current version and validates the
 * result. Never throws for bad data: every failure comes back as a typed {@link MigrationError}.
 */
export function migrate<Current extends z.ZodType>(
  type: DocumentType<Current>,
  doc: unknown,
): MigrationResult<z.output<Current>> {
  const base = StoredDocumentBaseSchema.safeParse(doc);
  if (!base.success) {
    return fail({
      code: 'INVALID_DOCUMENT',
      documentType: type.name,
      message: 'The document has no valid schemaVersion and generatorVersion.',
      issues: base.error.issues,
    });
  }
  const fromVersion = base.data.schemaVersion;
  if (fromVersion > type.currentVersion) {
    return fail({
      code: 'FUTURE_VERSION',
      documentType: type.name,
      version: fromVersion,
      message: `Version ${fromVersion} is newer than the current version ${type.currentVersion}.`,
    });
  }
  const schema = type.versions[fromVersion];
  if (!schema) {
    return fail({
      code: 'UNKNOWN_VERSION',
      documentType: type.name,
      version: fromVersion,
      message: `Version ${fromVersion} is not a registered version of ${type.name}.`,
    });
  }
  const parsed = schema.safeParse(doc);
  if (!parsed.success) {
    return fail({
      code: 'INVALID_DOCUMENT',
      documentType: type.name,
      version: fromVersion,
      message: `The document is not a valid version ${fromVersion} ${type.name}.`,
      issues: parsed.error.issues,
    });
  }

  let current: unknown = parsed.data;
  for (let version = fromVersion; version < type.currentVersion; version++) {
    const step = type.migrations[version];
    const next = type.versions[version + 1];
    if (!step || !next) {
      return fail({
        code: 'MISSING_MIGRATION',
        documentType: type.name,
        version,
        message: `No migration from version ${version} to ${version + 1} of ${type.name}.`,
      });
    }
    let migrated: unknown;
    try {
      migrated = (step as (doc: unknown) => unknown)(current);
    } catch (error) {
      return fail({
        code: 'MIGRATION_FAILED',
        documentType: type.name,
        version,
        message: `Migration ${version} → ${version + 1} threw: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
    const checked = next.safeParse(migrated);
    if (!checked.success) {
      return fail({
        code: 'INVALID_RESULT',
        documentType: type.name,
        version: version + 1,
        message: `Migration ${version} → ${version + 1} produced an invalid version ${version + 1} ${type.name}.`,
        issues: checked.error.issues,
      });
    }
    current = checked.data;
  }

  const final = type.current.safeParse(current);
  if (!final.success) {
    return fail({
      code: 'INVALID_RESULT',
      documentType: type.name,
      version: type.currentVersion,
      message: `The migrated document is not a valid current ${type.name}.`,
      issues: final.error.issues,
    });
  }
  return { ok: true, value: final.data, fromVersion };
}

/**
 * Problems with a document type's migration chain; empty when every registered earlier version has
 * a path to the current one. A test runs this for every shipped type.
 */
export function checkMigrationChain(type: DocumentType): string[] {
  const problems: string[] = [];
  const versions = versionKeys(type);
  if (!Number.isInteger(type.currentVersion) || type.currentVersion < 1) {
    problems.push(`${type.name}: currentVersion must be a positive integer.`);
    return problems;
  }
  if (type.versions[type.currentVersion] !== type.current) {
    problems.push(`${type.name}: versions[${type.currentVersion}] must be the current schema.`);
  }
  for (const version of versions) {
    if (!Number.isInteger(version) || version < 1) {
      problems.push(`${type.name}: version ${version} is not a positive integer.`);
    } else if (version > type.currentVersion) {
      problems.push(
        `${type.name}: version ${version} is newer than currentVersion ${type.currentVersion}.`,
      );
    }
  }
  const missing = new Set<number>();
  for (const version of versions) {
    for (let step = version; step < type.currentVersion; step++) {
      if (!type.migrations[step] || !type.versions[step + 1]) missing.add(step);
    }
  }
  for (const step of [...missing].sort((a, b) => a - b)) {
    problems.push(`${type.name}: no migration path from version ${step} to ${step + 1}.`);
  }
  for (const key of Object.keys(type.migrations).map(Number)) {
    if (!type.versions[key]) {
      problems.push(`${type.name}: migration ${key} → ${key + 1} has no version ${key} schema.`);
    }
  }
  return problems;
}
