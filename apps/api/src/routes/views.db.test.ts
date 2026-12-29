// The read path against a real database (AR-0021): reads show the galaxy at now, write only when a
// timer resolved, skip the save on a conflict, and never fail because of a concurrent request.

import {
  CommandResponseSchema,
  createGalaxyState,
  CURRENT_GENERATOR_VERSION,
  DEV_COMMANDER_HEADER,
  DevNotesPartSchema,
  ErrorResponseSchema,
  gameHours,
  GalaxyInfoPartSchema,
  rootSeed,
  toRealMs,
  ViewResponseSchema,
  type GalaxyState,
  placedCommander,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import type { GalaxyStore } from '../stores/galaxies.js';
import { startTestApi, useTestApi, type TestApi } from '../testing/harness.js';

const A = 'commander-a';
const B = 'commander-b';

let counter = 0;
/** Creates a galaxy with Commanders A and B at the test clock's time. */
async function newGalaxy(api: TestApi): Promise<GalaxyState> {
  counter += 1;
  const now = api.clock.now();
  const state = {
    ...createGalaxyState(rootSeed(`views-${counter}`), CURRENT_GENERATOR_VERSION, now),
    commanders: { [A]: placedCommander(A, now), [B]: placedCommander(B, now) },
  };
  const created = await api.galaxies.create(state);
  if (!created.ok) throw new Error(created.error.code);
  return created.state;
}

function headers(commanderId: string | null): Record<string, string> {
  return commanderId === null ? {} : { [DEV_COMMANDER_HEADER]: commanderId };
}

function read(api: TestApi, galaxyId: string, commanderId: string | null = A) {
  return api.request(`/api/galaxies/${galaxyId}/view`, { headers: headers(commanderId) });
}

function send(api: TestApi, galaxyId: string, command: unknown, commanderId = A) {
  return api.request(`/api/galaxies/${galaxyId}/commands`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers(commanderId) },
    body: JSON.stringify(command),
  });
}

async function viewOk(response: Response) {
  const text = await response.text();
  expect(response.status, text).toBe(200);
  const { view } = ViewResponseSchema.parse(JSON.parse(text));
  return { view, notes: DevNotesPartSchema.parse(view.parts.devNotes) };
}

async function failure(response: Response, status: number) {
  const text = await response.text();
  expect(response.status, text).toBe(status);
  return ErrorResponseSchema.parse(JSON.parse(text)).error;
}

/** Schedules a dev timer `hours` game hours from now and returns when it ends. */
async function schedule(api: TestApi, galaxyId: string, label: string, hours = 6) {
  const response = await send(api, galaxyId, {
    type: 'dev-schedule',
    label,
    afterGameHours: hours,
  });
  expect(response.status, await response.clone().text()).toBe(200);
  CommandResponseSchema.parse(await response.json());
  return api.clock.now() + toRealMs(gameHours(hours));
}

async function stored(api: TestApi, galaxyId: string): Promise<GalaxyState> {
  const loaded = await api.galaxies.load(galaxyId);
  if (!loaded.ok) throw new Error(loaded.error.code);
  return loaded.state;
}

/** Counts saves, passing them through to the real store. */
function countSaves() {
  const counted = { saves: 0 };
  const wrap = (store: GalaxyStore<GalaxyState>): GalaxyStore<GalaxyState> => ({
    ...store,
    save(state, expectedVersion) {
      counted.saves += 1;
      return store.save(state, expectedVersion);
    },
  });
  return { counted, wrap };
}

const api = useTestApi();

