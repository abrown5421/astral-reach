// Invite codes (AR-0095; 0009, 0096 Y6): a Commander in an enrolling galaxy creates codes, lists
// and revokes them. Joining by code is `POST /api/expeditions/join` (routes/expeditions.ts).
//
//   POST   /api/galaxies/:galaxyId/invites         → 201 { invite }
//   GET    /api/galaxies/:galaxyId/invites         → 200 { status, cap, invites }
//   DELETE /api/galaxies/:galaxyId/invites/:code   → 204
//
// Codes change nothing in the galaxy, so these routes read it (to check the Commander and whether
// it still enrolls) but never save it. Only a code's creator sees or revokes it.

import {
  hasRoom,
  tuning,
  type CreateInviteResponse,
  type GalaxyState,
  type InviteListResponse,
  type InviteRefusal,
  type InviteView,
} from '@astral-reach/sim';
import { Router } from 'express';
import type { ServerNow } from '../clock.js';
import { ApiError, storeError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import type { GalaxyStore } from '../stores/galaxies.js';
import {
  displayInviteCode,
  normalizeInviteCode,
  type Invite,
  type InviteStore,
} from '../stores/invites.js';
import {
  actingCommander,
  advanceTarget,
  assertCommanderIn,
  galaxyIdParam,
} from './galaxy-request.js';

export interface InviteRouteDeps {
  readonly galaxies: GalaxyStore<GalaxyState>;
  readonly invites: InviteStore;
  readonly serverNow: ServerNow;
}

function refuse(status: 'NOT_FOUND' | 'CONFLICT', reason: InviteRefusal, message: string) {
  return new ApiError(status, message, { reason });
}

export function inviteView(invite: Invite): InviteView {
  return { code: displayInviteCode(invite.code), createdAt: invite.createdAt };
}

export function inviteRoutes(deps: InviteRouteDeps): Router {
  const { galaxies, invites, serverNow } = deps;
  const cap = tuning.lifecycle.inviteCodeCap.value;
  const router = Router();
  const capReached = () =>
    refuse('CONFLICT', 'INVITE_CAP', `You can hold ${cap} codes at a time. Revoke one first.`);

  /** The galaxy and the caller's Commander in it, with whether it still takes Commanders now. */
  async function load(galaxyId: string, commanderId: string) {
    const loaded = await galaxies.load(galaxyId);
    if (!loaded.ok) throw storeError(loaded.error);
    assertCommanderIn(loaded.state, commanderId);
    const now = advanceTarget(loaded.state, serverNow());
    return { open: hasRoom(loaded.state, now), now };
  }

  router.post('/api/galaxies/:galaxyId/invites', async (req, res) => {
    const { logger } = requestContext(res);
    const galaxyId = galaxyIdParam(req);
    const commanderId = actingCommander(res, galaxyId);
    const { open, now } = await load(galaxyId, commanderId);
    if (!open) {
      throw refuse('CONFLICT', 'GALAXY_CLOSED', 'This galaxy is no longer taking new Commanders.');
    }
    const held = await invites.activeFor(galaxyId, commanderId);
    if (held.length >= cap) throw capReached();
    const invite = await invites.create(galaxyId, commanderId, now);
    // Creates at once can all pass the check above: any that finds itself over takes its code back
    // (racers may all be refused; the cap always holds).
    if ((await invites.activeFor(galaxyId, commanderId)).length > cap) {
      await invites.revoke(galaxyId, commanderId, invite.code, now);
      throw capReached();
    }
    logger.info('invite-created', { galaxyId, commanderId, held: held.length + 1 });
    const response: CreateInviteResponse = { invite: inviteView(invite) };
    res.status(201).json(response);
  });

  router.get('/api/galaxies/:galaxyId/invites', async (req, res) => {
    const galaxyId = galaxyIdParam(req);
    const commanderId = actingCommander(res, galaxyId);
    const { open } = await load(galaxyId, commanderId);
    const held = await invites.activeFor(galaxyId, commanderId);
    const response: InviteListResponse = {
      status: open ? 'enrolling' : 'closed',
      cap,
      invites: held.map(inviteView),
    };
    res.json(response);
  });

  router.delete('/api/galaxies/:galaxyId/invites/:code', async (req, res) => {
    const { logger } = requestContext(res);
    const galaxyId = galaxyIdParam(req);
    const commanderId = actingCommander(res, galaxyId);
    const { now } = await load(galaxyId, commanderId);
    const code = normalizeInviteCode(String(req.params.code));
    const revoked = code !== null && (await invites.revoke(galaxyId, commanderId, code, now));
    if (!revoked) throw refuse('NOT_FOUND', 'INVITE_INVALID', 'You have no such invite code.');
    logger.info('invite-revoked', { galaxyId, commanderId });
    res.status(204).end();
  });

  return router;
}
