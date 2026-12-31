// The three survey levels (AR-0134; 0054 8b–8d): each reveals exactly its facts, location and
// landing rules are enforced, and bigger bodies take longer.
import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  standInWorld,
  T0,
} from '../testing/departments-kit.js';
import { MS_PER_HOUR, toGameDuration } from '../time/index.js';
import { galaxyOf, surveyedSystem, type SurveyedSystem } from './generation.js';
import { knowledgeOf, recordFound, recordSurvey } from './knowledge.js';
import { surveyLevelKinds, surveyTime, NO_SURVEY_HOOKS, type SurveyHooks } from './levels.js';
import { arrivalSystemOf, STAND_IN_LOCATION, type LocationProvider } from './location.js';
import { landingSites } from './reveal.js';
import { knowledgePart, type KnownBody } from './view.js';

const galaxy = () => departmentsGalaxy('levels', ['a']);

function arrival(state: GalaxyState): SurveyedSystem {
  return surveyedSystem(galaxyOf(state), arrivalSystemOf(state, 'a')) as SurveyedSystem;
}

/** A large planet with a surface (known on arrival) and a giant, if the system has one. */
function targets(system: SurveyedSystem) {
  const surface = system.bodies.find(
    (b) => b.knownOnArrival && system.detail.physics.get(b.id)?.surface === true,
  );
  const giant = system.bodies.find(
    (b) => b.knownOnArrival && system.detail.physics.get(b.id)?.surface === false,
  );
  if (surface === undefined) throw new Error('no large planet with a surface');
  return { surface, giant };
}

const bodyIn = (state: GalaxyState, id: string): KnownBody => {
  const body = knowledgePart(state, 'a', STAND_IN_LOCATION).systems[0]?.bodies.find(
    (b) => b.id === id,
  );
  if (body === undefined) throw new Error(`${id} not in view`);
  return body;
};

describe('what each level reveals (0054 8b–8d)', () => {
  it('reveals exactly its facts, each level including those below', () => {
    const state = galaxy();
    const system = arrival(state);
    const { surface } = targets(system);
    const id = system.system.id;
    const physics = system.detail.physics.get(surface.id);
    const detail = system.bodyDetail(surface.id);

    expect(bodyIn(state, surface.id)).toMatchObject({
      orbital: null,
      detailed: null,
      ground: null,
    });

    const one = bodyIn(recordSurvey(state, 'a', id, surface.id, 1, 1), surface.id);
    expect(one.orbital).toEqual({
      type: surface.type,
      gravity: Math.round((physics?.gravity ?? 0) * 100) / 100,
      temperature: Math.round(physics?.temperature ?? 0),
      atmosphere: expect.objectContaining({ kind: physics?.atmosphere.kind }),
    });
    expect(one.detailed).toBeNull();
    expect(one.ground).toBeNull();

    const two = bodyIn(recordSurvey(state, 'a', id, surface.id, 2, 1), surface.id);
    expect(two.orbital).toEqual(one.orbital);
    expect(two.detailed?.deposits.map((d) => d.id)).toEqual(detail?.deposits.map((d) => d.id));
    expect(two.detailed?.regions.map((r) => r.id)).toEqual(
      detail?.regions.regions.map((r) => r.id),
    );
    expect(two.ground).toBeNull();

    const three = bodyIn(recordSurvey(state, 'a', id, surface.id, 3, 1), surface.id);
    // A ground survey keeps what the detailed survey mapped, with narrower estimates (AR-0135).
    expect(three.detailed?.regions).toEqual(two.detailed?.regions);
    expect(three.detailed?.deposits.map((d) => d.id)).toEqual(
      two.detailed?.deposits.map((d) => d.id),
    );
    expect(three.ground?.landingSites).toEqual(landingSites(detail?.regions.regions ?? []));
    expect(three.ground?.landingSites.length).toBeGreaterThan(0);
    // The first use generates the galaxy and its life, which is slow on CI runners.
  }, 30_000);

  it('picks landing sites on land, away from volcanism, storms and floods', () => {
    const region = (id: string, terrain: string, hazards: string[]) =>
      ({ id, terrain, hazards }) as unknown as Parameters<typeof landingSites>[0][number];
    expect(
      landingSites([
        region('r1', 'plains', []),
        region('r2', 'ocean', []),
        region('r3', 'volcanic', ['volcanism']),
        region('r4', 'highlands', ['quakes']),
      ]),
    ).toEqual(['r1', 'r4']);
    // No safe land: the calmest land region.
    expect(
      landingSites([
        region('r1', 'plains', ['storms', 'flooding']),
        region('r2', 'desert', ['storms']),
      ]),
    ).toEqual(['r2']);
  });
});

