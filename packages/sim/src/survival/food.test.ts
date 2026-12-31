// Food (AR-0164; 0040, 0047, 0049, 0062 92e): eating by headcount, running out on schedule,
// starvation and its favor cost, the offline floor, and rationing.
import { describe, expect, it } from 'vitest';
import { taskDuration } from '../departments/duration.js';
import { collapseOf } from '../favor/collapse.js';
import { favorOf, peopleFavor } from '../favor/change.js';
import { favorValue } from '../favor/fading.js';
import { OFFLINE_FLOORS } from '../favor/offline.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  T0,
  withCrew,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { gameDays, gameYears, MS_PER_DAY, MS_PER_HOUR, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  addFood,
  awakeHeadcount,
  FOOD_RAN_OUT_EVENT,
  FOOD_RUNS_OUT_TIMER,
  foodAt,
  foodRate,
  foodRunsOutAt,
  rescheduleFood,
  STARVATION_EVENT,
} from './food.js';
import { storesOf, withStores } from './manifest.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const YEAR = toRealMs(gameYears(1));
const PER_PERSON = tuning.survival.foodPerPerson.value;

/** A galaxy with the food clock running and `kg` of food in the stores at T0. */
function withFood(text: string, kg: number): GalaxyState {
  const state = departmentsGalaxy(text, ['a'], { foodClock: true });
  const stores = storesOf(state, 'a');
  return rescheduleFood(withStores(state, 'a', { ...stores, food: kg, asOf: T0 }), 'a', T0);
}

const internalFavor = (state: GalaxyState, at: number) =>
  Object.fromEntries(
    Object.entries(favorOf(state, 'a').holders)
      .filter(([, r]) => r.kind === 'internal-faction')
      .map(([id, r]) => [id, favorValue(r, at)]),
  );

describe('eating (0040, 0047 77b)', () => {
  it('eats 250 kg a game year for each person awake, from arrival', () => {
    const state = departmentsGalaxy('food-rate', ['a'], { foodClock: true });
    expect(awakeHeadcount(state, 'a')).toBe(90);
    expect(foodRate(state, 'a')).toBe(90 * PER_PERSON);
    const start = storesOf(state, 'a').food;
    expect(foodAt(state, 'a', T0 + YEAR)).toBeCloseTo(start - 90 * PER_PERSON, 3);
    // The clock is set from arrival: it runs out when the stores are eaten.
    const timer = state.timers.find((t) => t.kind === FOOD_RUNS_OUT_TIMER && t.owner === 'a');
    expect((timer?.startedAt ?? 0) + (timer?.duration ?? 0)).toBe(foodRunsOutAt(state, 'a'));
    expect(((foodRunsOutAt(state, 'a') ?? 0) - T0) / YEAR).toBeCloseTo(
      start / (90 * PER_PERSON),
      3,
    );
  });

  it('follows the headcount: fewer awake eat less', () => {
    const state = withCrew(
      departmentsGalaxy('food-fewer', ['a'], { foodClock: true }),
      'a',
      'science',
      0,
    );
    expect(awakeHeadcount(state, 'a')).toBe(80);
    expect(foodRate(state, 'a')).toBe(80 * PER_PERSON);
  });

  it('counts crew in transfer: moving between departments eats the same', () => {
    const state = withFood('food-transfer', 10_000);
    const moved = must(
      world,
      state,
      { type: 'transfer-crew', from: 'science', to: 'medical', count: 4 },
      T0,
    );
    expect(awakeHeadcount(moved.state, 'a')).toBe(90);
  });
});

