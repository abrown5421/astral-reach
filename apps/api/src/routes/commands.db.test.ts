// The command path against a real database (AR-0020): success, validation, rejection, timers
// before commands, retries under a real concurrent race, and giving up with 409.

import {
  CommandResponseSchema,
  createGalaxyState,
  CURRENT_GENERATOR_VERSION,
  DEV_COMMANDER_HEADER,
  DevNotesPartSchema,
  ErrorResponseSchema,
  gameHours,
  rootSeed,
  toRealMs,
  type GalaxyState,
  placedCommander,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { startTestApi, useTestApi, type TestApi } from '../testing/harness.js';
import type { GalaxyStore } from '../stores/galaxies.js';

const A = 'commander-a';
const B = 'commander-b';

let counter = 0;
/** Creates a galaxy with Commanders A and B at the test clock's time. */
async function newGalaxy(api: TestApi): Promise<GalaxyState> {
  counter += 1;
  const now = api.clock.now();
  const state = {
    ...createGalaxyState(rootSeed(`commands-${counter}`), CURRENT_GENERATOR_VERSION, now),
    commanders: { [A]: placedCommander(A, now), [B]: placedCommander(B, now) },
  };
  const created = await api.galaxies.create(state);
  if (!created.ok) throw new Error(created.error.code);
  return created.state;
}

function send(api: TestApi, galaxyId: string, command: unknown, commanderId: string | null = A) {
  return api.request(`/api/galaxies/${galaxyId}/commands`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(commanderId === null ? {} : { [DEV_COMMANDER_HEADER]: commanderId }),
    },
    body: JSON.stringify(command),
  });
}

async function ok(response: Response) {
  const text = await response.text();
  expect(response.status, text).toBe(200);
  const body = CommandResponseSchema.parse(JSON.parse(text));
  return { ...body, notes: DevNotesPartSchema.parse(body.view.parts.devNotes) };
}

async function failure(response: Response, status: number) {
  const text = await response.text();
  expect(response.status, text).toBe(status);
  return ErrorResponseSchema.parse(JSON.parse(text)).error;
}

async function storedVersion(api: TestApi, galaxyId: string): Promise<number> {
  const loaded = await api.galaxies.load(galaxyId);
  if (!loaded.ok) throw new Error(loaded.error.code);
  return loaded.state.stateVersion;
}

const api = useTestApi();

describe('POST /api/galaxies/:galaxyId/commands', () => {
  it('applies a valid command, saves it, and returns the view and events', async () => {
    const galaxy = await newGalaxy(api());
    const result = await ok(
      await send(api(), galaxy.galaxyId, { type: 'dev-note', text: 'hello' }),
    );
    expect(result.notes).toEqual({ notes: ['hello'], pendingTimers: [] });
    expect(result.view.commanderId).toBe(A);
    expect(result.view.computedAt).toBe(api().clock.now());
    // The fixture's Commander was placed directly, so its first command also awards Expedition
    // (AR-0112).
    expect(result.events.map((e) => [e.kind, e.commanderId, e.data])).toEqual([
      ['dev-note-added', A, { text: 'hello' }],
      [
        'milestone-awarded',
        A,
        { number: 1, id: 'expedition', name: 'Expedition', stage: 'vessel' },
      ],
    ]);
    expect(await storedVersion(api(), galaxy.galaxyId)).toBe(1);

    const logged = api().logger.entries.find(
      (e) => e.msg === 'command' && e.galaxyId === galaxy.galaxyId,
    );
    expect(logged).toMatchObject({
      type: 'dev-note',
      commanderId: A,
      outcome: 'applied',
      attempts: 1,
    });
    expect(typeof logged?.durationMs).toBe('number');
    expect(JSON.stringify(logged)).not.toContain('timers');
  });

  it('keeps each Commander to their own view', async () => {
    const galaxy = await newGalaxy(api());
    await ok(await send(api(), galaxy.galaxyId, { type: 'dev-note', text: 'secret plan' }, A));
    const asB = await ok(await send(api(), galaxy.galaxyId, { type: 'dev-note', text: 'mine' }, B));
    expect(asB.notes.notes).toEqual(['mine']);
    expect(JSON.stringify(asB)).not.toContain('secret plan');
  });

  it('answers invalid input with 400 and saves nothing', async () => {
    const galaxy = await newGalaxy(api());
    const invalid = await failure(await send(api(), galaxy.galaxyId, { type: 'dev-note' }), 400);
    expect(invalid.code).toBe('VALIDATION');
    expect(invalid.details?.issues?.map((i) => i.path)).toEqual(['text']);

    for (const body of [{ type: 'launch-everything' }, {}, [1, 2]]) {
      const unknown = await failure(await send(api(), galaxy.galaxyId, body), 400);
      expect(unknown.code).toBe('UNKNOWN_COMMAND');
    }
    // A bare JSON string isn't an object at all: the body parser refuses it first.
    expect((await failure(await send(api(), galaxy.galaxyId, 'just text'), 400)).code).toBe(
      'INVALID_JSON',
    );
    expect(await storedVersion(api(), galaxy.galaxyId)).toBe(0);
  });

  it('answers a rule rejection with 422 and saves nothing', async () => {
    const galaxy = await newGalaxy(api());
    await ok(await send(api(), galaxy.galaxyId, { type: 'dev-note', text: 'twice' }));
    const rejected = await failure(
      await send(api(), galaxy.galaxyId, { type: 'dev-note', text: 'twice' }),
      422,
    );
    expect(rejected).toMatchObject({
      code: 'RULE_REJECTED',
      message: 'You already have that note.',
      details: { rejection: 'CONFLICT' },
    });
    expect(await storedVersion(api(), galaxy.galaxyId)).toBe(1);
  });

  it('resolves timers that are due before the command applies', async () => {
    const galaxy = await newGalaxy(api());
    const scheduled = await ok(
      await send(api(), galaxy.galaxyId, {
        type: 'dev-schedule',
        label: 'ping',
        afterGameHours: 6,
      }),
    );
    const endsAt = api().clock.now() + toRealMs(gameHours(6));
    expect(scheduled.notes.pendingTimers).toEqual([{ label: 'ping', endsAt }]);

    api().clock.set(endsAt + 1000);
    const after = await ok(await send(api(), galaxy.galaxyId, { type: 'dev-note', text: 'after' }));
    expect(after.notes).toEqual({ notes: ['timer: ping', 'after'], pendingTimers: [] });
    expect(after.events.map((e) => e.kind)).toEqual(['dev-timer-fired', 'dev-note-added']);
    expect(after.events[0]?.at).toBe(endsAt);
  });

  it('refuses Commanders outside the galaxy, unknown galaxies and bad IDs', async () => {
    const galaxy = await newGalaxy(api());
    const note = { type: 'dev-note', text: 'x' };
    expect((await failure(await send(api(), galaxy.galaxyId, note, 'stranger'), 403)).code).toBe(
      'NOT_ALLOWED',
    );
    const missing = `galaxy-${'0'.repeat(32)}`;
    expect((await failure(await send(api(), missing, note), 404)).code).toBe('NOT_FOUND');
    expect((await failure(await send(api(), 'not-a-galaxy', note), 400)).code).toBe('VALIDATION');
  });

  it('needs the dev header in test, and checks its format', async () => {
    const galaxy = await newGalaxy(api());
    const note = { type: 'dev-note', text: 'x' };
    expect((await failure(await send(api(), galaxy.galaxyId, note, null), 401)).code).toBe(
      'UNAUTHENTICATED',
    );
    expect((await failure(await send(api(), galaxy.galaxyId, note, 'bad id!'), 400)).code).toBe(
      'VALIDATION',
    );
  });
});

