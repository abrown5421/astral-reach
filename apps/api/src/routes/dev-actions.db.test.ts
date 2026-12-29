// Dev actions (AR-0041) against a real database: a dev action changes state through its own
// endpoint and reports a `dev` event; the command path refuses it; with dev tools off it's 404.

import {
  CURRENT_GENERATOR_VERSION,
  CommandResponseSchema,
  DEV_COMMANDER_HEADER,
  DevNotesPartSchema,
  ErrorResponseSchema,
  createGalaxyState,
  devNotesOf,
  rootSeed,
  placedCommander,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { useTestApi, type TestApi } from '../testing/harness.js';

const on = useTestApi();
const off = useTestApi({ settings: { devTools: false } });
const A = 'commander-a';
const B = 'commander-b';

let counter = 0;
async function newGalaxy(api: TestApi) {
  counter += 1;
  const now = api.clock.now();
  const state = {
    ...createGalaxyState(rootSeed(`dev-actions-${counter}`), CURRENT_GENERATOR_VERSION, now),
    commanders: { [A]: placedCommander(A, now), [B]: placedCommander(B, now) },
  };
  const created = await api.galaxies.create(state);
  if (!created.ok) throw new Error(created.error.code);
  return created.state;
}

function post(api: TestApi, path: string, body: unknown, headers: Record<string, string> = {}) {
  return api.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', [DEV_COMMANDER_HEADER]: A, ...headers },
    body: JSON.stringify(body),
  });
}

const action = { type: 'add-dev-note', commanderId: B, text: 'granted by a dev' };

describe('POST /api/dev/galaxies/:galaxyId/actions', () => {
  it('applies a dev action, saves it, and answers with the view and a dev event', async () => {
    const galaxy = await newGalaxy(on());
    const response = await post(on(), `/api/dev/galaxies/${galaxy.galaxyId}/actions`, action, {
      [DEV_COMMANDER_HEADER]: B,
    });
    const text = await response.text();
    expect(response.status, text).toBe(200);
    const { view, events } = CommandResponseSchema.parse(JSON.parse(text));
    expect(DevNotesPartSchema.parse(view.parts.devNotes).notes).toEqual(['granted by a dev']);
    expect(events.map((e) => e.kind)).toContain('dev');
    expect(events.find((e) => e.kind === 'dev')?.data).toEqual({
      action: 'add-dev-note',
      payload: { commanderId: B, text: 'granted by a dev' },
    });

    const loaded = await on().galaxies.load(galaxy.galaxyId);
    if (!loaded.ok) throw new Error(loaded.error.code);
    expect(devNotesOf(loaded.state, B)).toEqual(['granted by a dev']);
    expect(loaded.state.stateVersion).toBe(galaxy.stateVersion + 1);
  });

  it('refuses unknown actions, bad payloads and rule rejections', async () => {
    const galaxy = await newGalaxy(on());
    const path = `/api/dev/galaxies/${galaxy.galaxyId}/actions`;
    const codes = [];
    for (const body of [
      { type: 'nope' },
      { type: 'add-dev-note', commanderId: B },
      { type: 'add-dev-note', commanderId: 'commander-z', text: 'x' },
    ]) {
      const response = await post(on(), path, body);
      codes.push([response.status, ErrorResponseSchema.parse(await response.json()).error.code]);
    }
    expect(codes).toEqual([
      [400, 'UNKNOWN_COMMAND'],
      [400, 'VALIDATION'],
      [404, 'NOT_FOUND'],
    ]);
  });

  it('is refused on the command path', async () => {
    const galaxy = await newGalaxy(on());
    const response = await post(on(), `/api/galaxies/${galaxy.galaxyId}/commands`, action);
    expect(response.status).toBe(400);
    expect(ErrorResponseSchema.parse(await response.json()).error.code).toBe('UNKNOWN_COMMAND');
  });

  it('needs a caller', async () => {
    const galaxy = await newGalaxy(on());
    const response = await on().request(`/api/dev/galaxies/${galaxy.galaxyId}/actions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(action),
    });
    expect(response.status).toBe(401);
  });

  it('is 404 with dev tools off', async () => {
    const galaxy = await newGalaxy(off());
    const response = await off().request(`/api/dev/galaxies/${galaxy.galaxyId}/actions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(action),
    });
    expect(response.status).toBe(404);
  });
});
