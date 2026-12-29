import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tuning } from '@astral-reach/sim';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp, type AppDeps, type DatabasePing } from './app.js';
import { CONTENT_SECURITY_POLICY, STRICT_TRANSPORT_SECURITY } from './http/security-headers.js';
import { ErrorResponseSchema } from './http/errors.js';
import { HealthResponseSchema, ReadyResponseSchema } from './routes/health.js';
import { createMemoryLogger } from './logging/logger.js';
import { listen } from './server.js';
import {
  uncountedRateLimits,
  unusedTextStore,
  unusedInviteStore,
  unusedAccountStore,
  unusedEmailTokens,
  unusedMailer,
  unusedGalaxyStore,
  unusedRefreshTokens,
} from './testing/stubs.js';
import { devToolsAllowed, type AppEnv, type Settings } from './settings.js';
import { TEST_AUTH_SETTINGS } from './testing/keys.js';

const WEB_ORIGIN = 'http://localhost:5173';

function settings(appEnv: AppEnv = 'test'): Settings {
  return {
    appEnv,
    port: 0,
    mongodbUri: 'mongodb://unused',
    webOrigin: WEB_ORIGIN,
    logLevel: 'debug',
    trustProxyHops: 0,
    devTools: devToolsAllowed(appEnv),
    aiText: false,
    ...TEST_AUTH_SETTINGS,
  };
}

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => new Promise((done) => s.close(done))));
});

interface Started {
  readonly url: (path: string) => string;
  /** Warnings and errors the app logged (access lines left out). */
  readonly logged: () => readonly Record<string, unknown>[];
}

async function start(overrides: Partial<AppDeps> = {}): Promise<Started> {
  const logger = createMemoryLogger();
  const logged = () => logger.entries.filter((e) => e.level === 'warn' || e.level === 'error');
  const app = createApp({
    settings: settings(),
    ping: async () => {},
    serverNow: () => 1_766_000_000_000,
    galaxies: unusedGalaxyStore,
    accounts: unusedAccountStore,
    refreshTokens: unusedRefreshTokens,
    emailTokens: unusedEmailTokens,
    mailer: unusedMailer,
    rateLimits: uncountedRateLimits,
    texts: unusedTextStore,
    invites: unusedInviteStore,
    logger,
    ...overrides,
  });
  const server = await listen(app, 0);
  servers.push(server);
  const { port } = server.address() as AddressInfo;
  return { url: (path) => `http://127.0.0.1:${port}${path}`, logged };
}

const failingPing: DatabasePing = async () => {
  throw new Error('connection refused');
};

describe('GET /health', () => {
  it('returns 200 without touching the database', async () => {
    let pinged = false;
    const api = await start({
      ping: async () => {
        pinged = true;
        throw new Error('should not be called');
      },
    });
    const res = await fetch(api.url('/health'));
    expect(res.status).toBe(200);
    expect(HealthResponseSchema.parse(await res.json())).toEqual({ status: 'ok' });
    expect(pinged).toBe(false);
  });
});

describe('GET /ready', () => {
  it('returns 200 when the database ping succeeds', async () => {
    const api = await start();
    const res = await fetch(api.url('/ready'));
    expect(res.status).toBe(200);
    expect(ReadyResponseSchema.parse(await res.json())).toEqual({
      status: 'ready',
      database: 'ok',
    });
  });

  it('returns 503 and logs when the ping fails', async () => {
    const api = await start({ ping: failingPing });
    const res = await fetch(api.url('/ready'));
    expect(res.status).toBe(503);
    expect(ReadyResponseSchema.parse(await res.json())).toEqual({
      status: 'not ready',
      database: 'unreachable',
    });
    expect(api.logged()).toHaveLength(1);
  });
});

describe('errors', () => {
  it('answers unknown routes with a JSON 404', async () => {
    const api = await start();
    const res = await fetch(api.url('/nowhere'));
    expect(res.status).toBe(404);
    expect(ErrorResponseSchema.parse(await res.json()).error.code).toBe('NOT_FOUND');
  });

  it('rejects malformed JSON with 400', async () => {
    const api = await start();
    const res = await fetch(api.url('/health'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"not json',
    });
    expect(res.status).toBe(400);
    expect(ErrorResponseSchema.parse(await res.json()).error.code).toBe('INVALID_JSON');
  });
});

