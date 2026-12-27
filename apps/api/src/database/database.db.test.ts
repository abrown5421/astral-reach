// Against a real MongoDB (AR-0015): local runs use the Atlas development cluster, CI its MongoDB
// service container (AR-0016). See testing/mongo.ts.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { assertTestDatabase, testMongoUri, uniqueTestDatabaseName } from '../testing/mongo.js';
import { createMemoryLogger } from '../logging/logger.js';
import { defineCollection, DocumentValidationError } from './collection.js';
import { openDatabase, type Database } from './connection.js';

const Note = defineCollection({
  name: 'notes',
  schema: z.strictObject({ noteId: z.string(), body: z.string(), likes: z.number().int() }),
  indexes: [
    { name: 'noteId_unique', key: { noteId: 1 }, unique: true },
    { name: 'likes_desc', key: { likes: -1 } },
  ],
});

// Documents with several shapes (AR-0066): a discriminated union of strict objects.
const Shape = defineCollection({
  name: 'shapes',
  schema: z.discriminatedUnion('kind', [
    z.strictObject({ shapeId: z.string(), kind: z.literal('circle'), radius: z.number() }),
    z.strictObject({ shapeId: z.string(), kind: z.literal('square'), side: z.number() }),
  ]),
  indexes: [{ name: 'shapeId_unique', key: { shapeId: 1 }, unique: true }],
});

