// Dev state tools (AR-0045): listing galaxies, the raw state advanced to now (never saved), and
// resetting a galaxy from its scenario or its seed, without touching the dev clock.

import {
  CURRENT_GENERATOR_VERSION,
  DEV_COMMANDER_HEADER,
  DevClockResponseSchema,
  DevGalaxyListResponseSchema,
  DevGalaxyResetResponseSchema,
  DevGalaxyStateResponseSchema,
  ErrorResponseSchema,
  ScenarioLoadResponseSchema,
  createGalaxyState,
  devClockSkipMs,
  devNotesOf,
  rootSeed,
  runScenario,
  seedToHex,
  TextResponseSchema,
  type Scenario,
  placedCommander,
} from '@astral-reach/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { memoryScenarioLibrary } from '../dev/scenario-library.js';
import { TEXTS } from '../stores/texts.js';
import { useTestApi } from '../testing/harness.js';

const STATEFUL: Scenario = {
  schemaVersion: 1,
  generatorVersion: 1,
  name: 'stateful',
  description: 'Two Commanders with notes, after a 6 game hour skip.',
  seed: 'dev-state-stateful',
  steps: [
    { step: 'add-commander', label: 'a' },
    { step: 'add-commander', label: 'b' },
    { step: 'command', as: 'a', command: { type: 'dev-note', text: 'from a' } },
    { step: 'command', as: 'b', command: { type: 'dev-note', text: 'from b' } },
    { step: 'skip', by: { game: { hours: 6 } } },
  ],
};
const SKIPPED = devClockSkipMs({ game: { hours: 6 } });

const api = useTestApi({ scenarios: memoryScenarioLibrary({ stateful: STATEFUL }) });
const caller = { [DEV_COMMANDER_HEADER]: 'commander-a' };

