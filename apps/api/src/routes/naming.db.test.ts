// Naming bodies through the command path (AR-0141; 0054 8f): the first surveyor names a body, the
// name is saved as a public change everyone sees beside the designation, names that fail the
// filter are refused, and no one else may name it.

import {
  arrivalSystemOf,
  CommandResponseSchema,
  createGalaxyState,
  CURRENT_GENERATOR_VERSION,
  DEV_COMMANDER_HEADER,
  ErrorResponseSchema,
  galaxyOf,
  grantNamingRight,
  KnowledgePartSchema,
  placeCommanders,
  rootSeed,
  surveyedSystem,
  type GalaxyState,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { useTestApi, type TestApi } from '../testing/harness.js';

const A = 'commander-a';
const B = 'commander-b';

let counter = 0;
/** A galaxy with A and B placed, and A holding the naming right of a planet in A's arrival. */
async function newGalaxy(api: TestApi) {
  counter += 1;
  const now = api.clock.now();
  let state: GalaxyState = placeCommanders(
    createGalaxyState(rootSeed(`naming-${counter}`), CURRENT_GENERATOR_VERSION, now),
    [A, B],
    now,
  );
  const system = surveyedSystem(galaxyOf(state), arrivalSystemOf(state, A));
  const body = system?.bodies.find((b) => b.knownOnArrival && b.parentId === null);
  if (system === undefined || body === undefined) throw new Error('no planet on arrival');
  const place = { systemId: system.system.id, bodyId: body.id };
  const designation = system.designations.bodies.get(body.id) ?? body.id;
  state = grantNamingRight(state, A, { ...place, designation }, now).state;
  const created = await api.galaxies.create(state);
  if (!created.ok) throw new Error(created.error.code);
  return { galaxyId: created.state.galaxyId, place, designation };
}

function send(api: TestApi, galaxyId: string, command: unknown, commanderId = A) {
  return api.request(`/api/galaxies/${galaxyId}/commands`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', [DEV_COMMANDER_HEADER]: commanderId },
    body: JSON.stringify(command),
  });
}

async function failure(response: Response, status: number) {
  const text = await response.text();
  expect(response.status, text).toBe(status);
  return ErrorResponseSchema.parse(JSON.parse(text)).error;
}

const api = useTestApi();

describe('name-body through the API', () => {
  it('saves the first surveyor’s name and shows it beside the designation', async () => {
    const { galaxyId, place, designation } = await newGalaxy(api());
    const response = await send(api(), galaxyId, { type: 'name-body', ...place, name: 'Halcyon' });
    const text = await response.text();
    expect(response.status, text).toBe(200);
    const body = CommandResponseSchema.parse(JSON.parse(text));
    expect(body.events.map((e) => e.kind)).toContain('body-named');
    const knowledge = KnowledgePartSchema.parse(body.view.parts['knowledge']);
    const seen = knowledge.systems.flatMap((s) => s.bodies).find((b) => b.id === place.bodyId);
    expect(seen).toMatchObject({ designation, name: 'Halcyon', canName: false });

    const loaded = await api().galaxies.load(galaxyId);
    if (!loaded.ok) throw new Error(loaded.error.code);
    const changes = Object.values(loaded.state.changes).flat();
    expect(changes.map((c) => [c.kind, c.data])).toContainEqual([
      'body-name',
      { commanderId: A, name: 'Halcyon' },
    ]);
  });

  it('refuses another Commander (403) and an empty name (400)', async () => {
    const { galaxyId, place } = await newGalaxy(api());
    const other = await failure(
      await send(api(), galaxyId, { type: 'name-body', ...place, name: 'Mine' }, B),
      403,
    );
    expect(other.message).toMatch(/only they may name it/);
    const empty = await failure(
      await send(api(), galaxyId, { type: 'name-body', ...place, name: '<i></i>' }),
      400,
    );
    expect(empty.message).toMatch(/Write something first/);
  });
});
