// Cryostasis and waking (AR-0165; 0047 77c, 0049, 0062 92e, 0065 10g).
import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { availableNutrillium, nutrilliumOf, withNutrillium } from '../nutrillium/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  must,
  send,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { defineTimerKinds } from '../timers/index.js';
import { MS_PER_DAY, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  CRYO_UPKEEP_TIMER,
  cryoPerMonth,
  cryoTimerKinds,
  nextUpkeepAt,
  nt7RunsOutAt,
  PASSENGERS_WOKEN_EVENT,
  WAKE_ORDER_HELD_EVENT,
} from './cryo.js';
import { awakeHeadcount, foodRate, rescheduleFood } from './food.js';
import { startingManifest, storesOf, withStores } from './manifest.js';
import { passengersOf } from './passengers.js';

const rules = gameRules({ dev: false });
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: rules.timerKinds,
};
const MONTH = toRealMs(tuning.survival.cryo.value.interval);
const PER_PERSON = tuning.survival.foodPerPerson.value;

/** A galaxy with the survival clocks running, `nt7` kg of NT-7 left after the first upkeep. */
function withNt7(text: string, nt7: number, food?: number): GalaxyState {
  let state = departmentsGalaxy(text, ['a'], { foodClock: true });
  const n = nutrilliumOf(state, 'a');
  state = withNutrillium(state, 'a', { ...n, stock: { ...n.stock, 'nt-7': nt7 } });
  if (food !== undefined) {
    const stores = storesOf(state, 'a');
    state = rescheduleFood(withStores(state, 'a', { ...stores, food, asOf: T0 }), 'a', T0);
  }
  return state;
}

describe('cryostasis (0047 77c, 0049)', () => {
  it('pays a game month of NT-7 ahead at arrival, for every passenger asleep', () => {
    const state = departmentsGalaxy('cryo-arrival', ['a'], { foodClock: true });
    expect(passengersOf(state, 'a')).toEqual({ cryo: 2500, awake: 0, wakeOrder: 0 });
    const kit = startingManifest(state, 'a');
    expect(availableNutrillium(state, 'a', 'nt-7', T0)).toBeCloseTo(
      kit.nt7 - 2500 * cryoPerMonth(),
      4,
    );
    expect(nextUpkeepAt(state, 'a')).toBe(T0 + MONTH);
    expect(2500 * cryoPerMonth() * 12).toBeCloseTo(25, 6); // 25 kg a game year for all of them
  });

  it('runs out of NT-7 on schedule, then wakes those it can’t cover, in groups', () => {
    const months = 3;
    const state = withNt7('cryo-out', 2500 * cryoPerMonth() * months + 0.5);
    const runsOut = nt7RunsOutAt(state, 'a', T0);
    expect(runsOut).toBe(T0 + (months + 1) * MONTH);
    const quiet = advance(world, state, T0 + months * MONTH + 1000);
    expect(quiet.events.filter((e) => e.kind === PASSENGERS_WOKEN_EVENT)).toEqual([]);
    expect(passengersOf(quiet.state, 'a').cryo).toBe(2500);
    const woke = advance(world, quiet.state, T0 + (months + 1) * MONTH + 1000);
    const event = woke.events.find((e) => e.kind === PASSENGERS_WOKEN_EVENT);
    // The 0.5 kg left covers some: the rest wake in groups of 50.
    const covered = Math.floor(0.5 / cryoPerMonth());
    const group = tuning.survival.cryo.value.wakeGroup;
    const expected = Math.ceil((2500 - covered) / group) * group;
    expect(event?.data).toMatchObject({ count: expected, reason: 'nt-7' });
    expect(passengersOf(woke.state, 'a')).toMatchObject({ cryo: 2500 - expected, awake: expected });
    // Everyone woken eats.
    expect(awakeHeadcount(woke.state, 'a')).toBe(90 + expected);
    expect(foodRate(woke.state, 'a')).toBe((90 + expected) * PER_PERSON);
  });

  it('wakes everyone and stops paying when the NT-7 is gone', () => {
    const state = withNt7('cryo-none', 0);
    const done = advance(world, state, T0 + MONTH + 1000);
    expect(passengersOf(done.state, 'a')).toMatchObject({ cryo: 0, awake: 2500 });
    expect(done.state.timers.some((t) => t.kind === CRYO_UPKEEP_TIMER)).toBe(false);
  });
});

