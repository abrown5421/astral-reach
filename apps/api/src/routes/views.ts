// The read path (AR-0021): `GET /api/galaxies/:galaxyId/view` shows the galaxy advanced to now.
//
//   load the galaxy → advanceTo(serverNow) in memory → save only if a timer resolved → respond
//
// The view's inline short text is resolved with it, and its first reads recorded (AR-0066).
//
// A read that resolved nothing writes nothing, unless the Commander's stored last visit (AR-0096)
// is stale (`visitSaveInterval`): then it saves the visit, so polling doesn't write each time.
// A read that saves tries to save with the loaded version; on a conflict it skips the save and still answers with the view it computed.
// That's safe because resolution is deterministic (AR-0011): whoever saved first holds the same
// results, so two readers (or a reader and a command) never fail because of each other.
// Nothing is kept between requests and nothing runs in the background (architecture rule 4).

import {
  advanceTo,
  closeEnrollmentIfDue,
  logEvents,
  recordVisit,
  timerEndsAt,
  tuning,
  type GalaxyState,
  type ViewResponse,
} from '@astral-reach/sim';
import { Router } from 'express';
import { readSystemClock, type ServerNow } from '../clock.js';
import type { GameRules } from '../game/rules.js';
import { commanderViewBody } from '../game/view-body.js';
import { ApiError, storeError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import type { GalaxyStore } from '../stores/galaxies.js';
import type { TextService } from '../text/text-service.js';
import {
  actingCommander,
  advanceTarget,
  assertCommanderIn,
  galaxyIdParam,
} from './galaxy-request.js';

export interface ViewRouteDeps {
  readonly galaxies: GalaxyStore<GalaxyState>;
  readonly rules: GameRules;
  readonly serverNow: ServerNow;
  readonly textService: TextService;
}

/** What the read did with the advanced state. */
type SaveOutcome = 'none' | 'saved' | 'skipped';

export function viewRoutes(deps: ViewRouteDeps): Router {
  const { galaxies, rules, serverNow, textService } = deps;
  const router = Router();

  router.get('/api/galaxies/:galaxyId/view', async (req, res) => {
    const started = readSystemClock();
    const { logger } = requestContext(res);
    const galaxyId = galaxyIdParam(req);
    const commanderId = actingCommander(res, galaxyId);

    const loaded = await galaxies.load(galaxyId);
    if (!loaded.ok) throw storeError(loaded.error);
    const state = loaded.state;
    assertCommanderIn(state, commanderId);

    const now = advanceTarget(state, serverNow());
    const due = state.timers.filter((timer) => timerEndsAt(timer) <= now).length;
    const advanced = advanceTo(state, now, rules.timerKinds);
    if (!advanced.ok) throw new ApiError('INTERNAL', advanced.error.message);
    // Resolved timers' events go into the event logs (AR-0098), saved with them. Enrollment closes
    // lazily (AR-0094); a read stores it only if it saves anyway.
    const logged = logEvents(advanced.state, advanced.events, rules.eventVisibility);
    const closed = closeEnrollmentIfDue(logged, now);
    // The visit (AR-0096): kept in the view's state, stored when the stored one is stale.
    const lastVisitAt = state.commanders[commanderId]?.lastVisitAt ?? now;
    const current = recordVisit(closed, commanderId, now);
    const visitStale =
      current !== closed && now - lastVisitAt >= tuning.engine.visitSaveInterval.value;

    let save: SaveOutcome = 'none';
    if (due > 0 || visitStale) {
      const saved = await galaxies.save(current, state.stateVersion);
      if (saved.ok) save = 'saved';
      else if (saved.error.code === 'CONFLICT') save = 'skipped';
      else throw storeError(saved.error);
    }

    // Built before this visit is recorded, so its report counts from the stored last visit.
    const view = await commanderViewBody(closed, commanderId, now, rules, textService, logger);
    logger.info('view', {
      galaxyId,
      commanderId,
      dueTimers: due,
      visitSaved: save === 'saved' && visitStale,
      save,
      durationMs: readSystemClock() - started,
    });
    const response: ViewResponse = { view };
    res.json(response);
  });

  return router;
}
