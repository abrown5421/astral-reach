// The favor year (AR-0123; 0079 63e, 63f, 0099 F5): prosperity, integration and the underground,
// over long gaps, the same however catch-up is sliced; and the timer runs only while needed.

import { describe, expect, it } from 'vitest';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { defineTimerKinds } from '../timers/index.js';
import { gameYears, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import {
  applyFavorChanges,
  CONQUERED_INTEGRATED_EVENT,
  emergeFaction,
  FAVOR_YEAR_TIMER,
  favorOf,
  favorWith,
  favorYearTimerKinds,
  goUnderground,
  UNDERGROUND_WON_OVER_EVENT,
  undergroundOf,
  type NeedsProvider,
} from './index.js';

const rules = gameRules({ dev: false });
const YEAR = toRealMs(gameYears(1));

/** The game's timers, with a needs provider in place of the empty one. */
function worldWith(needs: NeedsProvider): DepartmentsWorld {
  return {
    system: rules.tasks,
    commands: rules.commands,
    timerKinds: defineTimerKinds({ ...rules.timerKinds, ...favorYearTimerKinds(needs) }),
  };
}
const world = worldWith(() => null);

const set = (state: GalaxyState, holderId: string, delta: number, now = T0) =>
  applyFavorChanges(state, 'a', [{ holderId, delta }], {
    source: 'deliberate',
    reason: 'test',
    now,
  }).state;

const yearTimers = (state: GalaxyState) => state.timers.filter((t) => t.kind === FAVOR_YEAR_TIMER);

describe('prosperity (0099 F5)', () => {
  it('raises every internal faction by 1 a year while needs are met at 80% or more', () => {
    expect(tuning.favor.prosperityGain.value).toBe(1);
    expect(tuning.favor.prosperityNeedsMet.value).toBe(0.8);
    // A conquered people starts the favor year; the Crew and Loyalists sit at their rest point.
    let state = emergeFaction(departmentsGalaxy('prosper'), 'a', 'conquest', T0).state;
    state = set(state, 'crew', -10);
    state = set(state, 'ari-loyalists', -10);
    const met = advance(
      worldWith(() => 0.8),
      state,
      T0 + YEAR,
    ).state;
    const short = advance(
      worldWith(() => 0.79),
      state,
      T0 + YEAR,
    ).state;
    expect(favorWith(met, 'a', 'crew', T0 + YEAR)).toBeCloseTo(51, 9);
    expect(favorWith(short, 'a', 'crew', T0 + YEAR)).toBeCloseTo(50, 9);
    expect(favorOf(met, 'a').log.at(-1)).toMatchObject({ source: 'ambient', reason: 'prosperity' });
  });

  it('measures nothing before needs exist: no favor year runs without something to track', () => {
    expect(yearTimers(departmentsGalaxy('idle'))).toEqual([]);
    const conquered = emergeFaction(departmentsGalaxy('idle'), 'a', 'conquest', T0).state;
    expect(yearTimers(conquered)).toHaveLength(1);
  });
});

/** Needs always met: prosperity keeps a Friendly people Friendly against fading. */
const prosperous = worldWith(() => 1);

/** Commander a with a conquered people raised to 100 (Allied). */
function conqueredAllied(): GalaxyState {
  const state = emergeFaction(departmentsGalaxy('integrate'), 'a', 'conquest', T0).state;
  return set(state, 'conquered-1', 80);
}

describe('integration (0099 F5)', () => {
  it('merges a conquered people after 30 game years at Friendly or better, with an event', () => {
    expect(tuning.favor.integrationTime.value).toBe(gameYears(30));
    const state = conqueredAllied();
    const at29 = advance(prosperous, state, T0 + 29 * YEAR);
    expect(Object.keys(favorOf(at29.state, 'a').holders)).toContain('conquered-1');
    // Counted from the first yearly check that found it Friendly (year 1): done at year 31.
    const at31 = advance(prosperous, state, T0 + 31 * YEAR);
    expect(Object.keys(favorOf(at31.state, 'a').holders)).not.toContain('conquered-1');
    expect(at31.events.filter((e) => e.kind === CONQUERED_INTEGRATED_EVENT)).toEqual([
      expect.objectContaining({ data: { holderId: 'conquered-1' } }),
    ]);
  });

  it('is the same in one advance or year by year', () => {
    const state = conqueredAllied();
    const once = advance(prosperous, state, T0 + 31 * YEAR);
    let stepped = state;
    const events = [];
    for (let year = 1; year <= 31; year++) {
      const step = advance(prosperous, stepped, T0 + year * YEAR);
      stepped = step.state;
      events.push(...step.events);
    }
    expect(stepped.favor).toEqual(once.state.favor);
    expect(events.map((e) => e.kind)).toEqual(once.events.map((e) => e.kind));
  });

  it('restarts the count when the people fall below Friendly', () => {
    const state = advance(prosperous, conqueredAllied(), T0 + 20 * YEAR).state;
    expect(favorOf(state, 'a').holders['conquered-1']?.friendlySince).toBe(T0 + YEAR);
    // Without prosperity it fades below Friendly within a few years; the count starts again.
    const faded = advance(world, state, T0 + 31 * YEAR).state;
    expect(favorOf(faded, 'a').holders['conquered-1']?.friendlySince).toBeUndefined();
    expect(Object.keys(favorOf(faded, 'a').holders)).toContain('conquered-1');
  });
});

describe('the underground (0099 F5)', () => {
  it('shrinks by 3% of its share a year, and weighs its share', () => {
    const formed = goUnderground(departmentsGalaxy('underground'), 'a', T0);
    expect(undergroundOf(formed.state, 'a')).toEqual({ since: T0, share: 1 });
    expect(yearTimers(formed.state)).toHaveLength(1);
    // The Loyalists at Neutral: no winning over, just shrinking.
    const neutral = set(formed.state, 'ari-loyalists', -10);
    const later = advance(world, neutral, T0 + 10 * YEAR).state;
    expect(undergroundOf(later, 'a')?.share).toBeCloseTo(0.97 ** 10, 9);
  });

  it('is won over after 14 game years at Friendly or better, ending peacefully', () => {
    expect(tuning.favor.undergroundWinOverTime.value).toBe(gameYears(14));
    // The Loyalists at 100 fade, but stay Friendly for the 14 years it takes.
    const raised = set(departmentsGalaxy('win-over'), 'ari-loyalists', 40);
    const state = goUnderground(raised, 'a', T0).state;
    const at13 = advance(world, state, T0 + 13 * YEAR);
    expect(undergroundOf(at13.state, 'a')).toBeDefined();
    const at15 = advance(world, state, T0 + 15 * YEAR);
    expect(undergroundOf(at15.state, 'a')).toBeUndefined();
    expect(Object.keys(favorOf(at15.state, 'a').holders)).not.toContain('ari-loyalists');
    expect(at15.events.map((e) => e.kind)).toContain(UNDERGROUND_WON_OVER_EVENT);
    // Nothing left to track: the favor year stops.
    expect(yearTimers(at15.state)).toEqual([]);
  });
});
