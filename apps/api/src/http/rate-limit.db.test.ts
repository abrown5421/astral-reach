// Rate limiting against a real database (AR-0022): the dev check route's low limit, counters
// shared by two app instances, atomic increments, and expired windows deleting themselves.

import { ErrorResponseSchema, tuning } from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { readSystemClock } from '../clock.js';
import { RATE_LIMITS, createRateLimitStore } from '../stores/rate-limits.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { startTestApi, useTestApi, type TestApi } from '../testing/harness.js';

const MAX = tuning.engine.devRateLimitMax.value;
const WINDOW = tuning.engine.defaultRateLimitWindow.value;

// Dev routes other than the sign-in ones need a caller; the dev Commander header is one.
const check = (api: TestApi) =>
  api.request('/api/dev/rate-limit-check', { headers: { 'x-dev-commander': 'commander-a' } });

/** Moves the clock to the start of the next window, so each test begins with fresh counters. */
function nextWindow(api: TestApi) {
  const now = api.clock.now();
  api.clock.set(now - (now % WINDOW) + WINDOW);
}

// Counters expire through a TTL index, and the deletion test below speeds up the TTL monitor for
// the whole server, so the clock starts where counters never look expired.
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });

describe('GET /api/dev/rate-limit-check', () => {
  it(`allows ${MAX} requests a window, then 429 with Retry-After`, async () => {
    nextWindow(api());
    api().clock.advance(20_000);
    for (let i = 0; i < MAX; i++) expect((await check(api())).status).toBe(200);

    const refused = await check(api());
    expect(refused.status).toBe(429);
    expect(refused.headers.get('retry-after')).toBe(String((WINDOW - 20_000) / 1000));
    expect(ErrorResponseSchema.parse(await refused.json()).error.code).toBe('RATE_LIMITED');

    nextWindow(api());
    expect((await check(api())).status).toBe(200);
  });

  it('stores one counter per window, expiring when the window ends', async () => {
    nextWindow(api());
    const windowStart = api().clock.now();
    await check(api());
    await check(api());
    const counters = await api()
      .database.collection(RATE_LIMITS)
      .find({ limit: 'dev-check', windowStart });
    expect(counters).toHaveLength(1);
    expect(counters[0]).toMatchObject({
      schemaVersion: 1,
      scope: 'ip',
      count: 2,
      expiresAt: new Date(windowStart + WINDOW),
    });
    expect(counters[0]?.key).not.toContain('127.0.0.1');

    const indexes = await api().database.db.collection('rate_limits').indexes();
    expect(indexes.find((i) => i.name === 'expires_ttl')).toMatchObject({
      key: { expiresAt: 1 },
      expireAfterSeconds: 0,
    });
    expect(indexes.find((i) => i.name === 'key_unique')).toMatchObject({ unique: true });
  });

  it('counts concurrent requests exactly', async () => {
    const store = createRateLimitStore(api().database.collection(RATE_LIMITS));
    const hit = {
      limit: 'concurrency',
      scope: 'ip' as const,
      subject: 'f'.repeat(32),
      windowStart: 0,
      windowEnd: WINDOW,
    };
    const counts = await Promise.all(Array.from({ length: 20 }, () => store.hit(hit)));
    expect([...counts].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });
});

describe('two instances, one database', () => {
  it('share their counters', async () => {
    const first = await startTestApi({ clockStart: TTL_SAFE_CLOCK_START });
    try {
      const second = await startTestApi({
        clockStart: TTL_SAFE_CLOCK_START,
        sameDatabaseAs: first,
      });
      try {
        second.clock.set(first.clock.now());
        const statuses: number[] = [];
        for (let i = 0; i <= MAX; i++) {
          statuses.push((await check(i % 2 === 0 ? first : second)).status);
        }
        expect(statuses).toEqual([...Array.from({ length: MAX }, () => 200), 429]);
        // The second instance closed without dropping the first one's database.
      } finally {
        await second.close();
      }
      expect((await check(first)).status).toBe(429);
    } finally {
      await first.close();
    }
  });
});

describe('expiry', () => {
  // MongoDB's TTL monitor runs every 60 s by default. Where the server allows it (the CI
  // container), the test shortens that to 1 s; on Atlas it waits for the normal pass.
  it('deletes counters whose window has ended', { timeout: 150_000 }, async () => {
    const admin = api().database.client.db('admin');
    await admin.command({ setParameter: 1, ttlMonitorSleepSecs: 1 }).catch(() => undefined);

    const store = createRateLimitStore(api().database.collection(RATE_LIMITS));
    // The window ends a few seconds from now (real time, which the TTL monitor uses), so the
    // counter is still there for the first check and then expires (AR-0372).
    const ended = { limit: 'expiry', scope: 'ip' as const, subject: 'e'.repeat(32) };
    const windowEnd = readSystemClock() + 5_000;
    await store.hit({ ...ended, windowStart: windowEnd - WINDOW, windowEnd });
    const collection = api().database.collection(RATE_LIMITS);
    expect(await collection.findOne({ limit: 'expiry' })).not.toBeNull();

    const deadline = readSystemClock() + 140_000;
    while ((await collection.findOne({ limit: 'expiry' })) !== null) {
      if (readSystemClock() > deadline) throw new Error('The expired counter was never deleted.');
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  });
});
