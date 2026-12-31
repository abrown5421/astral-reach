// Cryostasis and waking (AR-0165; 0047 77c, 0049, 0062 92e, 0065 10g): NT-7 keeps the passengers
// asleep. When it runs out, they must be woken, and every waking passenger eats.
//
// - Upkeep is paid a game month ahead: at arrival and then each game month, the cryo bay takes a
//   month of NT-7 for everyone asleep, so the stock never reads more than is really there. If the
//   NT-7 can't cover them all, those it can't cover wake, in groups.
// - The Commander can wake passengers at any time, even into a shortage: that's a deliberate
//   choice. The standing wake order wakes up to its count each game month, but only when food
//   covers everyone awake for a game year after (0062 92e: never into starvation).
// - Woken passengers can go back to cryo while there's NT-7 for a month of their upkeep.
// - After founding, people left in cryo grow restless: a small, slow favor cost (a hook until E20).

import { z } from 'zod';
import { defineCommand, reject, type EventInput } from '../commands/index.js';
import type { CommanderId, GalaxyState } from '../galaxy/index.js';
import { availableNutrillium, takeNutrillium } from '../nutrillium/index.js';
import {
  defineTimerKinds,
  scheduleTimer,
  timerEndsAt,
  timerKind,
  type TimerKinds,
} from '../timers/index.js';
import { gameYears, toRealMs } from '../time/index.js';
import { tuning } from '../tuning/index.js';
import { awakeHeadcount, foodAt, rescheduleFood, settleFood, shortageLoss } from './food.js';
import { passengersOf, withPassengers } from './passengers.js';

/** The timer that pays the cryo bay's NT-7 a game month ahead. */
export const CRYO_UPKEEP_TIMER = 'cryo-upkeep';
/** Event: passengers woke (by command, by the standing order, or for want of NT-7). */
export const PASSENGERS_WOKEN_EVENT = 'passengers-woken';
/** Event: the standing wake order held back because food couldn't cover the wave. */
export const WAKE_ORDER_HELD_EVENT = 'wake-order-held';
/** Event: passengers went back to cryo. */
export const PASSENGERS_RETURNED_EVENT = 'passengers-returned';

/** What the cryo bay needs from systems built later. */
export interface CryoHooks {
  /** Whether the Commander has founded their home world (E20): then sleepers grow restless. */
  readonly founded: (state: GalaxyState, commanderId: CommanderId) => boolean;
}

/** Before E20, no one has founded. */
export const NO_FOUNDING: CryoHooks = { founded: () => false };

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** kg of NT-7 that keeps one passenger asleep for a game month. */
export function cryoPerMonth(): number {
  const { interval } = tuning.survival.cryo.value;
  return (tuning.survival.cryoBurn.value * interval) / gameYears(1);
}

/** Whether food covers everyone awake, plus `extra`, for the order's cover time. */
export function foodCovers(
  state: GalaxyState,
  commanderId: CommanderId,
  extra: number,
  at: number,
): boolean {
  const years = tuning.survival.cryo.value.coverYears;
  const need = (awakeHeadcount(state, commanderId) + extra) * tuning.survival.foodPerPerson.value;
  return foodAt(state, commanderId, at) >= need * years;
}

/** Wakes `count` passengers (no more than are asleep), settling food around the change. */
export function wakePassengers(
  state: GalaxyState,
  commanderId: CommanderId,
  count: number,
  at: number,
): { readonly state: GalaxyState; readonly woken: number } {
  const p = passengersOf(state, commanderId);
  const woken = Math.max(0, Math.min(p.cryo, Math.floor(count)));
  if (woken === 0) return { state, woken: 0 };
  const settled = settleFood(state, commanderId, at);
  const next = withPassengers(settled, commanderId, {
    ...p,
    cryo: p.cryo - woken,
    awake: p.awake + woken,
  });
  return { state: rescheduleFood(next, commanderId, at), woken };
}

function hasUpkeep(state: GalaxyState, commanderId: CommanderId): boolean {
  return state.timers.some((t) => t.kind === CRYO_UPKEEP_TIMER && t.owner === commanderId);
}

