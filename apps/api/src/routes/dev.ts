// Dev-only routes (AR-0039, 0051), under `/api/dev`. Mounted only when dev tools are on
// (`DEV_TOOLS`, local and test); otherwise these paths are 404 like any unknown route.
//
// The routes that hand out sessions answer only requests from this machine (decision 0111). They
// are the only password-free sign-in in the codebase, and they sign in dev accounts only (decision
// 0113): accounts flagged `dev`, which scenario loads (AR-0043), `npm run dev:galaxy` and dev
// sign-up make. Any other account is refused (403 `NOT_A_DEV_ACCOUNT`), even locally.
// - `POST /api/dev/sign-in-as` (AR-0044) starts a full session for a dev account, like a real sign-in:
//   the refresh cookie plus an access token (AR-0025, AR-0026).
// - `POST /api/dev/token` issues just an access token for one (AR-0025), handy in Postman.
// - `POST /api/dev/sign-up` creates a dev account through the age gate and Terms (AR-0027) and
//   signs it in.
// - `GET /api/dev/outbox` reads the dev outbox (AR-0029): the emails local and test builds "send",
//   newest first, with each link's token pulled out. Filter with `?to=` or `?messageId=`.
//
// - Scenarios (AR-0043): `GET /api/dev/scenarios` lists the repo's scenario files (read from disk
//   on every request), and `POST /api/dev/scenarios/:name/load` runs one from the current server
//   time, saves its galaxy (replacing the one with the same ID), makes a dev account for each of
//   its Commanders and skips the dev clock by the scenario's total skipped time, so server time
//   matches the scenario's end. Loading makes accounts that sign in without a password, so these
//   answer only this machine too.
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
  migrate,
  runScenario,
  SCENARIO_DOCUMENT,
  eventsFor,
  viewFor,
  gameDateAt,
  type CommandResponse,
  type DevClockResponse,
  type GalaxyState,
  type ScenarioListResponse,
  type ScenarioLoadResponse,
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
import type { DevScenarioStore } from '../stores/dev-scenarios.js';
import { ensureDevAccount } from '../dev/dev-accounts.js';
import type { ScenarioLibrary } from '../dev/scenario-library.js';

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
  /** The scenario files (AR-0043); the repo's `scenarios/` folder outside tests. */
  readonly scenarios: ScenarioLibrary | undefined;
  /** Where scenario-loaded galaxies came from (AR-0043). */
  readonly devScenarios: DevScenarioStore | undefined;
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

  /** The active dev account named in the body, or the matching error. */
  async function devAccount(body: unknown) {
    const parsed = DevTokenRequestSchema.safeParse(body ?? {});
    if (!parsed.success) throw validationError(parsed.error, 'Send { "accountId": "account-…" }.');
    const account = await accounts.findById(parsed.data.accountId);
    if (account === null) throw new ApiError('NOT_FOUND', 'No account with that ID.');
    if (account.dev !== true) {
      throw new ApiError('NOT_ALLOWED', 'Only dev accounts sign in here.', {
        reason: 'NOT_A_DEV_ACCOUNT',
      });
    }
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

  function scenarioStores(): { library: ScenarioLibrary; loads: DevScenarioStore } {
    if (deps.scenarios === undefined || deps.devScenarios === undefined) {
      throw new ApiError('NOT_FOUND', 'No scenarios here.');
    }
    return { library: deps.scenarios, loads: deps.devScenarios };
  }

  router.get('/scenarios', sameMachine, async (_req, res) => {
    const { library } = scenarioStores();
    const scenarios: ScenarioListResponse['scenarios'] = [];
    for (const name of await library.list()) {
      const file = await library.read(name);
      if (!file.ok) {
        scenarios.push({ name, description: null, problem: file.message });
        continue;
      }
      const checked = migrate(SCENARIO_DOCUMENT, file.raw);
      if (!checked.ok) {
        const issue = checked.error.issues?.[0];
        const where =
          issue === undefined ? '' : ` (at ${issue.path.join('.') || 'the top'}: ${issue.message})`;
        scenarios.push({ name, description: null, problem: `${checked.error.message}${where}` });
        continue;
      }
      scenarios.push({ name, description: checked.value.description, problem: null });
    }
    const response: ScenarioListResponse = { scenarios };
    res.json(response);
  });

  router.post('/scenarios/:name/load', sameMachine, async (req, res) => {
    const { library, loads } = scenarioStores();
    const name = String(req.params.name);
    const file = await library.read(name);
    if (!file.ok) {
      throw new ApiError(file.problem === 'NOT_FOUND' ? 'NOT_FOUND' : 'VALIDATION', file.message);
    }
    const startedAt = serverNow();
    const run = runScenario(file.raw, startedAt, deps.rules);
    if (!run.ok) {
      throw new ApiError(
        run.error.code === 'INVALID_SCENARIO' ? 'VALIDATION' : 'RULE_REJECTED',
        run.error.message,
        { scenarioError: run.error.code, step: run.error.step },
      );
    }
    if (run.scenario.name !== name) {
      throw new ApiError(
        'VALIDATION',
        `${name}.json says its name is ${run.scenario.name}; they must match.`,
      );
    }
    if (run.skippedMs > DEV_CLOCK_MAX_SKIP_MS) {
      throw new ApiError('VALIDATION', 'A scenario skips up to 10 real years in total.');
    }
    const galaxyId = run.state.galaxyId;
    const replaced = (await deps.galaxies.load(galaxyId)).ok;
    await deps.galaxies.overwrite(run.state);
    const commanders: ScenarioLoadResponse['commanders'] = [];
    for (const [label, commanderId] of Object.entries(run.commanders)) {
      const account = await ensureDevAccount(accounts, {
        galaxyId,
        commanderId,
        displayName: `Dev ${label}`,
        now: startedAt,
        termsVersion: deps.termsVersion,
      });
      commanders.push({
        label,
        commanderId,
        accountId: account.accountId,
        displayName: account.displayName ?? '',
      });
    }
    await loads.record({
      schemaVersion: 1,
      galaxyId,
      scenario: name,
      loadedAt: startedAt,
      commanders: commanders.map(({ label, commanderId, accountId }) => ({
        label,
        commanderId,
        accountId,
      })),
    });
    if (run.skippedMs > 0) await clockStore().skip(run.skippedMs);
    const response: ScenarioLoadResponse = {
      scenario: name,
      galaxyId,
      replaced,
      startedAt,
      serverTime: run.now,
      skippedMs: run.skippedMs,
      gameDate: gameDateAt(run.state.createdAt, run.now),
      commanders,
    };
    res.json(response);
  });

  router.post('/token', sameMachine, async (req, res) => {
    const account = await devAccount(req.body);
    res.json(await sessionResponse(account, deps));
  });

  router.post('/sign-in-as', sameMachine, async (req, res) => {
    const account = await devAccount(req.body);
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
      dev: true,
    };
    const created = await accounts.create(account);
    if (!created.ok) throw new ApiError('CONFLICT', 'Could not create the account. Try again.');
    res.status(201).json(await startSession(req, res, created.account, deps));
  });

  return router;
}
