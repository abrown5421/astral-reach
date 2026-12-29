import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createMemoryLogger } from '../logging/logger.js';
import { listen } from '../server.js';
import type { Settings } from '../settings.js';
import { TEST_AUTH_SETTINGS } from '../testing/keys.js';
import {
  uncountedRateLimits,
  unusedAccountStore,
  unusedEmailTokens,
  unusedGalaxyStore,
  unusedMailer,
  unusedRefreshTokens,
  unusedTextStore,
  unusedInviteStore,
} from '../testing/stubs.js';
import { CONTENT_SECURITY_POLICY } from './security-headers.js';
import {
  ASSET_CACHE_CONTROL,
  PAGE_CACHE_CONTROL,
  WEB_APP_CONTENT_SECURITY_POLICY,
  WebAppMissingError,
  webAppRoutes,
} from './web-app.js';

const INDEX = '<!doctype html><title>Astral Reach</title><div id="root"></div>';
const SCRIPT = 'console.log("app");';

let dir = '';
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'astral-reach-web-'));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'index.html'), INDEX);
  writeFileSync(join(dir, 'assets', 'index-abc123.js'), SCRIPT);
  writeFileSync(join(dir, 'robots.txt'), 'User-agent: *');
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => new Promise((done) => s.close(done))));
});

function settings(webAppDir?: string): Settings {
  return {
    appEnv: 'production',
    port: 0,
    mongodbUri: 'mongodb://unused',
    webOrigin: 'https://game.example',
    logLevel: 'debug',
    trustProxyHops: 0,
    devTools: false,
    aiText: false,
    ...TEST_AUTH_SETTINGS,
    ...(webAppDir === undefined ? {} : { webAppDir }),
  };
}

async function start(webAppDir: string | null = dir) {
  const app = createApp({
    settings: settings(webAppDir ?? undefined),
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
    logger: createMemoryLogger(),
  });
  const server = await listen(app, 0);
  servers.push(server);
  const { port } = server.address() as AddressInfo;
  return (path: string, init?: RequestInit) => fetch(`http://127.0.0.1:${port}${path}`, init);
}

describe('the API serving the web app (AR-0376)', () => {
  it('serves index.html at / and for deep links, revalidated on every load', async () => {
    const get = await start();
    for (const path of ['/', '/account', '/galaxy/g-1/bridge', '/index.html']) {
      const res = await get(path);
      expect(res.status, path).toBe(200);
      expect(res.headers.get('content-type'), path).toMatch(/^text\/html/);
      expect(res.headers.get('cache-control'), path).toBe(PAGE_CACHE_CONTROL);
      expect(res.headers.get('content-security-policy'), path).toBe(
        WEB_APP_CONTENT_SECURITY_POLICY,
      );
      expect(res.headers.get('x-frame-options'), path).toBe('DENY');
      expect(res.headers.get('x-content-type-options'), path).toBe('nosniff');
      expect(await res.text(), path).toBe(INDEX);
    }
  });

  it('answers HEAD for pages too', async () => {
    const res = await (await start())('/account', { method: 'HEAD' });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(PAGE_CACHE_CONTROL);
  });

  it('caches hashed assets for a year', async () => {
    const res = await (await start())('/assets/index-abc123.js');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/javascript/);
    expect(res.headers.get('cache-control')).toBe(ASSET_CACHE_CONTROL);
    expect(await res.text()).toBe(SCRIPT);
  });

  it('serves other real files without long caching', async () => {
    const res = await (await start())('/robots.txt');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(PAGE_CACHE_CONTROL);
  });

  it('answers a missing asset with a 404, not the app', async () => {
    const res = await (await start())('/assets/index-old999.js');
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toMatch(/^application\/json/);
  });

  it('leaves the API paths to the API', async () => {
    const get = await start();
    const health = await get('/health');
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ status: 'ok' });
    expect(health.headers.get('content-security-policy')).toBe(CONTENT_SECURITY_POLICY);
    expect((await get('/ready')).status).toBe(200);
    for (const path of ['/api', '/api/no-such-route', '/api/auth/nothing-here']) {
      const res = await get(path);
      expect(res.status, path).toBe(404);
      expect(res.headers.get('content-type'), path).toMatch(/^application\/json/);
      expect(res.headers.get('content-security-policy'), path).toBe(CONTENT_SECURITY_POLICY);
    }
  });

  it('never answers a write with the app', async () => {
    const res = await (await start())('/account', { method: 'POST' });
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toMatch(/^application\/json/);
  });

  it('serves nothing when WEB_APP_DIR is unset', async () => {
    const get = await start(null);
    expect((await get('/')).status).toBe(404);
    expect((await get('/assets/index-abc123.js')).status).toBe(404);
  });

  it('refuses a folder without index.html at startup', () => {
    const empty = mkdtempSync(join(tmpdir(), 'astral-reach-empty-'));
    try {
      expect(() => webAppRoutes(empty)).toThrow(WebAppMissingError);
    } finally {
      rmSync(empty, { recursive: true, force: true });
    }
  });
});
