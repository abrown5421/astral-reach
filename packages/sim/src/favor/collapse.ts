// Collapse stages (AR-0126; 0082 56a, 56b; 0062): losing your own people is the only way to lose,
// and it is staged, signaled and reversible until the end. The stages follow combined favor:
//
// - **Unrest** at Unfriendly: output drops (`unrestModifier`, applied by the systems that produce
//   output, E20 and E21); the faction panel shows who is angry and why.
// - **Rebellion** at Hostile: outer holdings rebel, farthest from the capital first. Holdings
//   (E21) read the stage and rebel; Breakaways are AR-0128.
// - **Collapse Crisis** at Hated: about 3 real days with rebels on the home world; a **Final
//   Warning** opens on the last day.
//
// Game over only when the Crisis expires with combined favor still Hated **and** at least 1 real
// day after the Commander has seen the Final Warning. Seen means a stored visit (a read of their
// view, which shows the warning) at or after the warning opened; the visit's time counts as the
// moment it was seen, so it never counts as earlier than it was. Otherwise the Crisis extends.
// Climbing back to Hostile closes the Crisis. The favor change API re-checks the stage after every
// change (`updateCollapse`); the Crisis timer re-checks it when it fires, so a Crisis that fading
// lifted out of Hated closes too.

import { z } from 'zod';
import type { EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { RealTimestampSchema, toGameDuration } from '../time/index.js';
import {
  cancelTimer,
  defineTimerKinds,
  scheduleTimer,
  timerKind,
  type TimerKinds,
} from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import type { Collapse, CollapseCrisis, CollapseStage, CommanderFavor } from './schema.js';
import { favorTier, type FavorTier } from './tiers.js';

/** The Collapse Crisis timer: its Final Warning, then its end. */
export const COLLAPSE_CRISIS_TIMER = 'collapse-crisis';

/** Event: the Commander's people moved to another collapse stage (or out of them). */
export const COLLAPSE_STAGE_EVENT = 'collapse-stage-changed';
/** Event: the Final Warning, on the Crisis's last day. */
export const FINAL_WARNING_EVENT = 'final-warning';
/** Event: the Crisis reached its end without the warning seen a day before, so it goes on. */
export const COLLAPSE_CRISIS_EXTENDED_EVENT = 'collapse-crisis-extended';
/** Event: the Commander's people climbed back to Hostile or better, closing the Crisis. */
export const COLLAPSE_CRISIS_CLOSED_EVENT = 'collapse-crisis-closed';
/** Event: game over. The Crisis expired with combined favor still Hated. */
export const CIVILIZATION_FALLEN_EVENT = 'civilization-fallen';

/** The recovery actions the warnings offer (0082 56c; the actions themselves are AR-0127). */
export const RECOVERY_ACTIONS = ['concessions', 'amnesty', 'relief', 'abdication'] as const;
export type RecoveryAction = (typeof RECOVERY_ACTIONS)[number];

/** Rounding between real and game time when timers are scheduled. */
const SLACK_MS = 1_000;

/** The collapse stage for a combined favor tier, or null above Unfriendly. */
export function collapseStageFor(tier: FavorTier): CollapseStage | null {
  if (tier === 'unfriendly') return 'unrest';
  if (tier === 'hostile') return 'rebellion';
  if (tier === 'hated') return 'crisis';
  return null;
}

/** The Commander's collapse record, if their people are in a collapse stage or have fallen. */
export function collapseOf(state: GalaxyState, commanderId: string): Collapse | undefined {
  return state.favor[commanderId]?.collapse;
}

/** Whether the Commander's civilization has fallen (game over). */
export function hasFallen(state: GalaxyState, commanderId: string): boolean {
  return collapseOf(state, commanderId)?.fallenAt !== undefined;
}

/**
 * The output multiplier from Unrest for a combined favor (0082 56a): reduced at Unfriendly and
 * below, 1 otherwise (or before the Commander has internal factions). Output systems apply it.
 */
export function unrestModifier(combined: number | null): number {
  if (combined === null || collapseStageFor(favorTier(combined)) === null) return 1;
  return 1 - tuning.favor.unrestOutputPenalty.value;
}

const CrisisPayloadSchema = z.strictObject({
  phase: z.enum(['final-warning', 'end']),
  /** The Crisis the timer belongs to: a closed Crisis's timers do nothing. */
  openedAt: RealTimestampSchema,
});
type CrisisPayload = z.infer<typeof CrisisPayloadSchema>;

// Only to validate payloads when scheduling; the real kind (with its handler) is
// collapseTimerKinds.
const SCHEDULING_KINDS = defineTimerKinds({
  [COLLAPSE_CRISIS_TIMER]: timerKind(CrisisPayloadSchema, (state) => ({ state, events: [] })),
});

function scheduleCrisis(
  state: GalaxyState,
  commanderId: string,
  payload: CrisisPayload,
  at: number,
  now: number,
): GalaxyState {
  const scheduled = scheduleTimer(
    state,
    {
      kind: COLLAPSE_CRISIS_TIMER,
      duration: toGameDuration(Math.max(0, at - now)),
      payload,
      owner: commanderId,
    },
    now,
    SCHEDULING_KINDS,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  return scheduled.state;
}

function cancelCrisisTimers(state: GalaxyState, commanderId: string): GalaxyState {
  let next = state;
  for (const timer of state.timers) {
    if (timer.kind === COLLAPSE_CRISIS_TIMER && timer.owner === commanderId) {
      next = cancelTimer(next, timer.id).state;
    }
  }
  return next;
}

function withCollapse(
  state: GalaxyState,
  commanderId: string,
  collapse: Collapse | undefined,
): GalaxyState {
  const favor = state.favor[commanderId] as CommanderFavor;
  const updated: CommanderFavor = { ...favor };
  if (collapse === undefined) delete updated.collapse;
  else updated.collapse = collapse;
  return { ...state, favor: { ...state.favor, [commanderId]: updated } };
}

const offered = (stage: CollapseStage | null) => (stage === null ? [] : [...RECOVERY_ACTIONS]);

/**
 * Moves the Commander's collapse stage to the one for their combined favor at `now`, with its
 * warning event: opening a Crisis at Hated, closing one at Hostile or better. Nothing changes
 * before they have internal factions or after their civilization has fallen.
 */
export function updateCollapse(
  state: GalaxyState,
  commanderId: string,
  combined: number | null,
  now: number,
): { readonly state: GalaxyState; readonly events: readonly EventInput[] } {
  const current = collapseOf(state, commanderId);
  if (combined === null || current?.fallenAt !== undefined) return { state, events: [] };
  const from = current?.stage ?? null;
  const to = collapseStageFor(favorTier(combined));
  if (from === to) return { state, events: [] };

  const events: EventInput[] = [];
  let next = state;
  if (current?.crisis !== undefined) {
    next = cancelCrisisTimers(next, commanderId);
    events.push({ kind: COLLAPSE_CRISIS_CLOSED_EVENT, commanderId, data: { to } });
  }
  let crisis: CollapseCrisis | undefined;
  if (to === 'crisis') {
    const endsAt = now + tuning.favor.collapseCrisisLength.value;
    crisis = {
      openedAt: now,
      endsAt,
      finalWarningAt: Math.max(now, endsAt - tuning.favor.finalWarningLength.value),
    };
    next = scheduleCrisis(
      next,
      commanderId,
      { phase: 'final-warning', openedAt: now },
      crisis.finalWarningAt,
      now,
    );
  }
  next = withCollapse(
    next,
    commanderId,
    to === null ? undefined : { stage: to, since: now, ...(crisis ? { crisis } : {}) },
  );
  events.push({
    kind: COLLAPSE_STAGE_EVENT,
    commanderId,
    data: {
      from,
      to,
      ...(crisis ? { endsAt: crisis.endsAt } : {}),
      recoveryActions: offered(to),
    },
  });
  return { state: next, events };
}

/**
 * What happens when a Commander's civilization falls (AR-0128: it becomes a Successor State).
 * The collapse timer calls it at game over.
 */
export type CommandersFall = (
  state: GalaxyState,
  commanderId: string,
  now: number,
) => { readonly state: GalaxyState; readonly events: readonly EventInput[] };

/** No consequence beyond the fall itself. */
export const NO_FALL: CommandersFall = (state) => ({ state, events: [] });

/** Combined favor for a Commander at a time (the favor change API's `peopleFavor`). */
export type CombinedFavorAt = (
  state: GalaxyState,
  commanderId: string,
  at: number,
) => number | null;

/** When the Final Warning counts as seen: a stored visit at or after it opened, or undefined. */
function warningSeenAt(state: GalaxyState, commanderId: string, crisis: CollapseCrisis) {
  if (crisis.warningSeenAt !== undefined) return crisis.warningSeenAt;
  const lastVisitAt = state.commanders[commanderId]?.lastVisitAt;
  return lastVisitAt !== undefined && lastVisitAt >= crisis.finalWarningAt
    ? lastVisitAt
    : undefined;
}

/** The Collapse Crisis timer kind, for a way to read combined favor and what a fall brings. */
export function collapseTimerKinds(
  combinedAt: CombinedFavorAt,
  onFall: CommandersFall = NO_FALL,
): TimerKinds {
  return defineTimerKinds({
    [COLLAPSE_CRISIS_TIMER]: timerKind(CrisisPayloadSchema, (state, timer, { now }) => {
      const commanderId = timer.owner;
      const collapse = commanderId === null ? undefined : collapseOf(state, commanderId);
      const crisis = collapse?.crisis;
      // A closed (or replaced) Crisis, or a fallen civilization: nothing to do.
      if (
        commanderId === null ||
        collapse === undefined ||
        crisis === undefined ||
        crisis.openedAt !== timer.payload.openedAt ||
        collapse.fallenAt !== undefined
      ) {
        return { state, events: [] };
      }
      // Climbed out of Hated (fading, say) since the last change: the Crisis closes.
      const combined = combinedAt(state, commanderId, now);
      if (combined === null || favorTier(combined) !== 'hated') {
        return updateCollapse(state, commanderId, combined, now);
      }

      if (timer.payload.phase === 'final-warning') {
        return {
          state: scheduleCrisis(
            state,
            commanderId,
            { phase: 'end', openedAt: crisis.openedAt },
            crisis.endsAt,
            now,
          ),
          events: [
            {
              kind: FINAL_WARNING_EVENT,
              commanderId,
              data: { endsAt: crisis.endsAt, recoveryActions: offered('crisis') },
            },
          ],
        };
      }

      // The end: game over only a full day after the warning was seen (0082 56a).
      const seenAt = warningSeenAt(state, commanderId, crisis);
      const grace = tuning.favor.finalWarningGrace.value;
      if (seenAt !== undefined && now + SLACK_MS >= seenAt + grace) {
        const fell = onFall(
          withCollapse(state, commanderId, {
            ...collapse,
            crisis: { ...crisis, warningSeenAt: seenAt },
            fallenAt: now,
          }),
          commanderId,
          now,
        );
        return {
          state: fell.state,
          events: [{ kind: CIVILIZATION_FALLEN_EVENT, commanderId, data: {} }, ...fell.events],
        };
      }
      const endsAt =
        seenAt !== undefined ? seenAt + grace : now + tuning.favor.unseenWarningRecheck.value;
      const extended: CollapseCrisis = {
        ...crisis,
        endsAt,
        ...(seenAt !== undefined ? { warningSeenAt: seenAt } : {}),
      };
      return {
        state: scheduleCrisis(
          withCollapse(state, commanderId, { ...collapse, crisis: extended }),
          commanderId,
          { phase: 'end', openedAt: crisis.openedAt },
          endsAt,
          now,
        ),
        events: [
          {
            kind: COLLAPSE_CRISIS_EXTENDED_EVENT,
            commanderId,
            data: { endsAt, warningSeen: seenAt !== undefined, recoveryActions: offered('crisis') },
          },
        ],
      };
    }),
  });
}
