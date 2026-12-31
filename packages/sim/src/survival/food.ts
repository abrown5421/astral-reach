// Food (AR-0164; 0040, 0047, 0049, 0062 92e): everyone awake eats from the ship stores, about
// 250 kg a game year each. A real running cost, never punishing early.
//
// - Eating is worked out in closed form between changes: food at a moment is what was settled at
//   `asOf`, less the headcount's eating since. Anything that changes the headcount or the rate
//   settles first and reschedules after (`settleFood`, `rescheduleFood`).
// - A `food-runs-out` timer marks the moment the stores empty. From then, each `starvation` timer
//   takes some of those awake, until food comes in again or no one is left awake.
// - Each death costs favor with the Commander's own people. The losses are ambient, so the offline
//   floor holds them back while the Commander is away (AR-0125): starvation alone can't take a
//   Commander's people to collapse before they've had a chance to respond (0049).
// - Rationing is always available: everyone eats less, at a cost in favor (an ambient loss each
//   game month it runs) and in output (hunger slows every department's tasks, through morale).

import { z } from 'zod';
import { defineCommand, type EventInput } from '../commands/index.js';
import { departmentsOf } from '../departments/access.js';
import { removeCrew, transfersOf } from '../departments/crew.js';
import { STARTING_DEPARTMENT_IDS } from '../departments/schema.js';
import { applyFavorChanges, favorOf } from '../favor/change.js';
import { FACTION_PROFILES } from '../favor/factions.js';
import { internalFactionType } from '../favor/holders.js';
import type { CommanderId, GalaxyState } from '../galaxy/index.js';
import {
  cancelTimer,
  defineTimerKinds,
  scheduleTimer,
  timerKind,
  type TimerKinds,
} from '../timers/index.js';
import { gameYears, toGameDuration, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { storesOf, withStores } from './manifest.js';
import { passengersOf, withPassengers } from './passengers.js';

/** The timer that marks the moment the food runs out. */
export const FOOD_RUNS_OUT_TIMER = 'food-runs-out';
/** The timer that takes some of those awake while there's no food. */
export const STARVATION_TIMER = 'starvation';
/** The timer that charges rationing's favor cost each game month it runs. */
export const RATIONING_TIMER = 'rationing';

/** Event: the ship stores ran out of food. */
export const FOOD_RAN_OUT_EVENT = 'food-ran-out';
/** Event: people died for want of food. */
export const STARVATION_EVENT = 'starvation-deaths';
/** Event: rationing started or stopped. */
export const RATIONING_SET_EVENT = 'rationing-set';

/** Below this, food is float dust (kg). */
const DUST = 1e-6;
const YEAR_MS = toRealMs(gameYears(1));

/** Everyone awake aboard: the departments' crew, crew in transfer and woken passengers. */
export function awakeHeadcount(state: GalaxyState, commanderId: CommanderId): number {
  const own = departmentsOf(state, commanderId);
  const crew = own === undefined ? 0 : Object.values(own).reduce((sum, d) => sum + d.crew, 0);
  const moving = transfersOf(state, commanderId).reduce((sum, t) => sum + t.count, 0);
  // Injured crew are out of their departments but still eat (AR-0167).
  const injured = (state.injuries[commanderId]?.list ?? []).reduce((sum, i) => sum + i.count, 0);
  return crew + moving + injured + passengersOf(state, commanderId).awake;
}

/** kg of food eaten per game year at the current headcount and policy. */
export function foodRate(state: GalaxyState, commanderId: CommanderId): number {
  const { rationing } = storesOf(state, commanderId);
  const share = rationing ? tuning.survival.rationing.value.share : 1;
  return awakeHeadcount(state, commanderId) * tuning.survival.foodPerPerson.value * share;
}

/** kg of food in the ship stores at `at` (no earlier than when it was settled). */
export function foodAt(state: GalaxyState, commanderId: CommanderId, at: number): number {
  const stores = storesOf(state, commanderId);
  const years = Math.max(0, at - stores.asOf) / YEAR_MS;
  const left = stores.food - foodRate(state, commanderId) * years;
  return left <= DUST ? 0 : left;
}

/** When the food runs out at the current rate (epoch ms), or null if no one is eating. */
export function foodRunsOutAt(state: GalaxyState, commanderId: CommanderId): number | null {
  const stores = storesOf(state, commanderId);
  const rate = foodRate(state, commanderId);
  if (rate <= 0) return null;
  return stores.asOf + Math.ceil((stores.food / rate) * YEAR_MS);
}

/** The state with the food eaten up to `at` settled into the stores. */
export function settleFood(state: GalaxyState, commanderId: CommanderId, at: number): GalaxyState {
  const stores = storesOf(state, commanderId);
  if (at <= stores.asOf && state.stores[commanderId] !== undefined) return state;
  return withStores(state, commanderId, {
    ...stores,
    food: Math.round(foodAt(state, commanderId, at) * 1e6) / 1e6,
    asOf: Math.max(at, stores.asOf),
  });
}

function withoutFoodTimers(state: GalaxyState, commanderId: CommanderId): GalaxyState {
  let next = state;
  for (const timer of state.timers) {
    if (
      timer.owner === commanderId &&
      (timer.kind === FOOD_RUNS_OUT_TIMER || timer.kind === STARVATION_TIMER)
    ) {
      next = cancelTimer(next, timer.id).state;
    }
  }
  return next;
}

function schedule(
  state: GalaxyState,
  commanderId: CommanderId,
  kind: string,
  realMs: number,
  at: number,
): GalaxyState {
  const scheduled = scheduleTimer(
    state,
    { kind, duration: toGameDuration(Math.max(0, realMs)), owner: commanderId },
    at,
    FOOD_TIMER_KINDS,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  return scheduled.state;
}

/**
 * Settles the food at `at` and schedules what comes next: the moment it runs out, or, with the
 * stores already empty, the next starvation. Call after anything that changes food, the headcount
 * or the policy.
 */
export function rescheduleFood(
  state: GalaxyState,
  commanderId: CommanderId,
  at: number,
): GalaxyState {
  let next = withoutFoodTimers(settleFood(state, commanderId, at), commanderId);
  if (awakeHeadcount(next, commanderId) <= 0) return next;
  const { food } = storesOf(next, commanderId);
  if (food > 0) {
    const runsOut = foodRunsOutAt(next, commanderId);
    if (runsOut !== null) next = schedule(next, commanderId, FOOD_RUNS_OUT_TIMER, runsOut - at, at);
  } else {
    const interval = toRealMs(tuning.survival.starvation.value.interval);
    next = schedule(next, commanderId, STARVATION_TIMER, interval, at);
  }
  return next;
}

/** Adds food to the ship stores (hunting, trade) and reschedules. */
export function addFood(
  state: GalaxyState,
  commanderId: CommanderId,
  kg: number,
  at: number,
): GalaxyState {
  if (!(kg >= 0)) throw new Error(`Can't add ${String(kg)} kg of food.`);
  const settled = settleFood(state, commanderId, at);
  const stores = storesOf(settled, commanderId);
  return rescheduleFood(
    withStores(settled, commanderId, { ...stores, food: stores.food + kg }),
    commanderId,
    at,
  );
}

/**
 * Ambient favor losses with the Commander's own people for a shortage: `base` with every internal
 * faction, twice that with factions that object to shortages.
 */
export function shortageLoss(
  state: GalaxyState,
  commanderId: CommanderId,
  base: number,
  reason: string,
  now: number,
): { readonly state: GalaxyState; readonly events: readonly EventInput[] } {
  const changes = Object.entries(favorOf(state, commanderId).holders)
    .filter(([, record]) => record.kind === 'internal-faction')
    .map(([holderId]) => {
      const type = internalFactionType(holderId);
      const objects = type !== null && FACTION_PROFILES[type].objectsTo.includes('shortages');
      return { holderId, delta: -base * (objects ? 2 : 1) };
    });
  if (changes.length === 0 || base <= 0) return { state, events: [] };
  const changed = applyFavorChanges(state, commanderId, changes, {
    source: 'ambient',
    reason,
    now,
  });
  return { state: changed.state, events: changed.events };
}

/**
 * Takes `count` of those awake: woken passengers first (they have the least to do), then crew
 * from the departments with the most.
 */
export function killAwake(
  state: GalaxyState,
  commanderId: CommanderId,
  count: number,
): { readonly state: GalaxyState; readonly died: number } {
  const p = passengersOf(state, commanderId);
  const passengers = Math.min(p.awake, count);
  let next =
    passengers > 0
      ? withPassengers(state, commanderId, { ...p, awake: p.awake - passengers })
      : state;
  let died = passengers;
  for (let i = passengers; i < count; i++) {
    const own = departmentsOf(next, commanderId);
    if (own === undefined) break;
    const largest = STARTING_DEPARTMENT_IDS.reduce((best, id) =>
      own[id].crew > own[best].crew ? id : best,
    );
    if (own[largest].crew <= 0) break;
    next = removeCrew(next, commanderId, largest, 1).state;
    died += 1;
  }
  return { state: next, died };
}

const NoPayload = z.null();

/** The food timers. Register them in the game rules. */
export const FOOD_TIMER_KINDS: TimerKinds = defineTimerKinds({
  [FOOD_RUNS_OUT_TIMER]: timerKind(NoPayload, (state, timer, { now }) => {
    if (timer.owner === null) return { state, events: [] };
    const settled = settleFood(state, timer.owner, now);
    const events: EventInput[] = [];
    if (storesOf(settled, timer.owner).food <= 0) {
      events.push({ kind: FOOD_RAN_OUT_EVENT, data: {} });
    }
    return { state: rescheduleFood(settled, timer.owner, now), events };
  }),
  [STARVATION_TIMER]: timerKind(NoPayload, (state, timer, { now }) => {
    const owner = timer.owner;
    if (owner === null) return { state, events: [] };
    const settled = settleFood(state, owner, now);
    if (storesOf(settled, owner).food > 0)
      return { state: rescheduleFood(settled, owner, now), events: [] };
    const { share, perDeath } = tuning.survival.starvation.value;
    const awake = awakeHeadcount(settled, owner);
    const starved = killAwake(settled, owner, Math.max(1, Math.ceil(awake * share)));
    const events: EventInput[] = [];
    let next = starved.state;
    if (starved.died > 0) {
      events.push({ kind: STARVATION_EVENT, data: { died: starved.died } });
      const loss = shortageLoss(next, owner, perDeath * starved.died, 'starvation', now);
      next = loss.state;
      events.push(...loss.events);
    }
    return { state: rescheduleFood(next, owner, now), events };
  }),
  [RATIONING_TIMER]: timerKind(NoPayload, (state, timer, { now }) => {
    const owner = timer.owner;
    if (owner === null || !storesOf(state, owner).rationing) return { state, events: [] };
    const { favor, interval } = tuning.survival.rationing.value;
    const loss = shortageLoss(state, owner, favor, 'rationing', now);
    return {
      state: schedule(loss.state, owner, RATIONING_TIMER, toRealMs(interval), now),
      events: loss.events,
    };
  }),
});

/** `set-rationing`: starts or stops rationing (0062 92e: always available). */
export const setRationing = defineCommand(
  'set-rationing',
  { on: z.boolean() },
  (state, { on }, { commanderId, now }) => {
    const settled = settleFood(state, commanderId, now);
    const stores = storesOf(settled, commanderId);
    if (stores.rationing === on) return { state, events: [] };
    let next = withStores(settled, commanderId, { ...stores, rationing: on });
    for (const timer of next.timers) {
      if (timer.owner === commanderId && timer.kind === RATIONING_TIMER) {
        next = cancelTimer(next, timer.id).state;
      }
    }
    if (on) {
      const interval = toRealMs(tuning.survival.rationing.value.interval);
      next = schedule(next, commanderId, RATIONING_TIMER, interval, now);
    }
    next = rescheduleFood(next, commanderId, now);
    return {
      state: next,
      events: [
        {
          kind: RATIONING_SET_EVENT,
          data: { on, runsOutAt: foodRunsOutAt(next, commanderId) },
        },
      ],
    };
  },
);

/** The food commands. */
export const FOOD_COMMANDS = [setRationing] as const;
