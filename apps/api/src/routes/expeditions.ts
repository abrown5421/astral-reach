// `POST /api/expeditions` (AR-0093): Begin Expedition. The signed-in player gets a new Commander in
// the oldest enrolling galaxy with room, or a new galaxy, and its first view.
//
// `POST /api/expeditions/join` (AR-0095): the same, in the galaxy an invite code names. An unknown,
// revoked or malformed code gets one answer (404 INVITE_INVALID); attempts are limited per IP and
// per account, so guessing goes nowhere.

import { JoinByCodeRequestSchema, type BeginExpeditionResponse } from '@astral-reach/sim';
import { Router, type RequestHandler, type Response } from 'express';
import { callerOf } from '../auth/authenticate.js';
import {
  beginExpedition,
  joinGalaxy,
  type Expedition,
  type ExpeditionDeps,
} from '../game/expeditions.js';
import { commanderViewBody } from '../game/view-body.js';
import { ApiError, validationError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import type { PlayerAccount } from '../stores/accounts.js';
import { normalizeInviteCode, type InviteStore } from '../stores/invites.js';
import type { TextService } from '../text/text-service.js';

export interface ExpeditionRouteDeps extends ExpeditionDeps {
  readonly requireAccount: RequestHandler;
  readonly textService: TextService;
  readonly invites: InviteStore;
  /** Joins per account (Q117). */
  readonly joinLimit: RequestHandler;
  /** Invite code attempts per IP (Q117). */
  readonly inviteAttemptLimit: RequestHandler;
}

export function expeditionRoutes(deps: ExpeditionRouteDeps): Router {
  const router = Router();

  function accountOf(res: Response): PlayerAccount {
    const caller = callerOf(res);
    if (caller.kind !== 'account') {
      throw new ApiError('UNAUTHENTICATED', 'Sign in to begin an expedition.');
    }
    return caller.account;
  }

  async function answer(res: Response, expedition: Expedition): Promise<void> {
    const view = await commanderViewBody(
      expedition.state,
      expedition.commanderId,
      expedition.now,
      deps.rules,
      deps.textService,
      requestContext(res).logger,
    );
    const response: BeginExpeditionResponse = {
      galaxyId: expedition.state.galaxyId,
      commanderId: expedition.commanderId,
      view,
    };
    res.status(expedition.placed ? 201 : 200).json(response);
  }

  router.post('/api/expeditions', deps.requireAccount, deps.joinLimit, async (_req, res) => {
    const account = accountOf(res);
    await answer(res, await beginExpedition(deps, account, requestContext(res).logger));
  });

  router.post(
    '/api/expeditions/join',
    deps.requireAccount,
    deps.inviteAttemptLimit,
    deps.joinLimit,
    async (req, res) => {
      const { logger } = requestContext(res);
      const account = accountOf(res);
      const body = JoinByCodeRequestSchema.safeParse(req.body ?? {});
      if (!body.success) throw validationError(body.error);
      const code = normalizeInviteCode(body.data.code);
      const invite = code === null ? null : await deps.invites.findActive(code);
      if (invite === null) {
        logger.info('invite-refused', { accountId: account.accountId });
        throw new ApiError('NOT_FOUND', "That invite code doesn't work.", {
          reason: 'INVITE_INVALID',
        });
      }
      await answer(res, await joinGalaxy(deps, account, invite.galaxyId, logger));
    },
  );

  return router;
}