describe('body limit', () => {
  const limit = tuning.engine.maxRequestBodyBytes.value;

  function jsonOfSize(bytes: number): string {
    const wrapper = '{"pad":""}';
    return `{"pad":"${'x'.repeat(bytes - wrapper.length)}"}`;
  }

  it('accepts a body at the limit', async () => {
    const api = await start();
    const res = await fetch(api.url('/nowhere'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: jsonOfSize(limit),
    });
    expect(res.status).toBe(404);
  });

  it('rejects a body over the limit with 413', async () => {
    const api = await start();
    const res = await fetch(api.url('/nowhere'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: jsonOfSize(limit + 1),
    });
    expect(res.status).toBe(413);
    expect(ErrorResponseSchema.parse(await res.json()).error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('security headers', () => {
  const cases: [string, RequestInit][] = [
    ['/health', {}],
    ['/ready', {}],
    ['/nowhere', {}],
    ['/health', { headers: { origin: 'https://evil.example' } }],
    ['/health', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' }],
  ];

  it('are present on every response, including errors', async () => {
    const api = await start({ ping: failingPing });
    for (const [path, init] of cases) {
      const res = await fetch(api.url(path), init);
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('referrer-policy')).toBe('no-referrer');
      expect(res.headers.get('x-frame-options')).toBe('DENY');
      expect(res.headers.get('content-security-policy')).toBe(CONTENT_SECURITY_POLICY);
      expect(res.headers.get('x-powered-by')).toBeNull();
    }
  });

  it('send Strict-Transport-Security only outside local and test', async () => {
    for (const [appEnv, expected] of [
      ['local', null],
      ['test', null],
      ['staging', STRICT_TRANSPORT_SECURITY],
      ['production', STRICT_TRANSPORT_SECURITY],
    ] as const) {
      const api = await start({ settings: settings(appEnv) });
      const res = await fetch(api.url('/health'));
      expect(res.headers.get('strict-transport-security')).toBe(expected);
    }
  });
});

describe('CORS', () => {
  it('allows the web origin with credentials', async () => {
    const api = await start();
    const res = await fetch(api.url('/health'), { headers: { origin: WEB_ORIGIN } });
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe(WEB_ORIGIN);
    expect(res.headers.get('access-control-allow-credentials')).toBe('true');
    expect(res.headers.get('vary')).toContain('Origin');
  });

  it('refuses any other origin with 403', async () => {
    const api = await start();
    for (const origin of [
      'https://evil.example',
      'http://localhost:5174',
      'https://localhost:5173',
      'null',
    ]) {
      const res = await fetch(api.url('/health'), { headers: { origin } });
      expect(res.status).toBe(403);
      expect(res.headers.get('access-control-allow-origin')).toBeNull();
      expect(ErrorResponseSchema.parse(await res.json()).error.code).toBe('ORIGIN_NOT_ALLOWED');
    }
  });

  it('lets requests without an Origin through (Postman, health checks)', async () => {
    const api = await start();
    const res = await fetch(api.url('/health'));
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('answers a preflight from the web origin', async () => {
    const api = await start();
    const res = await fetch(api.url('/commands'), {
      method: 'OPTIONS',
      headers: {
        origin: WEB_ORIGIN,
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type, authorization',
      },
    });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe(WEB_ORIGIN);
    expect(res.headers.get('access-control-allow-credentials')).toBe('true');
    expect(res.headers.get('access-control-allow-methods')).toContain('POST');
    expect(res.headers.get('access-control-allow-headers')).toBe(
      'content-type, authorization, x-requested-with, x-dev-commander',
    );
    expect(res.headers.get('access-control-max-age')).toBe('600');
  });

  it('refuses a preflight from another origin', async () => {
    const api = await start();
    const res = await fetch(api.url('/commands'), {
      method: 'OPTIONS',
      headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' },
    });
    expect(res.status).toBe(403);
    expect(res.headers.get('access-control-allow-methods')).toBeNull();
  });
});
