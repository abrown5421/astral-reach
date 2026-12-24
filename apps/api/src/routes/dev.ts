// Dev-only routes (AR-0039, 0051), under `/api/dev`. Mounted only when dev tools are on
// (`DEV_TOOLS`, local and test); otherwise these paths are 404 like any unknown route.
//
// The routes that hand out sessions answer only requests from this machine (decision 0111):
// - `POST /api/dev/token` issues an access token for an existing, active account (AR-0025).
// - `POST /api/dev/sign-in` starts a full session for one (AR-0026): the refresh cookie plus an
//   access token. `npm run dev:galaxy` creates dev accounts.
// - `POST /api/dev/sign-up` creates an account through the age gate and Terms (AR-0027) and signs
//   it in.
// - `GET /api/dev/outbox` reads the dev outbox (AR-0029): the emails local and test builds "send",
//   newest first, with each link's token pulled out. Filter with `?to=` or `?messageId=`.
//
// Every other dev route needs a signed-in account (or the dev Commander header):
// - `GET /api/dev/rate-limit-check` sits behind a deliberately low limit (AR-0022) so a 429 and
//   its `Retry-After` are easy to see in Postman.
// - `POST /api/dev/galaxies/:galaxyId/actions` (AR-0041) applies a dev action through the same
//   write path as commands (load, advance, apply, save) and answers with the caller's view and
//   events, including the `dev` event. Dev actions never go through the command path.
// - The dev clock (AR-0040): `GET /api/dev/clock` (real time, offset, server time, and with
//   `?galaxyId=` that galaxy's game date), `POST /api/dev/clock/skip` (by game or real time; the
//   offset only grows) and `POST /api/dev/clock/reset` (back to zero).

import {
  AccountIdSchema,
  DEV_CLOCK_MAX_SKIP_MS,
  DevClockSkipRequestSchema,
  DisplayNameSchema,
  GalaxyIdSchema,
  applyAction,
  devClockSkipMs,
  eventsFor,
  viewFor,
  gameDateAt,
  type CommandResponse,
  type DevClockResponse,
  type GalaxyState,
} from '@astral-reach/sim';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { passAgeGate } from '../auth/age-gate.js';
import type { TypedCollection } from '../database/collection.js';
import type { OutboxMessage } from '../email/mailer.js';
import { sessionResponse, startSession, type SessionDeps } from '../auth/session.js';
import { ApiError, rejectionError, validationError } from '../http/errors.js';
import { newAccountId, type AccountStore, type PlayerAccount } from '../stores/accounts.js';
import { requestClockOffset } from '../clock.js';
import type { DevClockStore } from '../stores/dev-clock.js';
import { writeGalaxy } from '../game/galaxy-write.js';
import type { GameRules } from '../game/rules.js';
import { actingCommander, galaxyIdParam } from './galaxy-request.js';
import type { GalaxyStore } from '../stores/galaxies.js';

const DevTokenRequestSchema = z.strictObject({ accountId: AccountIdSchema });
/** A dev sign-up: a display name, plus the age gate's fields (checked by `passAgeGate`). */
const DevSignUpSchema = z.looseObject({ displayName: DisplayNameSchema });

export interface DevRouteDeps extends SessionDeps {
  readonly checkLimit: RequestHandler;
  readonly requireAccount: RequestHandler;
  /** Refuses requests from other machines; `loopbackOnly()` outside tests. */
  readonly sameMachine: RequestHandler;
  readonly accounts: AccountStore;
  readonly devOutbox: TypedCollection<OutboxMessage> | undefined;
  readonly galaxies: GalaxyStore<GalaxyState>;
  readonly devClock: DevClockStore | undefined;
  readonly rules: GameRules;
}

const ClockQuerySchema = z.strictObject({ galaxyId: GalaxyIdSchema.optional() });

