// Survey finds (AR-0136; 0054 8h, 0100 S9): seeded per Commander, body and level, each fired once,
// each calling its hook with the find.
import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { scatteredSites } from '../space/index.js';
import { advance, departmentsGalaxy, must, standInWorld, T0 } from '../testing/departments-kit.js';
import { MS_PER_HOUR } from '../time/index.js';
import {
  anomalyWitness,
  applyFinds,
  findsAt,
  NO_FIND_HOOKS,
  surveyFinds,
  type FindHooks,
  type SurveyFind,
} from './finds.js';
import { galaxyOf, surveyedSystem, toolsOf, type SurveyedSystem } from './generation.js';
import { surveyLevelKinds, NO_SURVEY_HOOKS } from './levels.js';
import { arrivalSystemOf, STAND_IN_LOCATION } from './location.js';

const galaxy = () => departmentsGalaxy('finds', ['a', 'b']);

/** Systems near the first starting region, the arrival system first. */
function nearby(state: GalaxyState, count: number): SurveyedSystem[] {
  const g = galaxyOf(state);
  const arrival = arrivalSystemOf(state, 'a');
  const center = g.shape.startCenters[0] as { x: number; y: number };
  const ids = [
    arrival,
    ...g.field
      .systemsWithin(center, 400)
      .map((s) => s.id)
      .filter((id) => id !== arrival),
  ];
  return ids
    .slice(0, count)
    .map((id) => surveyedSystem(g, id))
    .filter((s): s is SurveyedSystem => s !== undefined);
}

const sitesOf = (state: GalaxyState, system: SurveyedSystem) => {
  const g = galaxyOf(state);
  return scatteredSites(g.seed, toolsOf(state), g.shape, system.system);
};

describe('survey finds (0054 8h)', () => {
  it('are the same for the same Commander, body and level', () => {
    const state = galaxy();
    for (const system of nearby(state, 20)) {
      for (const body of system.bodies.slice(0, 4)) {
        for (const level of [1, 2, 3] as const) {
          expect(findsAt(state, 'a', system, body, level)).toEqual(
            findsAt(state, 'a', system, body, level),
          );
        }
      }
    }
  }, 30_000);

  it('show a system’s anomaly on one body’s orbital scan, and a ruin as salvage', () => {
    const state = galaxy();
    let anomalies = 0;
    let ruins = 0;
    for (const system of nearby(state, 120)) {
      const sites = sitesOf(state, system);
      const anomaly = sites.find((s) => s.kind === 'anomaly');
      const witness = anomalyWitness(state, system);
      for (const body of system.bodies) {
        const seen = findsAt(state, 'a', system, body, 1).filter((f) => f.kind === 'anomaly');
        const expected = anomaly !== undefined && body.id === witness;
        expect(seen.length).toBe(expected ? 1 : 0);
        if (expected) {
          anomalies += 1;
          expect(seen[0]).toMatchObject({ siteId: anomaly.id, variety: anomaly.variety });
        }
      }
      const ruin = sites.find((s) => s.kind === 'ruin');
      if (ruin?.bodyId != null) {
        const body = system.bodies.find((b) => b.id === ruin.bodyId);
        if (body === undefined) throw new Error('ruin body missing');
        const salvage = findsAt(state, 'a', system, body, 2).filter((f) => f.kind === 'salvage');
        expect(salvage).toEqual([expect.objectContaining({ siteId: ruin.id, level: 2 })]);
        ruins += 1;
      }
    }
    expect(anomalies).toBeGreaterThan(0);
    expect(ruins).toBeGreaterThan(0);
  }, 60_000);

  it('find signs of the derelict only in the Commander’s arrival system, and UL only on living worlds', () => {
    const state = galaxy();
    const systems = nearby(state, 40);
    const arrival = arrivalSystemOf(state, 'a');
    let derelict = 0;
    for (const system of systems) {
      for (const body of system.bodies) {
        const all = [1, 2, 3].flatMap((l) => findsAt(state, 'a', system, body, l as 1 | 2 | 3));
        for (const f of all) {
          if (f.kind === 'derelict-signs') {
            expect(system.system.id).toBe(arrival);
            expect(f.level).toBe(1);
            derelict += 1;
          }
          if (f.kind === 'ul-attack') expect(f.level).toBe(3);
          expect(f.line.length).toBeGreaterThan(10);
        }
      }
    }
    expect(derelict).toBeGreaterThan(0);
  }, 60_000);

  it('roll every level a survey raises a body through, and none it already reached', () => {
    const state = galaxy();
    const [system] = nearby(state, 1);
    if (system === undefined) throw new Error('no arrival system');
    for (const body of system.bodies) {
      const all = [1, 2, 3].flatMap((l) => findsAt(state, 'a', system, body, l as 1 | 2 | 3));
      expect(surveyFinds(state, 'a', system, body, 0, 3)).toEqual(all);
      expect(surveyFinds(state, 'a', system, body, 3, 3)).toEqual([]);
      expect(surveyFinds(state, 'a', system, body, 1, 2)).toEqual(
        findsAt(state, 'a', system, body, 2),
      );
    }
  });
});

