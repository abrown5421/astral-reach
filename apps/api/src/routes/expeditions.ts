// `POST /api/expeditions` (AR-0093): Begin Expedition. The signed-in player gets a new Commander in
// the oldest enrolling galaxy with room, or a new galaxy, and its first view.

import type { BeginExpeditionResponse } from '@astral-reach/sim';
import { Router, type RequestHandler } from 'express';
import { callerOf } from '../auth/authenticate.js';
import { beginExpedition, type ExpeditionDeps } from '../game/expeditions.js';
import { commanderViewBody } from '../game/view-body.js';
import { ApiError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import type { TextService } from '../text/text-service.js';

export interface ExpeditionRouteDeps extends ExpeditionDeps {
  readonly requireAccount: RequestHandler;
  readonly textService: TextService;
  /** Joins per account (Q117). */
  readonly joinLimit: RequestHandler;
}

export function expeditionRoutes(deps: ExpeditionRouteDeps): Router {
  const router = Router();

  router.post('/api/expeditions', deps.requireAccount, deps.joinLimit, async (_req, res) => {
    const { logger } = requestContext(res);
    const caller = callerOf(res);
    if (caller.kind !== 'account') {
      throw new ApiError('UNAUTHENTICATED', 'Sign in to begin an expedition.');
    }
    const expedition = await beginExpedition(deps, caller.account, logger);
    const view = await commanderViewBody(
      expedition.state,
      expedition.commanderId,
      expedition.now,
      deps.rules,
      deps.textService,
      logger,
    );
    const response: BeginExpeditionResponse = {
      galaxyId: expedition.state.galaxyId,
      commanderId: expedition.commanderId,
      view,
    };
    res.status(expedition.placed ? 201 : 200).json(response);
  });

  return router;
}
