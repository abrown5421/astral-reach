// Neglect decay (AR-0097; 0010, 0011, 0096 Y5): a civilization's reach has to be kept up. Once a
// Commander's last activity (AR-0096) is older than the grace period, they lose one holding per
// decay step, at the decay pace, weakest hold strength first ("from the outside in"). The home
// world is never lost. Ownerless Commanders decay the same way. Nothing else pauses: an absent
// civilization's other timers keep running.
//
// Each Commander has one `neglect-decay` timer: an ordinary lazy timer, so a big advance and many
// small ones give the same result (AR-0011). It's scheduled when the Commander is placed, for the
// end of the grace period. When it resolves it reads the Commander's last activity:
//
//   - active within the grace period → reschedule for the end of the new grace period (this is how
//     activity cancels pending steps: they simply don't happen; holdings already lost stay lost);
//   - otherwise → lose the weakest holding that isn't the home world, and schedule the next step
//     one decay pace later;
//   - nothing left to lose → the chain stops. The next command restarts it (`recordActivity`), and
//     holdings (E21) restart it when an absent Commander gains one (`ensureNeglectWatch`). So a
//     long-empty galaxy doesn't pile up steps that do nothing.
//
// Holdings plug in through a hook (E21): the hook lists a Commander's holdings and loses one. The
// engine, not the hook, picks which one, and never passes it the home world.

import { z } from 'zod';
import type { EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { toGameDuration, toRealMs } from '../time/index.js';
import {
  defineTimerKinds,
  scheduleTimer,
  timerKind,
  type TimerContext,
  type TimerKinds,
} from '../timers/index.js';
import { tuning } from '../tuning/index.js';

/** The timer kind of each Commander's decay chain. */
export const NEGLECT_DECAY = 'neglect-decay';

/** The event a decay step emits, for the owner's "while you were away" report (AR-0098). */
export const NEGLECT_DECAY_EVENT = 'neglect-decay';

const NeglectPayloadSchema = z.strictObject({
  /** Decay steps taken since the Commander was last active. */
  steps: z.number().int().min(0),
});

/** A holding as the decay engine sees it. */
export interface NeglectHolding {
  readonly id: string;
  /** Lower is lost first (0011). */
  readonly holdStrength: number;
  /** The home world is never lost to neglect. */
  readonly homeWorld: boolean;
}

/** How holdings plug into decay (E21). */
export interface NeglectHook {
  /** The Commander's holdings, the home world included. */
  readonly holdingsOf: (state: GalaxyState, commanderId: string) => readonly NeglectHolding[];
  /** Loses one holding (it becomes a derelict). Never called with the home world. */
  readonly lose: (
    state: GalaxyState,
    commanderId: string,
    holdingId: string,
    context: TimerContext,
  ) => { readonly state: GalaxyState; readonly events: readonly EventInput[] };
}

/** Until holdings exist (E21): nobody has anything to lose. */
export const NO_HOLDINGS: NeglectHook = {
  holdingsOf: () => [],
  lose: () => {
    throw new Error('There are no holdings to lose yet.');
  },
};

/** The holding a decay step takes: lowest hold strength, then lowest ID; never the home world. */
export function weakestHolding(holdings: readonly NeglectHolding[]): NeglectHolding | undefined {
  let weakest: NeglectHolding | undefined;
  for (const holding of holdings) {
    if (holding.homeWorld) continue;
    if (
      weakest === undefined ||
      holding.holdStrength < weakest.holdStrength ||
      (holding.holdStrength === weakest.holdStrength && holding.id < weakest.id)
    ) {
      weakest = holding;
    }
  }
  return weakest;
}

/** When the Commander's grace period ends (epoch ms). */
export function graceEndsAt(lastActivityAt: number): number {
  return lastActivityAt + toRealMs(tuning.lifecycle.neglectGracePeriod.value);
}

function scheduleStep(
  state: GalaxyState,
  commanderId: string,
  at: number,
  steps: number,
  now: number,
): GalaxyState {
  const scheduled = scheduleTimer(
    state,
    {
      kind: NEGLECT_DECAY,
      duration: toGameDuration(Math.max(0, at - now)),
      payload: { steps },
      owner: commanderId,
    },
    now,
    SCHEDULING_KINDS,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  return scheduled.state;
}

/** Whether the Commander has a pending decay timer. */
export function hasNeglectWatch(state: GalaxyState, commanderId: string): boolean {
  return state.timers.some((timer) => timer.kind === NEGLECT_DECAY && timer.owner === commanderId);
}

/**
 * Starts the Commander's decay chain if it isn't running: its first check is at the end of the
 * grace period after their last activity (at once, if that's already past). Unchanged for an
 * unknown Commander or one whose chain is running.
 */
export function ensureNeglectWatch(
  state: GalaxyState,
  commanderId: string,
  now: number,
): GalaxyState {
  const commander = state.commanders[commanderId];
  if (commander === undefined || hasNeglectWatch(state, commanderId)) return state;
  return scheduleStep(state, commanderId, graceEndsAt(commander.lastActivityAt), 0, now);
}

/** The `neglect-decay` timer kind, losing holdings through `hook`. Register it in the game rules. */
export function neglectTimerKinds(hook: NeglectHook): TimerKinds {
  return defineTimerKinds({
    [NEGLECT_DECAY]: timerKind(NeglectPayloadSchema, (state, timer, context) => {
      const { now } = context;
      const commanderId = timer.owner;
      const commander = commanderId === null ? undefined : state.commanders[commanderId];
      if (commanderId === null || commander === undefined) return { state, events: [] };

      // Active within the grace period: no step; check again when the new grace period ends.
      const graceEnds = graceEndsAt(commander.lastActivityAt);
      if (graceEnds > now) {
        return { state: scheduleStep(state, commanderId, graceEnds, 0, now), events: [] };
      }

      const target = weakestHolding(hook.holdingsOf(state, commanderId));
      if (target === undefined) return { state, events: [] }; // nothing left to lose: stop

      const lost = hook.lose(state, commanderId, target.id, context);
      const step = timer.payload.steps + 1;
      const pace = toRealMs(tuning.lifecycle.neglectDecayPace.value);
      return {
        state: scheduleStep(lost.state, commanderId, now + pace, step, now),
        events: [
          {
            kind: NEGLECT_DECAY_EVENT,
            data: { commanderId, holdingId: target.id, step },
            commanderId,
          },
          ...lost.events,
        ],
      };
    }),
  });
}

// Scheduling checks only the kind and payload, so it doesn't need the real hook.
const SCHEDULING_KINDS = neglectTimerKinds(NO_HOLDINGS);
