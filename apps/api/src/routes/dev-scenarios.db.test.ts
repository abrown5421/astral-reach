// Loading scenarios (AR-0043): listing the scenario files, loading one into the database with a
// dev account per Commander, the dev clock moved to the scenario's end, and loading again
// replacing rather than piling up.

import {
  DEV_COMMANDER_HEADER,
  DevClockResponseSchema,
  ErrorResponseSchema,
  ScenarioListResponseSchema,
  ScenarioLoadResponseSchema,
  ViewResponseSchema,
  devClockSkipMs,
  gameDateAt,
  runScenario,
  type Scenario,
} from '@astral-reach/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { memoryScenarioLibrary } from '../dev/scenario-library.js';
import { devAccountId } from '../dev/dev-accounts.js';
import { useTestApi } from '../testing/harness.js';

const SAMPLE: Scenario = {
  schemaVersion: 1,
  generatorVersion: 1,
  name: 'sample',
  description: 'Two Commanders, a note and a resolved timer.',
  seed: 'scenario-load-sample',
  steps: [
    { step: 'add-commander', label: 'a' },
    { step: 'add-commander', label: 'rival' },
    { step: 'command', as: 'a', command: { type: 'dev-note', text: 'hello' } },
    {
      step: 'command',
      as: 'a',
      command: { type: 'dev-schedule', label: 'ping', afterGameHours: 6 },
    },
    { step: 'skip', by: { game: { hours: 6 } } },
  ],
};
const SKIPPED = devClockSkipMs({ game: { hours: 6 } });

const api = useTestApi({
  scenarios: memoryScenarioLibrary({
    sample: SAMPLE,
    'no-skip': {
      ...SAMPLE,
      name: 'no-skip',
      seed: 'scenario-load-no-skip',
      steps: [{ step: 'add-commander', label: 'a' }],
    },
    broken: { ...SAMPLE, name: 'broken', seed: undefined },
    failing: {
      ...SAMPLE,
      name: 'failing',
      seed: 'scenario-load-failing',
      steps: [
        { step: 'add-commander', label: 'a' },
        { step: 'expect', as: 'a', view: { parts: { devNotes: { notes: ['never'] } } } },
      ],
    },
    misnamed: { ...SAMPLE, name: 'other-name', seed: 'scenario-load-misnamed' },
  }),
});

