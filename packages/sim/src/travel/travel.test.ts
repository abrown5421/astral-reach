// In-system travel (AR-0148; travel.md, 0017, 0062 92c): the vessel's location, courses on NT-8 at
// the AU table's price, the Conventional Thrusters with no NT-8, the Route hook, and surveys that
// need the vessel at their body.
import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { takeNutrillium } from '../nutrillium/store.js';
import { stockAt, nutrilliumOf } from '../nutrillium/stock.js';
import { gameRules } from '../rules/index.js';
import type { Body } from '../space/index.js';
import { galaxyOf, surveyedSystem, type SurveyedSystem } from '../survey/generation.js';
import { recordFound } from '../survey/knowledge.js';
import { arrivalSystemOf } from '../survey/location.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import {
  gameDays,
  gameMinutes,
  gameYears,
  MS_PER_DAY,
  MS_PER_HOUR,
  toRealMs,
} from '../time/index.js';
import { courseTo, NO_COURSE_HOOKS } from './course.js';
import { nt8Time, tableCost, thrusterTime, tripAu } from './distance.js';
import { travelPart } from './view.js';
import { courseUnderWay, VESSEL_LOCATION, vesselOf, withVessel } from './vessel.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const nt8 = (state: GalaxyState) => stockAt(nutrilliumOf(state, 'a'), state.advancedTo)['nt-8'];
const plot = (bodyId: string, drive?: string) => ({
  type: 'start-task',
  kind: 'plot-course',
  params: drive === undefined ? { bodyId } : { bodyId, drive },
});
const taskIdOf = (events: readonly { kind: string; data: unknown }[]) =>
  (events.find((e) => e.kind === 'task-started')?.data as { taskId: string }).taskId;

function setup(seed: string) {
  const state = departmentsGalaxy(seed, ['a']);
  const system = surveyedSystem(galaxyOf(state), arrivalSystemOf(state, 'a')) as SurveyedSystem;
  const planets = system.bodies.filter((b) => b.knownOnArrival);
  return { state, system, planets };
}

describe('trip distances and costs (travel.md)', () => {
  const planet = (id: string, orbit: number): Body =>
    ({ id, parentId: null, orbit }) as unknown as Body;
  const moon = (id: string, parentId: string, orbit: number): Body =>
    ({ id, parentId, orbit }) as unknown as Body;
  const bodies = [
    planet('b1', 1),
    planet('b2', 5.2),
    moon('m1', 'b2', 0.003),
    moon('m2', 'b2', 0.01),
  ];

  it('measures orbit gaps, with legs out to and in from moons', () => {
    expect(tripAu(bodies, null, 'b1')).toBe(1);
    expect(tripAu(bodies, 'b1', 'b2')).toBeCloseTo(4.2, 9);
    expect(tripAu(bodies, 'b1', 'm1')).toBeCloseTo(4.203, 9);
    expect(tripAu(bodies, 'b2', 'm2')).toBeCloseTo(0.01, 9);
    expect(tripAu(bodies, 'm1', 'm2')).toBeCloseTo(0.007, 9);
  });

  it('charges the NT-8 table, row by row', () => {
    expect([0.005, 0.01, 0.99, 1, 4.99, 5, 14.9, 15, 39, 40, 99, 250].map(tableCost)).toEqual([
      0.5, 1, 1, 2, 2, 4, 4, 8, 8, 20, 20, 20,
    ]);
  });

  it('takes minutes on NT-8 and about 1–3 real days across a system on the thrusters', () => {
    // A 100 AU trip on NT-8 is well under a game day (travel.md).
    expect(nt8Time(100)).toBeLessThan(gameDays(1));
    expect(toRealMs(nt8Time(30))).toBeLessThan(5 * 60_000);
    // A median trip (2.8 AU) is under an hour: 15 minutes to get under way, then 11 a AU (AR-0404).
    expect(nt8Time(0)).toBe(gameMinutes(15));
    expect(nt8Time(2.8)).toBeCloseTo(gameMinutes(45.8));
    expect(nt8Time(8.7)).toBeLessThan(gameMinutes(115));
    for (const au of [7, 15, 30]) {
      const real = toRealMs(thrusterTime(au));
      expect(real, String(au)).toBeGreaterThanOrEqual(MS_PER_DAY);
      expect(real, String(au)).toBeLessThanOrEqual(3 * MS_PER_DAY);
    }
    expect(thrusterTime(0.001)).toBe(gameDays(30));
    expect(thrusterTime(10_000)).toBe(gameYears(3));
  });
});

