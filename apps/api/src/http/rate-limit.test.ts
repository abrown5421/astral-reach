// The rate limiter without a database (AR-0022): scopes, Retry-After, the client IP behind
// proxies, and which routes the default limit covers.

import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { DEV_COMMANDER_HEADER, ErrorResponseSchema, tuning } from '@astral-reach/sim';
import express from 'express';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createMemoryLogger } from '../logging/logger.js';
import { listen } from '../server.js';
import type { RateLimitHit, RateLimitStore } from '../stores/rate-limits.js';
import {
  unusedAccountStore,
  unusedEmailTokens,
  unusedGalaxyStore,
  unusedMailer,
  unusedRefreshTokens,
  unusedTextStore,
  unusedInviteStore,
} from '../testing/stubs.js';
import { errorHandler } from './errors.js';
import { DEFAULT_LIMIT } from './limits.js';
import { defineRateLimit, rateLimit, type AccountOf } from './rate-limit.js';
import { requestContextMiddleware } from './request-context.js';
import { TEST_AUTH_SETTINGS } from '../testing/keys.js';

const T0 = 1_767_225_600_000; // a whole minute

/** Counts in memory, like the real store does in MongoDB. */
function memoryStore() {
  const counts = new Map<string, number>();
  const hits: RateLimitHit[] = [];
  const store: RateLimitStore = {
    async hit(hit) {
      hits.push(hit);
      const key = `${hit.limit}:${hit.scope}:${hit.subject}:${hit.windowStart}`;
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return count;
    },
  };
  return { store, hits };
}

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => new Promise((done) => s.close(done))));
});

