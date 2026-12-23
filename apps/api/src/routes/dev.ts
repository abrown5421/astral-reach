// Dev-only routes (local and test; never mounted in staging or production, 0051).
//
// - `GET /dev/rate-limit-check` sits behind a deliberately low limit (AR-0022) so a 429 and its
//   `Retry-After` are easy to see in Postman.
// - `POST /dev/token` issues an access token for an existing, active account (AR-0025).
// - `POST /dev/sign-in` starts a full session for one (AR-0026): the refresh cookie plus an access
//   token, as a real sign-in will. Both stand in for sign-in until the sign-in tickets exist;
//   `npm run dev:galaxy` creates dev accounts.

import { AccountIdSchema, type SessionResponse } from '@astral-reach/sim';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { startSession, type SessionDeps } from '../auth/session.js';
import { ApiError, validationError } from '../http/errors.js';
import type { AccountStore } from '../stores/accounts.js';

const DevTokenRequestSchema = z.strictObject({ accountId: AccountIdSchema });

export interface DevRouteDeps extends SessionDeps {
  readonly checkLimit: RequestHandler;
  readonly accounts: AccountStore;
}

export function devRoutes(deps: DevRouteDeps): Router {
  const { checkLimit, tokens, accounts } = deps;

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
    const { token, expiresAt } = await tokens.issue(account.accountId, account.roles);
    const response: SessionResponse = {
      accessToken: token,
      expiresAt,
      accountId: account.accountId,
    };
    res.json(response);
  });

  router.post('/dev/sign-in', async (req, res) => {
    const account = await activeAccount(req.body);
    res.json(await startSession(req, res, account, deps));
  });

  return router;
}
