// Activity and visits (AR-0096; 0010, 0096 Y1). A Commander's **last activity** is the server time
// of the last command they sent; neglect decay (AR-0097) starts a grace period after it. Their
// **last visit** is the last time they read the galaxy; the "while you were away" report (AR-0098)
// covers what happened since.
//
// The API's command path records activity for applied commands only: reads, sign-ins, dev actions
// and system actions never do. Ownerless Commanders (deleted or closed accounts, AR-0037) never get
// new activity or visits, so they stay dormant. Times only move forward.

import type { CommanderState, GalaxyState } from '../galaxy/index.js';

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

/** Records a command from the Commander at `now`. Unchanged for an ownerless or unknown one. */
export function recordActivity(state: GalaxyState, commanderId: string, now: number): GalaxyState {
  return touch(state, commanderId, 'lastActivityAt', now);
}

/** Records the Commander reading the galaxy at `now`. Unchanged for an ownerless or unknown one. */
export function recordVisit(state: GalaxyState, commanderId: string, now: number): GalaxyState {
  return touch(state, commanderId, 'lastVisitAt', now);
}