describe('concurrency', () => {
  /** Holds the first `count` loads until all of them have started, so they read the same version. */
  function barrierOnLoad(count: number) {
    let waiting = 0;
    let release!: () => void;
    const allIn = new Promise<void>((resolve) => (release = resolve));
    return (store: GalaxyStore<GalaxyState>): GalaxyStore<GalaxyState> => ({
      ...store,
      async load(galaxyId) {
        const result = await store.load(galaxyId);
        if (waiting < count) {
          waiting += 1;
          if (waiting === count) release();
          await allIn;
        }
        return result;
      },
    });
  }

  it('retries through a real race: both commands succeed, in order', async () => {
    const raced = await startTestApi({ wrapGalaxies: barrierOnLoad(2) });
    try {
      const galaxy = await newGalaxy(raced);
      const [one, two] = await Promise.all([
        send(raced, galaxy.galaxyId, { type: 'dev-note', text: 'one' }),
        send(raced, galaxy.galaxyId, { type: 'dev-note', text: 'two' }),
      ]);
      const results = [await ok(one), await ok(two)];

      // One saved on its first attempt; the other conflicted, reloaded and applied on top.
      const logs = raced.logger.entries.filter((e) => e.msg === 'command');
      expect(logs.map((e) => e.attempts).sort()).toEqual([1, 2]);
      const notes = results.map((r) => r.notes.notes).sort((a, b) => a.length - b.length);
      const [winner, retried] = notes as [string[], string[]];
      expect(winner).toHaveLength(1);
      expect(retried).toEqual([winner[0], winner[0] === 'one' ? 'two' : 'one']);

      const loaded = await raced.galaxies.load(galaxy.galaxyId);
      expect(loaded.ok && loaded.state.stateVersion).toBe(2);
    } finally {
      await raced.close();
    }
  });

  it('gives up with 409 when every save conflicts', async () => {
    const stuck = await startTestApi({
      wrapGalaxies: (store) => ({
        ...store,
        save: async (state, expectedVersion) => ({
          ok: false,
          error: {
            code: 'CONFLICT',
            galaxyId: state.galaxyId,
            expectedVersion,
            storedVersion: expectedVersion + 1,
          },
        }),
      }),
    });
    try {
      const galaxy = await newGalaxy(stuck);
      const error = await failure(
        await send(stuck, galaxy.galaxyId, { type: 'dev-note', text: 'never' }),
        409,
      );
      expect(error.code).toBe('CONFLICT');
      expect(stuck.logger.entries.find((e) => e.msg === 'command')).toMatchObject({
        outcome: 'conflict',
        attempts: 5,
      });
      expect(await storedVersion(stuck, galaxy.galaxyId)).toBe(0);
    } finally {
      await stuck.close();
    }
  });
});
