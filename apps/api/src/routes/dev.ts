// Dev-only routes (local and test; never mounted in staging or production, 0051).
//
// - `GET /dev/rate-limit-check` sits behind a deliberately low limit (AR-0022) so a 429 and its
//   `Retry-After` are easy to see in Postman.
// - `POST /dev/token` issues an access token for an existing, active account (AR-0025), standing in
//   for sign-in until the sign-in tickets exist. `npm run dev:galaxy` creates dev accounts.

import { AccountIdSchema } from '@astral-reach/sim';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { AccessTokens } from '../auth/tokens.js';
import { ApiError, validationError } from '../http/errors.js';
import type { AccountStore } from '../stores/accounts.js';

const DevTokenRequestSchema = z.strictObject({ accountId: AccountIdSchema });

export const DevTokenResponseSchema = z.strictObject({
  accessToken: z.string(),
  /** Epoch ms. */
  expiresAt: z.number().int(),
  accountId: AccountIdSchema,
});

export interface DevRouteDeps {
  readonly checkLimit: RequestHandler;
  readonly tokens: AccessTokens;
  readonly accounts: AccountStore;
}

export function devRoutes(deps: DevRouteDeps): Router {
  const { checkLimit, tokens, accounts } = deps;
  const router = Router();

  router.get('/dev/rate-limit-check', checkLimit, (_req, res) => {
    res.json({ ok: true });
  });

  router.post('/dev/token', async (req, res) => {
    const body = DevTokenRequestSchema.safeParse(req.body ?? {});
    if (!body.success) throw validationError(body.error, 'Send { "accountId": "account-…" }.');
    const account = await accounts.findById(body.data.accountId);
    if (account === null) throw new ApiError('NOT_FOUND', 'No account with that ID.');
    if (account.status !== 'active')
      throw new ApiError('NOT_ALLOWED', 'That account is not active.');
    const { token, expiresAt } = await tokens.issue(account.accountId, account.roles);
    const response: z.infer<typeof DevTokenResponseSchema> = {
      accessToken: token,
      expiresAt,
      accountId: account.accountId,
    };
    res.json(response);
  });

  return router;
}