const OutboxQuerySchema = z.strictObject({
  to: z.string().trim().toLowerCase().optional(),
  messageId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** The token in an email's link (`?token=`), if it has one. */
function tokenOf(link: string | null): string | null {
  return link === null ? null : new URL(link).searchParams.get('token');
}

export function devRoutes(deps: DevRouteDeps): Router {
  const { checkLimit, accounts, serverNow, requireAccount, sameMachine } = deps;

  /** The active account named in the body, or the matching error. */
  async function activeAccount(body: unknown) {
    const parsed = DevTokenRequestSchema.safeParse(body ?? {});
    if (!parsed.success) throw validationError(parsed.error, 'Send { "accountId": "account-…" }.');
    const account = await accounts.findById(parsed.data.accountId);
    if (account === null) throw new ApiError('NOT_FOUND', 'No account with that ID.');
    if (account.status !== 'active')
      throw new ApiError('NOT_ALLOWED', 'That account is not active.');
    return account;
  }
  const router = Router();

  router.get('/rate-limit-check', requireAccount, checkLimit, (_req, res) => {
    res.json({ ok: true });
  });

  /** The clock as it stands with `offset` (which may have just changed in this request). */
  async function clockResponse(offset: number, galaxyId?: string): Promise<DevClockResponse> {
    const realTime = serverNow() - requestClockOffset();
    const serverTime = realTime + offset;
    let galaxy: DevClockResponse['galaxy'] = null;
    if (galaxyId !== undefined) {
      const loaded = await deps.galaxies.load(galaxyId);
      if (!loaded.ok) throw new ApiError('NOT_FOUND', 'No galaxy with that ID.');
      galaxy = { galaxyId, gameDate: gameDateAt(loaded.state.createdAt, serverTime) };
    }
    return { realTime, offset, serverTime, galaxy };
  }

  function clockStore(): DevClockStore {
    if (deps.devClock === undefined) throw new ApiError('NOT_FOUND', 'No dev clock here.');
    return deps.devClock;
  }

  router.get('/clock', requireAccount, async (req, res) => {
    const parsed = ClockQuerySchema.safeParse(req.query);
    if (!parsed.success) throw validationError(parsed.error);
    res.json(await clockResponse(await clockStore().read(), parsed.data.galaxyId));
  });

  router.post('/clock/skip', requireAccount, async (req, res) => {
    const parsed = DevClockSkipRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw validationError(
        parsed.error,
        'Send { "game": { "months": 3 } } or { "real": { "hours": 6 } }.',
      );
    }
    const ms = devClockSkipMs(parsed.data);
    if (ms <= 0 || ms > DEV_CLOCK_MAX_SKIP_MS) {
      throw new ApiError('VALIDATION', 'A skip moves the clock by up to 10 real years.');
    }
    res.json(await clockResponse(await clockStore().skip(ms)));
  });

  router.post('/clock/reset', requireAccount, async (_req, res) => {
    await clockStore().reset();
    res.json(await clockResponse(0));
  });

  router.post('/galaxies/:galaxyId/actions', requireAccount, async (req, res) => {
    const { rules } = deps;
    if (rules.devActions === undefined) throw new ApiError('NOT_FOUND', 'No dev actions here.');
    const registry = rules.devActions;
    const galaxyId = galaxyIdParam(req);
    const commanderId = actingCommander(res, galaxyId);
    const body: unknown = req.body ?? {};
    const parsed = registry.schema.safeParse(body);
    if (!parsed.success) {
      const type =
        typeof body === 'object' && body !== null && 'type' in body ? body.type : undefined;
      if (typeof type !== 'string' || !Object.hasOwn(registry.definitions, type)) {
        throw new ApiError('UNKNOWN_COMMAND', 'The body is not a known dev action.');
      }
      throw validationError(parsed.error, `Invalid ${type} action.`);
    }
    const written = await writeGalaxy(
      { galaxies: deps.galaxies, rules, serverNow },
      galaxyId,
      commanderId,
      (state, now) => applyAction(registry, state, parsed.data, { now, actorId: commanderId }),
    );
    if (!written.ok) throw rejectionError(written.rejection);
    const view = viewFor(written.state, commanderId, written.now, rules.views);
    if (!view.ok) throw new ApiError('INTERNAL', view.error.message);
    const events = eventsFor(written.events, commanderId, written.state, rules.eventVisibility);
    const response: CommandResponse = { view: view.view as CommandResponse['view'], events };
    res.json(response);
  });

  router.post('/token', sameMachine, async (req, res) => {
    const account = await activeAccount(req.body);
    res.json(await sessionResponse(account, deps));
  });

  router.post('/sign-in', sameMachine, async (req, res) => {
    const account = await activeAccount(req.body);
    res.json(await startSession(req, res, account, deps));
  });

  router.get('/outbox', sameMachine, async (req, res) => {
    if (deps.devOutbox === undefined) throw new ApiError('NOT_FOUND', 'No dev outbox here.');
    const parsed = OutboxQuerySchema.safeParse(req.query);
    if (!parsed.success) throw validationError(parsed.error);
    const { to, messageId, limit } = parsed.data;
    const messages = await deps.devOutbox.find(
      { ...(to === undefined ? {} : { to }), ...(messageId === undefined ? {} : { messageId }) },
      { sort: { createdAt: -1, _id: -1 }, limit },
    );
    res.json({
      messages: messages.map(
        ({ messageId: id, to: address, kind, subject, text, link, createdAt }) => ({
          messageId: id,
          to: address,
          kind,
          subject,
          text,
          link,
          token: tokenOf(link),
          createdAt,
        }),
      ),
    });
  });

  router.post('/sign-up', sameMachine, async (req, res) => {
    const parsed = DevSignUpSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw validationError(parsed.error);
    const { displayName, ...gateFields } = parsed.data;
    // The gate runs before anything is created; a refusal leaves no account behind.
    const gate = passAgeGate(req, res, gateFields, deps);
    const now = serverNow();
    const account: PlayerAccount = {
      schemaVersion: 1,
      accountId: newAccountId(),
      version: 0,
      displayName,
      email: null,
      emailVerified: false,
      identities: {},
      ...gate,
      roles: ['player'],
      settings: {},
      status: 'active',
      commanders: [],
      createdAt: now,
    };
    const created = await accounts.create(account);
    if (!created.ok) throw new ApiError('CONFLICT', 'Could not create the account. Try again.');
    res.status(201).json(await startSession(req, res, created.account, deps));
  });

  return router;
}
