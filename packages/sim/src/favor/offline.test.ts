// The offline favor floor (AR-0125; 0049, 0099 F4, F5): ambient losses while away stop at the
// floors, over days and weeks; deliberate losses don't; the floor lifts 12 real hours after return.

import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { recordVisit } from '../commanders/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameRules } from '../rules/index.js';
import {
  advance,
  departmentsGalaxy,
  T0,
  type DepartmentsWorld,
} from '../testing/departments-kit.js';
import { gameDays, MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE } from '../time/index.js';
import { defineTimerKinds, scheduleTimer, timerKind } from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import {
  applyFavorChanges,
  emergeFaction,
  FAVOR_HELD_BACK_EVENT,
  favorOf,
  favorWith,
  offlineFloorApplies,
  OFFLINE_FLOORS,
  peopleFavor,
} from './index.js';

const rules = gameRules({ dev: false });

/** A stand-in for later systems' ambient losses: every 30 game days (about 2 real hours), −10 with every faction. */
const DRAIN = 'test-ambient-drain';
const drainKinds = defineTimerKinds({
  [DRAIN]: timerKind(z.null(), (state, timer, { now }) => {
    const commanderId = timer.owner as string;
    const changes = Object.entries(favorOf(state, commanderId).holders)
      .filter(([, r]) => r.kind === 'internal-faction')
      .map(([holderId]) => ({ holderId, delta: -10 }));
    const changed = applyFavorChanges(state, commanderId, changes, {
      source: 'ambient',
      reason: 'test-drain',
      now,
    });
    const next = scheduleTimer(
      changed.state,
      { kind: DRAIN, duration: gameDays(30), payload: null, owner: commanderId },
      now,
      drainKinds,
    );
    if (!next.ok) throw new Error(next.error.message);
    return { state: next.state, events: changed.events };
  }),
});
const world: DepartmentsWorld = {
  system: rules.tasks,
  commands: rules.commands,
  timerKinds: defineTimerKinds({ ...rules.timerKinds, ...drainKinds }),
};

/** Commander a with the Guard and Guilds too, a drain running, last seen at T0. */
function draining(): GalaxyState {
  let state = departmentsGalaxy('offline-floor');
  state = emergeFaction(state, 'a', 'first-defense-force', T0).state;
  state = emergeFaction(state, 'a', 'first-industrial-jobs', T0).state;
  const scheduled = scheduleTimer(
    state,
    { kind: DRAIN, duration: gameDays(30), payload: null, owner: 'a' },
    T0,
    drainKinds,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  return scheduled.state;
}

const factions = (state: GalaxyState, at: number) =>
  Object.entries(favorOf(state, 'a').holders)
    .filter(([, r]) => r.kind === 'internal-faction')
    .map(([id]) => favorWith(state, 'a', id, at) as number);

describe('the offline floor (0099 F5)', () => {
  it('holds ambient losses at the floors over a day, a week and three weeks away', () => {
    expect(OFFLINE_FLOORS).toEqual({ combined: 28.57, faction: 14.29 });
    expect(tuning.favor.offlineFloorLiftsAfter.value).toBe(12 * MS_PER_HOUR);
    for (const days of [1, 7, 21]) {
      const at = T0 + days * MS_PER_DAY;
      const away = advance(world, draining(), at);
      expect(peopleFavor(away.state, 'a', at)).toBeGreaterThanOrEqual(
        OFFLINE_FLOORS.combined - 1e-9,
      );
      for (const v of factions(away.state, at)) {
        expect(v).toBeGreaterThanOrEqual(OFFLINE_FLOORS.faction - 1e-9);
      }
      expect(away.events.map((e) => e.kind)).toContain(FAVOR_HELD_BACK_EVENT);
    }
  });

  it('is the same however catch-up is sliced', () => {
    const at = T0 + 7 * MS_PER_DAY;
    const once = advance(world, draining(), at);
    let sliced = draining();
    for (let t = T0 + 6 * MS_PER_HOUR; t <= at; t += 6 * MS_PER_HOUR) {
      sliced = advance(world, sliced, t).state;
    }
    expect(sliced.favor).toEqual(once.state.favor);
  });

  it('never holds back deliberate losses', () => {
    const away = advance(world, draining(), T0 + 3 * MS_PER_DAY);
    const at = T0 + 3 * MS_PER_DAY;
    const crew = favorWith(away.state, 'a', 'crew', at) as number;
    const done = applyFavorChanges(away.state, 'a', [{ holderId: 'crew', delta: -10 }], {
      source: 'deliberate',
      reason: 'test',
      now: at,
    });
    expect(favorWith(done.state, 'a', 'crew', at)).toBeLessThan(crew);
    expect(done.events.map((e) => e.kind)).not.toContain(FAVOR_HELD_BACK_EVENT);
  });

  it('lifts once the Commander has been back for 12 real hours', () => {
    const back = T0 + 7 * MS_PER_DAY;
    let state = advance(world, draining(), back).state;
    state = recordVisit(state, 'a', back);
    expect(state.commanders['a']?.returnedAt).toBe(back);
    // Present, visiting every half hour.
    for (let t = back + 30 * MS_PER_MINUTE; t <= back + 13 * MS_PER_HOUR; t += 30 * MS_PER_MINUTE) {
      expect(offlineFloorApplies(state, 'a', t)).toBe(t - back < 12 * MS_PER_HOUR);
      state = recordVisit(advance(world, state, t).state, 'a', t);
    }
    expect(state.commanders['a']?.returnedAt).toBe(back);
    // Still present for six more hours: ambient losses now go through, below the floor.
    for (let t = back + 13.5 * MS_PER_HOUR; t <= back + 19 * MS_PER_HOUR; t += 30 * MS_PER_MINUTE) {
      state = recordVisit(advance(world, state, t).state, 'a', t);
    }
    const lowest = Math.min(...factions(state, back + 19 * MS_PER_HOUR));
    expect(lowest).toBeLessThan(OFFLINE_FLOORS.faction);
  });

  it('counts a return only after an hour or more away', () => {
    let state = recordVisit(draining(), 'a', T0 + 13 * MS_PER_HOUR);
    expect(state.commanders['a']?.returnedAt).toBe(T0 + 13 * MS_PER_HOUR);
    // Back less than 12 hours: the floor holds, present or away.
    expect(offlineFloorApplies(state, 'a', T0 + 13 * MS_PER_HOUR)).toBe(true);
    // A short gap is no absence: no new return.
    state = recordVisit(state, 'a', T0 + 13 * MS_PER_HOUR + 40 * MS_PER_MINUTE);
    expect(state.commanders['a']?.returnedAt).toBe(T0 + 13 * MS_PER_HOUR);
    // Away two hours: a new return.
    state = recordVisit(state, 'a', T0 + 16 * MS_PER_HOUR);
    expect(state.commanders['a']?.returnedAt).toBe(T0 + 16 * MS_PER_HOUR);
    expect(tuning.favor.awayAfter.value).toBe(MS_PER_HOUR);
    expect(tuning.favor.awayAfter.source).toEqual({ question: 'Q120' });
  });
});