function scheduleUpkeep(state: GalaxyState, commanderId: CommanderId, at: number): GalaxyState {
  if (passengersOf(state, commanderId).cryo <= 0 || hasUpkeep(state, commanderId)) return state;
  const scheduled = scheduleTimer(
    state,
    {
      kind: CRYO_UPKEEP_TIMER,
      duration: tuning.survival.cryo.value.interval,
      owner: commanderId,
    },
    at,
    CRYO_TIMER_KINDS_BASE,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  return scheduled.state;
}

/**
 * Pays the cryo bay a game month ahead from the NT-7 stock. Those the NT-7 can't cover wake, in
 * groups (0047 77c). Returns the events.
 */
export function payCryo(
  state: GalaxyState,
  commanderId: CommanderId,
  at: number,
): { readonly state: GalaxyState; readonly events: readonly EventInput[] } {
  const p = passengersOf(state, commanderId);
  if (p.cryo <= 0) return { state, events: [] };
  const perMonth = cryoPerMonth();
  const have = availableNutrillium(state, commanderId, 'nt-7', at);
  const covered = Math.min(p.cryo, Math.floor(have / perMonth + 1e-9));
  const events: EventInput[] = [];
  let next = state;
  if (covered < p.cryo) {
    const group = tuning.survival.cryo.value.wakeGroup;
    const short = Math.min(p.cryo, Math.ceil((p.cryo - covered) / group) * group);
    const woke = wakePassengers(next, commanderId, short, at);
    next = woke.state;
    events.push({
      kind: PASSENGERS_WOKEN_EVENT,
      data: { count: woke.woken, reason: 'nt-7', asleep: passengersOf(next, commanderId).cryo },
    });
  }
  const asleep = passengersOf(next, commanderId).cryo;
  const cost = round6(Math.min(have, asleep * perMonth));
  if (cost > 0) next = takeNutrillium(next, commanderId, 'nt-7', cost, at);
  return { state: next, events };
}

/** The standing wake order's monthly wave, if food covers it. */
function runWakeOrder(
  state: GalaxyState,
  commanderId: CommanderId,
  at: number,
): { readonly state: GalaxyState; readonly events: readonly EventInput[] } {
  const p = passengersOf(state, commanderId);
  const wave = Math.min(p.wakeOrder, p.cryo);
  if (wave <= 0) return { state, events: [] };
  if (!foodCovers(state, commanderId, wave, at)) {
    return { state, events: [{ kind: WAKE_ORDER_HELD_EVENT, data: { count: wave } }] };
  }
  const woke = wakePassengers(state, commanderId, wave, at);
  return {
    state: woke.state,
    events: [
      {
        kind: PASSENGERS_WOKEN_EVENT,
        data: {
          count: woke.woken,
          reason: 'order',
          asleep: passengersOf(woke.state, commanderId).cryo,
        },
      },
    ],
  };
}

/** The cryo bay at arrival: the first month paid, the next upkeep scheduled. */
export function startCryo(state: GalaxyState, commanderId: CommanderId, at: number): GalaxyState {
  const paid = payCryo(state, commanderId, at);
  return scheduleUpkeep(paid.state, commanderId, at);
}

/** The cryo timer kinds, with the founding hook. Register them in the game rules. */
export function cryoTimerKinds(hooks: CryoHooks): TimerKinds {
  return defineTimerKinds({
    [CRYO_UPKEEP_TIMER]: timerKind(z.null(), (state, timer, { now }) => {
      const owner = timer.owner;
      if (owner === null) return { state, events: [] };
      const events: EventInput[] = [];
      const ordered = runWakeOrder(state, owner, now);
      events.push(...ordered.events);
      const paid = payCryo(ordered.state, owner, now);
      events.push(...paid.events);
      let next = paid.state;
      if (hooks.founded(next, owner) && passengersOf(next, owner).cryo > 0) {
        const restless = shortageLoss(
          next,
          owner,
          tuning.survival.cryo.value.restless,
          'restless-cryo',
          now,
        );
        next = restless.state;
        events.push(...restless.events);
      }
      return { state: scheduleUpkeep(next, owner, now), events };
    }),
  });
}

/** The kinds `scheduleUpkeep` checks against (the payload and kind don't depend on the hooks). */
const CRYO_TIMER_KINDS_BASE: TimerKinds = cryoTimerKinds(NO_FOUNDING);

/** When the next upkeep falls due (epoch ms), or null if no one is asleep. */
export function nextUpkeepAt(state: GalaxyState, commanderId: CommanderId): number | null {
  const timer = state.timers.find((t) => t.kind === CRYO_UPKEEP_TIMER && t.owner === commanderId);
  return timer === undefined ? null : timerEndsAt(timer);
}

/**
 * When the NT-7 stops covering everyone asleep (epoch ms): the upkeep after the last one the
 * stock can pay in full. Null if no one is asleep.
 */
export function nt7RunsOutAt(
  state: GalaxyState,
  commanderId: CommanderId,
  at: number,
): number | null {
  const { cryo } = passengersOf(state, commanderId);
  const next = nextUpkeepAt(state, commanderId);
  if (cryo <= 0 || next === null) return null;
  const months = Math.floor(
    availableNutrillium(state, commanderId, 'nt-7', at) / (cryo * cryoPerMonth()) + 1e-9,
  );
  return next + months * toRealMs(tuning.survival.cryo.value.interval);
}

/** `wake-passengers`: wakes passengers now, even into a shortage (a deliberate choice). */
export const wakePassengersCommand = defineCommand(
  'wake-passengers',
  { count: z.number().int().min(1).max(100_000) },
  (state, { count }, { commanderId, now }) => {
    const { cryo } = passengersOf(state, commanderId);
    if (cryo <= 0) return reject('NOT_ALLOWED', 'No one is asleep in cryostasis.');
    if (count > cryo) return reject('NOT_ALLOWED', `Only ${String(cryo)} passengers are asleep.`);
    const woke = wakePassengers(state, commanderId, count, now);
    return {
      state: woke.state,
      events: [
        {
          kind: PASSENGERS_WOKEN_EVENT,
          data: {
            count: woke.woken,
            reason: 'command',
            asleep: passengersOf(woke.state, commanderId).cryo,
          },
        },
      ],
    };
  },
);

/** `return-to-cryo`: puts woken passengers back to sleep, paying a month of their NT-7 now. */
export const returnToCryo = defineCommand(
  'return-to-cryo',
  { count: z.number().int().min(1).max(100_000) },
  (state, { count }, { commanderId, now }) => {
    const p = passengersOf(state, commanderId);
    if (count > p.awake) {
      return reject('NOT_ALLOWED', `Only ${String(p.awake)} woken passengers are awake.`);
    }
    const cost = round6(count * cryoPerMonth());
    if (availableNutrillium(state, commanderId, 'nt-7', now) < cost) {
      return reject('NOT_ALLOWED', 'Not enough NT-7 to keep them in cryostasis.');
    }
    const settled = settleFood(state, commanderId, now);
    let next = withPassengers(settled, commanderId, {
      ...p,
      cryo: p.cryo + count,
      awake: p.awake - count,
    });
    next = takeNutrillium(next, commanderId, 'nt-7', cost, now);
    next = scheduleUpkeep(rescheduleFood(next, commanderId, now), commanderId, now);
    return {
      state: next,
      events: [{ kind: PASSENGERS_RETURNED_EVENT, data: { count, asleep: p.cryo + count } }],
    };
  },
);

/** `set-wake-order`: how many passengers the standing order wakes each game month (0 = off). */
export const setWakeOrder = defineCommand(
  'set-wake-order',
  { perMonth: z.number().int().min(0).max(100_000) },
  (state, { perMonth }, { commanderId }) => {
    const p = passengersOf(state, commanderId);
    if (p.wakeOrder === perMonth) return { state, events: [] };
    return {
      state: withPassengers(state, commanderId, { ...p, wakeOrder: perMonth }),
      events: [{ kind: 'wake-order-set', data: { perMonth } }],
    };
  },
);

/** The cryo commands. */
export const CRYO_COMMANDS = [wakePassengersCommand, returnToCryo, setWakeOrder] as const;
