// The dev Commander header and dev commands exist only in local and test (AR-0020), for commands
// and for the view (AR-0021).

import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { DEV_COMMANDER_HEADER, ErrorResponseSchema } from '@astral-reach/sim';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { gameRulesFor } from '../game/rules.js';
import { createMemoryLogger } from '../logging/logger.js';
import { listen } from '../server.js';
import type { AppEnv } from '../settings.js';
import { uncountedRateLimits, unusedGalaxyStore } from '../testing/stubs.js';

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => new Promise((done) => s.close(done))));
});

async function start(appEnv: AppEnv) {
  const app = createApp({
    settings: {
      appEnv,
      port: 0,
      mongodbUri: 'mongodb://unused',
      webOrigin: 'http://localhost:5173',
      logLevel: 'debug',
      trustProxyHops: 0,
    },
    ping: async () => {},
    serverNow: () => 1_767_225_600_000,
    logger: createMemoryLogger(),
    // Never reached: the request is refused before any galaxy is loaded.
    galaxies: unusedGalaxyStore,
    rateLimits: uncountedRateLimits,
  });
  const server = await listen(app, 0);
  servers.push(server);
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const path = `/galaxies/galaxy-${'a'.repeat(32)}/commands`;
const body = JSON.stringify({ type: 'dev-note', text: 'hi' });

describe('outside local and test', () => {
  it.each(['staging', 'production'] as const)('%s refuses the dev header with 403', async (env) => {
    const base = await start(env);
    const res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [DEV_COMMANDER_HEADER]: 'commander-a' },
      body,
    });
    expect(res.status).toBe(403);
    expect(ErrorResponseSchema.parse(await res.json()).error.code).toBe('NOT_ALLOWED');
  });

  it.each(['staging', 'production'] as const)(
    '%s asks for sign-in without it (401)',
    async (env) => {
      const base = await start(env);
      const res = await fetch(`${base}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      });
      expect(res.status).toBe(401);
      expect(ErrorResponseSchema.parse(await res.json()).error.code).toBe('UNAUTHENTICATED');
    },
  );

  it.each(['staging', 'production'] as const)(
    '%s refuses the dev header on the view too',
    async (env) => {
      const base = await start(env);
      const view = `/galaxies/galaxy-${'a'.repeat(32)}/view`;
      const withHeader = await fetch(`${base}${view}`, {
        headers: { [DEV_COMMANDER_HEADER]: 'commander-a' },
      });
      expect(withHeader.status).toBe(403);
      const without = await fetch(`${base}${view}`);
      expect(without.status).toBe(401);
      expect(ErrorResponseSchema.parse(await without.json()).error.code).toBe('UNAUTHENTICATED');
    },
  );

  it('registers no dev commands, timers or view parts', () => {
    for (const env of ['staging', 'production'] as const) {
      const rules = gameRulesFor(env);
      expect(Object.keys(rules.commands.definitions)).toEqual([]);
      expect(Object.keys(rules.timerKinds)).toEqual([]);
      expect(Object.keys(rules.views.parts).sort()).toEqual(['galaxy', 'self']);
    }
    for (const env of ['local', 'test'] as const) {
      expect(Object.keys(gameRulesFor(env).commands.definitions).sort()).toEqual([
        'dev-note',
        'dev-schedule',
      ]);
    }
  });
});
