// What the galaxy routes (commands, AR-0020; view, AR-0021) share: the galaxy ID from the path, the
// acting Commander, and the check that they belong to the galaxy.
//
// The caller comes from `authenticate` (AR-0025). A signed-in account acts as its Commander in the
// path's galaxy (an account holds at most one per galaxy, AR-0024); in local and test, the dev
// header names the Commander directly.

import { GalaxyIdSchema, type GalaxyState } from '@astral-reach/sim';
import type { Request, Response } from 'express';
import { callerOf } from '../auth/authenticate.js';
import { ApiError, validationError } from '../http/errors.js';

/** The `:galaxyId` path parameter, or a 400. */
export function galaxyIdParam(req: Request): string {
  const galaxyId = GalaxyIdSchema.safeParse(req.params.galaxyId);
  if (!galaxyId.success) throw validationError(galaxyId.error, 'The galaxy ID is invalid.');
  return galaxyId.data;
}

/**
 * The Commander acting in `galaxyId`: the account's newest Commander there (an earlier one's game
 * is over, 0082 56f), or the dev header's.
 */
export function actingCommander(res: Response, galaxyId: string): string {
  const caller = callerOf(res);
  if (caller.kind === 'dev') return caller.commanderId;
  const commander = caller.account.commanders.findLast((c) => c.galaxyId === galaxyId);
  if (commander === undefined) {
    throw new ApiError('NOT_ALLOWED', 'You have no Commander in this galaxy.');
  }
  return commander.commanderId;
}

/** Refuses a Commander who isn't in the galaxy (403). */
export function assertCommanderIn(state: GalaxyState, commanderId: string): void {
  if (!Object.hasOwn(state.commanders, commanderId)) {
    throw new ApiError('NOT_ALLOWED', 'You are not a Commander in this galaxy.');
  }
}

/** The time to advance to: server time, but never behind the galaxy (another instance's clock may run a little ahead). */
export function advanceTarget(state: GalaxyState, serverNow: number): number {
  return Math.max(serverNow, state.advancedTo);
}
