// The favor year (AR-0123; 0079 63e, 63f, 0099 F5): once a game year, for each Commander that has
// something to track,
//
// - **Prosperity:** while needs are met at 80% or more, every internal faction gains 1. It is the
//   universal way up (63g). Needs come from a provider (E20, E21); until then none are measured.
// - **Integration:** a conquered people at Friendly or better for 30 game years merges into the
//   regular factions.
// - **The underground** (after defection): it shrinks by 3% of its share each year, and 14 game
//   years at Friendly or better wins it over, ending it peacefully.
//
// The timer runs only while there is something to track: a conquered people's arrival and the
// underground's start it (`ensureFavorYear`), as needs will when they exist (E20), and it stops
// when nothing is left. Time at Friendly or better is counted from the first yearly check that
// finds it there, and restarts whenever a check finds it below.

import { z } from 'zod';
import type { EventInput } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { gameDays, gameYears, toGameDuration } from '../time/index.js';
import { defineTimerKinds, scheduleTimer, timerKind, type TimerKinds } from '../timers/index.js';
import { tuning } from '../tuning/index.js';
import { applyFavorChanges, favorOf, refreshCollapse } from './change.js';
import { favorValue } from './fading.js';
import { internalFactionType } from './holders.js';
import type { CommanderFavor, FavorRecord } from './schema.js';
import { favorTier, tierAtLeast } from './tiers.js';

/** The yearly favor timer. */
export const FAVOR_YEAR_TIMER = 'favor-year';

/** Event: a conquered people merged into the regular factions. */
export const CONQUERED_INTEGRATED_EVENT = 'conquered-integrated';
/** Event: the loyalist underground was won over and ended peacefully. */
export const UNDERGROUND_WON_OVER_EVENT = 'underground-won-over';

/** The A.R.I. Loyalists' holder ID: the underground after defection. */
export const LOYALISTS = 'ari-loyalists';

/** The share of the Commander's needs met at `at`, 0–1, or null before needs exist (E20, E21). */
export type NeedsProvider = (state: GalaxyState, commanderId: string, at: number) => number | null;

/** Before needs exist: nothing is measured, so prosperity never applies. */
export const NO_NEEDS: NeedsProvider = () => null;

const atLeastFriendly = (record: FavorRecord, at: number) =>
  tierAtLeast(favorTier(favorValue(record, at)), 'friendly');

// Only to validate payloads when scheduling; the real kind (with its handler) is favorTimerKinds.
const SCHEDULING_KINDS = defineTimerKinds({
  [FAVOR_YEAR_TIMER]: timerKind(z.null(), (state) => ({ state, events: [] })),
});

/** Whether the Commander has anything for a favor year to track. */
function hasYearWork(state: GalaxyState, commanderId: string, needs: NeedsProvider, now: number) {
  const favor = favorOf(state, commanderId);
  return (
    favor.underground !== undefined ||
    Object.keys(favor.holders).some((id) => internalFactionType(id) === 'conquered') ||
    needs(state, commanderId, now) !== null
  );
}

/** Starts the Commander's favor year if it isn't running: a game year from `now`. */
export function ensureFavorYear(state: GalaxyState, commanderId: string, now: number): GalaxyState {
  const running = state.timers.some((t) => t.kind === FAVOR_YEAR_TIMER && t.owner === commanderId);
  return running ? state : scheduleFavorYear(state, commanderId, now);
}

/** Schedules the Commander's next favor year, one game year after `now`. */
export function scheduleFavorYear(
  state: GalaxyState,
  commanderId: string,
  now: number,
): GalaxyState {
  const scheduled = scheduleTimer(
    state,
    { kind: FAVOR_YEAR_TIMER, duration: gameYears(1), payload: null, owner: commanderId },
    now,
    SCHEDULING_KINDS,
  );
  if (!scheduled.ok) throw new Error(scheduled.error.message);
  return scheduled.state;
}

/** One favor year for the Commander at `now`: prosperity, integration and the underground. */
export function favorYear(
  state: GalaxyState,
  commanderId: string,
  now: number,
  needs: NeedsProvider,
): { readonly state: GalaxyState; readonly events: readonly EventInput[] } {
  const events: EventInput[] = [];
  let next = state;

  // Prosperity (0099 F5): +1 with every internal faction while needs are met at 80% or more.
  const met = needs(next, commanderId, now);
  const gainPerYear = tuning.favor.prosperityGain.value;
  if (met !== null && met >= tuning.favor.prosperityNeedsMet.value) {
    const changes = Object.entries(favorOf(next, commanderId).holders)
      .filter(([, record]) => record.kind === 'internal-faction')
      .map(([holderId]) => ({ holderId, delta: gainPerYear }));
    const changed = applyFavorChanges(next, commanderId, changes, {
      source: 'ambient',
      reason: 'prosperity',
      now,
    });
    next = changed.state;
    events.push(...changed.events);
  }

  // Time at Friendly or better, for conquered peoples and the underground.
  const favor = favorOf(next, commanderId);
  const kept: [string, FavorRecord][] = [];
  const ended: string[] = [];
  for (const [holderId, record] of Object.entries(favor.holders)) {
    const conquered = internalFactionType(holderId) === 'conquered';
    const underground = holderId === LOYALISTS && favor.underground !== undefined;
    if (!conquered && !underground) {
      kept.push([holderId, record]);
      continue;
    }
    if (!atLeastFriendly(record, now)) {
      const below = { ...record };
      delete below.friendlySince;
      kept.push([holderId, below]);
      continue;
    }
    const since = record.friendlySince ?? now;
    const needed = conquered
      ? tuning.favor.integrationTime.value
      : tuning.favor.undergroundWinOverTime.value;
    // A little slack for rounding between real and game time.
    if (toGameDuration(now - since) >= (needed as number) - (gameDays(1) as number)) {
      ended.push(holderId);
      events.push(
        conquered
          ? { kind: CONQUERED_INTEGRATED_EVENT, commanderId, data: { holderId } }
          : { kind: UNDERGROUND_WON_OVER_EVENT, commanderId, data: { holderId } },
      );
    } else {
      kept.push([holderId, { ...record, friendlySince: since }]);
    }
  }

  // The underground shrinks by 3% of its share each year, until it is won over or purged.
  const updated: CommanderFavor = { ...favor, holders: Object.fromEntries(kept) };
  if (favor.underground !== undefined) {
    if (ended.includes(LOYALISTS)) delete updated.underground;
    else {
      updated.underground = {
        ...favor.underground,
        share: favor.underground.share * (1 - tuning.favor.undergroundShrink.value),
      };
    }
  }
  next = { ...next, favor: { ...next.favor, [commanderId]: updated } };
  // Holders merging or leaving move combined favor: the collapse stage follows (AR-0126).
  const collapse = refreshCollapse(next, commanderId, now);
  return { state: collapse.state, events: [...events, ...collapse.events] };
}

/** The favor timer kinds for a needs provider: the favor year. */
export function favorYearTimerKinds(needs: NeedsProvider): TimerKinds {
  return defineTimerKinds({
    [FAVOR_YEAR_TIMER]: timerKind(z.null(), (state, timer, { now }) => {
      const commanderId = timer.owner;
      if (commanderId === null || !Object.hasOwn(state.favor, commanderId)) {
        return { state, events: [] };
      }
      const year = favorYear(state, commanderId, now, needs);
      // It runs again only while there is something to track.
      const next = hasYearWork(year.state, commanderId, needs, now)
        ? scheduleFavorYear(year.state, commanderId, now)
        : year.state;
      return { state: next, events: year.events };
    }),
  });
}
