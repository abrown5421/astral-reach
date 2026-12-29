// The dev clock (AR-0040) against a real database: reading it, skipping by game or real time
// (the offset only grows), the galaxy's game date, timers resolving after a skip, and reset.

import {
  CURRENT_GENERATOR_VERSION,
  DEV_COMMANDER_HEADER,
  DevClockResponseSchema,
  ErrorResponseSchema,
  ViewResponseSchema,
  createGalaxyState,
  devClockSkipMs,
  gameDateAt,
  rootSeed,
  placedCommander,
} from '@astral-reach/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { useTestApi } from '../testing/harness.js';

const api = useTestApi();
const A = 'commander-a';
const caller = { [DEV_COMMANDER_HEADER]: A };

function call(path: string, body?: unknown) {
  return api().request(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...caller },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

async function clock(path = '/api/dev/clock', body?: unknown) {
  const response = await call(path, body);
  const text = await response.text();
  expect(response.status, text).toBe(200);
  return DevClockResponseSchema.parse(JSON.parse(text));
}

let counter = 0;
async function newGalaxy() {
  counter += 1;
  const now = api().clock.now();
  const state = {
    ...createGalaxyState(rootSeed(`dev-clock-${counter}`), CURRENT_GENERATOR_VERSION, now),
    commanders: { [A]: placedCommander(A, now) },
  };
  const created = await api().galaxies.create(state);
  if (!created.ok) throw new Error(created.error.code);
  return created.state;
}

beforeEach(async () => {
  await clock('/api/dev/clock/reset', {});
});

describe('the dev clock', () => {
  it('starts at zero: server time is real time', async () => {
    const now = api().clock.now();
    expect(await clock()).toEqual({ realTime: now, offset: 0, serverTime: now, galaxy: null });
  });

  it('skips by game time through the game speed constant, then by real time, only growing', async () => {
    const now = api().clock.now();
    const months = devClockSkipMs({ game: { months: 3 } });
    const first = await clock('/api/dev/clock/skip', { game: { months: 3 } });
    expect(first).toEqual({
      realTime: now,
      offset: months,
      serverTime: now + months,
      galaxy: null,
    });

    const hours = 6 * 60 * 60 * 1000;
    const second = await clock('/api/dev/clock/skip', { real: { hours: 6 } });
    expect(second.offset).toBe(months + hours);
    expect((await clock()).serverTime).toBe(now + months + hours);
  });

  it("shows a galaxy's game date at server time", async () => {
    const galaxy = await newGalaxy();
    await clock('/api/dev/clock/skip', { game: { years: 2 } });
    const read = await clock(`/api/dev/clock?galaxyId=${galaxy.galaxyId}`);
    expect(read.galaxy).toEqual({
      galaxyId: galaxy.galaxyId,
      gameDate: gameDateAt(galaxy.createdAt, read.serverTime),
    });
    expect(read.galaxy?.gameDate.year).toBe(3);
  });

  it('refuses backward, empty, mixed and oversized skips, and leaves the offset alone', async () => {
    for (const body of [
      { game: { hours: -1 } },
      {},
      { real: {} },
      { game: { hours: 1 }, real: { hours: 1 } },
      { real: { days: 3651 } },
    ]) {
      const response = await call('/api/dev/clock/skip', body);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe('VALIDATION');
    }
    expect((await clock()).offset).toBe(0);
  });

  it('makes timers due: the next read resolves them', async () => {
    const galaxy = await newGalaxy();
    const scheduled = await call(`/api/galaxies/${galaxy.galaxyId}/commands`, {
      type: 'dev-schedule',
      label: 'ping',
      afterGameHours: 6,
    });
    expect(scheduled.status).toBe(200);

    const view = async () =>
      ViewResponseSchema.parse(await (await call(`/api/galaxies/${galaxy.galaxyId}/view`)).json())
        .view.parts.devNotes;
    expect(await view()).toMatchObject({ notes: [] });

    await clock('/api/dev/clock/skip', { game: { hours: 7 } });
    expect(await view()).toEqual({ notes: ['timer: ping'], pendingTimers: [] });
  });

  it('resets to zero', async () => {
    await clock('/api/dev/clock/skip', { real: { minutes: 5 } });
    const reset = await clock('/api/dev/clock/reset', {});
    expect(reset.offset).toBe(0);
    expect(reset.serverTime).toBe(reset.realTime);
  });

  it('needs a caller', async () => {
    expect((await api().request('/api/dev/clock')).status).toBe(401);
  });
});
