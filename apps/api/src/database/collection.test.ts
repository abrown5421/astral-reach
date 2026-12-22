import { GALAXY_DOCUMENT, GalaxyStateSchema } from '@astral-reach/sim';
import type { Collection, Document } from 'mongodb';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createMemoryLogger } from '../logging/logger.js';
import { databaseNameFor } from './connection.js';
import {
  CollectionDefinitionError,
  defineCollection,
  DocumentValidationError,
  typedCollection,
} from './collection.js';

const Note = defineCollection({
  name: 'notes',
  schema: z.strictObject({ noteId: z.string(), body: z.string(), likes: z.number().int() }),
  indexes: [{ name: 'noteId_unique', key: { noteId: 1 }, unique: true }],
});

/** A stand-in driver collection: records every call and returns canned documents. */
function fakeCollection(stored: Document[] = []) {
  const calls: string[] = [];
  const fake = {
    findOne: async () => {
      calls.push('findOne');
      return stored[0] ?? null;
    },
    find: () => {
      calls.push('find');
      const cursor = { sort: () => cursor, limit: () => cursor, toArray: async () => stored };
      return cursor;
    },
    insertOne: async () => {
      calls.push('insertOne');
      return { acknowledged: true };
    },
    replaceOne: async () => {
      calls.push('replaceOne');
      return { matchedCount: 1, upsertedCount: 0 };
    },
    deleteOne: async () => {
      calls.push('deleteOne');
      return { deletedCount: 1 };
    },
  };
  return { collection: fake as unknown as Collection<Document>, calls };
}

function capture() {
  const logger = createMemoryLogger();
  return { logged: logger.entries, log: logger };
}

describe('defineCollection', () => {
  it('freezes the definition and its indexes', () => {
    expect(Object.isFrozen(Note)).toBe(true);
    expect(Object.isFrozen(Note.indexes)).toBe(true);
    expect(defineCollection({ name: 'plain', schema: z.object({}) }).indexes).toEqual([]);
  });

  it('rejects bad names and duplicate or empty indexes', () => {
    const schema = z.object({ a: z.string() });
    expect(() => defineCollection({ name: 'Bad-Name', schema })).toThrow(CollectionDefinitionError);
    expect(() =>
      defineCollection({
        name: 'dupes',
        schema,
        indexes: [
          { name: 'a', key: { a: 1 } },
          { name: 'a', key: { a: -1 } },
        ],
      }),
    ).toThrow(CollectionDefinitionError);
    expect(() =>
      defineCollection({ name: 'empty', schema, indexes: [{ name: 'none', key: {} }] }),
    ).toThrow(CollectionDefinitionError);
  });
});

describe('defineCollection with a document type', () => {
  it("requires the document type's current schema", () => {
    expect(
      defineCollection({
        name: 'galaxies',
        schema: GalaxyStateSchema,
        documentType: GALAXY_DOCUMENT,
      }).documentType,
    ).toBe(GALAXY_DOCUMENT);
    expect(() =>
      defineCollection({
        name: 'galaxies',
        schema: z.object({ galaxyId: z.string() }),
        documentType: GALAXY_DOCUMENT as never,
      }),
    ).toThrow(CollectionDefinitionError);
  });

  it('reports a stored document of an unknown version as a typed error', async () => {
    const Galaxies = defineCollection({
      name: 'galaxies',
      schema: GalaxyStateSchema,
      documentType: GALAXY_DOCUMENT,
    });
    const { collection } = fakeCollection([{ _id: 'g1', schemaVersion: 99, generatorVersion: 1 }]);
    const error = await typedCollection(collection, Galaxies, capture().log)
      .findOne({})
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DocumentValidationError);
    expect((error as DocumentValidationError).issues[0]).toMatch(/^FUTURE_VERSION: /);
  });
});

