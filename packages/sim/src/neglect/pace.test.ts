// Neglect decay's pace across absences (AR-0100; 0010, 0096 Y5, Q117): with a stand-in holdings
// hook generous enough never to run out, an absence of 1 day loses nothing, 1 week loses 3
// holdings and 4 weeks loses 13, as the tuned grace period (3 days) and pace (2 game years, about
// 2 real days) say. Ownerless Commanders decay the same; a returning player stops it. Each case is
// one advance across the whole gap, so the catch-up path is what's tested.

import { withoutFoodClock } from '../testing/departments-kit.js';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { changeKind, changesFor, defineChangeKinds, recordChange } from '../changes/index.js';
import { placeCommanders, recordActivity } from '../commanders/index.js';
import { HEAD_TIMER_KINDS } from '../departments/index.js';
import { createGalaxyState, type GalaxyState } from '../galaxy/index.js';
import { rootSeed } from '../seed/index.js';
import { MS_PER_DAY, toRealMs } from '../time/index.js';
import { advanceTo, defineTimerKinds } from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import {
  NEGLECT_DECAY_EVENT,
  neglectTimerKinds,
  type NeglectHolding,
  type NeglectHook,
} from './index.js';

const T0 = 1_767_225_600_000;
const GRACE = toRealMs(tuning.lifecycle.neglectGracePeriod.value);
const PACE = toRealMs(tuning.lifecycle.neglectDecayPace.value);
const DAY = MS_PER_DAY;
const WEEK = 7 * DAY;
const A = 'commander-a';

/** More holdings than four weeks can take, strongest last, and the home world. */
const HOLDINGS: readonly NeglectHolding[] = [
  { id: 'home', holdStrength: 0, homeWorld: true },
  ...Array.from({ length: 30 }, (_, i) => ({
    id: `holding-${String(i).padStart(2, '0')}`,
    holdStrength: i,
    homeWorld: false,
  })),
];

const changeKinds = defineChangeKinds({
  lost: changeKind(z.object({}), (entity) => entity),
});
const pathOf = (id: string) => `holding:${id}`;
const isLost = (state: GalaxyState, id: string) => changesFor(state, pathOf(id)).length > 0;

const STAND_IN: NeglectHook = {
  holdingsOf: (state) => HOLDINGS.filter((h) => !isLost(state, h.id)),
  lose: (state, _commanderId, holdingId, { now }) => {
    const recorded = recordChange(
      state,
      { entity: pathOf(holdingId), kind: 'lost', data: {} },
      now,
      changeKinds,
    );
    if (!recorded.ok) throw new Error(recorded.error.message);
    return { state: recorded.value.state, events: [] };
  },
};
// Placed Commanders' heads leave in time too (AR-0106).
const kinds = defineTimerKinds({ ...neglectTimerKinds(STAND_IN), ...HEAD_TIMER_KINDS });

function galaxy(ownerless = false): GalaxyState {
  const state = withoutFoodClock(
    placeCommanders(createGalaxyState(rootSeed('neglect-pace'), 1, T0), [A], T0),
  );
  const a = state.commanders[A];
  if (!ownerless || a === undefined) return state;
  return {
    ...state,
    commanders: { ...state.commanders, [A]: { ...a, status: 'ownerless', ownerlessSince: T0 } },
  };
}

function advance(state: GalaxyState, to: number) {
  const advanced = advanceTo(state, to, kinds);
  if (!advanced.ok) throw new Error(advanced.error.message);
  return advanced;
}

const lost = (state: GalaxyState) => HOLDINGS.filter((h) => isLost(state, h.id)).map((h) => h.id);

/** Holdings an absence of `gap` takes at the tuned grace and pace: one at grace, then one a pace. */
const expectedLosses = (gap: number) => (gap < GRACE ? 0 : Math.floor((gap - GRACE) / PACE) + 1);

const ABSENCES = [
  { name: '1 day', gap: DAY, losses: 0 },
  { name: '1 week', gap: WEEK, losses: 3 },
  { name: '4 weeks', gap: 4 * WEEK, losses: 13 },
] as const;

describe('neglect decay pace (AR-0100)', () => {
  it('is tuned to a 3-day grace period and about 2 real days a step', () => {
    expect(GRACE).toBe(3 * DAY);
    expect(PACE).toBe(2 * DAY);
  });

  for (const ownerless of [false, true]) {
    const who = ownerless ? 'an ownerless Commander' : 'an absent player';
    for (const { name, gap, losses } of ABSENCES) {
      it(`takes ${losses} holdings from ${who} over ${name}, weakest first, at the tuned times`, () => {
        expect(expectedLosses(gap)).toBe(losses);
        const advanced = advance(galaxy(ownerless), T0 + gap);
        expect(lost(advanced.state)).toEqual(
          HOLDINGS.slice(1, 1 + losses).map((holding) => holding.id),
        );
        const steps = advanced.events.filter((e) => e.kind === NEGLECT_DECAY_EVENT);
        expect(steps.map((e) => e.at)).toEqual(
          Array.from({ length: losses }, (_, i) => T0 + GRACE + i * PACE),
        );
        expect(isLost(advanced.state, 'home')).toBe(false);
      });
    }
  }

  it('stops when the player returns, and stays stopped while they keep playing', () => {
    const back = T0 + 10 * DAY;
    let state = advance(galaxy(), back).state;
    const lostWhileAway = lost(state);
    expect(lostWhileAway).toHaveLength(expectedLosses(10 * DAY)); // days 3, 5, 7 and 9
    state = recordActivity(state, A, back);
    // A daily visit for the rest of the four weeks: nothing more is lost.
    for (let day = 11; day <= 28; day++) {
      state = recordActivity(advance(state, T0 + day * DAY).state, A, T0 + day * DAY);
    }
    expect(lost(state)).toEqual(lostWhileAway);
  });

  it('resumes after a fresh grace period if the player leaves again', () => {
    const back = T0 + 10 * DAY;
    const returned = recordActivity(advance(galaxy(), back).state, A, back);
    const before = lost(returned).length;
    // Gone again from day 10: the next loss waits until day 13.
    expect(lost(advance(returned, back + GRACE - 1).state)).toHaveLength(before);
    expect(lost(advance(returned, back + GRACE).state)).toHaveLength(before + 1);
    expect(lost(advance(returned, back + 4 * WEEK).state)).toHaveLength(
      before + expectedLosses(4 * WEEK),
    );
  });
});
