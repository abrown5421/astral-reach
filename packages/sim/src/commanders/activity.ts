// Activity and visits (AR-0096; 0010, 0096 Y1). A Commander's **last activity** is the server time
// of the last command they sent; neglect decay (AR-0097) starts a grace period after it. Their
// **last visit** is the last time they read the galaxy; the "while you were away" report (AR-0098)
// covers what happened since.
//
// The API's command path records activity for applied commands only: reads, sign-ins, dev actions
// and system actions never do. Ownerless Commanders (deleted or closed accounts, AR-0037) never get
// new activity or visits, so they stay dormant. Times only move forward.

import { applyCommand, type CommandRegistry, type CommandResult } from '../commands/index.js';
import type { CommanderState, GalaxyState } from '../galaxy/index.js';
import { ensureNeglectWatch } from '../neglect/index.js';
import { tuning } from '../tuning/index.js';

type TimeField = 'lastActivityAt' | 'lastVisitAt';

function touch(
  state: GalaxyState,
  commanderId: string,
  field: TimeField,
  now: number,
): GalaxyState {
  const commander: CommanderState | undefined = state.commanders[commanderId];
  if (commander === undefined || commander.status !== 'active' || commander[field] >= now) {
    return state;
  }
  return {
    ...state,
    commanders: { ...state.commanders, [commanderId]: { ...commander, [field]: now } },
  };
}

/**
 * Records a command from the Commander at `now`, and restarts their neglect decay chain (AR-0097)
 * if it had stopped. Unchanged for an ownerless or unknown one.
 */
export function recordActivity(state: GalaxyState, commanderId: string, now: number): GalaxyState {
  const touched = touch(state, commanderId, 'lastActivityAt', now);
  return touched === state ? state : ensureNeglectWatch(touched, commanderId, now);
}

/**
 * Records the Commander reading the galaxy at `now`. A visit after an hour or more away is a
 * return (AR-0125): the offline favor floor holds until they have been back 12 real hours.
 * Unchanged for an ownerless or unknown one.
 */
export function recordVisit(state: GalaxyState, commanderId: string, now: number): GalaxyState {
  const before = state.commanders[commanderId];
  const touched = touch(state, commanderId, 'lastVisitAt', now);
  if (touched === state || before === undefined) return touched;
  if (now - before.lastVisitAt < tuning.favor.awayAfter.value) return touched;
  const commander = touched.commanders[commanderId] as CommanderState;
  return {
    ...touched,
    commanders: { ...touched.commanders, [commanderId]: { ...commander, returnedAt: now } },
  };
}

/**
 * A command from a player, as the API's command path and the scenario runner apply it: the command,
 * then (if applied) the Commander's activity and visit at `now`. A rejection records nothing.
 */
export function applyPlayerCommand(
  registry: CommandRegistry,
  state: GalaxyState,
  command: unknown,
  context: { readonly now: number; readonly commanderId: string },
): CommandResult {
  const applied = applyCommand(registry, state, command, context);
  if (!applied.ok) return applied;
  const { now, commanderId } = context;
  const active = recordActivity(applied.state, commanderId, now);
  return { ...applied, state: recordVisit(active, commanderId, now) };
}
