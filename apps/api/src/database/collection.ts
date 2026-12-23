// Typed collections (AR-0015). Each collection is registered with its Zod schema (architecture
// rule 8: Zod is the single type definition, no Mongoose) and its indexes. Every document read is
// parsed with the schema; every write is validated before it is sent. A document that fails is a
// typed DocumentValidationError, and a bad stored document is logged.
//
// MongoDB's `_id` is stripped on read unless the schema declares it, so strict schemas (like the
// sim's stored documents) parse cleanly without knowing about storage.
//
// A collection of versioned sim documents (architecture rule 9) names its `documentType`: reads
// then go through the sim's `migrate` (AR-0005), so older versions come back in the current
// format, and writes always store the current format.

import { migrate, type DocumentType } from '@astral-reach/sim';
import type { Collection, Document, Filter, Sort } from 'mongodb';
import type { z } from 'zod';
import type { Logger } from '../logging/logger.js';

/** An index declared next to its collection. `name` makes repeated creation a no-op. */
export interface IndexSpec {
  readonly name: string;
  readonly key: Readonly<Record<string, 1 | -1>>;
  readonly unique?: boolean;
  readonly partialFilterExpression?: Document;
  /**
   * Makes it a TTL index: MongoDB deletes a document once the indexed date field is this many
   * seconds in the past (its expiry monitor runs about once a minute).
   */
  readonly expireAfterSeconds?: number;
}

/** Collection schemas are Zod objects (strict ones recommended). */
export type DocumentSchema = z.ZodObject;

export interface CollectionDefinition<S extends DocumentSchema> {
  readonly kind: 'collection';
  readonly name: string;
  readonly schema: S;
  readonly indexes: readonly IndexSpec[];
  /** For versioned sim documents: reads are migrated to the current version (`schema`). */
  readonly documentType: DocumentType<S> | undefined;
}

/** Any registered collection, for lists like the startup index registry. */
export type AnyCollectionDefinition = CollectionDefinition<DocumentSchema>;

const COLLECTION_NAME = /^[a-z][a-z0-9_]*$/;

export class CollectionDefinitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CollectionDefinitionError';
  }
}

export function defineCollection<S extends DocumentSchema>(definition: {
  readonly name: string;
  readonly schema: S;
  readonly indexes?: readonly IndexSpec[];
  readonly documentType?: DocumentType<S>;
}): CollectionDefinition<S> {
  const { name, schema, indexes = [], documentType } = definition;
  if (documentType !== undefined && documentType.current !== schema) {
    throw new CollectionDefinitionError(
      `Collection "${name}" must use its document type's current schema.`,
    );
  }
  if (!COLLECTION_NAME.test(name)) {
    throw new CollectionDefinitionError(
      `Collection name "${name}" must be lowercase letters, digits and underscores.`,
    );
  }
  const seen = new Set<string>();
  for (const index of indexes) {
    if (seen.has(index.name)) {
      throw new CollectionDefinitionError(
        `Collection "${name}" declares index "${index.name}" twice.`,
      );
    }
    seen.add(index.name);
    if (Object.keys(index.key).length === 0) {
      throw new CollectionDefinitionError(`Index "${index.name}" on "${name}" has no keys.`);
    }
  }
  return Object.freeze({
    kind: 'collection',
    name,
    schema,
    indexes: Object.freeze([...indexes]),
    documentType,
  });
}

/** Where validation failed: reading a stored document, or before a write. */
export type ValidationOperation = 'read' | 'write';

/**
 * A document didn't match its collection's schema. `issues` name the paths and problems but
 * never the values, which may hold player data.
 */
export class DocumentValidationError extends Error {
  readonly code: 'INVALID_STORED_DOCUMENT' | 'INVALID_DOCUMENT';
  readonly collection: string;
  readonly operation: ValidationOperation;
  readonly issues: readonly string[];
  /** The stored document's `_id`, for reads. */
  readonly documentId: string | undefined;

  constructor(
    collection: string,
    operation: ValidationOperation,
    issues: readonly string[],
    documentId?: string,
  ) {
    const what =
      operation === 'read'
        ? `Stored document${documentId === undefined ? '' : ` ${documentId}`} in "${collection}" is invalid`
        : `Refused to write an invalid document to "${collection}"`;
    super(`${what}: ${issues.join('; ')}`);
    this.name = 'DocumentValidationError';
    this.code = operation === 'read' ? 'INVALID_STORED_DOCUMENT' : 'INVALID_DOCUMENT';
    this.collection = collection;
    this.operation = operation;
    this.issues = issues;
    this.documentId = documentId;
  }
}

function describeIssues(issues: readonly z.core.$ZodIssue[]): string[] {
  return issues.map((issue) => {
    const path = issue.path.map(String).join('.');
    return path === '' ? issue.message : `${path}: ${issue.message}`;
  });
}

export interface FindOptions {
  readonly sort?: Sort;
  readonly limit?: number;
}

