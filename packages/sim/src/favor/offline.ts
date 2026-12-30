// The offline favor floor (AR-0125; 0049, 0079 63g, 0099 F4, F5): a long absence alone can never
// cause collapse. While the Commander is away, and until they have been back for 12 real hours,
// **ambient** losses (timers, needs, events, standing orders) can't take combined favor below 28.57
// (the bottom of Unfriendly) or any single faction below 14.29 (the bottom of Hostile). Absence can
// bring Unrest, never Rebellion or a Collapse Crisis. **Deliberate** losses, from the Commander's
// own commands, are never floored: misrule can't hide behind logging off.
//
// "Away" follows the "while you were away" report (0096 Y7): time since the last visit. A visit
// within the last hour still counts as present (provisional, Q120), so timers that resolve between
// reads in a live session don't count as absence. A visit after a longer gap is a return
// (`returnedAt`, AR-0096 activity tracking).

import type { GalaxyState } from '../galaxy/index.js';
import { tuning } from '../tuning/index.js';
import { FAVOR_TIER_FLOORS } from './tiers.js';

/** Event: ambient favor losses were held back by the offline floor while the Commander was away. */
export const FAVOR_HELD_BACK_EVENT = 'favor-held-back';

/** The offline floors (0099 F5): combined favor and any single faction. */
export const OFFLINE_FLOORS = Object.freeze({
  combined: FAVOR_TIER_FLOORS.unfriendly,
  faction: FAVOR_TIER_FLOORS.hostile,
});

/** Whether the Commander counts as away at `at`: no visit within the last hour (Q120). */
export function awayAt(state: GalaxyState, commanderId: string, at: number): boolean {
  const commander = state.commanders[commanderId];
  if (commander === undefined) return false;
  return at - commander.lastVisitAt >= tuning.favor.awayAfter.value;
}

/**
 * Whether the offline floor holds ambient losses back at `at`: while the Commander is away, and
 * until they have been back for 12 real hours (0099 F5).
 */
export function offlineFloorApplies(state: GalaxyState, commanderId: string, at: number): boolean {
  const commander = state.commanders[commanderId];
  if (commander === undefined) return false;
  if (awayAt(state, commanderId, at)) return true;
  const back = commander.returnedAt ?? commander.joinedAt;
  return at - back < tuning.favor.offlineFloorLiftsAfter.value;
}
