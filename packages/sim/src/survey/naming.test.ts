// Naming bodies (AR-0141; 0054 8f, 0100 S7): the first surveyor alone may name a body, names pass
// the name filter and are public, and bodies with native names can't be renamed.
import { describe, expect, it } from 'vitest';
import { applyCommand, defineCommandRegistry } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { BLOCKLIST_DATA } from '../moderation/blocklist.data.js';
import { advance, departmentsGalaxy, must, standInWorld, T0 } from '../testing/departments-kit.js';
import { MS_PER_HOUR } from '../time/index.js';
import { galaxyOf, lifeOf, surveyedSystem, type SurveyedSystem } from './generation.js';
import { surveyLevelKinds } from './levels.js';
import { arrivalSystemOf, STAND_IN_LOCATION } from './location.js';
import {
  BODY_NAME_MAX_LENGTH,
  bodyNaming,
  grantNamingRight,
  hasNativeName,
  nameBody,
} from './naming.js';
import { knowledgePart } from './view.js';

const NAMING = defineCommandRegistry([nameBody]);
/** When the orbital scan in `surveyed` has finished. */
const DONE = T0 + 6 * MS_PER_HOUR;
const world = standInWorld(surveyLevelKinds(STAND_IN_LOCATION));

const galaxy = () => departmentsGalaxy('naming', ['a', 'b']);

function arrival(state: GalaxyState, commanderId = 'a'): SurveyedSystem {
  return surveyedSystem(galaxyOf(state), arrivalSystemOf(state, commanderId)) as SurveyedSystem;
}

/** The first planet known on arrival. */
function planet(system: SurveyedSystem) {
  const body = system.bodies.find((b) => b.knownOnArrival && b.parentId === null);
  if (body === undefined) throw new Error('no planet known on arrival');
  return body;
}

function name(state: GalaxyState, place: object, text: string, commanderId = 'a', now = DONE) {
  return applyCommand(
    NAMING,
    state,
    { type: 'name-body', ...place, name: text },
    {
      now,
      commanderId,
    },
  );
}

/** The state after Commander `a` completes an orbital scan of the planet. */
function surveyed() {
  const state = galaxy();
  const system = arrival(state);
  const body = planet(system);
  const started = must(
    world,
    state,
    { type: 'start-task', kind: 'orbital-scan', params: { bodyId: body.id } },
    T0,
  );
  const done = advance(world, started.state, DONE);
  return { done, system, body, place: { systemId: system.system.id, bodyId: body.id } };
}

/** A term the name filter blocks (the list is ROT13-encoded). */
const blocked = (BLOCKLIST_DATA[6]?.[0] ?? '').replace(/[a-z]/g, (c) =>
  String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97),
);

describe('the naming right (0054 8f)', () => {
  it('goes to the first Commander to complete a survey, with the time', { timeout: 30_000 }, () => {
    const { done, place } = surveyed();
    const naming = bodyNaming(done.state, place.systemId, place.bodyId);
    expect(naming).toMatchObject({ rightHolder: 'a', name: null, namedBy: null });
    expect(naming.rightEarnedAt).toBeGreaterThan(T0);
    expect(done.events.some((e) => e.kind === 'naming-right-earned')).toBe(true);
  });

  it('never passes to a later surveyor', () => {
    const state = galaxy();
    const system = arrival(state);
    const place = { systemId: system.system.id, bodyId: planet(system).id, designation: 'x' };
    const first = grantNamingRight(state, 'a', place, T0);
    const second = grantNamingRight(first.state, 'b', place, T0 + 1);
    expect(second.state).toBe(first.state);
    expect(second.events).toEqual([]);
    expect(bodyNaming(second.state, place.systemId, place.bodyId)).toMatchObject({
      rightHolder: 'a',
      rightEarnedAt: T0,
    });
  });

  it('is nothing before anyone surveys', () => {
    const state = galaxy();
    const system = arrival(state);
    expect(bodyNaming(state, system.system.id, planet(system).id)).toEqual({
      rightHolder: null,
      rightEarnedAt: null,
      name: null,
      namedBy: null,
    });
  });
});