describe('typedCollection reads', () => {
  it('returns parsed documents with _id stripped for schemas that do not declare it', async () => {
    const { collection } = fakeCollection([{ _id: 'x1', noteId: 'n1', body: 'hi', likes: 2 }]);
    const notes = typedCollection(collection, Note, capture().log);
    expect(await notes.findOne({ noteId: 'n1' })).toEqual({ noteId: 'n1', body: 'hi', likes: 2 });
    expect(await notes.find({})).toEqual([{ noteId: 'n1', body: 'hi', likes: 2 }]);
  });

  it('keeps _id when the schema declares it', async () => {
    const WithId = defineCollection({
      name: 'keyed',
      schema: z.strictObject({ _id: z.string(), value: z.number() }),
    });
    const { collection } = fakeCollection([{ _id: 'k1', value: 3 }]);
    const keyed = typedCollection(collection, WithId, capture().log);
    expect(await keyed.findOne({ _id: 'k1' })).toEqual({ _id: 'k1', value: 3 });
  });

  it('returns null when nothing matches', async () => {
    const { collection } = fakeCollection([]);
    expect(await typedCollection(collection, Note, capture().log).findOne({})).toBeNull();
  });

  it('turns an invalid stored document into a typed, logged error', async () => {
    const { collection } = fakeCollection([
      { _id: 'bad1', noteId: 'n1', body: 'secret player text', likes: 'many' },
    ]);
    const { log, logged } = capture();
    const notes = typedCollection(collection, Note, log);
    const error = await notes.findOne({}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DocumentValidationError);
    const invalid = error as DocumentValidationError;
    expect(invalid.code).toBe('INVALID_STORED_DOCUMENT');
    expect(invalid.operation).toBe('read');
    expect(invalid.collection).toBe('notes');
    expect(invalid.documentId).toBe('bad1');
    expect(invalid.issues).toHaveLength(1);
    expect(invalid.issues[0]).toMatch(/^likes: /);
    expect(invalid.message).not.toContain('secret player text');
    expect(invalid.message).not.toContain('many');
    expect(logged).toHaveLength(1);
  });

  it('fails a find if any document is invalid', async () => {
    const { collection } = fakeCollection([
      { _id: 'ok', noteId: 'n1', body: 'a', likes: 1 },
      { _id: 'bad', noteId: 'n2', body: 'b', likes: 1, extra: true },
    ]);
    await expect(typedCollection(collection, Note, capture().log).find({})).rejects.toThrow(
      DocumentValidationError,
    );
  });
});

describe('typedCollection writes', () => {
  const bad = { noteId: 'n1', body: 'hi', likes: 1.5 };

  it('refuses invalid documents before they reach the database', async () => {
    const { collection, calls } = fakeCollection();
    const notes = typedCollection(collection, Note, capture().log);
    for (const write of [
      () => notes.insertOne(bad),
      () => notes.replaceOne({ noteId: 'n1' }, bad),
      () => notes.insertOne({ ...bad, likes: 1, extra: 'field' } as never),
    ]) {
      const error = await write().catch((e: unknown) => e);
      expect(error).toBeInstanceOf(DocumentValidationError);
      expect((error as DocumentValidationError).code).toBe('INVALID_DOCUMENT');
    }
    expect(calls).toEqual([]);
  });

  it('sends valid documents and reports replace results', async () => {
    const { collection, calls } = fakeCollection();
    const notes = typedCollection(collection, Note, capture().log);
    await notes.insertOne({ noteId: 'n1', body: 'hi', likes: 1 });
    expect(
      await notes.replaceOne({ noteId: 'n1' }, { noteId: 'n1', body: 'yo', likes: 2 }),
    ).toEqual({
      matched: true,
      upserted: false,
    });
    expect(await notes.deleteOne({ noteId: 'n1' })).toEqual({ deleted: true });
    expect(calls).toEqual(['insertOne', 'replaceOne', 'deleteOne']);
  });
});

describe('databaseNameFor', () => {
  it('gives every environment its own database', () => {
    const names = (['local', 'test', 'staging', 'production'] as const).map(databaseNameFor);
    expect(names).toEqual([
      'astral-reach-local',
      'astral-reach-test',
      'astral-reach-staging',
      'astral-reach-production',
    ]);
    expect(new Set(names).size).toBe(4);
  });
});
