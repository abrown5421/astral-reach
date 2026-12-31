// The System Sweep (AR-0133; 0100 S2): reveals every moon and belt, finds small bodies with odds by
// Telemetry's level until none remain, and is deterministic for the same seed.
import { describe, expect, it } from 'vitest';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { MS_PER_HOUR } from '../time/index.js';
import { galaxyOf, surveyedSystem, type SurveyedSystem } from './generation.js';
import { knowledgeOf, systemView } from './knowledge.js';
import { arrivalSystemOf, STAND_IN_LOCATION } from './location.js';
import { isSmallBody, smallBodyOdds, sweepOrder, sweepSystem } from './sweep.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};

/** A galaxy whose arrival system has moons or belts and at least two small bodies. */
function setup(): { state: ReturnType<typeof departmentsGalaxy>; system: SurveyedSystem } {
  for (let i = 0; i < 40; i++) {
    const state = departmentsGalaxy(`sweep-${String(i)}`, ['a', 'b']);
    const system = surveyedSystem(galaxyOf(state), arrivalSystemOf(state, 'a')) as SurveyedSystem;
    const small = system.bodies.filter(isSmallBody).length;
    const moons = system.bodies.filter((b) => b.parentId !== null || b.type === 'asteroid-belt');
    if (small >= 2 && moons.length > 0) return { state, system };
  }
  throw new Error('no fitting galaxy');
}

const known = (state: ReturnType<typeof departmentsGalaxy>, system: SurveyedSystem, id = 'a') =>
  systemView(state, id, system, STAND_IN_LOCATION).bodies;

describe('one sweep', () => {
  it('reveals every moon and belt, and at least one small body', () => {
    const { state, system } = setup();
    const result = sweepSystem(state, 'a', system, STAND_IN_LOCATION, 1);
    const after = known(result.state, system);
    for (const body of system.bodies) {
      if (body.parentId !== null || body.type === 'asteroid-belt')
        expect(after.has(body.id)).toBe(true);
    }
    const small = system.bodies.filter(isSmallBody);
    expect(small.filter((b) => after.has(b.id)).length).toBeGreaterThanOrEqual(1);
    expect(knowledgeOf(result.state, 'a').systems[system.system.id]?.sweeps).toBe(1);
  });

  it('is identical for the same seed, and differs between Commanders’ orders', () => {
    const { state, system } = setup();
    const a1 = sweepSystem(state, 'a', system, STAND_IN_LOCATION, 2);
    const a2 = sweepSystem(state, 'a', system, STAND_IN_LOCATION, 2);
    expect(a2.found.map((b) => b.id)).toEqual(a1.found.map((b) => b.id));
    expect(a2.state).toEqual(a1.state);
    expect(
      sweepOrder(state, 'a', system)
        .map((b) => b.id)
        .sort(),
    ).toEqual(
      sweepOrder(state, 'b', system)
        .map((b) => b.id)
        .sort(),
    );
  });
});

describe('repeat sweeps', () => {
  it('find more small bodies until none remain, then say so', () => {
    const { state, system } = setup();
    const small = system.bodies.filter(isSmallBody);
    let next = state;
    let rounds = 0;
    let more = true;
    while (more) {
      const before = [...known(next, system).keys()].filter((id) => small.some((b) => b.id === id));
      const result = sweepSystem(next, 'a', system, STAND_IN_LOCATION, 1);
      next = result.state;
      const after = [...known(next, system).keys()].filter((id) => small.some((b) => b.id === id));
      expect(after.length).toBeGreaterThan(before.length);
      more = result.moreMayRemain;
      rounds++;
      expect(rounds).toBeLessThanOrEqual(small.length);
    }
    expect(small.every((b) => known(next, system).has(b.id))).toBe(true);
    // Once everything is found, a sweep finds nothing and says nothing remains.
    const last = sweepSystem(next, 'a', system, STAND_IN_LOCATION, 1);
    expect(last.found).toEqual([]);
    expect(last.moreMayRemain).toBe(false);
  });

  it('find more per sweep on average at a higher Telemetry level', () => {
    expect(smallBodyOdds(5)).toBeGreaterThan(smallBodyOdds(1));
    let low = 0;
    let high = 0;
    for (let i = 0; i < 40; i++) {
      const state = departmentsGalaxy(`odds-${String(i)}`, ['a']);
      const system = surveyedSystem(galaxyOf(state), arrivalSystemOf(state, 'a')) as SurveyedSystem;
      const count = (level: number) =>
        sweepSystem(state, 'a', system, STAND_IN_LOCATION, level).found.filter(isSmallBody).length;
      low += count(1);
      high += count(5);
    }
    expect(high).toBeGreaterThan(low);
  });
});

describe('the System Sweep task', () => {
  it('runs as a Telemetry task in the vessel’s system and returns its readout', () => {
    const { state, system } = setup();
    const id = system.system.id;
    const started = must(
      world,
      state,
      { type: 'start-task', kind: 'system-sweep', params: { systemId: id } },
      T0,
    );
    const done = advance(world, started.state, T0 + 3 * MS_PER_HOUR);
    const completed = done.events.find((e) => e.kind === 'task-completed');
    const readouts = (
      completed?.data as {
        readouts: { found: { id: string; kind: string }[]; moreMayRemain: boolean };
      }
    ).readouts;
    expect(readouts.found.length).toBeGreaterThan(0);
    expect(typeof readouts.moreMayRemain).toBe('boolean');
    expect(known(done.state, system).size).toBeGreaterThan(known(state, system).size);
  });

  it('sweeps the vessel’s system when none is given (the department panel’s start button)', () => {
    const { state, system } = setup();
    const started = must(world, state, { type: 'start-task', kind: 'system-sweep' }, T0);
    const done = advance(world, started.state, T0 + 3 * MS_PER_HOUR);
    expect(knowledgeOf(done.state, 'a').systems[system.system.id]?.sweeps).toBe(1);
  });

  it('is refused for a system the vessel isn’t in', () => {
    const { state } = setup();
    expect(() =>
      must(
        world,
        state,
        { type: 'start-task', kind: 'system-sweep', params: { systemId: 's-0-0:0-0:0' } },
        T0,
      ),
    ).toThrow(/NOT_ALLOWED/);
  });
});