async function serve(app: express.Express): Promise<string> {
  const server = await listen(app, 0);
  servers.push(server);
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** A bare app with one limited route, the request context and the error handler. */
async function limitedApp(options: {
  by: ('ip' | 'account' | 'email')[];
  max?: number;
  now?: () => number;
  accountOf?: AccountOf;
  trustProxyHops?: number;
}) {
  const { store, hits } = memoryStore();
  const logger = createMemoryLogger();
  const app = express();
  app.set('trust proxy', options.trustProxyHops ?? 0);
  app.use(requestContextMiddleware(logger));
  app.use(express.json());
  const limit = defineRateLimit({
    name: 'test',
    windowMs: 60_000,
    max: options.max ?? 2,
    by: options.by,
  });
  app.all(
    '/limited',
    rateLimit(limit, {
      store,
      serverNow: options.now ?? (() => T0),
      ...(options.accountOf ? { accountOf: options.accountOf } : {}),
    }),
    (_req, res) => {
      res.json({ ok: true });
    },
  );
  app.use(errorHandler('test'));
  return { base: await serve(app), hits, logger };
}

const get = (base: string, headers: Record<string, string> = {}) =>
  fetch(`${base}/limited`, { headers });

describe('defineRateLimit', () => {
  it('refuses bad names, windows, maximums and scopes', () => {
    const ok = { name: 'ok', windowMs: 60_000, max: 1, by: ['ip'] as const };
    expect(() => defineRateLimit({ ...ok, name: 'Not Kebab' })).toThrow(/kebab/);
    expect(() => defineRateLimit({ ...ok, windowMs: 10 })).toThrow(/window/);
    expect(() => defineRateLimit({ ...ok, max: 0 })).toThrow(/maximum/);
    expect(() => defineRateLimit({ ...ok, by: [] })).toThrow(/ip, account/);
    expect(() => defineRateLimit({ ...ok, by: ['ip', 'ip'] })).toThrow(/at most once/);
  });

  it('takes the default limit from tuning', () => {
    expect(DEFAULT_LIMIT).toMatchObject({
      max: tuning.engine.defaultRateLimitMax.value,
      windowMs: tuning.engine.defaultRateLimitWindow.value,
      by: ['ip'],
    });
  });
});

describe('rateLimit', () => {
  it('answers 429 with Retry-After once a subject is over the maximum', async () => {
    let now = T0 + 15_500;
    const { base, logger } = await limitedApp({ by: ['ip'], now: () => now });
    expect((await get(base)).status).toBe(200);
    expect((await get(base)).status).toBe(200);
    const refused = await get(base);
    expect(refused.status).toBe(429);
    // 44.5 s left in the window, rounded up.
    expect(refused.headers.get('retry-after')).toBe('45');
    const { error } = ErrorResponseSchema.parse(await refused.json());
    expect(error).toMatchObject({
      code: 'RATE_LIMITED',
      details: { limit: 'test', retryAfterSeconds: 45 },
    });
    const warned = logger.entries.find((e) => e.msg === 'rate-limited');
    expect(warned).toMatchObject({ level: 'warn', limit: 'test', scopes: ['ip'] });
    expect(JSON.stringify(warned)).not.toContain('127.0.0.1');

    // The next window starts fresh.
    now = T0 + 60_000;
    expect((await get(base)).status).toBe(200);
  });

  it('never stores a raw IP or account ID', async () => {
    const { base, hits } = await limitedApp({
      by: ['ip', 'account'],
      accountOf: () => 'account-123',
    });
    await get(base);
    expect(hits).toHaveLength(2);
    for (const hit of hits) {
      expect(hit.subject).toMatch(/^[0-9a-f]{32}$/);
      expect(JSON.stringify(hit)).not.toMatch(/127\.0\.0\.1|account-123/);
      expect(hit).toMatchObject({ windowStart: T0, windowEnd: T0 + 60_000 });
    }
  });

  it('counts each account separately when keyed by account', async () => {
    const accountOf: AccountOf = (req) => req.get('x-account');
    const { base } = await limitedApp({ by: ['account'], max: 1, accountOf });
    expect((await get(base, { 'x-account': 'a' })).status).toBe(200);
    expect((await get(base, { 'x-account': 'a' })).status).toBe(429);
    expect((await get(base, { 'x-account': 'b' })).status).toBe(200);
    // No account: nothing to count in that scope, so it isn't limited by it.
    expect((await get(base)).status).toBe(200);
    expect((await get(base)).status).toBe(200);
  });

  it('counts each email address separately, normalized, when keyed by email', async () => {
    const { base, hits } = await limitedApp({ by: ['email'], max: 1 });
    const post = (body: unknown) =>
      fetch(`${base}/limited`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    expect((await post({ email: 'Pilot@Example.com' })).status).toBe(200);
    expect((await post({ email: ' pilot@example.com ' })).status).toBe(429);
    expect((await post({ email: 'other@example.com' })).status).toBe(200);
    // No email (or not a string): nothing to count in that scope.
    expect((await post({ email: 42 })).status).toBe(200);
    expect((await get(base)).status).toBe(200);
    expect(JSON.stringify(hits)).not.toContain('example.com');
  });

  it('with both scopes, either one can refuse', async () => {
    const accountOf: AccountOf = (req) => req.get('x-account');
    const { base, logger } = await limitedApp({ by: ['ip', 'account'], max: 2, accountOf });
    // Two accounts from one IP: the IP counter reaches its maximum first.
    expect((await get(base, { 'x-account': 'a' })).status).toBe(200);
    expect((await get(base, { 'x-account': 'b' })).status).toBe(200);
    expect((await get(base, { 'x-account': 'c' })).status).toBe(429);
    expect(logger.entries.find((e) => e.msg === 'rate-limited')).toMatchObject({
      scopes: ['ip'],
    });
  });

  it('ignores X-Forwarded-For unless a proxy hop is trusted', async () => {
    const spoofed = { 'x-forwarded-for': '203.0.113.7' };
    const direct = await limitedApp({ by: ['ip'], max: 1 });
    expect((await get(direct.base, spoofed)).status).toBe(200);
    // A new "client IP" in the header doesn't escape the limit: the socket address is used.
    expect((await get(direct.base, { 'x-forwarded-for': '203.0.113.8' })).status).toBe(429);

    const proxied = await limitedApp({ by: ['ip'], max: 1, trustProxyHops: 1 });
    expect((await get(proxied.base, spoofed)).status).toBe(200);
    expect((await get(proxied.base, { 'x-forwarded-for': '203.0.113.8' })).status).toBe(200);
    // With one trusted hop, only the last entry (the one the proxy added) counts.
    const chain = { 'x-forwarded-for': '198.51.100.1, 203.0.113.7' };
    expect((await get(proxied.base, chain)).status).toBe(429);
  });
});

describe('the default limit in the app', () => {
  /** An app whose counters always report one request over the default maximum. */
  async function overLimitApp() {
    const store: RateLimitStore = {
      hit: async ({ limit }) => (limit === 'default' ? DEFAULT_LIMIT.max + 1 : 1),
    };
    const app = createApp({
      settings: {
        appEnv: 'test',
        port: 0,
        mongodbUri: 'mongodb://unused',
        webOrigin: 'http://localhost:5173',
        logLevel: 'debug',
        trustProxyHops: 0,
        devTools: true,
        aiText: false,
        ...TEST_AUTH_SETTINGS,
      },
      ping: async () => {},
      serverNow: () => T0,
      logger: createMemoryLogger(),
      // Never reached: the limiter refuses first.
      galaxies: unusedGalaxyStore,
      accounts: unusedAccountStore,
      refreshTokens: unusedRefreshTokens,
      emailTokens: unusedEmailTokens,
      mailer: unusedMailer,
      rateLimits: store,
      texts: unusedTextStore,
      invites: unusedInviteStore,
    });
    return serve(app);
  }

  it('covers the command and read paths, not health', async () => {
    const base = await overLimitApp();
    const galaxy = `/api/galaxies/galaxy-${'a'.repeat(32)}`;
    const view = await fetch(`${base}${galaxy}/view`, {
      headers: { [DEV_COMMANDER_HEADER]: 'commander-a' },
    });
    expect(view.status).toBe(429);
    expect(view.headers.get('retry-after')).toBe('60');
    const command = await fetch(`${base}${galaxy}/commands`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [DEV_COMMANDER_HEADER]: 'commander-a' },
      body: JSON.stringify({ type: 'dev-note', text: 'hi' }),
    });
    expect(command.status).toBe(429);
    expect((await fetch(`${base}/health`)).status).toBe(200);
  });
});
