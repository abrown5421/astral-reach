// Session routes (AR-0026), under /api/auth so the refresh cookie (path /api/auth) reaches them.
//
// - POST /api/auth/refresh: exchanges the refresh cookie for a new one (rotation) and a new
//   access token. A used or revoked token ends its whole family (reuse detection).
// - POST /api/auth/sign-out: revokes the current refresh token and clears the cookie.
// - POST /api/auth/sign-out-all: revokes every refresh token of the signed-in account.
// - GET /api/auth/terms: the Terms version sign-up must accept (AR-0027).
// - POST /api/auth/terms: the signed-in account accepts the current Terms again.
//
// Refresh and sign-out are authenticated by the cookie alone, so they need the CSRF header.
// Sign-out-all needs an access token (Authorization header), which a forged request can't send.

import { AcceptTermsSchema, type SessionResponse } from '@astral-reach/sim';
import { Router, type RequestHandler } from 'express';
import { termsOutdated } from '../auth/age-gate.js';
import { callerOf } from '../auth/authenticate.js';
import {
  clearRefreshCookie,
  refreshCookieOf,
  requireCsrfHeader,
  sessionResponse,
  setRefreshCookie,
  type SessionDeps,
} from '../auth/session.js';
import { ApiError, validationError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import type { AccountStore } from '../stores/accounts.js';

export interface AuthRouteDeps extends SessionDeps {
  readonly accounts: AccountStore;
  /** `authenticate`, for routes that need an access token. */
  readonly requireAccount: RequestHandler;
}

export function authRoutes(deps: AuthRouteDeps): Router {
  const { accounts, refreshTokens, serverNow, requireAccount, termsVersion } = deps;
  const router = Router();

  router.post('/api/auth/refresh', requireCsrfHeader, async (req, res) => {
    const { logger } = requestContext(res);
    const raw = refreshCookieOf(req);
    if (raw === undefined) {
      throw new ApiError('UNAUTHENTICATED', 'No session. Sign in again.', { reason: 'MISSING' });
    }
    const now = serverNow();
    const rotated = await refreshTokens.rotate(raw, now);
    if (!rotated.ok) {
      clearRefreshCookie(req, res);
      if (rotated.reason === 'REUSED') {
        logger.warn('refresh-token-reuse', { accountId: rotated.accountId });
      }
      throw new ApiError(
        'UNAUTHENTICATED',
        rotated.reason === 'EXPIRED'
          ? 'Your session has expired. Sign in again.'
          : 'Sign in again.',
        { reason: rotated.reason },
      );
    }
    const { record, token } = rotated.issued;
    const account = await accounts.findById(record.accountId);
    if (account === null || account.status !== 'active') {
      await refreshTokens.revokeAccount(record.accountId, 'account', now);
      clearRefreshCookie(req, res);
      throw new ApiError('UNAUTHENTICATED', 'This account can no longer sign in.', {
        reason: 'ACCOUNT_INACTIVE',
      });
    }
    setRefreshCookie(req, res, token, record.expiresAt.getTime(), now);
    const response: SessionResponse = await sessionResponse(account, deps);
    res.json(response);
  });

  router.post('/api/auth/sign-out', requireCsrfHeader, async (req, res) => {
    const raw = refreshCookieOf(req);
    if (raw !== undefined) await refreshTokens.revoke(raw, 'signed-out', serverNow());
    clearRefreshCookie(req, res);
    res.status(204).end();
  });

  router.post('/api/auth/sign-out-all', requireAccount, async (req, res) => {
    const caller = callerOf(res);
    if (caller.kind !== 'account') {
      throw new ApiError('UNAUTHENTICATED', 'Sign in with an access token to sign out everywhere.');
    }
    const revoked = await refreshTokens.revokeAccount(
      caller.account.accountId,
      'signed-out-everywhere',
      serverNow(),
    );
    clearRefreshCookie(req, res);
    res.json({ revoked });
  });

  router.get('/api/auth/terms', (_req, res) => {
    res.json({ version: termsVersion });
  });

  router.post('/api/auth/terms', requireAccount, async (req, res) => {
    const caller = callerOf(res);
    if (caller.kind !== 'account') {
      throw new ApiError('UNAUTHENTICATED', 'Sign in with an access token to accept the Terms.');
    }
    const parsed = AcceptTermsSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw validationError(parsed.error);
    if (parsed.data.termsVersion !== termsVersion) throw termsOutdated();
    const { account } = caller;
    const updated = await accounts.update(
      { ...account, terms: { version: termsVersion, acceptedAt: serverNow() } },
      account.version,
    );
    if (!updated.ok) {
      throw new ApiError('CONFLICT', 'The account changed at the same time. Try again.');
    }
    res.json(await sessionResponse(updated.account, deps));
  });

  return router;
}