describe('GET /api/galaxies/:galaxyId/view', () => {
  it("returns the acting Commander's view at server time", async () => {
    const galaxy = await newGalaxy(api());
    const { view, notes } = await viewOk(await read(api(), galaxy.galaxyId));
    expect(view.galaxyId).toBe(galaxy.galaxyId);
    expect(view.commanderId).toBe(A);
    expect(view.computedAt).toBe(api().clock.now());
    expect(GalaxyInfoPartSchema.parse(view.parts.galaxy).commanderCount).toBe(2);
    expect(notes).toEqual({ notes: [], pendingTimers: [] });
  });

  it('keeps each Commander to their own view', async () => {
    const galaxy = await newGalaxy(api());
    await send(api(), galaxy.galaxyId, { type: 'dev-note', text: 'secret plan' }, A);
    const asB = await viewOk(await read(api(), galaxy.galaxyId, B));
    expect(asB.view.commanderId).toBe(B);
    expect(JSON.stringify(asB)).not.toContain('secret plan');
  });

  it('shows the results of timers that ended, and saves them', async () => {
    const galaxy = await newGalaxy(api());
    const endsAt = await schedule(api(), galaxy.galaxyId, 'ping');

    const before = await viewOk(await read(api(), galaxy.galaxyId));
    expect(before.notes).toEqual({ notes: [], pendingTimers: [{ label: 'ping', endsAt }] });

    api().clock.set(endsAt + 1000);
    const after = await viewOk(await read(api(), galaxy.galaxyId));
    expect(after.view.computedAt).toBe(endsAt + 1000);
    expect(after.notes).toEqual({ notes: ['timer: ping'], pendingTimers: [] });

    const saved = await stored(api(), galaxy.galaxyId);
    expect(saved.stateVersion).toBe(2);
    expect(saved.timers).toEqual([]);
    expect(saved.advancedTo).toBe(endsAt + 1000);
    expect(
      api().logger.entries.filter((e) => e.msg === 'view' && e.galaxyId === galaxy.galaxyId),
    ).toMatchObject([
      { save: 'none', dueTimers: 0 },
      { save: 'saved', dueTimers: 1 },
    ]);
  });

  it('resolves a long catch-up in one read', async () => {
    const galaxy = await newGalaxy(api());
    const labels = ['one', 'two', 'three'];
    for (const label of labels) await schedule(api(), galaxy.galaxyId, label, 24 * 30);
    // Three weeks of real time: every timer (30 game days, about 2 real hours) is long done.
    api().clock.advance(toRealMs(gameHours(24 * 365 * 21)));
    const { notes } = await viewOk(await read(api(), galaxy.galaxyId));
    expect(notes).toEqual({ notes: labels.map((l) => `timer: ${l}`), pendingTimers: [] });
  });

  it('writes nothing when nothing resolved', async () => {
    const { counted, wrap } = countSaves();
    const quiet = await startTestApi({ wrapGalaxies: wrap });
    try {
      const galaxy = await newGalaxy(quiet);
      const endsAt = await schedule(quiet, galaxy.galaxyId, 'later');
      const afterCommand = counted.saves;
      quiet.clock.set(endsAt - 1);
      await viewOk(await read(quiet, galaxy.galaxyId));
      await viewOk(await read(quiet, galaxy.galaxyId, B));
      expect(counted.saves).toBe(afterCommand);
      expect((await stored(quiet, galaxy.galaxyId)).stateVersion).toBe(1);
    } finally {
      await quiet.close();
    }
  });

  it('skips the save on a conflict and still answers with the view', async () => {
    const conflicted = await startTestApi({
      wrapGalaxies: (store) => ({
        ...store,
        save: async (state, expectedVersion) =>
          state.timers.length === 0
            ? {
                ok: false,
                error: {
                  code: 'CONFLICT',
                  galaxyId: state.galaxyId,
                  expectedVersion,
                  storedVersion: expectedVersion + 1,
                },
              }
            : store.save(state, expectedVersion),
      }),
    });
    try {
      const galaxy = await newGalaxy(conflicted);
      const endsAt = await schedule(conflicted, galaxy.galaxyId, 'ping');
      conflicted.clock.set(endsAt);
      const { notes } = await viewOk(await read(conflicted, galaxy.galaxyId));
      expect(notes).toEqual({ notes: ['timer: ping'], pendingTimers: [] });
      expect((await stored(conflicted, galaxy.galaxyId)).stateVersion).toBe(1);
      expect(conflicted.logger.entries.find((e) => e.msg === 'view')).toMatchObject({
        save: 'skipped',
        dueTimers: 1,
      });
    } finally {
      await conflicted.close();
    }
  });

  it('refuses Commanders outside the galaxy, unknown galaxies and bad IDs', async () => {
    const galaxy = await newGalaxy(api());
    expect((await failure(await read(api(), galaxy.galaxyId, 'stranger'), 403)).code).toBe(
      'NOT_ALLOWED',
    );
    const missing = `galaxy-${'0'.repeat(32)}`;
    expect((await failure(await read(api(), missing), 404)).code).toBe('NOT_FOUND');
    expect((await failure(await read(api(), 'not-a-galaxy'), 400)).code).toBe('VALIDATION');
  });

  it('needs the dev header in test, and checks its format', async () => {
    const galaxy = await newGalaxy(api());
    expect((await failure(await read(api(), galaxy.galaxyId, null), 401)).code).toBe(
      'UNAUTHENTICATED',
    );
    expect((await failure(await read(api(), galaxy.galaxyId, 'bad id!'), 400)).code).toBe(
      'VALIDATION',
    );
  });
});