describe('plotting a course (0017, 0101)', () => {
  it('starts near the stars, pays the table on NT-8 and arrives at the body', () => {
    const { state: base, system, planets } = setup('travel-nt8');
    const target = planets[0] as Body;
    expect(vesselOf(base, 'a')).toEqual({ systemId: system.system.id, bodyId: null });
    const before = nt8(base);
    const started = must(world, base, plot(target.id), T0);
    expect(nt8(started.state)).toBeCloseTo(before - tableCost(target.orbit), 9);
    expect(courseUnderWay(started.state, 'a')).toBeDefined();
    expect(VESSEL_LOCATION.locate(started.state, 'a').bodyId).toBeNull();
    expect(VESSEL_LOCATION.reachProblem(started.state, 'a', system.system.id, target.id)).toMatch(
      /under way/,
    );
    const arrived = advance(world, started.state, T0 + 10 * 60_000);
    expect(vesselOf(arrived.state, 'a')).toEqual({ systemId: system.system.id, bodyId: target.id });
    expect(VESSEL_LOCATION.reachProblem(arrived.state, 'a', system.system.id, target.id)).toBe(
      undefined,
    );
    const done = arrived.events.find((e) => e.kind === 'task-completed');
    expect(done?.data).toMatchObject({
      kind: 'plot-course',
      readouts: { arrived: target.id, drive: 'nt-8', nt8: tableCost(target.orbit) },
    });
  }, 30_000);

  it('always reaches a body on the Conventional Thrusters, with no NT-8 at all (0062 92c)', () => {
    const { state: base, system, planets } = setup('travel-thrusters');
    const target = planets.at(-1) as Body;
    const empty = takeNutrillium(base, 'a', 'nt-8', nt8(base), T0);
    expect(nt8(empty)).toBe(0);
    const refused = send(world, empty, plot(target.id), T0);
    expect(refused.ok || refused.rejection.message).toBe('Not enough NT-8 (Burn) for Plot Course.');
    const started = must(world, empty, plot(target.id, 'conventional-thrusters'), T0);
    expect(nt8(started.state)).toBe(0);
    const course = courseUnderWay(started.state, 'a');
    expect(course?.endsAt).toBeGreaterThan(T0 + MS_PER_HOUR);
    const arrived = advance(world, started.state, (course?.endsAt ?? 0) + 1);
    expect(vesselOf(arrived.state, 'a')).toEqual({ systemId: system.system.id, bodyId: target.id });
  }, 30_000);

  it('gives the NT-8 back if the course is cancelled, the vessel staying put', () => {
    const { state: base, planets } = setup('travel-cancel');
    const before = nt8(base);
    const started = must(world, base, plot((planets[0] as Body).id), T0);
    const cancelled = must(
      world,
      started.state,
      { type: 'cancel-task', taskId: taskIdOf(started.events) },
      T0,
    );
    expect(nt8(cancelled.state)).toBeCloseTo(before, 9);
    expect(vesselOf(cancelled.state, 'a').bodyId).toBeNull();
  }, 30_000);

  it('refuses unfound bodies, the body it orbits, a second course and leaving mid-survey', () => {
    const { state: base, system, planets } = setup('travel-refusals');
    const [first, second] = planets as [Body, Body];
    const hidden = system.bodies.find((b) => !b.knownOnArrival) as Body;
    const unfound = send(world, base, plot(hidden.id), T0);
    expect(unfound.ok || unfound.rejection.message).toMatch(/hasn’t been found/);
    const found = recordFound(base, 'a', system.system.id, [
      hidden.parentId ?? hidden.id,
      hidden.id,
    ]);
    expect(courseTo(found, 'a', hidden.id)).not.toBeTypeOf('string');

    const at = withVessel(base, 'a', { systemId: system.system.id, bodyId: first.id });
    const here = send(world, at, plot(first.id), T0);
    expect(here.ok || here.rejection.message).toMatch(/already orbiting/);

    const going = must(world, at, plot(second.id, 'conventional-thrusters'), T0).state;
    const again = send(world, going, plot(first.id, 'conventional-thrusters'), T0);
    expect(again.ok).toBe(false);

    const surveying = must(
      world,
      at,
      { type: 'start-task', kind: 'detailed-survey', params: { bodyId: first.id } },
      T0,
    ).state;
    const leave = send(world, surveying, plot(second.id), T0);
    expect(leave.ok || leave.rejection.message).toBe(
      'Finish or cancel the work at this body first.',
    );
  }, 30_000);

  it('lets a Route lower the NT-8 cost, never raise it (E22 hook)', () => {
    const { state, planets } = setup('travel-route');
    const target = planets.at(-1) as Body;
    const table = courseTo(state, 'a', target.id, VESSEL_LOCATION, NO_COURSE_HOOKS);
    const cheaper = courseTo(state, 'a', target.id, VESSEL_LOCATION, { routeCost: () => 0.25 });
    const dearer = courseTo(state, 'a', target.id, VESSEL_LOCATION, { routeCost: () => 999 });
    if (typeof table === 'string' || typeof cheaper === 'string' || typeof dearer === 'string') {
      throw new Error('no course');
    }
    expect(cheaper.nt8).toBe(0.25);
    expect(dearer.nt8).toBe(table.nt8);
    expect(table.nt8).toBe(table.table);
  }, 30_000);

  it('arrives once however far time jumps ahead', () => {
    const { state: base, system, planets } = setup('travel-gap');
    const target = planets[0] as Body;
    const started = must(world, base, plot(target.id, 'conventional-thrusters'), T0).state;
    const later = advance(world, started, T0 + 21 * MS_PER_DAY);
    expect(vesselOf(later.state, 'a')).toEqual({ systemId: system.system.id, bodyId: target.id });
    expect(later.events.filter((e) => e.kind === 'task-completed')).toHaveLength(1);
    expect(courseUnderWay(later.state, 'a')).toBeUndefined();
  }, 30_000);
});

