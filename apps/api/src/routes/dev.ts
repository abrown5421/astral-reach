// Dev-only routes (local and test; never mounted in staging or production, 0051).
//
// - `GET /dev/rate-limit-check` sits behind a deliberately low limit (AR-0022) so a 429 and its
//   `Retry-After` are easy to see in Postman.
// - `POST /dev/token` issues an access token for an existing, active account (AR-0025).
// - `POST /dev/sign-in` starts a full session for one (AR-0026): the refresh cookie plus an access
//   token, as a real sign-in will. Both stand in for sign-in until the sign-in tickets exist;
//   `npm run dev:galaxy` creates dev accounts.
// - `POST /dev/sign-up` creates an account through the age gate and Terms (AR-0027) and signs it
//   in, standing in for sign-up until AR-0028.
// - `GET /dev/outbox` reads the dev outbox (AR-0029): the emails local and test builds "send",
//   newest first, with each link's token pulled out. Filter with `?to=` or `?messageId=`.

import { AccountIdSchema, DisplayNameSchema } from '@astral-reach/sim';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { passAgeGate } from '../auth/age-gate.js';
import type { TypedCollection } from '../database/collection.js';
import type { OutboxMessage } from '../email/mailer.js';
import { sessionResponse, startSession, type SessionDeps } from '../auth/session.js';
import { ApiError, validationError } from '../http/errors.js';
import { newAccountId, type AccountStore, type PlayerAccount } from '../stores/accounts.js';

const DevTokenRequestSchema = z.strictObject({ accountId: AccountIdSchema });
/** A dev sign-up: a display name, plus the age gate's fields (checked by `passAgeGate`). */
const DevSignUpSchema = z.looseObject({ displayName: DisplayNameSchema });

export interface DevRouteDeps extends SessionDeps {
  readonly checkLimit: RequestHandler;
  readonly accounts: AccountStore;
  readonly devOutbox: TypedCollection<OutboxMessage> | undefined;
}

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
  const { checkLimit, accounts, serverNow } = deps;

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

  router.get('/dev/rate-limit-check', checkLimit, (_req, res) => {
    res.json({ ok: true });
  });

  router.post('/dev/token', async (req, res) => {
    const account = await activeAccount(req.body);
    res.json(await sessionResponse(account, deps));
  });

  router.post('/dev/sign-in', async (req, res) => {
    const account = await activeAccount(req.body);
    res.json(await startSession(req, res, account, deps));
  });

  router.get('/dev/outbox', async (req, res) => {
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

  router.post('/dev/sign-up', async (req, res) => {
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