describe('database (real MongoDB)', () => {
  const name = uniqueTestDatabaseName();
  const logger = createMemoryLogger();
  const errors = () => logger.entries.filter((entry) => entry.level === 'error');
  let database: Database;

  beforeAll(async () => {
    database = openDatabase({
      uri: testMongoUri(),
      appEnv: 'test',
      databaseName: name,
      logger,
    });
    await database.ensureIndexes([Note, Shape]);
  }, 60_000);

  afterAll(async () => {
    assertTestDatabase(name);
    await database.db.dropDatabase();
    await database.close();
  }, 60_000);

  it('uses the throwaway database, and pings', async () => {
    expect(database.db.databaseName).toBe(name);
    await database.ping();
  });

  it('creates declared indexes, and running it again is harmless', async () => {
    await database.ensureIndexes([Note]);
    await database.ensureIndexes([Note]);
    const indexes = await database.db.collection('notes').indexes();
    const byName = Object.fromEntries(indexes.map((index) => [index.name, index]));
    expect(Object.keys(byName).sort()).toEqual(['_id_', 'likes_desc', 'noteId_unique']);
    expect(byName.noteId_unique?.unique).toBe(true);
    expect(byName.likes_desc?.key).toEqual({ likes: -1 });
  });

  it('writes and reads typed documents, without _id', async () => {
    const notes = database.collection(Note);
    await notes.insertOne({ noteId: 'n1', body: 'first', likes: 1 });
    await notes.insertOne({ noteId: 'n2', body: 'second', likes: 5 });
    expect(await notes.findOne({ noteId: 'n1' })).toEqual({
      noteId: 'n1',
      body: 'first',
      likes: 1,
    });
    expect(await notes.find({}, { sort: { likes: -1 }, limit: 1 })).toEqual([
      { noteId: 'n2', body: 'second', likes: 5 },
    ]);
    expect(
      await notes.replaceOne({ noteId: 'n1' }, { noteId: 'n1', body: 'edited', likes: 2 }),
    ).toEqual({ matched: true, upserted: false });
    expect((await notes.findOne({ noteId: 'n1' }))?.body).toBe('edited');
    expect(await notes.replaceOne({ noteId: 'zz' }, { noteId: 'zz', body: 'x', likes: 0 })).toEqual(
      { matched: false, upserted: false },
    );
    expect(await notes.findOne({ noteId: 'zz' })).toBeNull();
  });

  it('enforces unique indexes', async () => {
    const notes = database.collection(Note);
    await notes.insertOne({ noteId: 'u1', body: 'a', likes: 0 });
    await expect(notes.insertOne({ noteId: 'u1', body: 'b', likes: 0 })).rejects.toThrow(/E11000/);
  });

  it('refuses invalid writes, and nothing is stored', async () => {
    const notes = database.collection(Note);
    await expect(notes.insertOne({ noteId: 'bad', body: 'x', likes: 0.5 })).rejects.toThrow(
      DocumentValidationError,
    );
    expect(await database.db.collection('notes').countDocuments({ noteId: 'bad' })).toBe(0);
  });

  it('increments atomically, inserting a validated document the first time', async () => {
    const notes = database.collection(Note);
    const first = await notes.incrementOne(
      { noteId: 'i1' },
      { likes: 1 },
      { noteId: 'i1', body: 'new' },
    );
    expect(first).toEqual({ noteId: 'i1', body: 'new', likes: 1 });
    // Already there: only the increment applies; onInsert is ignored.
    const again = await notes.incrementOne(
      { noteId: 'i1' },
      { likes: 2 },
      { noteId: 'i1', body: 'ignored' },
    );
    expect(again).toEqual({ noteId: 'i1', body: 'new', likes: 3 });
    await expect(
      notes.incrementOne({ noteId: 'i2' }, { likes: 1 }, { noteId: 'i2' }),
    ).rejects.toThrow(DocumentValidationError);
    expect(await notes.findOne({ noteId: 'i2' })).toBeNull();
  });

  it('sets validated fields on one or many documents', async () => {
    const notes = database.collection(Note);
    await notes.insertOne({ noteId: 's1', body: 'a', likes: 0 });
    await notes.insertOne({ noteId: 's2', body: 'a', likes: 0 });
    expect(await notes.setOne({ noteId: 's1' }, { body: 'edited' })).toEqual({
      noteId: 's1',
      body: 'edited',
      likes: 0,
    });
    expect(await notes.setOne({ noteId: 'none' }, { body: 'x' })).toBeNull();
    expect(await notes.setMany({ noteId: { $in: ['s1', 's2'] } }, { likes: 7 })).toBe(2);
    await expect(notes.setOne({ noteId: 's1' }, { likes: 0.5 })).rejects.toThrow(
      DocumentValidationError,
    );
    await expect(
      notes.setMany({ noteId: 's1' }, { stray: 1 } as unknown as { likes: number }),
    ).rejects.toThrow(DocumentValidationError);
    expect((await notes.findOne({ noteId: 's2' }))?.likes).toBe(7);
  });

  it('turns invalid stored data into a typed, logged error', async () => {
    await database.db.collection('notes').insertOne({ noteId: 'corrupt', body: 7, likes: 0 });
    const before = errors().length;
    const error = await database
      .collection(Note)
      .findOne({ noteId: 'corrupt' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DocumentValidationError);
    expect((error as DocumentValidationError).code).toBe('INVALID_STORED_DOCUMENT');
    expect((error as DocumentValidationError).issues[0]).toMatch(/^body: /);
    expect(errors().length).toBe(before + 1);
  });

  it('stores union documents, validating updates against any one shape', async () => {
    const shapes = database.collection(Shape);
    await shapes.insertOne({ shapeId: 'c1', kind: 'circle', radius: 2 });
    expect(await shapes.setOne({ shapeId: 'c1' }, { radius: 3 })).toEqual({
      shapeId: 'c1',
      kind: 'circle',
      radius: 3,
    });
    await expect(
      shapes.setOne({ shapeId: 'c1' }, { stray: 1 } as unknown as { radius: number }),
    ).rejects.toThrow(DocumentValidationError);
    await expect(
      shapes.insertOne({ shapeId: 'bad', kind: 'square', radius: 1 } as unknown as {
        shapeId: string;
        kind: 'circle';
        radius: number;
      }),
    ).rejects.toThrow(DocumentValidationError);
  });

  it('inserts only absent documents in one batch, even when inserts race', async () => {
    const shapes = database.collection(Shape);
    const byId = (shape: { shapeId: string }) => ({ shapeId: shape.shapeId });
    expect(await shapes.insertManyIfAbsent([], byId)).toBe(0);
    await shapes.insertOne({ shapeId: 's1', kind: 'square', side: 1 });
    const batch = [
      { shapeId: 's1', kind: 'square' as const, side: 99 },
      { shapeId: 's2', kind: 'square' as const, side: 2 },
    ];
    expect(await shapes.insertManyIfAbsent(batch, byId)).toBe(1);
    expect(await shapes.findOne({ shapeId: 's1' })).toMatchObject({ side: 1 });

    const racing = [{ shapeId: 's3', kind: 'circle' as const, radius: 3 }];
    const counts = await Promise.all(
      Array.from({ length: 5 }, () => shapes.insertManyIfAbsent(racing, byId)),
    );
    expect(counts.reduce((a, b) => a + b, 0)).toBe(1);
    expect(await shapes.find({ shapeId: 's3' })).toHaveLength(1);
  });
});