describe('surveys use the real location (0054 8c)', () => {
  it('needs the vessel orbiting the body for a detailed survey, not for an orbital scan', () => {
    const { state: base, planets } = setup('travel-survey');
    const target = planets[0] as Body;
    const survey = { type: 'start-task', kind: 'detailed-survey', params: { bodyId: target.id } };
    const away = send(world, base, survey, T0);
    expect(away.ok || away.rejection.message).toMatch(/plot a course there/);
    expect(
      send(
        world,
        base,
        { type: 'start-task', kind: 'orbital-scan', params: { bodyId: target.id } },
        T0,
      ).ok,
    ).toBe(true);
    const arrived = advance(world, must(world, base, plot(target.id), T0).state, T0 + 10 * 60_000);
    expect(arrived.state.vessels['a']?.bodyId).toBe(target.id);
    expect(send(world, arrived.state, survey, T0 + 10 * 60_000).ok).toBe(true);
  }, 30_000);
});

describe('the travel view part', () => {
  it('shows the location, the course under way and every found body with both drives', () => {
    const { state: base, system, planets } = setup('travel-view');
    const part = travelPart(base, 'a', T0);
    expect(part.systemId).toBe(system.system.id);
    expect(part.bodyId).toBeNull();
    expect(part.underWay).toBeNull();
    expect(part.destinations.map((d) => d.bodyId)).toEqual(planets.map((p) => p.id));
    for (const d of part.destinations) {
      expect(d.nt8).toBe(tableCost(d.au));
      expect(d.thrusterTime).toBeGreaterThan(d.nt8Time);
      expect(d.problem).toBeNull();
      expect(d.affordable).toBe(true);
    }
    const target = planets[0] as Body;
    const going = must(world, base, plot(target.id), T0).state;
    const under = travelPart(going, 'a', T0);
    expect(under.underWay).toMatchObject({ bodyId: target.id, drive: 'nt-8' });
    expect(under.destinations.every((d) => d.problem === 'The vessel is already under way.')).toBe(
      true,
    );
  }, 30_000);
});