async function send(path: string, body?: unknown, headers: Record<string, string> = {}) {
  return api().request(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

async function load(name: string) {
  const response = await send(`/api/dev/scenarios/${name}/load`, {});
  const text = await response.text();
  expect(response.status, text).toBe(200);
  return ScenarioLoadResponseSchema.parse(JSON.parse(text));
}

async function readClock() {
  const response = await send('/api/dev/clock', undefined, { [DEV_COMMANDER_HEADER]: 'x' });
  return DevClockResponseSchema.parse(await response.json());
}
const clockOffset = async () => (await readClock()).offset;

beforeEach(async () => {
  await send('/api/dev/clock/reset', {}, { [DEV_COMMANDER_HEADER]: 'x' });
});

describe('GET /api/dev/scenarios', () => {
  it('lists every file, with the problem of any that is not a valid scenario', async () => {
    const response = await send('/api/dev/scenarios');
    const { scenarios } = ScenarioListResponseSchema.parse(await response.json());
    expect(scenarios.map((s) => s.name)).toEqual([
      'broken',
      'failing',
      'misnamed',
      'no-skip',
      'sample',
    ]);
    expect(scenarios.find((s) => s.name === 'sample')).toEqual({
      name: 'sample',
      description: SAMPLE.description,
      problem: null,
    });
    const broken = scenarios.find((s) => s.name === 'broken');
    expect(broken?.description).toBeNull();
    expect(broken?.problem).toContain('seed');
  });
});

describe('POST /api/dev/scenarios/:name/load', () => {
  it('saves the galaxy the runner builds, from the current server time', async () => {
    const startedAt = api().clock.now();
    const loaded = await load('sample');
    const expected = runScenario(SAMPLE, startedAt);
    if (!expected.ok) throw new Error(expected.error.message);

    expect(loaded).toMatchObject({
      scenario: 'sample',
      galaxyId: expected.state.galaxyId,
      replaced: false,
      startedAt,
      serverTime: startedAt + SKIPPED,
      skippedMs: SKIPPED,
      gameDate: gameDateAt(startedAt, startedAt + SKIPPED),
    });
    const stored = await api().galaxies.load(loaded.galaxyId);
    if (!stored.ok) throw new Error(stored.error.code);
    expect(stored.state).toEqual({ ...expected.state, stateVersion: 0 });
  });

  it('makes a dev account for each Commander, owning it', async () => {
    const loaded = await load('sample');
    expect(loaded.commanders).toEqual([
      {
        label: 'a',
        commanderId: 'commander-a',
        accountId: devAccountId(loaded.galaxyId, 'commander-a'),
        displayName: 'Dev a',
      },
      {
        label: 'rival',
        commanderId: 'commander-rival',
        accountId: devAccountId(loaded.galaxyId, 'commander-rival'),
        displayName: 'Dev rival',
      },
    ]);
    for (const { accountId, commanderId } of loaded.commanders) {
      const account = await api().accounts.findById(accountId);
      expect(account).toMatchObject({
        dev: true,
        status: 'active',
        email: null,
        identities: {},
        commanders: [{ galaxyId: loaded.galaxyId, commanderId, joinedAt: loaded.startedAt }],
      });
    }
    const record = await api().devScenarios.find(loaded.galaxyId);
    expect(record).toMatchObject({ scenario: 'sample', loadedAt: loaded.startedAt });
  });

  it("moves the dev clock to the scenario's end, so the galaxy is playable at once", async () => {
    const loaded = await load('sample');
    expect(await readClock()).toMatchObject({ offset: SKIPPED, serverTime: loaded.serverTime });

    // The account's token reads the view: the note and the resolved timer, nothing pending.
    const { token } = await api().tokens.issue(loaded.commanders[0]?.accountId as string, [
      'player',
    ]);
    const view = await api().get(`/api/galaxies/${loaded.galaxyId}/view`, ViewResponseSchema, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(view.view.parts).toMatchObject({
      devNotes: { notes: ['hello', 'timer: ping'], pendingTimers: [] },
    });
  });

  it('leaves the clock alone when the scenario skips no time', async () => {
    await load('no-skip');
    expect(await clockOffset()).toBe(0);
  });

  it('replaces the galaxy when loaded again, reusing the dev accounts', async () => {
    const first = await load('sample');
    const before = await api().galaxies.load(first.galaxyId);
    if (!before.ok) throw new Error(before.error.code);
    const second = await load('sample');
    expect(second.replaced).toBe(true);
    expect(second.galaxyId).toBe(first.galaxyId);
    expect(second.startedAt).toBe(first.serverTime);
    expect(second.commanders.map((c) => c.accountId)).toEqual(
      first.commanders.map((c) => c.accountId),
    );
    expect(
      await api().database.db.collection('galaxies').countDocuments({ galaxyId: first.galaxyId }),
    ).toBe(1);
    expect(
      await api()
        .database.db.collection('dev_scenarios')
        .countDocuments({ galaxyId: first.galaxyId }),
    ).toBe(1);

    const stored = await api().galaxies.load(first.galaxyId);
    if (!stored.ok) throw new Error(stored.error.code);
    expect(stored.state.createdAt).toBe(second.startedAt);
    expect(stored.state.stateVersion).toBe(before.state.stateVersion + 1);
    // The clock only moves forward: each load adds the scenario's skip.
    expect(await clockOffset()).toBe(2 * SKIPPED);
  });

  it.each([
    ['nowhere', 404, 'NOT_FOUND', 'No scenario named nowhere.'],
    ['broken', 400, 'VALIDATION', 'seed'],
    ['failing', 422, 'RULE_REJECTED', 'step 2 (expect as a): view.parts.devNotes.notes'],
    ['misnamed', 400, 'VALIDATION', 'must match'],
  ])('refuses %s (%i %s) and saves nothing', async (name, status, code, message) => {
    const response = await send(`/api/dev/scenarios/${name}/load`, {});
    expect(response.status).toBe(status);
    const { error } = ErrorResponseSchema.parse(await response.json());
    expect(error.code).toBe(code);
    expect(error.message).toContain(message);
    expect(await clockOffset()).toBe(0);
  });

  it('names the failing step in the details', async () => {
    const response = await send('/api/dev/scenarios/failing/load', {});
    const { error } = ErrorResponseSchema.parse(await response.json());
    expect(error.details).toEqual({ scenarioError: 'EXPECTATION_FAILED', step: 2 });
  });
});
