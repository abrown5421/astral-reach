// The command path (AR-0020), the one way game state changes (architecture rules 2 and 3):
//
//   validate → load the galaxy → advanceTo(serverNow) → applyCommand → record activity → save →
//   respond
//
// An applied command sets the acting Commander's last activity and last visit to its server time
// (AR-0096); a rejected one saves nothing, so it records nothing.
//
// The load, advance, apply and save loop is `writeGalaxy` (game/galaxy-write.ts), shared with dev
// and system actions: saves use optimistic concurrency, retried from a fresh load, then a 409.
// The response is the acting Commander's view and the events they may perceive; a rule rejection
// is a 422 and nothing is saved. Nothing is kept between requests (architecture rule 4).
//
// The acting Commander comes from galaxy-request.ts, shared with the read path (AR-0021).

import {
  applyCommand,
  eventsFor,
  recordActivity,
  recordVisit,
  tuning,
  type CommandResponse,
  type GalaxyState,
} from '@astral-reach/sim';
import { Router } from 'express';
import { readSystemClock, type ServerNow } from '../clock.js';
import type { GameRules } from '../game/rules.js';
import { writeGalaxy } from '../game/galaxy-write.js';
import { commanderViewBody } from '../game/view-body.js';
import { ApiError, rejectionError, validationError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import type { GalaxyStore } from '../stores/galaxies.js';
import type { TextService } from '../text/text-service.js';
import { actingCommander, galaxyIdParam } from './galaxy-request.js';

export interface CommandRouteDeps {
  readonly galaxies: GalaxyStore<GalaxyState>;
  readonly rules: GameRules;
  readonly serverNow: ServerNow;
  readonly textService: TextService;
}

/** The command type, if the body names one the registry knows. */
function commandType(body: unknown, rules: GameRules): string | undefined {
  const type = typeof body === 'object' && body !== null && 'type' in body ? body.type : undefined;
  return typeof type === 'string' && Object.hasOwn(rules.commands.definitions, type)
    ? type
    : undefined;
}

export function commandRoutes(deps: CommandRouteDeps): Router {
  const { rules } = deps;
  const router = Router();

  router.post('/api/galaxies/:galaxyId/commands', async (req, res) => {
    const started = readSystemClock();
    const { logger } = requestContext(res);

    const galaxyId = galaxyIdParam(req);
    const commanderId = actingCommander(res, galaxyId);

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

    let written;
    try {
      written = await writeGalaxy(deps, galaxyId, commanderId, (state, now) => {
        const applied = applyCommand(rules.commands, state, command.data, { now, commanderId });
        if (!applied.ok) return applied;
        // Activity (AR-0096): an applied command is activity, and its answer is a visit.
        const active = recordActivity(applied.state, commanderId, now);
        return { ...applied, state: recordVisit(active, commanderId, now) };
      });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'CONFLICT') {
        log('conflict', tuning.engine.commandAttempts.value);
      }
      throw error;
    }
    if (!written.ok) {
      log('rejected', written.attempts, { rejection: written.rejection.code });
      throw rejectionError(written.rejection);
    }

    const view = await commanderViewBody(
      written.state,
      commanderId,
      written.now,
      rules,
      deps.textService,
      logger,
    );
    const events = eventsFor(written.events, commanderId, written.state, rules.eventVisibility);
    log('applied', written.attempts, { stateVersion: written.state.stateVersion });
    const response: CommandResponse = { view, events };
    res.json(response);
  });

  return router;
}
