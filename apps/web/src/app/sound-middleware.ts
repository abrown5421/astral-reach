// Sounds for the server's answers (AR-0397; 0122): every rejected request the player made (a
// mutation) plays `ui-error`, and an accepted command plays `ui-confirm`, or the more specific cue
// its type names. It only listens; it never changes an action or the state.
import { isFulfilled, isRejected, type Middleware } from '@reduxjs/toolkit';
import { playCue, type CueId } from '../sound';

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
