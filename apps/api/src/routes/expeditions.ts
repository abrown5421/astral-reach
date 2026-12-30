// `POST /api/expeditions` (AR-0093): Begin Expedition. The signed-in player gets a new Commander in
// the oldest enrolling galaxy with room, or a new galaxy, and its first view.
//
// `POST /api/expeditions/join` (AR-0095): the same, in the galaxy an invite code names. An unknown,
// revoked or malformed code gets one answer (404 INVITE_INVALID); attempts are limited per IP and
// per account, so guessing goes nowhere.
//
// For the galaxy screens (AR-0099):
//   GET  /api/expeditions/requirements   → { missing }: what would refuse Begin Expedition now
//   POST /api/expeditions/join/preview   → { galaxy }: the galaxy a code names, before joining
//                                          (counts as an invite code attempt, like joining)
//   GET  /api/galaxies                   → { galaxies }: the account's galaxies, newest first
//   GET  /api/me/chronicle               → { entries }: the account's past civilizations (AR-0128)

import {
  JoinByCodeRequestSchema,
  tuning,
  type BeginExpeditionResponse,
  type ChronicleResponse,
  type ExpeditionRequirementsResponse,
  type InvitePreviewResponse,
  type MyGalaxiesResponse,
} from '@astral-reach/sim';
import { Router, type RequestHandler, type Response } from 'express';
import { callerOf } from '../auth/authenticate.js';
import {
  beginExpedition,
  expeditionRequirements,
  joinGalaxy,
  myChronicle,
  myGalaxies,
  playsIn,
  type Expedition,
  type ExpeditionDeps,
} from '../game/expeditions.js';
import { galaxySummary } from '../game/galaxy-lifecycle.js';
import { commanderViewBody } from '../game/view-body.js';
import { ApiError, validationError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import type { PlayerAccount } from '../stores/accounts.js';
import { normalizeInviteCode, type Invite, type InviteStore } from '../stores/invites.js';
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

  /** The active invite the request body's code names, or the one refusal for every bad code. */
  async function inviteOf(body: unknown, res: Response): Promise<Invite> {
    const parsed = JoinByCodeRequestSchema.safeParse(body ?? {});
    if (!parsed.success) throw validationError(parsed.error);
    const code = normalizeInviteCode(parsed.data.code);
    const invite = code === null ? null : await deps.invites.findActive(code);
    if (invite === null) {
      requestContext(res).logger.info('invite-refused', { accountId: accountOf(res).accountId });
      throw new ApiError('NOT_FOUND', "That invite code doesn't work.", {
        reason: 'INVITE_INVALID',
      });
    }
    return invite;
  }

  router.post('/api/expeditions', deps.requireAccount, deps.joinLimit, async (_req, res) => {
    const account = accountOf(res);
    await answer(res, await beginExpedition(deps, account, requestContext(res).logger));
  });

  router.get('/api/expeditions/requirements', deps.requireAccount, async (_req, res) => {
    const response: ExpeditionRequirementsResponse = {
      missing: await expeditionRequirements(deps, accountOf(res)),
    };
    res.json(response);
  });

  router.get('/api/galaxies', async (_req, res) => {
    const response: MyGalaxiesResponse = { galaxies: await myGalaxies(deps, accountOf(res)) };
    res.json(response);
  });

  router.get('/api/me/chronicle', deps.requireAccount, async (_req, res) => {
    const response: ChronicleResponse = { entries: await myChronicle(deps, accountOf(res)) };
    res.json(response);
  });

  router.post(
    '/api/expeditions/join/preview',
    deps.requireAccount,
    deps.inviteAttemptLimit,
    async (req, res) => {
      const account = accountOf(res);
      const invite = await inviteOf(req.body, res);
      const [fields] = await deps.galaxies.summaries({ galaxyIds: [invite.galaxyId] });
      if (fields === undefined) throw new ApiError('NOT_FOUND', "That invite code doesn't work.");
      const summary = galaxySummary(fields, deps.serverNow());
      const response: InvitePreviewResponse = {
        galaxy: {
          galaxyId: summary.galaxyId,
          name: summary.name,
          status: summary.status,
          commanderCount: summary.commanderCount,
          capacity: tuning.lifecycle.galaxyCapacity.value,
          alreadyIn: playsIn(fields, account),
        },
      };
      res.json(response);
    },
  );

  router.post(
    '/api/expeditions/join',
    deps.requireAccount,
    deps.inviteAttemptLimit,
    deps.joinLimit,
    async (req, res) => {
      const account = accountOf(res);
      const invite = await inviteOf(req.body, res);
      await answer(
        res,
        await joinGalaxy(deps, account, invite.galaxyId, requestContext(res).logger),
      );
    },
  );

  return router;
}
