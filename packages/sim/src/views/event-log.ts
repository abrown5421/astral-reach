// Each Commander's recent events (AR-0098; 0096 Y7): kept in the galaxy so a returning Commander
// sees what resolved while they were away. Nothing else reads them to make a decision.
//
// Every path that saves a galaxy logs the events it produced (timers resolved on the way, then the
// change's own): each Commander gets the events they may perceive (`eventsFor`), oldest first,
// capped at `tuning.engine.eventLogLimit`, newest kept. Ownerless Commanders keep none: nobody will
// read them. Because resolution is deterministic, whichever request saves logs the same events.

import type { GameEvent } from '../commands/index.js';
import type { GalaxyState } from '../galaxy/index.js';
import { tuning } from '../tuning/index.js';
import { eventsFor, type EventVisibility } from './view.js';

/** Adds `events` to the logs of the Commanders who may perceive them. Unchanged if none may. */
export function logEvents(
  state: GalaxyState,
  events: readonly GameEvent[],
  visibility: EventVisibility = {},
): GalaxyState {
  if (events.length === 0) return state;
  const limit = tuning.engine.eventLogLimit.value;
  let eventLogs: GalaxyState['eventLogs'] | undefined;
  for (const commander of Object.values(state.commanders)) {
    if (commander.status !== 'active') continue;
    const seen = eventsFor(events, commander.id, state, visibility);
    if (seen.length === 0) continue;
    eventLogs ??= { ...state.eventLogs };
    const log = [...(state.eventLogs[commander.id] ?? []), ...seen];
    eventLogs[commander.id] = log.slice(Math.max(0, log.length - limit));
  }
  return eventLogs === undefined ? state : { ...state, eventLogs };
}