describe('running out and starving (0047 77c)', () => {
  it('runs out on schedule, then takes some of those awake each game month', () => {
    const state = withFood('food-out', 90 * PER_PERSON * 0.5); // half a game year
    const out = advance(world, state, T0 + YEAR / 2 + 1000);
    expect(out.events.map((e) => e.kind)).toContain(FOOD_RAN_OUT_EVENT);
    expect(storesOf(out.state, 'a').food).toBe(0);
    expect(awakeHeadcount(out.state, 'a')).toBe(90);

    const month = toRealMs(tuning.survival.starvation.value.interval);
    const starved = advance(world, out.state, T0 + YEAR / 2 + month + 2000);
    const deaths = starved.events.filter((e) => e.kind === STARVATION_EVENT);
    expect(deaths).toHaveLength(1);
    const died = Math.ceil(90 * tuning.survival.starvation.value.share);
    expect(deaths[0]?.data).toEqual({ died });
    expect(awakeHeadcount(starved.state, 'a')).toBe(90 - died);
  });

  it('costs favor with every internal faction for each death', () => {
    const state = withFood('food-favor', 0);
    const month = toRealMs(tuning.survival.starvation.value.interval);
    const before = internalFavor(state, T0);
    const after = advance(world, state, T0 + month + 1000);
    const now = internalFavor(after.state, T0 + month + 1000);
    for (const id of Object.keys(before)) expect(now[id]).toBeLessThan(before[id] ?? 0);
  });

  it('stops starving once food comes in, and starts the clock again', () => {
    const state = withFood('food-relief', 0);
    const month = toRealMs(tuning.survival.starvation.value.interval);
    const starving = advance(world, state, T0 + month + 1000).state;
    const fed = addFood(starving, 'a', 100_000, T0 + month + 1000);
    const later = advance(world, fed, T0 + 3 * month);
    expect(later.events.filter((e) => e.kind === STARVATION_EVENT)).toEqual([]);
    expect(foodAt(later.state, 'a', T0 + 3 * month)).toBeGreaterThan(0);
  });

  it('never takes an absent Commander’s people to collapse: two weeks starving offline (0049)', () => {
    const state = withFood('food-offline', 0);
    const end = T0 + 14 * MS_PER_DAY;
    const done = advance(world, state, end);
    expect(done.events.filter((e) => e.kind === STARVATION_EVENT).length).toBeGreaterThan(50);
    // Absence can bring Unrest, never Rebellion or a Collapse Crisis (0099 F5).
    expect([undefined, 'unrest']).toContain(collapseOf(done.state, 'a')?.stage);
    expect(peopleFavor(done.state, 'a', end)).toBeGreaterThanOrEqual(
      OFFLINE_FLOORS.combined - 1e-6,
    );
  }, 60_000);

  it('comes out the same in one catch-up as in many', () => {
    const state = withFood('food-catch-up', 90 * PER_PERSON * 0.25);
    const end = T0 + 3 * MS_PER_DAY;
    const once = advance(world, state, end).state;
    let stepped = state;
    for (let t = T0 + 5 * MS_PER_HOUR; t < end; t += 5 * MS_PER_HOUR) {
      stepped = advance(world, stepped, t).state;
    }
    stepped = advance(world, stepped, end).state;
    expect(stepped.departments).toEqual(once.departments);
    expect(stepped.stores).toEqual(once.stores);
    expect(stepped.favor).toEqual(once.favor);
  }, 60_000);
});

describe('rationing (0062 92e)', () => {
  it('stretches the food, slows the work, and costs favor each game month', () => {
    const state = withFood('food-ration', 90 * PER_PERSON);
    const fullOut = foodRunsOutAt(state, 'a') ?? 0;
    const on = must(world, state, { type: 'set-rationing', on: true }, T0);
    const share = tuning.survival.rationing.value.share;
    expect(foodRate(on.state, 'a')).toBeCloseTo(90 * PER_PERSON * share, 6);
    expect((foodRunsOutAt(on.state, 'a') ?? 0) - T0).toBeCloseTo((fullOut - T0) / share, -2);
    const slow = taskDuration(on.state, 'a', 'science', gameDays(10), T0);
    const normal = taskDuration(state, 'a', 'science', gameDays(10), T0);
    expect(slow.duration / normal.duration).toBeCloseTo(
      tuning.survival.rationing.value.slowdown,
      6,
    );

    const month = toRealMs(tuning.survival.rationing.value.interval);
    const before = internalFavor(on.state, T0);
    const later = advance(world, on.state, T0 + month + 1000);
    const after = internalFavor(later.state, T0 + month + 1000);
    for (const id of Object.keys(before)) expect(after[id]).toBeLessThan(before[id] ?? 0);

    const off = must(world, later.state, { type: 'set-rationing', on: false }, T0 + month + 1000);
    expect(foodRate(off.state, 'a')).toBe(90 * PER_PERSON);
    expect(off.state.timers.some((t) => t.kind === 'rationing')).toBe(false);
  });

  it('eats the same food in total either way up to the switch', () => {
    const state = withFood('food-ration-settle', 10_000);
    const half = T0 + YEAR / 10;
    const on = must(world, state, { type: 'set-rationing', on: true }, half);
    expect(storesOf(on.state, 'a').food).toBeCloseTo(10_000 - (90 * PER_PERSON) / 10, 3);
    expect(storesOf(on.state, 'a').asOf).toBe(half);
  });
});
