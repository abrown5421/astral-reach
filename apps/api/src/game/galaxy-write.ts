// The one write path for a galaxy (architecture rule 3), shared by player commands (AR-0020),
// dev actions (AR-0041) and system actions (AR-0037):
//
//   load → advanceTo(serverNow) → close enrollment if due → apply → log events → save, retrying
//   from a fresh load on a save conflict
//
// The events (timers resolved on the way, then the change's own) go into each Commander's event
// log (AR-0098) with the save, for the "while you were away" report.
// Enrollment closes lazily (AR-0094): a galaxy at capacity or past its window is stored closed by
// the next save, whatever caused it.
// Saves use optimistic concurrency (AR-0017), up to `tuning.engine.commandAttempts` attempts,
// then a 409. A rule rejection saves nothing. Nothing is kept between requests (rule 4).

import {
  advanceTo,
  closeEnrollmentIfDue,
  logEvents,
  tuning,
  type CommandResult,
  type GalaxyState,
  type GameEvent,
  type Rejection,
} from '@astral-reach/sim';
import type { ServerNow } from '../clock.js';
import { ApiError, storeError } from '../http/errors.js';
import { advanceTarget, assertCommanderIn } from '../routes/galaxy-request.js';
import type { GalaxyStore, GalaxyStoreError } from '../stores/galaxies.js';
import type { GameRules } from './rules.js';

export interface GalaxyWriteDeps {
  readonly galaxies: GalaxyStore<GalaxyState>;
  readonly rules: GameRules;
  readonly serverNow: ServerNow;
}

export type GalaxyWriteResult =
  | {
      readonly ok: true;
      /** The saved state. */
      readonly state: GalaxyState;
      /** Events from timers that resolved on the way, then the change's own. */
      readonly events: readonly GameEvent[];
      readonly now: number;
      readonly attempts: number;
    }
  | { readonly ok: false; readonly rejection: Rejection; readonly attempts: number };

/**
 * Applies one change to a galaxy and saves it. `actor`, if given, must be a Commander in the
 * galaxy (404 otherwise). Throws for a missing galaxy, a timer failure, or conflicts that outlast
 * the retries.
 */
export async function writeGalaxy(
  deps: GalaxyWriteDeps,
  galaxyId: string,
  actor: string | null,
  apply: (state: GalaxyState, now: number) => CommandResult,
  options: { readonly attempts?: number } = {},
): Promise<GalaxyWriteResult> {
  const { galaxies, rules, serverNow } = deps;
  const maxAttempts = options.attempts ?? tuning.engine.commandAttempts.value;
  let conflict: GalaxyStoreError | undefined;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const loaded = await galaxies.load(galaxyId);
    if (!loaded.ok) throw storeError(loaded.error);
    const state = loaded.state;
    if (actor !== null) assertCommanderIn(state, actor);
    const now = advanceTarget(state, serverNow());
    const advanced = advanceTo(state, now, rules.timerKinds);
    if (!advanced.ok) throw new ApiError('INTERNAL', advanced.error.message);

    const ready = logEvents(advanced.state, advanced.events, rules.eventVisibility);
    const result = apply(closeEnrollmentIfDue(ready, now), now);
    if (!result.ok) return { ok: false, rejection: result.rejection, attempts: attempt };

    const logged = logEvents(result.state, result.events, rules.eventVisibility);
    const saved = await galaxies.save(logged, state.stateVersion);
    if (!saved.ok) {
      if (saved.error.code === 'CONFLICT') {
        conflict = saved.error;
        continue;
      }
      throw storeError(saved.error);
    }
    return {
      ok: true,
      state: saved.state,
      events: [...advanced.events, ...result.events],
      now,
      attempts: attempt,
    };
  }
  throw storeError(
    conflict ?? { code: 'CONFLICT', galaxyId, expectedVersion: 0, storedVersion: 0 },
  );
}
