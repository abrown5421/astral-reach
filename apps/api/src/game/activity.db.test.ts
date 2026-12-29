// Activity tracking against a real database (AR-0096): applied commands set the acting Commander's
// last activity (and last visit); rejections, reads, dev actions and ownerless Commanders don't
// touch last activity; reads store last visit once the stored one is stale.

import {
  createGalaxyState,
  CURRENT_GENERATOR_VERSION,
  DEV_COMMANDER_HEADER,
  placedCommander,
  rootSeed,
  tuning,
  type CommanderState,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { useTestApi } from '../testing/harness.js';

const api = useTestApi();
const A = 'commander-a';
const B = 'commander-b';
const C = 'commander-c';
const MINUTE = 60_000;
const VISIT_INTERVAL = tuning.engine.visitSaveInterval.value;

let counter = 0;
/** A galaxy with active Commanders A and B and ownerless C, all placed at the test clock's time. */
async function newGalaxy(): Promise<{ galaxyId: string; t0: number }> {
  counter += 1;
  const t0 = api().clock.now();
  const ownerless: CommanderState = {
    ...placedCommander(C, t0),
    status: 'ownerless',
    ownerlessSince: t0,
  };
  const state = {
    ...createGalaxyState(rootSeed(`activity-${counter}`), CURRENT_GENERATOR_VERSION, t0),
    commanders: { [A]: placedCommander(A, t0), [B]: placedCommander(B, t0), [C]: ownerless },
  };
  const created = await api().galaxies.create(state);
  if (!created.ok) throw new Error(created.error.code);
  return { galaxyId: created.state.galaxyId, t0 };
}

async function commanders(galaxyId: string) {
  const loaded = await api().galaxies.load(galaxyId);
  if (!loaded.ok) throw new Error(loaded.error.code);
  const times = (id: string) => {
    const commander = loaded.state.commanders[id];
    return { activity: commander?.lastActivityAt, visit: commander?.lastVisitAt };
  };
  return { version: loaded.state.stateVersion, a: times(A), b: times(B), c: times(C) };
}

async function send(galaxyId: string, command: unknown, commanderId = A): Promise<number> {
  const response = await api().request(`/api/galaxies/${galaxyId}/commands`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', [DEV_COMMANDER_HEADER]: commanderId },
    body: JSON.stringify(command),
  });
  await response.body?.cancel();
  return response.status;
}

async function read(galaxyId: string, commanderId = A): Promise<number> {
  const response = await api().request(`/api/galaxies/${galaxyId}/view`, {
    headers: { [DEV_COMMANDER_HEADER]: commanderId },
  });
  await response.body?.cancel();
  return response.status;
}

describe('activity tracking (AR-0096)', () => {
  it("an applied command sets the acting Commander's last activity and visit", async () => {
    const { galaxyId, t0 } = await newGalaxy();
    api().clock.advance(3 * MINUTE);
    expect(await send(galaxyId, { type: 'dev-note', text: 'here' })).toBe(200);
    const after = await commanders(galaxyId);
    expect(after.a).toEqual({ activity: t0 + 3 * MINUTE, visit: t0 + 3 * MINUTE });
    expect(after.b).toEqual({ activity: t0, visit: t0 });
  });

  it('a rejected or invalid command records nothing', async () => {
    const { galaxyId, t0 } = await newGalaxy();
    expect(await send(galaxyId, { type: 'dev-note', text: 'twice' })).toBe(200);
    api().clock.advance(10 * MINUTE);
    expect(await send(galaxyId, { type: 'dev-note', text: 'twice' })).toBe(422);
    expect(await send(galaxyId, { type: 'dev-note' })).toBe(400);
    expect((await commanders(galaxyId)).a.activity).toBe(t0);
  });

  it('reads never change last activity, and store last visit only once it is stale', async () => {
    const { galaxyId, t0 } = await newGalaxy();

    // Within the interval: nothing is written.
    api().clock.advance(VISIT_INTERVAL - MINUTE);
    expect(await read(galaxyId)).toBe(200);
    expect(await commanders(galaxyId)).toMatchObject({ version: 0, a: { visit: t0 } });

    // Stale: the read saves the visit, and only the visit.
    api().clock.advance(2 * MINUTE);
    const visitedAt = api().clock.now();
    expect(await read(galaxyId)).toBe(200);
    const after = await commanders(galaxyId);
    expect(after).toMatchObject({ version: 1, a: { activity: t0, visit: visitedAt } });
    expect(after.b).toEqual({ activity: t0, visit: t0 });
    expect(
      api().logger.entries.some((entry) => entry.msg === 'view' && entry['visitSaved'] === true),
    ).toBe(true);

    // A day later, still no activity from reading.
    api().clock.advance(24 * 60 * MINUTE);
    expect(await read(galaxyId)).toBe(200);
    expect((await commanders(galaxyId)).a.activity).toBe(t0);
  });

  it('ownerless Commanders never get new activity or visits', async () => {
    const { galaxyId, t0 } = await newGalaxy();
    api().clock.advance(VISIT_INTERVAL + MINUTE);
    expect(await send(galaxyId, { type: 'dev-note', text: 'ghost' }, C)).toBe(200);
    expect(await read(galaxyId, C)).toBe(200);
    expect((await commanders(galaxyId)).c).toEqual({ activity: t0, visit: t0 });
  });

  it('dev actions are not activity', async () => {
    const { galaxyId, t0 } = await newGalaxy();
    api().clock.advance(10 * MINUTE);
    const response = await api().request(`/api/dev/galaxies/${galaxyId}/actions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', [DEV_COMMANDER_HEADER]: A },
      body: JSON.stringify({ type: 'add-dev-note', commanderId: A, text: 'granted' }),
    });
    expect(response.status, await response.text()).toBe(200);
    const after = await commanders(galaxyId);
    expect(after.version).toBe(1);
    expect(after.a).toEqual({ activity: t0, visit: t0 });
  });

  it('keeps last activity through a week-long gap and catches up on the next command', async () => {
    const { galaxyId, t0 } = await newGalaxy();
    api().clock.advance(7 * 24 * 60 * MINUTE);
    expect(await read(galaxyId)).toBe(200);
    expect((await commanders(galaxyId)).a.activity).toBe(t0);
    expect(await send(galaxyId, { type: 'dev-note', text: 'back' })).toBe(200);
    expect((await commanders(galaxyId)).a.activity).toBe(api().clock.now());
  });
});