describe('find hooks', () => {
  it('call the right hook with the find, and add a survey-find event', () => {
    const state = galaxy();
    const calls: string[] = [];
    const spy =
      (kind: string): FindHooks[keyof FindHooks] =>
      (s, commanderId, find) => {
        calls.push(`${kind}:${commanderId}:${find.kind}:${find.bodyId}:${String(find.now)}`);
        return { state: s, events: [{ kind: `${kind}-hooked` }] };
      };
    const hooks: FindHooks = {
      anomaly: spy('anomaly'),
      'derelict-signs': spy('derelict-signs'),
      salvage: spy('salvage'),
      'ul-attack': spy('ul-attack'),
    };
    const finds: SurveyFind[] = (
      ['anomaly', 'salvage', 'ul-attack', 'derelict-signs'] as const
    ).map((kind) => ({
      kind,
      level: 1,
      systemId: 's',
      bodyId: `b-${kind}`,
      siteId: null,
      variety: null,
      line: kind,
    }));
    const outcome = applyFinds(state, 'a', finds, hooks, 42);
    expect(calls).toEqual(finds.map((f) => `${f.kind}:a:${f.kind}:${f.bodyId}:42`));
    expect(outcome.events.map((e) => e.kind)).toEqual(
      finds.flatMap((f) => ['survey-find', `${f.kind}-hooked`]),
    );
    expect(applyFinds(state, 'a', finds, NO_FIND_HOOKS, 0).state).toBe(state);
  });

  it('fire once per body and level when surveys run as tasks', () => {
    const state = galaxy();
    const [system] = nearby(state, 1);
    if (system === undefined) throw new Error('no arrival system');
    // A body with finds at more than one level, so the once-only rule shows.
    const body = system.bodies.find(
      (b) =>
        system.detail.physics.get(b.id)?.surface === true &&
        surveyFinds(state, 'a', system, b, 0, 3).length > 0,
    );
    if (body === undefined) throw new Error('no body with finds in the arrival system');
    const fired: string[] = [];
    const hooks = {
      ...NO_SURVEY_HOOKS,
      finds: Object.fromEntries(
        Object.keys(NO_FIND_HOOKS).map((k) => [
          k,
          (s: GalaxyState, _c: string, f: SurveyFind) => {
            fired.push(`${f.kind}@${String(f.level)}`);
            return { state: s, events: [] };
          },
        ]),
      ) as unknown as FindHooks,
    };
    const world = standInWorld(surveyLevelKinds(STAND_IN_LOCATION, hooks));
    let next = state;
    // A ground survey first rolls levels 1 to 3; the scans after it find nothing new.
    for (const kind of ['ground-survey', 'orbital-scan', 'detailed-survey', 'ground-survey']) {
      next = must(world, next, { type: 'start-task', kind, params: { bodyId: body.id } }, T0).state;
    }
    const done = advance(world, next, T0 + 60 * MS_PER_HOUR);
    const expected = surveyFinds(state, 'a', system, body, 0, 3).map(
      (f) => `${f.kind}@${String(f.level)}`,
    );
    expect(fired).toEqual(expected);
    expect(done.events.filter((e) => e.kind === 'survey-find')).toHaveLength(expected.length);
    const readouts = done.events
      .filter((e) => e.kind === 'task-completed')
      .map((e) => (e.data as { readouts: { finds: unknown[] } }).readouts.finds.length);
    expect(readouts).toEqual([expected.length, 0, 0, 0]);
  }, 30_000);
});
