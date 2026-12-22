// The harness's own tests (AR-0016): isolation, cleanup, the test clock and response checks.

import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { HealthResponseSchema } from '../routes/health.js';
import { createTestClock, TEST_CLOCK_START } from './clock.js';
import { expectJson, ResponseMismatchError, startTestApi } from './harness.js';
import { TEST_DATABASE_PREFIX, testMongoUri } from './mongo.js';
import { openDatabase } from '../database/index.js';
import { createMemoryLogger } from '../logging/logger.js';

async function databaseNames(): Promise<string[]> {
  const admin = openDatabase({
    uri: testMongoUri(),
    appEnv: 'test',
    databaseName: 'admin',
    logger: createMemoryLogger(),
  });
  try {
    const result = await admin.db.admin().listDatabases({ nameOnly: true });
    return result.databases.map((d) => d.name);
  } finally {
    await admin.close();
  }
}

describe('startTestApi', () => {
  it('gives each instance its own test database and drops it on close', async () => {
    const [a, b] = await Promise.all([startTestApi(), startTestApi()]);
    expect(a.database.db.databaseName).toMatch(new RegExp(`^${TEST_DATABASE_PREFIX}[0-9a-f]{8}$`));
    expect(a.database.db.databaseName).not.toBe(b.database.db.databaseName);
    expect(a.baseUrl).not.toBe(b.baseUrl);
    expect(a.settings.appEnv).toBe('test');

    // MongoDB creates a database on its first write.
    await a.database.db.collection('probe').insertOne({ from: 'a' });
    await b.database.db.collection('probe').insertOne({ from: 'b' });
    expect(await a.database.db.collection('probe').countDocuments()).toBe(1);

    const names = [a.database.db.databaseName, b.database.db.databaseName];
    expect(await databaseNames()).toEqual(expect.arrayContaining(names));
    await Promise.all([a.close(), b.close()]);
    const after = await databaseNames();
    expect(after.filter((name) => names.includes(name))).toEqual([]);
  });

  it('runs the app on the test clock', async () => {
    const api = await startTestApi({ clockStart: 1_800_000_000_000 });
    try {
      expect(api.clock.now()).toBe(1_800_000_000_000);
      api.clock.advance(6 * 60 * 60 * 1000);
      expect(api.clock.serverNow()).toBe(1_800_000_000_000 + 6 * 60 * 60 * 1000);
      expect(await api.get('/health', HealthResponseSchema)).toEqual({ status: 'ok' });
    } finally {
      await api.close();
    }
  });
});

describe('createTestClock', () => {
  it('starts at a fixed time and only moves forward', () => {
    const clock = createTestClock();
    expect(clock.now()).toBe(TEST_CLOCK_START);
    clock.advance(1000);
    clock.set(TEST_CLOCK_START + 5000);
    expect(clock.now()).toBe(TEST_CLOCK_START + 5000);
    expect(() => clock.set(TEST_CLOCK_START)).toThrow(/forward/);
    expect(() => clock.advance(-1)).toThrow(/forward/);
    expect(() => clock.advance(0.5)).toThrow(/forward/);
    expect(clock.now()).toBe(TEST_CLOCK_START + 5000);
  });
});

describe('expectJson', () => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  it('returns the parsed body', async () => {
    expect(await expectJson(json({ n: 1 }), z.strictObject({ n: z.number() }))).toEqual({ n: 1 });
  });

  it('fails on the wrong status, non-JSON, or a body that does not match', async () => {
    const schema = z.strictObject({ n: z.number() });
    await expect(expectJson(json({ n: 1 }, 500), schema)).rejects.toThrow(ResponseMismatchError);
    await expect(expectJson(new Response('nope'), schema)).rejects.toThrow(/JSON/);
    await expect(expectJson(json({ n: 'x' }), schema)).rejects.toThrow(/n: /);
    await expect(expectJson(json({ n: 1, extra: 1 }), schema)).rejects.toThrow(
      ResponseMismatchError,
    );
  });
});
