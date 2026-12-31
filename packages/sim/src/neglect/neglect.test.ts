// Neglect decay (AR-0097) with a stand-in holdings hook: no decay inside the grace period, one
// holding per step at the decay pace afterward (weakest first, never the home world), activity
// cancelling pending steps, ownerless Commanders decaying the same, and the same result however
// time is sliced, across gaps of days and weeks (the catch-up harness, AR-0011).

import { withoutFoodClock } from '../testing/departments-kit.js';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { changeKind, changesFor, defineChangeKinds, recordChange } from '../changes/index.js';
import { placeCommanders, recordActivity } from '../commanders/index.js';
import { defineCommand, defineCommandRegistry } from '../commands/index.js';
import { HEAD_TIMER_KINDS } from '../departments/index.js';
import { createGalaxyState, type GalaxyState } from '../galaxy/index.js';
import { rootSeed } from '../seed/index.js';
import { gameYears, MS_PER_DAY, MS_PER_HOUR, toRealMs } from '../time/index.js';
import {
  advanceTo,
  defineTimerKinds,
  scheduleTimer,
  timerKind,
  type TimerKinds,
} from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import { compareCatchUp, runCatchUp, type CatchUpScript } from '../testing/catch-up.js';
import {
  ensureNeglectWatch,
  hasNeglectWatch,
  NEGLECT_DECAY_EVENT,
  neglectTimerKinds,
  NO_HOLDINGS,
  weakestHolding,
  type NeglectHolding,
  type NeglectHook,
} from './index.js';

const T0 = 1_767_225_600_000;
const GRACE = toRealMs(tuning.lifecycle.neglectGracePeriod.value);
const PACE = toRealMs(tuning.lifecycle.neglectDecayPace.value);
const WEEK = 7 * MS_PER_DAY;
const A = 'commander-a';
const B = 'commander-b';

// ---- The stand-in hook: fixed holdings per Commander; a lost one gets a `lost` change. ----

const HOLDINGS: Readonly<Record<string, readonly NeglectHolding[]>> = {
  [A]: [
    { id: 'a-home', holdStrength: 1, homeWorld: true },
    { id: 'a-core', holdStrength: 9 },
    { id: 'a-mid', holdStrength: 5 },
    { id: 'a-rim-2', holdStrength: 2 },
    { id: 'a-rim-1', holdStrength: 2 },
  ].map((h) => ({ homeWorld: false, ...h })),
  [B]: [{ id: 'b-home', holdStrength: 1, homeWorld: true }],
};

const changeKinds = defineChangeKinds({
  lost: changeKind(z.object({ step: z.number().int() }), (entity) => entity),
});
const holdingPath = (id: string) => `holding:${id}`;
const isLost = (state: GalaxyState, id: string) => changesFor(state, holdingPath(id)).length > 0;

/** Every call to `lose`, to check the home world is never asked for. */
const asked: string[] = [];

const STAND_IN: NeglectHook = {
  holdingsOf: (state, commanderId) =>
    (HOLDINGS[commanderId] ?? []).filter((holding) => !isLost(state, holding.id)),
  lose: (state, commanderId, holdingId, { now }) => {
    asked.push(holdingId);
    const holding = HOLDINGS[commanderId]?.find((h) => h.id === holdingId);
    if (holding === undefined || holding.homeWorld) {
      throw new Error(`Asked to lose ${holdingId}, which may not be lost.`);
    }
    const recorded = recordChange(
      state,
      { entity: holdingPath(holdingId), kind: 'lost', data: { step: 0 } },
      now,
      changeKinds,
    );
    if (!recorded.ok) throw new Error(recorded.error.message);
    return { state: recorded.value.state, events: [{ kind: 'holding-lost', data: { holdingId } }] };
  },
};

// A Commander's own timer that keeps running while they're away (0010): a daily tick.
const kinds: TimerKinds = defineTimerKinds({
  ...neglectTimerKinds(STAND_IN),
  // Placed Commanders' heads leave in time (AR-0106).
  ...HEAD_TIMER_KINDS,
  tick: timerKind(z.null(), (state, timer, { now }) => {
    const next = scheduleTimer(
      state,
      { kind: 'tick', duration: gameYears(1), owner: timer.owner },
      now,
      kinds,
    );
    if (!next.ok) throw new Error(next.error.message);
    return { state: next.state, events: [{ kind: 'tick' }] };
  }),
});

