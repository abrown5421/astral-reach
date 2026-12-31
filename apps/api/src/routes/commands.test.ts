// The dev Commander header and dev commands exist only in local and test (AR-0020), for commands
// and for the view (AR-0021).

import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { BASE_VIEW_PARTS, DEV_COMMANDER_HEADER, ErrorResponseSchema } from '@astral-reach/sim';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { gameRulesFor } from '../game/rules.js';
import { createMemoryLogger } from '../logging/logger.js';
import { listen } from '../server.js';
import { devToolsAllowed, type AppEnv } from '../settings.js';
import {
  uncountedRateLimits,
  unusedTextStore,
  unusedInviteStore,
  unusedAccountStore,
  unusedEmailTokens,
  unusedMailer,
  unusedGalaxyStore,
  unusedRefreshTokens,
} from '../testing/stubs.js';
import { TEST_AUTH_SETTINGS } from '../testing/keys.js';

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
      devTools: devToolsAllowed(appEnv),
      aiText: false,
      ...TEST_AUTH_SETTINGS,
    },
    ping: async () => {},
    serverNow: () => 1_767_225_600_000,
    logger: createMemoryLogger(),
    // Never reached: the request is refused before any galaxy is loaded.
    galaxies: unusedGalaxyStore,
    accounts: unusedAccountStore,
    refreshTokens: unusedRefreshTokens,
    emailTokens: unusedEmailTokens,
    mailer: unusedMailer,
    rateLimits: uncountedRateLimits,
    texts: unusedTextStore,
    invites: unusedInviteStore,
  });
  const server = await listen(app, 0);
  servers.push(server);
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const path = `/api/galaxies/galaxy-${'a'.repeat(32)}/commands`;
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
      const view = `/api/galaxies/galaxy-${'a'.repeat(32)}/view`;
      const withHeader = await fetch(`${base}${view}`, {
        headers: { [DEV_COMMANDER_HEADER]: 'commander-a' },
      });
      expect(withHeader.status).toBe(403);
      const without = await fetch(`${base}${view}`);
      expect(without.status).toBe(401);
      expect(ErrorResponseSchema.parse(await without.json()).error.code).toBe('UNAUTHENTICATED');
    },
  );

  it.each(['staging', 'production'] as const)(
    '%s refuses the dev header even next to a token, and has no dev token route',
    async (env) => {
      const base = await start(env);
      const res = await fetch(`${base}${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer some.token.here',
          [DEV_COMMANDER_HEADER]: 'commander-a',
        },
        body,
      });
      expect(res.status).toBe(403);
      const devToken = await fetch(`${base}/api/dev/token`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ accountId: `account-${'1'.repeat(32)}` }),
      });
      expect(devToken.status).toBe(404);
    },
  );

  it('registers no dev commands, timers or view parts', () => {
    for (const env of ['staging', 'production'] as const) {
      const rules = gameRulesFor(devToolsAllowed(env));
      // Only the game's own commands and timers: tasks (AR-0102), crew (AR-0105), heads (AR-0106)
      // and neglect decay (AR-0097).
      expect(Object.keys(rules.commands.definitions)).toEqual([
        'start-task',
        'cancel-task',
        'remove-queued-task',
        'reorder-queue',
        'transfer-crew',
        'choose-head',
        'raise-department-level',
        'close-milestone-event',
        'suppress-underground',
        'purge-underground',
        'grant-concessions',
        'grant-amnesty',
        'send-relief',
        'abdicate',
        'name-body',
        'vent-nutrillium',
        'set-vent-order',
        'save-process',
        'set-rationing',
        'wake-passengers',
        'return-to-cryo',
        'set-wake-order',
        'retire-command',
      ]);
      expect(Object.keys(rules.timerKinds)).toEqual([
        'neglect-decay',
        'department-task',
        'crew-transfer',
        'head-departure',
        'faction-trouble-check',
        'favor-year',
        'collapse-crisis',
        'nutrillium-incident',
        'containment-lining-worn',
        'injury-course',
        'outbreak-course',
        'food-runs-out',
        'starvation',
        'rationing',
        'cryo-upkeep',
      ]);
      expect(Object.keys(rules.tasks.kinds)).toEqual([
        'raise-department-level',
        'system-sweep',
        'orbital-scan',
        'detailed-survey',
        'ground-survey',
        'place-scan',
        'core-sample',
        'line-containment',
        'plot-course',
        'upgrade-jump-drive',
        'jump',
        'refine-residual-ore',
        'mine-deposit',
        'test-batch',
        'analyze-results',
        'run-process',
        'refine-material',
        'build-component',
        'hunt',
        'treat-injuries',
        'treat-outbreak',
        'research-treatment',
        'build-resistance',
        'make-medical-supplies',
        'lab-test',
        'treatment-trial',
        'survey-species',
      ]);
      expect(Object.keys(rules.views.parts).sort()).toEqual([
        'artifacts',
        'atrocities',
        'civilizations',
        'departments',
        'fabrication',
        'favor',
        'galaxy',
        'interface',
        'jumpDrive',
        'knowledge',
        'knownMilestones',
        'manifest',
        'milestoneEvents',
        'milestones',
        'mining',
        'nutrillium',
        'refinery',
        'report',
        'self',
        'starChart',
        'stockpiles',
        'travel',
        'unlocks',
      ]);
      expect(rules.views.parts['interface']).toBe(BASE_VIEW_PARTS.interface);
    }
    for (const env of ['local', 'test'] as const) {
      expect(Object.keys(gameRulesFor(devToolsAllowed(env)).commands.definitions).sort()).toEqual([
        'abdicate',
        'cancel-task',
        'choose-head',
        'close-milestone-event',
        'dev-note',
        'dev-schedule',
        'grant-amnesty',
        'grant-concessions',
        'name-body',
        'purge-underground',
        'raise-department-level',
        'remove-queued-task',
        'reorder-queue',
        'retire-command',
        'return-to-cryo',
        'save-process',
        'send-relief',
        'set-rationing',
        'set-vent-order',
        'set-wake-order',
        'start-task',
        'suppress-underground',
        'transfer-crew',
        'vent-nutrillium',
        'wake-passengers',
      ]);
    }
  });
});
