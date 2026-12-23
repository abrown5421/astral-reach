// What the galaxy routes (commands, AR-0020; view, AR-0021) share: the galaxy ID from the path, the
// acting Commander, and the check that they belong to the galaxy.
//
// Until auth (E03), local and test builds name the acting Commander with the X-Dev-Commander
// header. Staging and production refuse it.

import { DEV_COMMANDER_HEADER, DevCommanderIdSchema, type GalaxyState } from '@astral-reach/sim';
import type { Request } from 'express';
import { z } from 'zod';
import { devToolsEnabled } from '../game/rules.js';
import { ApiError, validationError } from '../http/errors.js';
import type { AppEnv } from '../settings.js';

const GalaxyIdSchema = z.string().regex(/^galaxy-[0-9a-f]{32}$/, 'Not a galaxy ID.');

/** The `:galaxyId` path parameter, or a 400. */
export function galaxyIdParam(req: Request): string {
  const galaxyId = GalaxyIdSchema.safeParse(req.params.galaxyId);
  if (!galaxyId.success) throw validationError(galaxyId.error, 'The galaxy ID is invalid.');
  return galaxyId.data;
}

/** Who is acting. Until E03 this is the dev header, and only in local and test. */
export function actingCommander(req: Request, appEnv: AppEnv): string {
  const header = req.get(DEV_COMMANDER_HEADER);
  if (!devToolsEnabled(appEnv)) {
    if (header !== undefined) {
      throw new ApiError(
        'NOT_ALLOWED',
        `${DEV_COMMANDER_HEADER} is refused outside local and test.`,
      );
    }
    throw new ApiError('UNAUTHENTICATED', 'Sign in to play.');
  }
  if (header === undefined) {
    throw new ApiError('UNAUTHENTICATED', `Name the acting Commander in ${DEV_COMMANDER_HEADER}.`);
  }
  const parsed = DevCommanderIdSchema.safeParse(header);
  if (!parsed.success) throw validationError(parsed.error, `${DEV_COMMANDER_HEADER} is invalid.`);
  return parsed.data;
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
