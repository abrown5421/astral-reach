// Typed collections (AR-0015). Each collection is registered with its Zod schema (architecture
// rule 8: Zod is the single type definition, no Mongoose) and its indexes. Every document read is
// parsed with the schema; every write is validated before it is sent. A document that fails is a
// typed DocumentValidationError, and a bad stored document is logged.
//
// MongoDB's `_id` is stripped on read unless the schema declares it, so strict schemas (like the
// sim's stored documents) parse cleanly without knowing about storage.

import type { Collection, Document, Filter, Sort } from 'mongodb';
import type { z } from 'zod';
import type { Log } from '../app.js';

/** An index declared next to its collection. `name` makes repeated creation a no-op. */
export interface IndexSpec {
  readonly name: string;
  readonly key: Readonly<Record<string, 1 | -1>>;
  readonly unique?: boolean;
  readonly partialFilterExpression?: Document;
}

/** Collection schemas are Zod objects (strict ones recommended). */
export type DocumentSchema = z.ZodObject;

export interface CollectionDefinition<S extends DocumentSchema> {
  readonly kind: 'collection';
  readonly name: string;
  readonly schema: S;
  readonly indexes: readonly IndexSpec[];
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
}): CollectionDefinition<S> {
  const { name, schema, indexes = [] } = definition;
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
  return Object.freeze({ kind: 'collection', name, schema, indexes: Object.freeze([...indexes]) });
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

function describeIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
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
}

export function typedCollection<S extends DocumentSchema>(
  collection: Collection<Document>,
  definition: CollectionDefinition<S>,
  log: Log,
): TypedCollection<z.output<S>> {
  type T = z.output<S>;
  const { name, schema } = definition;
  const keepsId = '_id' in schema.shape;

  const read = (raw: Document): T => {
    const { _id, ...rest } = raw;
    const result = schema.safeParse(keepsId ? raw : rest);
    if (result.success) return result.data;
    const error = new DocumentValidationError(
      name,
      'read',
      describeIssues(result.error),
      _id === undefined ? undefined : String(_id),
    );
    log(error.message, error);
    throw error;
  };

  const validate = (document: T): Document => {
    const result = schema.safeParse(document);
    if (result.success) return { ...result.data };
    throw new DocumentValidationError(name, 'write', describeIssues(result.error));
  };

  const toFilter = (filter: Filter<T>) => filter as Filter<Document>;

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
  };
}