describe('concurrency', () => {
  /**
   * Once armed, holds the next `count` loads until all of them have started, so they read the
   * same version. Loads before `arm()` (test setup) pass straight through.
   */
  function armableBarrier(count: number) {
    let armed = false;
    let waiting = 0;
    let release!: () => void;
    const allIn = new Promise<void>((resolve) => (release = resolve));
    const wrap = (store: GalaxyStore<GalaxyState>): GalaxyStore<GalaxyState> => ({
      ...store,
      async load(galaxyId) {
        const result = await store.load(galaxyId);
        if (armed && waiting < count) {
          waiting += 1;
          if (waiting === count) release();
          await allIn;
        }
        return result;
      },
    });
    return { wrap, arm: () => (armed = true) };
  }

  async function racedApi(count: number) {
    const barrier = armableBarrier(count);
    return { raced: await startTestApi({ wrapGalaxies: barrier.wrap }), arm: barrier.arm };
  }

  it('two simultaneous reads that resolve the same timer both succeed', async () => {
    const { raced, arm } = await racedApi(2);
    try {
      const galaxy = await newGalaxy(raced);
      const endsAt = await schedule(raced, galaxy.galaxyId, 'ping');
      raced.clock.set(endsAt);
      arm();
      const [one, two] = await Promise.all([
        read(raced, galaxy.galaxyId, A),
        read(raced, galaxy.galaxyId, B),
      ]);
      const a = await viewOk(one);
      await viewOk(two);
      expect(a.notes.notes).toEqual(['timer: ping']);

      const saves = raced.logger.entries.filter((e) => e.msg === 'view').map((e) => e.save);
      expect(saves.sort()).toEqual(['saved', 'skipped']);
      const saved = await stored(raced, galaxy.galaxyId);
      expect(saved.stateVersion).toBe(2);
      expect(saved.timers).toEqual([]);
    } finally {
      await raced.close();
    }
  });

  it('a read and a command at the same time both succeed', async () => {
    const { raced, arm } = await racedApi(2);
    try {
      const galaxy = await newGalaxy(raced);
      const endsAt = await schedule(raced, galaxy.galaxyId, 'ping');
      raced.clock.set(endsAt);
      arm();
      const [viewed, commanded] = await Promise.all([
        read(raced, galaxy.galaxyId),
        send(raced, galaxy.galaxyId, { type: 'dev-note', text: 'during' }),
      ]);
      expect((await viewOk(viewed)).notes.notes[0]).toBe('timer: ping');
      expect(commanded.status, await commanded.clone().text()).toBe(200);
      const command = CommandResponseSchema.parse(await commanded.json());
      expect(DevNotesPartSchema.parse(command.view.parts.devNotes).notes).toEqual([
        'timer: ping',
        'during',
      ]);

      // Whichever saved first, the timer resolved once and the note is kept.
      const saved = await stored(raced, galaxy.galaxyId);
      // The command started the Commander's neglect decay chain (AR-0097); nothing else is left.
      expect(saved.timers.map((timer) => timer.kind)).toEqual(['neglect-decay']);
      const final = await viewOk(await read(raced, galaxy.galaxyId));
      expect(final.notes.notes).toEqual(['timer: ping', 'during']);
    } finally {
      await raced.close();
    }
  });
});
