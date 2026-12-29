// Sounds for the server's answers (AR-0397, AR-0398; 0122): every rejected request the player made
// (a mutation) plays `ui-error`, and an accepted command plays `ui-confirm`, or the more specific cue
// its type names. Events that arrive together (one command or dev action answer) play as one batch:
// only the highest-priority cue. The feed only ever receives new events, so nothing replays on a
// reload or the view's first load. It only listens; it never changes an action or the state.
import { isFulfilled, isRejected, type Middleware } from '@reduxjs/toolkit';
import { eventsReceived } from '../galaxy/feed';
import { eventCues } from '../hud/event-text';
import { playBatch, playCue, type CueId } from '../sound';

/**
 * Commands whose acceptance has its own cue instead of `ui-confirm` (0122). Feature tickets add an
 * entry when they add a command, e.g. `PlotCourse: 'travel-plot-course'`.
 */
export const COMMAND_CUES: Readonly<Partial<Record<string, CueId>>> = {};

interface RequestMeta {
  readonly arg?: {
    readonly type?: string;
    readonly endpointName?: string;
    readonly originalArgs?: unknown;
  };
  /** Set when RTK Query skipped the request rather than sending it. */
  readonly condition?: boolean;
  readonly aborted?: boolean;
}

/** The cue for an accepted command, from its type. */
export function commandCue(args: unknown): CueId {
  const type =
    typeof args === 'object' && args !== null && 'command' in args
      ? (args as { command?: { type?: unknown } }).command?.type
      : undefined;
  return (typeof type === 'string' ? COMMAND_CUES[type] : undefined) ?? 'ui-confirm';
}

export const soundMiddleware: Middleware = () => (next) => (action) => {
  const result = next(action);
  if (eventsReceived.match(action)) {
    if (action.payload.events.length > 0) playBatch(eventCues(action.payload.events));
    return result;
  }
  if (!isFulfilled(action) && !isRejected(action)) return result;
  const meta = (action as { readonly meta?: RequestMeta }).meta;
  if (meta?.arg?.type !== 'mutation') return result;
  if (isRejected(action)) {
    if (meta.condition !== true && meta.aborted !== true) playCue('ui-error');
  } else if (meta.arg.endpointName === 'sendCommand') {
    playCue(commandCue(meta.arg.originalArgs));
  }
  return result;
};