describe('the name-body command', () => {
  it('names the body for everyone, beside its designation', { timeout: 30_000 }, () => {
    const { done, system, body, place } = surveyed();
    const named = name(done.state, place, '  New   Haven ');
    if (!named.ok) throw new Error(named.rejection.message);
    expect(bodyNaming(named.state, place.systemId, place.bodyId)).toMatchObject({
      name: 'New Haven',
      namedBy: 'a',
    });
    const designation = system.designations.bodies.get(body.id);
    expect(named.events.map((e) => e.data)).toContainEqual({
      ...place,
      designation,
      name: 'New Haven',
    });
    const seen = knowledgePart(named.state, 'a', STAND_IN_LOCATION).systems[0]?.bodies.find(
      (b) => b.id === body.id,
    );
    expect(seen).toMatchObject({ designation, name: 'New Haven', canName: false });
  });

  it('lets the holder name it any time later, once', { timeout: 30_000 }, () => {
    const { done, body, place } = surveyed();
    const before = knowledgePart(done.state, 'a', STAND_IN_LOCATION).systems[0]?.bodies.find(
      (b) => b.id === body.id,
    );
    expect(before).toMatchObject({ name: null, canName: true });
    const later = T0 + 30 * 24 * MS_PER_HOUR;
    const named = name(done.state, place, 'Tessaly', 'a', later);
    if (!named.ok) throw new Error(named.rejection.message);
    const again = name(named.state, place, 'Other', 'a', later);
    expect(again).toMatchObject({ ok: false, rejection: { code: 'CONFLICT' } });
  });

  it('refuses anyone but the first surveyor', { timeout: 30_000 }, () => {
    const { done, place } = surveyed();
    expect(name(done.state, place, 'Mine Now', 'b')).toMatchObject({
      ok: false,
      rejection: { code: 'NOT_ALLOWED', message: expect.stringMatching(/surveyed .* first/) },
    });
    const state = galaxy();
    expect(name(state, place, 'Too Soon')).toMatchObject({
      ok: false,
      rejection: { code: 'NOT_ALLOWED', message: expect.stringMatching(/No one has surveyed/) },
    });
  });

  it('refuses filtered, empty, too short and too long names', { timeout: 30_000 }, () => {
    const { done, place } = surveyed();
    expect(blocked.length).toBeGreaterThan(0);
    for (const text of [
      `${blocked} Prime`,
      ' <b></b> ',
      'X',
      'N'.repeat(BODY_NAME_MAX_LENGTH + 1),
    ]) {
      expect(name(done.state, place, text), text).toMatchObject({
        ok: false,
        rejection: { code: 'VALIDATION' },
      });
    }
    expect(name(done.state, place, 'N'.repeat(BODY_NAME_MAX_LENGTH)).ok).toBe(true);
  });

  it('refuses an unknown body', () => {
    const state = galaxy();
    const system = arrival(state);
    expect(name(state, { systemId: system.system.id, bodyId: 'nope' }, 'Nowhere')).toMatchObject({
      ok: false,
      rejection: { code: 'NOT_FOUND' },
    });
  });
});

describe('native names (0054)', () => {
  it('refuse to rename a body an Enclave holds or inhabits', { timeout: 30_000 }, () => {
    const state = galaxy();
    const placement = lifeOf(state).placements()[0];
    if (placement === undefined) throw new Error('no Enclaves');
    const place = { systemId: placement.homeSystemId, bodyId: placement.homeBodyId };
    expect(hasNativeName(state, placement.homeSystemId)).toBe(true);
    const granted = grantNamingRight(state, 'a', { ...place, designation: 'x' }, T0);
    expect(name(granted.state, place, 'Ours Now')).toMatchObject({
      ok: false,
      rejection: { code: 'NOT_ALLOWED', message: expect.stringMatching(/native name/) },
    });
  });

  it('leave bodies in unheld systems free to name', { timeout: 30_000 }, () => {
    const state = galaxy();
    expect(hasNativeName(state, arrival(state).system.id)).toBe(false);
  });
});
