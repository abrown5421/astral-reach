// Long text (AR-0066; 0093): `GET /api/galaxies/:galaxyId/texts/:slot` resolves one long text when a
// player opens it, and records the first read if this is it. Short text needs no route: it arrives
// inline with the view.
//
//   load the galaxy → advanceTo(serverNow) in memory → build the facts → resolve → respond
//
// The read never saves the galaxy: resolution is deterministic (AR-0011), so the next view or
// command saves the same results. The only write is the text's first read.

import { advanceTo, parseTextSlotId, type GalaxyState, type TextResponse } from '@astral-reach/sim';
import { Router } from 'express';
import type { ServerNow } from '../clock.js';
import type { GameRules } from '../game/rules.js';
import { ApiError, storeError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import type { AccountStore } from '../stores/accounts.js';
import type { GalaxyStore } from '../stores/galaxies.js';
import type { LongTextSources } from '../text/long-texts.js';
import type { TextService } from '../text/text-service.js';
import {
  actingCommander,
  advanceTarget,
  assertCommanderIn,
  galaxyIdParam,
} from './galaxy-request.js';

export interface TextRouteDeps {
  readonly galaxies: GalaxyStore<GalaxyState>;
  readonly accounts: AccountStore;
  readonly rules: GameRules;
  readonly serverNow: ServerNow;
  readonly textService: TextService;
  readonly longTexts: LongTextSources;
}

export function textRoutes(deps: TextRouteDeps): Router {
  const { galaxies, accounts, rules, serverNow, textService, longTexts } = deps;
  const router = Router();

  router.get('/api/galaxies/:galaxyId/texts/:slot', async (req, res) => {
    const { logger } = requestContext(res);
    const galaxyId = galaxyIdParam(req);
    const commanderId = actingCommander(res, galaxyId);
    const slot = parseTextSlotId(String(req.params.slot));
    if (slot === null) {
      throw new ApiError('VALIDATION', 'The text slot is invalid: <text type>:<subject>.');
    }

    const loaded = await galaxies.load(galaxyId);
    if (!loaded.ok) throw storeError(loaded.error);
    assertCommanderIn(loaded.state, commanderId);
    const now = advanceTarget(loaded.state, serverNow());
    const advanced = advanceTo(loaded.state, now, rules.timerKinds);
    if (!advanced.ok) throw new ApiError('INTERNAL', advanced.error.message);
    const state = advanced.state;

    const source = longTexts.get(slot.textType);
    const facts =
      source === undefined
        ? undefined
        : await source.facts({
            state,
            subjectId: slot.subjectId,
            displayNameOf: async (id) =>
              (await accounts.findByCommander(galaxyId, id))?.displayName ?? null,
          });
    if (source === undefined || facts === undefined) {
      throw new ApiError('NOT_FOUND', 'No such text.');
    }

    const [text] = await textService.resolve(
      state,
      [{ slot, type: source.type, facts }],
      now,
      logger,
    );
    if (text === undefined) throw new ApiError('INTERNAL', 'The text did not resolve.');
    logger.info('text', { galaxyId, commanderId, slot: text.slot, source: text.source });
    const response: TextResponse = { text };
    res.json(response);
  });

  return router;
}