describe('the survey tasks', () => {
  const world = standInWorld(surveyLevelKinds(STAND_IN_LOCATION));

  it('run as department tasks, record the level and capability, and hint at the next level', () => {
    const state = galaxy();
    const system = arrival(state);
    const { surface } = targets(system);
    const started = must(
      world,
      state,
      { type: 'start-task', kind: 'orbital-scan', params: { bodyId: surface.id } },
      T0,
    );
    const done = advance(world, started.state, T0 + 6 * MS_PER_HOUR);
    expect(knowledgeOf(done.state, 'a').systems[system.system.id]?.bodies[surface.id]).toEqual({
      level: 1,
      capability: 1,
    });
    const readouts = (
      done.events.find((e) => e.kind === 'task-completed')?.data as {
        readouts: { level: number; hint: string };
      }
    ).readouts;
    expect(readouts.level).toBe(1);
    expect(readouts.hint).toMatch(/detailed survey/);
  });

  it('refuse a body not yet found, and a ground survey where there is nowhere to land', () => {
    const state = galaxy();
    const system = arrival(state);
    const hidden = system.bodies.find((b) => !b.knownOnArrival) as { id: string };
    const refused = send(
      world,
      state,
      { type: 'start-task', kind: 'orbital-scan', params: { bodyId: hidden.id } },
      T0,
    );
    expect(!refused.ok && refused.rejection.message).toMatch(/hasn’t been found/);
    const found = recordFound(state, 'a', system.system.id, [hidden.id]);
    expect(
      send(
        world,
        found,
        { type: 'start-task', kind: 'orbital-scan', params: { bodyId: hidden.id } },
        T0,
      ).ok,
    ).toBe(true);

    const giant = system.bodies.find((b) => system.detail.physics.get(b.id)?.surface === false);
    if (giant === undefined) return;
    const all = recordFound(state, 'a', system.system.id, [giant.id]);
    const landing = send(
      world,
      all,
      { type: 'start-task', kind: 'ground-survey', params: { bodyId: giant.id } },
      T0,
    );
    expect(!landing.ok && landing.rejection.message).toMatch(/nowhere to land/);
    expect(
      send(
        world,
        all,
        { type: 'start-task', kind: 'detailed-survey', params: { bodyId: giant.id } },
        T0,
      ).ok,
    ).toBe(true);
  });

  it('need the vessel at the body for detailed and ground surveys, not for an orbital scan', () => {
    const far: LocationProvider = {
      ...STAND_IN_LOCATION,
      reachProblem: () => 'The vessel would have to travel there first.',
    };
    const farWorld = standInWorld(surveyLevelKinds(far));
    const state = galaxy();
    const { surface } = targets(arrival(state));
    for (const kind of ['detailed-survey', 'ground-survey']) {
      const sent = send(
        farWorld,
        state,
        { type: 'start-task', kind, params: { bodyId: surface.id } },
        T0,
      );
      expect(!sent.ok && sent.rejection.message, kind).toMatch(/travel there/);
    }
    expect(
      send(
        farWorld,
        state,
        { type: 'start-task', kind: 'orbital-scan', params: { bodyId: surface.id } },
        T0,
      ).ok,
    ).toBe(true);
  });

  it('refuse a system the vessel isn’t in', () => {
    const state = galaxy();
    const sent = send(
      world,
      state,
      {
        type: 'start-task',
        kind: 'orbital-scan',
        params: { bodyId: 'b1', systemId: 's-0-0:0-0:0' },
      },
      T0,
    );
    expect(!sent.ok && sent.rejection.message).toMatch(/must be in that system/);
  });

  it('call the landing hook for a ground survey only', () => {
    const landings: string[] = [];
    const hooks: SurveyHooks = {
      landed: (s, commanderId, landing) => {
        landings.push(`${commanderId}:${landing.bodyId}`);
        return { state: s, events: [] };
      },
      finds: NO_SURVEY_HOOKS.finds,
      surveyed: NO_SURVEY_HOOKS.surveyed,
    };
    const hookWorld = standInWorld(surveyLevelKinds(STAND_IN_LOCATION, hooks));
    const state = galaxy();
    const { surface } = targets(arrival(state));
    let next = state;
    for (const kind of ['orbital-scan', 'detailed-survey', 'ground-survey']) {
      next = must(
        hookWorld,
        next,
        { type: 'start-task', kind, params: { bodyId: surface.id } },
        T0,
      ).state;
    }
    advance(hookWorld, next, T0 + 40 * MS_PER_HOUR);
    expect(landings).toEqual([`a:${surface.id}`]);
    expect(NO_SURVEY_HOOKS.landed(state, 'a', { systemId: 'x', bodyId: 'y', now: T0 }).state).toBe(
      state,
    );
  });
});

