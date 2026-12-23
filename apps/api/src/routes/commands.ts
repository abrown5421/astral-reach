// The command path (AR-0020), the one way game state changes (architecture rules 2 and 3):
//
//   validate → load the galaxy → advanceTo(serverNow) → applyCommand → save → respond
//
// Saves use optimistic concurrency (AR-0017). When another request saved first, the whole path
// runs again from a fresh load, up to `tuning.engine.commandAttempts` times, then answers 409.
// The response is the acting Commander's view and the events they may perceive; a rule rejection
// is a 422 and nothing is saved. Nothing is kept between requests (architecture rule 4).
//
// The acting Commander comes from galaxy-request.ts, shared with the read path (AR-0021).

import {
  advanceTo,
  applyCommand,
  eventsFor,
  tuning,
  viewFor,
  type CommandResponse,
  type GalaxyState,
} from '@astral-reach/sim';
import { Router } from 'express';
import { readSystemClock, type ServerNow } from '../clock.js';
import type { GameRules } from '../game/rules.js';
import { ApiError, rejectionError, storeError, validationError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import type { AppEnv } from '../settings.js';
import type { GalaxyStore, GalaxyStoreError } from '../stores/galaxies.js';
import {
  actingCommander,
  advanceTarget,
  assertCommanderIn,
  galaxyIdParam,
} from './galaxy-request.js';

export interface CommandRouteDeps {
  readonly appEnv: AppEnv;
  readonly galaxies: GalaxyStore<GalaxyState>;
  readonly rules: GameRules;
  readonly serverNow: ServerNow;
}

/** The command type, if the body names one the registry knows. */
function commandType(body: unknown, rules: GameRules): string | undefined {
  const type = typeof body === 'object' && body !== null && 'type' in body ? body.type : undefined;
  return typeof type === 'string' && Object.hasOwn(rules.commands.definitions, type)
    ? type
    : undefined;
}

export function commandRoutes(deps: CommandRouteDeps): Router {
  const { appEnv, galaxies, rules, serverNow } = deps;
  const router = Router();

  router.post('/galaxies/:galaxyId/commands', async (req, res) => {
    const started = readSystemClock();
    const { logger } = requestContext(res);

    const galaxyId = galaxyIdParam(req);
    const commanderId = actingCommander(req, appEnv);

    const body: unknown = req.body ?? {};
    const type = commandType(body, rules);
    if (type === undefined) {
      throw new ApiError('UNKNOWN_COMMAND', 'The body is not a known command.');
    }
    const command = rules.commands.schema.safeParse(body);
    if (!command.success) throw validationError(command.error, `Invalid ${type} command.`);

    const log = (outcome: string, attempts: number, extra: Record<string, unknown> = {}) =>
      logger.info('command', {
        type,
        galaxyId,
        commanderId,
        outcome,
        attempts,
        durationMs: readSystemClock() - started,
        ...extra,
      });

    const maxAttempts = tuning.engine.commandAttempts.value;
    let conflict: GalaxyStoreError | undefined;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const loaded = await galaxies.load(galaxyId);
      if (!loaded.ok) throw storeError(loaded.error);
      const state = loaded.state;
      assertCommanderIn(state, commanderId);
      const now = advanceTarget(state, serverNow());
      const advanced = advanceTo(state, now, rules.timerKinds);
      if (!advanced.ok) throw new ApiError('INTERNAL', advanced.error.message);

      const result = applyCommand(rules.commands, advanced.state, command.data, {
        now,
        commanderId,
      });
      if (!result.ok) {
        log('rejected', attempt, { rejection: result.rejection.code });
        throw rejectionError(result.rejection);
      }

      const saved = await galaxies.save(result.state, state.stateVersion);
      if (!saved.ok) {
        if (saved.error.code === 'CONFLICT') {
          conflict = saved.error;
          continue;
        }
        throw storeError(saved.error);
      }

      const view = viewFor(saved.state, commanderId, now, rules.views);
      if (!view.ok) throw new ApiError('INTERNAL', view.error.message);
      const events = eventsFor(
        [...advanced.events, ...result.events],
        commanderId,
        saved.state,
        rules.eventVisibility,
      );
      log('applied', attempt, { stateVersion: saved.state.stateVersion });
      const response: CommandResponse = { view: view.view as CommandResponse['view'], events };
      res.json(response);
      return;
    }

    log('conflict', maxAttempts);
    throw storeError(
      conflict ?? {
        code: 'CONFLICT',
        galaxyId,
        expectedVersion: 0,
        storedVersion: 0,
      },
    );
  });

  return router;
}