/** A collection whose reads and writes always go through its schema. */
export interface TypedCollection<T extends Document> {
  readonly name: string;
  findOne(filter: Filter<T>): Promise<T | null>;
  find(filter: Filter<T>, options?: FindOptions): Promise<T[]>;
  insertOne(document: T): Promise<void>;
  /** Replaces the first match. `matched` is false if nothing matched (and nothing was written). */
  replaceOne(
    filter: Filter<T>,
    document: T,
    options?: { readonly upsert?: boolean },
  ): Promise<{ matched: boolean; upserted: boolean }>;
  deleteOne(filter: Filter<T>): Promise<{ deleted: boolean }>;
  /**
   * Atomically adds `increments` to the first match, or inserts `{ ...onInsert, ...increments }`
   * if nothing matches, and returns the document after the update. The inserted document is
   * validated whole before it is sent; the result is parsed like any read.
   */
  incrementOne(
    filter: Filter<T>,
    increments: { readonly [K in keyof T]?: number },
    onInsert: Partial<T>,
  ): Promise<T>;
  /**
   * Atomically sets `fields` on the first match and returns the document after, or null if
   * nothing matched. The fields are validated against the schema first.
   */
  setOne(filter: Filter<T>, fields: Partial<T>): Promise<T | null>;
  /** Sets `fields` (validated first) on every match; returns how many documents changed. */
  setMany(filter: Filter<T>, fields: Partial<T>): Promise<number>;
}

export function typedCollection<S extends DocumentSchema>(
  collection: Collection<Document>,
  definition: CollectionDefinition<S>,
  logger: Logger,
): TypedCollection<z.output<S>> {
  type T = z.output<S>;
  const { name, schema, documentType } = definition;
  const keepsId = '_id' in schema.shape;

  /** Parses (or migrates) a stored document: the value, or the issues that stop it. */
  const parseStored = (candidate: unknown): { value: T } | { issues: string[] } => {
    if (documentType === undefined) {
      const result = schema.safeParse(candidate);
      return result.success
        ? { value: result.data }
        : { issues: describeIssues(result.error.issues) };
    }
    const result = migrate(documentType, candidate);
    if (result.ok) return { value: result.value };
    const { code, message, issues = [] } = result.error;
    return { issues: [`${code}: ${message}`, ...describeIssues(issues)] };
  };

  const read = (raw: Document): T => {
    const { _id, ...rest } = raw;
    const parsed = parseStored(keepsId ? raw : rest);
    if ('value' in parsed) return parsed.value;
    const error = new DocumentValidationError(
      name,
      'read',
      parsed.issues,
      _id === undefined ? undefined : String(_id),
    );
    logger.error('Invalid stored document', { error });
    throw error;
  };

  const validate = (document: T): Document => {
    const result = schema.safeParse(document);
    if (result.success) return { ...result.data };
    throw new DocumentValidationError(name, 'write', describeIssues(result.error.issues));
  };

  const toFilter = (filter: Filter<T>) => filter as Filter<Document>;

  /** Validates a partial update against the schema's fields. */
  const validateFields = (fields: Partial<T>): Document => {
    const result = schema.partial().strict().safeParse(fields);
    if (result.success) return { ...result.data };
    throw new DocumentValidationError(name, 'write', describeIssues(result.error.issues));
  };

  return {
    name,
    async findOne(filter) {
      const raw = await collection.findOne(toFilter(filter));
      return raw === null ? null : read(raw);
    },
    async find(filter, options = {}) {
      let cursor = collection.find(toFilter(filter));
      if (options.sort !== undefined) cursor = cursor.sort(options.sort);
      if (options.limit !== undefined) cursor = cursor.limit(options.limit);
      const raws = await cursor.toArray();
      return raws.map(read);
    },
    async insertOne(document) {
      await collection.insertOne(validate(document));
    },
    async replaceOne(filter, document, options = {}) {
      const result = await collection.replaceOne(toFilter(filter), validate(document), {
        upsert: options.upsert ?? false,
      });
      return { matched: result.matchedCount > 0, upserted: result.upsertedCount > 0 };
    },
    async deleteOne(filter) {
      const result = await collection.deleteOne(toFilter(filter));
      return { deleted: result.deletedCount > 0 };
    },
    async incrementOne(filter, increments, onInsert) {
      const incremented = new Set(Object.keys(increments));
      const inserted = Object.fromEntries(
        Object.entries(validate({ ...onInsert, ...increments } as T)).filter(
          ([field]) => !incremented.has(field),
        ),
      );
      const raw = await collection.findOneAndUpdate(
        toFilter(filter),
        { $inc: { ...increments } as Document, $setOnInsert: inserted },
        { upsert: true, returnDocument: 'after' },
      );
      if (raw === null) throw new Error(`incrementOne on "${name}" returned no document.`);
      return read(raw);
    },
    async setOne(filter, fields) {
      const raw = await collection.findOneAndUpdate(
        toFilter(filter),
        { $set: validateFields(fields) },
        { returnDocument: 'after' },
      );
      return raw === null ? null : read(raw);
    },
    async setMany(filter, fields) {
      const result = await collection.updateMany(toFilter(filter), {
        $set: validateFields(fields),
      });
      return result.modifiedCount;
    },
  };
}