// A stand-in for any command: the API's command path records activity for it (AR-0096).
const commands = defineCommandRegistry([
  defineCommand('act', {}, (state, _command, { now, commanderId }) => ({
    state: recordActivity(state, commanderId, now),
    events: [],
  })),
]);

/** A galaxy with Commanders A and B placed at T0 (so their decay chains run), A with a tick. */
function galaxy(options: { ownerlessA?: boolean } = {}): GalaxyState {
  let state = withoutFoodClock(
    placeCommanders(createGalaxyState(rootSeed('neglect'), 1, T0), [A, B], T0),
  );
  if (options.ownerlessA === true) {
    const a = state.commanders[A];
    if (a === undefined) throw new Error('no A');
    const ownerless = { ...a, status: 'ownerless' as const, ownerlessSince: T0 };
    state = { ...state, commanders: { ...state.commanders, [A]: ownerless } };
  }
  const ticking = scheduleTimer(
    state,
    { kind: 'tick', duration: gameYears(1), owner: A },
    T0,
    kinds,
  );
  if (!ticking.ok) throw new Error(ticking.error.message);
  return ticking.state;
}

function advance(state: GalaxyState, to: number) {
  const advanced = advanceTo(state, to, kinds);
  if (!advanced.ok) throw new Error(advanced.error.message);
  return advanced;
}

const lostOf = (state: GalaxyState, commanderId: string) =>
  (HOLDINGS[commanderId] ?? []).filter((h) => isLost(state, h.id)).map((h) => h.id);

const decayEvents = (events: readonly { kind: string; data: unknown; at: number }[]) =>
  events
    .filter((e) => e.kind === NEGLECT_DECAY_EVENT)
    .map((e) => ({ at: e.at, ...(e.data as object) }));

describe('weakestHolding', () => {
  it('picks the lowest hold strength, then the lowest ID, never the home world', () => {
    expect(weakestHolding(HOLDINGS[A] ?? [])?.id).toBe('a-rim-1');
    expect(weakestHolding(HOLDINGS[B] ?? [])).toBeUndefined();
    expect(weakestHolding([])).toBeUndefined();
  });
});

