// Session routes (AR-0026), under /api/auth so the refresh cookie (path /api/auth) reaches them.
//
// - POST /api/auth/refresh: exchanges the refresh cookie for a new one (rotation) and a new
//   access token. A used or revoked token ends its whole family (reuse detection).
// - POST /api/auth/sign-out: revokes the current refresh token and clears the cookie.
// - POST /api/auth/sign-out-all: revokes every refresh token of the signed-in account.
//
// Refresh and sign-out are authenticated by the cookie alone, so they need the CSRF header.
// Sign-out-all needs an access token (Authorization header), which a forged request can't send.

import type { SessionResponse } from '@astral-reach/sim';
import { Router, type RequestHandler } from 'express';
import { callerOf } from '../auth/authenticate.js';
import {
  clearRefreshCookie,
  refreshCookieOf,
  requireCsrfHeader,
  setRefreshCookie,
  type SessionDeps,
} from '../auth/session.js';
import { ApiError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import type { AccountStore } from '../stores/accounts.js';

export interface AuthRouteDeps extends SessionDeps {
  readonly accounts: AccountStore;
  /** `authenticate`, for routes that need an access token. */
  readonly requireAccount: RequestHandler;
}

export function authRoutes(deps: AuthRouteDeps): Router {
  const { accounts, refreshTokens, tokens, serverNow, requireAccount } = deps;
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
    const access = await tokens.issue(account.accountId, account.roles);
    const response: SessionResponse = {
      accessToken: access.token,
      expiresAt: access.expiresAt,
      accountId: account.accountId,
    };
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

  return router;
}