describe('waking and returning (0062 92e)', () => {
  it('wakes on command, even into a shortage', () => {
    const state = withNt7('cryo-wake', 100, 100);
    const woke = must(world, state, { type: 'wake-passengers', count: 200 }, T0);
    expect(passengersOf(woke.state, 'a')).toMatchObject({ cryo: 2300, awake: 200 });
    expect(foodRate(woke.state, 'a')).toBe(290 * PER_PERSON);
    const tooMany = send(world, state, { type: 'wake-passengers', count: 3000 }, T0);
    expect(tooMany.ok || tooMany.rejection.message).toBe('Only 2500 passengers are asleep.');
  });

  it('returns woken passengers to cryo while there’s NT-7 for a month of them', () => {
    const state = withNt7('cryo-return', 100);
    const woke = must(world, state, { type: 'wake-passengers', count: 300 }, T0).state;
    const back = must(world, woke, { type: 'return-to-cryo', count: 100 }, T0 + 1000);
    expect(passengersOf(back.state, 'a')).toMatchObject({ cryo: 2300, awake: 200 });
    expect(availableNutrillium(back.state, 'a', 'nt-7', T0 + 1000)).toBeCloseTo(
      100 - 100 * cryoPerMonth(),
      6,
    );
    const broke = withNt7('cryo-return-broke', 0);
    const awake = advance(world, broke, T0 + MONTH + 1000).state;
    const refused = send(world, awake, { type: 'return-to-cryo', count: 10 }, T0 + MONTH + 2000);
    expect(refused.ok || refused.rejection.message).toBe(
      'Not enough NT-7 to keep them in cryostasis.',
    );
  });

  it('never wakes into starvation by standing order: it holds the wave until food covers it', () => {
    // Food for everyone awake for well over a game year: the order wakes its wave.
    const fed = withNt7('cryo-order-fed', 100, 200 * PER_PERSON * 2);
    const ordered = must(world, fed, { type: 'set-wake-order', perMonth: 50 }, T0).state;
    const month = advance(world, ordered, T0 + MONTH + 1000);
    expect(month.events.find((e) => e.kind === PASSENGERS_WOKEN_EVENT)?.data).toMatchObject({
      count: 50,
      reason: 'order',
    });

    // Food for a few months only: the order holds, every month, over weeks offline.
    const short = withNt7('cryo-order-short', 100, 90 * PER_PERSON * 0.5);
    const holding = must(world, short, { type: 'set-wake-order', perMonth: 50 }, T0).state;
    const weeks = advance(world, holding, T0 + 21 * MS_PER_DAY);
    expect(
      weeks.events.filter(
        (e) =>
          e.kind === PASSENGERS_WOKEN_EVENT && (e.data as { reason?: string }).reason === 'order',
      ),
    ).toEqual([]);
    expect(weeks.events.some((e) => e.kind === WAKE_ORDER_HELD_EVENT)).toBe(true);
  }, 60_000);

  it('makes sleepers restless after founding: a small ambient favor cost each month', () => {
    const founded = defineTimerKinds({
      ...rules.timerKinds,
      ...cryoTimerKinds({ founded: () => true }),
    });
    const state = withNt7('cryo-restless', 100);
    const before = state.favor['a']?.log.length ?? 0;
    const done = advance({ ...world, timerKinds: founded }, state, T0 + MONTH + 1000);
    const log = done.state.favor['a']?.log ?? [];
    expect(log.length).toBeGreaterThan(before);
    expect(log.at(-1)?.reason).toBe('restless-cryo');
  });
});