describe('survey times (0054: bigger bodies take longer)', () => {
  it('stay in each level’s range and grow with size', () => {
    const h = (ms: number) => ms / MS_PER_HOUR;
    expect(h(surveyTime(1, 0.01))).toBe(1);
    expect(h(surveyTime(1, 50))).toBe(2);
    expect(h(surveyTime(2, 0.3))).toBeGreaterThan(4);
    expect(h(surveyTime(3, 11))).toBeLessThanOrEqual(12);
    expect(surveyTime(2, 1)).toBeLessThan(surveyTime(2, 10));
    expect(surveyTime(1, 5)).toBeLessThan(surveyTime(2, 0.05));
  });

  it('make a big body’s task take longer than a small one’s', () => {
    const world = standInWorld(surveyLevelKinds(STAND_IN_LOCATION));
    const state = galaxy();
    const system = arrival(state);
    const sorted = [...system.bodies].sort((a, b) => a.radius - b.radius);
    const small = sorted[0] as { id: string; radius: number };
    const big = sorted.at(-1) as { id: string; radius: number };
    const found = recordFound(state, 'a', system.system.id, [small.id, big.id]);
    const base = (id: string) => {
      const started = must(
        world,
        found,
        { type: 'start-task', kind: 'orbital-scan', params: { bodyId: id } },
        T0,
      );
      return started.state.tasks['a']?.running[0]?.breakdown.base ?? 0;
    };
    expect(big.radius).toBeGreaterThan(small.radius);
    expect(base(big.id)).toBeGreaterThan(base(small.id));
  });
});

describe('survey actions in the view (AR-0143)', () => {
  it('list each level with its base time and what stops it', () => {
    const state = galaxy();
    const system = arrival(state);
    const { surface, giant } = targets(system);
    const actions = bodyIn(state, surface.id).surveys;
    expect(actions.map((a) => [a.kind, a.level, a.lead, a.support])).toEqual([
      ['orbital-scan', 1, 'telemetry', 'science'],
      ['detailed-survey', 2, 'science', 'telemetry'],
      ['ground-survey', 3, 'science', 'tactical'],
    ]);
    expect(actions.every((a) => a.problem === null)).toBe(true);
    expect(actions[0]?.baseDuration).toBe(toGameDuration(surveyTime(1, surface.radius)));
    if (giant !== undefined) {
      const ground = bodyIn(state, giant.id).surveys.find((a) => a.level === 3);
      expect(ground?.problem).toMatch(/nowhere to land/);
    }
  });
});