describe('neglect decay (AR-0097)', () => {
  it('starts a decay chain for every placed Commander, first due when the grace period ends', () => {
    const state = galaxy();
    for (const id of [A, B]) {
      expect(hasNeglectWatch(state, id)).toBe(true);
      const timer = state.timers.find((t) => t.kind === 'neglect-decay' && t.owner === id);
      expect(timer && timer.startedAt + timer.duration).toBe(T0 + GRACE);
    }
    // One chain per Commander: ensuring again changes nothing.
    expect(ensureNeglectWatch(state, A, T0 + 5)).toBe(state);
  });

  it('takes nothing inside the grace period', () => {
    const { state, events } = advance(galaxy(), T0 + GRACE - 1);
    expect(lostOf(state, A)).toEqual([]);
    expect(decayEvents(events)).toEqual([]);
  });

  it('takes one holding per step at the decay pace, weakest first, then stops at the home world', () => {
    asked.length = 0;
    const { state, events } = advance(galaxy(), T0 + GRACE + 2 * PACE);
    expect(decayEvents(events)).toEqual([
      { at: T0 + GRACE, commanderId: A, holdingId: 'a-rim-1', step: 1 },
      { at: T0 + GRACE + PACE, commanderId: A, holdingId: 'a-rim-2', step: 2 },
      { at: T0 + GRACE + 2 * PACE, commanderId: A, holdingId: 'a-mid', step: 3 },
    ]);
    // The hook's own events follow each step's; the owner sees both (AR-0098).
    expect(events.filter((e) => e.kind === 'holding-lost').map((e) => e.commanderId)).toEqual([
      A,
      A,
      A,
    ]);

    // Weeks later: everything but the home world is gone, and the chain has stopped.
    const later = advance(state, T0 + 8 * WEEK);
    expect(lostOf(later.state, A)).toEqual(['a-core', 'a-mid', 'a-rim-2', 'a-rim-1']);
    expect(isLost(later.state, 'a-home')).toBe(false);
    expect(hasNeglectWatch(later.state, A)).toBe(false);
    expect(asked).not.toContain('a-home');
    expect(asked).not.toContain('b-home');
    // B only ever had a home world: never asked to lose anything, and its chain stopped too.
    expect(hasNeglectWatch(later.state, B)).toBe(false);
  });

  it('keeps an absent civilization running: its other timers continue', () => {
    const { events } = advance(galaxy(), T0 + 2 * WEEK);
    expect(events.filter((e) => e.kind === 'tick')).toHaveLength(14);
  });

  it('decays ownerless Commanders the same way', () => {
    const live = advance(galaxy(), T0 + 3 * WEEK);
    const ownerless = advance(galaxy({ ownerlessA: true }), T0 + 3 * WEEK);
    expect(decayEvents(ownerless.events)).toEqual(decayEvents(live.events));
    expect(lostOf(ownerless.state, A)).toEqual(lostOf(live.state, A));
  });

  it('cancels pending steps on activity; what was lost stays lost; decay resumes after a new grace period', () => {
    const actAt = T0 + GRACE + PACE / 2; // after the first step
    const run = runCatchUp(
      {
        name: 'activity',
        start: galaxy(),
        commands,
        timerKinds: kinds,
        script: [{ at: actAt, commanderId: A, command: { type: 'act' } }],
        target: actAt + GRACE + PACE,
      },
      { kind: 'single' },
    );
    expect(decayEvents(run.events)).toEqual([
      { at: T0 + GRACE, commanderId: A, holdingId: 'a-rim-1', step: 1 },
      // No step at T0 + GRACE + PACE: the activity cancelled it. The count starts again too.
      { at: actAt + GRACE, commanderId: A, holdingId: 'a-rim-2', step: 1 },
      { at: actAt + GRACE + PACE, commanderId: A, holdingId: 'a-mid', step: 2 },
    ]);
    expect(run.state.commanders[A]?.lastActivityAt).toBe(actAt);
  });

  it('restarts a stopped chain on the next activity', () => {
    const stopped = advance(galaxy(), T0 + 8 * WEEK).state;
    expect(hasNeglectWatch(stopped, B)).toBe(false);
    const back = recordActivity(stopped, B, T0 + 8 * WEEK);
    expect(hasNeglectWatch(back, B)).toBe(true);
  });

  it('gives the same result in one big advance or many small ones, over days and weeks', () => {
    const script: CatchUpScript = {
      name: 'neglect',
      start: galaxy(),
      commands,
      timerKinds: kinds,
      script: [
        { at: T0 + 2 * MS_PER_DAY, commanderId: B, command: { type: 'act' } },
        { at: T0 + GRACE + 3 * PACE + 17, commanderId: A, command: { type: 'act' } },
        { at: T0 + 4 * WEEK, commanderId: B, command: { type: 'act' } },
      ],
      target: T0 + 9 * WEEK,
    };
    const { runs, differences } = compareCatchUp(script, [
      { kind: 'single' },
      { kind: 'every', ms: MS_PER_HOUR },
      { kind: 'every', ms: MS_PER_DAY },
      { kind: 'random', seed: 'neglect', minMs: 1, maxMs: 3 * MS_PER_DAY },
    ]);
    expect(differences).toEqual([]);
    expect(lostOf(runs[0]?.state as GalaxyState, A)).toHaveLength(4);
  });

  it('loses nothing with the real hook until holdings exist', () => {
    const real = defineTimerKinds({ ...neglectTimerKinds(NO_HOLDINGS), ...HEAD_TIMER_KINDS });
    const advanced = advanceTo(galaxy(), T0 + 4 * WEEK, { ...real, tick: kinds['tick'] as never });
    expect(advanced.ok && decayEvents(advanced.events)).toEqual([]);
  });
});