function send(path: string, body?: unknown, headers: Record<string, string> = caller) {
  return api().request(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

async function ok(response: Response) {
  const text = await response.text();
  expect(response.status, text).toBe(200);
  return JSON.parse(text) as unknown;
}

const loadStateful = async () =>
  ScenarioLoadResponseSchema.parse(await ok(await send('/api/dev/scenarios/stateful/load', {})));
const clock = async () => DevClockResponseSchema.parse(await ok(await send('/api/dev/clock')));

let counter = 0;
/** A galaxy not from a scenario, with one Commander and a note. */
async function plainGalaxy() {
  counter += 1;
  const now = api().clock.now();
  const state = {
    ...createGalaxyState(rootSeed(`dev-state-${counter}`), CURRENT_GENERATOR_VERSION, now),
    commanders: { 'commander-a': placedCommander('commander-a', now) },
  };
  const created = await api().galaxies.create(state);
  if (!created.ok) throw new Error(created.error.code);
  const noted = await send(`/api/galaxies/${state.galaxyId}/commands`, {
    type: 'dev-note',
    text: 'before the reset',
  });
  expect(noted.status).toBe(200);
  return state;
}

beforeEach(async () => {
  await send('/api/dev/clock/reset', {});
});

describe('GET /api/dev/galaxies', () => {
  it('lists galaxies with seed, generator version, Commander count and their scenario', async () => {
    const loaded = await loadStateful();
    const plain = await plainGalaxy();
    const { galaxies } = DevGalaxyListResponseSchema.parse(
      await ok(await send('/api/dev/galaxies')),
    );
    expect(galaxies.find((g) => g.galaxyId === loaded.galaxyId)).toMatchObject({
      seed: seedToHex(rootSeed('dev-state-stateful')),
      generatorVersion: 1,
      commanderCount: 2,
      scenario: 'stateful',
    });
    expect(galaxies.find((g) => g.galaxyId === plain.galaxyId)).toMatchObject({
      seed: seedToHex(plain.seed),
      commanderCount: 1,
      scenario: null,
    });
  });
});

describe('GET /api/dev/galaxies/:galaxyId/state', () => {
  it('is the raw state, unfiltered: every Commander’s changes', async () => {
    const loaded = await loadStateful();
    const body = DevGalaxyStateResponseSchema.parse(
      await ok(await send(`/api/dev/galaxies/${loaded.galaxyId}/state`)),
    );
    expect(devNotesOf(body.state, 'commander-a')).toEqual(['from a']);
    expect(devNotesOf(body.state, 'commander-b')).toEqual(['from b']);
  });

  it('advances to now without saving', async () => {
    const plain = await plainGalaxy();
    const scheduled = await send(`/api/galaxies/${plain.galaxyId}/commands`, {
      type: 'dev-schedule',
      label: 'soon',
      afterGameHours: 1,
    });
    expect(scheduled.status).toBe(200);
    const before = await api().galaxies.load(plain.galaxyId);
    if (!before.ok) throw new Error(before.error.code);
    api().clock.advance(devClockSkipMs({ game: { hours: 2 } }));

    const body = DevGalaxyStateResponseSchema.parse(
      await ok(await send(`/api/dev/galaxies/${plain.galaxyId}/state`)),
    );
    expect(body.serverTime).toBe(api().clock.now());
    expect(body.state.advancedTo).toBe(body.serverTime);
    expect(body.state.timers).toEqual([]);
    expect(devNotesOf(body.state, 'commander-a')).toEqual(['before the reset', 'timer: soon']);

    const after = await api().galaxies.load(plain.galaxyId);
    expect(after).toEqual(before);
  });

  it('is 404 for an unknown galaxy', async () => {
    const response = await send(`/api/dev/galaxies/galaxy-${'0'.repeat(32)}/state`);
    expect(response.status).toBe(404);
  });
});

describe('POST /api/dev/galaxies/:galaxyId/reset', () => {
  it('reloads a scenario galaxy so it ends now, and leaves the dev clock alone', async () => {
    const loaded = await loadStateful();
    const noted = await send(`/api/galaxies/${loaded.galaxyId}/commands`, {
      type: 'dev-note',
      text: 'after loading',
    });
    expect(noted.status).toBe(200);
    api().clock.advance(1000);
    const before = await clock();
    expect(before.offset).toBe(SKIPPED);

    const reset = DevGalaxyResetResponseSchema.parse(
      await ok(await send(`/api/dev/galaxies/${loaded.galaxyId}/reset`, {})),
    );
    expect(await clock()).toEqual(before);
    expect(reset).toMatchObject({
      galaxyId: loaded.galaxyId,
      scenario: 'stateful',
      serverTime: before.serverTime,
      createdAt: before.serverTime - SKIPPED,
    });
    expect(reset.commanders.map((c) => c.accountId)).toEqual(
      loaded.commanders.map((c) => c.accountId),
    );

    const expected = runScenario(STATEFUL, before.serverTime - SKIPPED);
    if (!expected.ok) throw new Error(expected.error.message);
    const stored = await api().galaxies.load(loaded.galaxyId);
    if (!stored.ok) throw new Error(stored.error.code);
    expect({ ...stored.state, stateVersion: 0 }).toEqual({ ...expected.state, stateVersion: 0 });
    expect(devNotesOf(stored.state, 'commander-a')).toEqual(['from a']);
  });

  it('recreates a galaxy with no scenario empty from its seed, keeping its Commanders', async () => {
    const plain = await plainGalaxy();
    const now = (await clock()).serverTime;
    const reset = DevGalaxyResetResponseSchema.parse(
      await ok(await send(`/api/dev/galaxies/${plain.galaxyId}/reset`, {})),
    );
    expect(reset).toEqual({
      galaxyId: plain.galaxyId,
      scenario: null,
      createdAt: now,
      serverTime: now,
      commanders: [{ commanderId: 'commander-a', accountId: null }],
    });
    const stored = await api().galaxies.load(plain.galaxyId);
    if (!stored.ok) throw new Error(stored.error.code);
    expect(stored.state).toMatchObject({
      seed: plain.seed,
      generatorVersion: plain.generatorVersion,
      createdAt: now,
      changes: {},
      commanders: { 'commander-a': placedCommander('commander-a', now) },
    });
    // Only the Commander's neglect decay timer (AR-0097), their nine heads' departures (AR-0106)
    // and their food clock and cryo upkeep (AR-0164, AR-0165).
    const kinds = stored.state.timers.map((t) => t.kind);
    expect(kinds.filter((kind) => kind === 'neglect-decay')).toHaveLength(1);
    expect(kinds.filter((kind) => kind === 'head-departure')).toHaveLength(9);
    expect(kinds.filter((kind) => kind === 'food-runs-out')).toHaveLength(1);
    expect(kinds.filter((kind) => kind === 'cryo-upkeep')).toHaveLength(1);
    expect(kinds).toHaveLength(12);
    expect(await clock()).toMatchObject({ offset: 0 });
  });

  it("is 404 when the galaxy's scenario file is gone", async () => {
    const plain = await plainGalaxy();
    await api().devScenarios.record({
      schemaVersion: 1,
      galaxyId: plain.galaxyId,
      scenario: 'deleted-scenario',
      loadedAt: api().clock.now(),
      commanders: [],
    });
    const response = await send(`/api/dev/galaxies/${plain.galaxyId}/reset`, {});
    expect(response.status).toBe(404);
    expect(ErrorResponseSchema.parse(await response.json()).error.message).toContain(
      'deleted-scenario',
    );
  });
});

describe('the dev router guard', () => {
  it.each([
    ['GET', '/api/dev/galaxies'],
    ['GET', `/api/dev/galaxies/galaxy-${'0'.repeat(32)}/state`],
    ['POST', `/api/dev/galaxies/galaxy-${'0'.repeat(32)}/reset`],
  ])('%s %s needs a caller', async (method, path) => {
    const response = await send(path, method === 'POST' ? {} : undefined, {});
    expect(response.status).toBe(401);
  });
});

describe('replacing a galaxy clears its texts (AR-0375)', () => {
  const HOUR = 60 * 60 * 1000;
  const texts = (galaxyId: string) => api().database.collection(TEXTS).find({ galaxyId });
  const firstReadAt = async (galaxyId: string) =>
    TextResponseSchema.parse(
      await ok(await send(`/api/galaxies/${galaxyId}/texts/dev-sample:commander-a`)),
    ).text.firstReadAt;

  /** Reads the sample, replaces the galaxy, and checks the next read is a new first read. */
  async function check(galaxyId: string, replace: () => Promise<unknown>) {
    const before = await firstReadAt(galaxyId);
    expect((await texts(galaxyId)).map((t) => t.slot)).toContain('dev-sample:commander-a');
    api().clock.advance(HOUR);
    await replace();
    expect(await texts(galaxyId)).toEqual([]);
    expect(await firstReadAt(galaxyId)).toBeGreaterThan(before);
  }

  it('on a scenario reload', async () => {
    const loaded = await loadStateful();
    await check(loaded.galaxyId, loadStateful);
  });

  it('on a reset from the scenario', async () => {
    const loaded = await loadStateful();
    await check(loaded.galaxyId, async () =>
      ok(await send(`/api/dev/galaxies/${loaded.galaxyId}/reset`, {})),
    );
  });

  it('on a reset from the seed, leaving other galaxies alone', async () => {
    const plain = await plainGalaxy();
    const other = await plainGalaxy();
    await firstReadAt(other.galaxyId);
    const kept = await texts(other.galaxyId);
    expect(kept.length).toBeGreaterThan(0);
    await check(plain.galaxyId, async () =>
      ok(await send(`/api/dev/galaxies/${plain.galaxyId}/reset`, {})),
    );
    expect(await texts(other.galaxyId)).toEqual(kept);
  });
});
