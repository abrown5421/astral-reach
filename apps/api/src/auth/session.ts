// Sessions (AR-0026): a sign-in issues a refresh token (in a cookie) and an access token (in the
// response body). The cookie follows 0091: host-only, httpOnly, SameSite=Strict, Secure on HTTPS,
// and sent only to /api/auth. The web app keeps the access token in memory (E05).

import { CSRF_HEADER, CSRF_HEADER_VALUE, tuning, type SessionResponse } from '@astral-reach/sim';
import type { Request, RequestHandler, Response } from 'express';
import type { ServerNow } from '../clock.js';
import { parseCookies, serializeCookie } from '../http/cookies.js';
import { ApiError } from '../http/errors.js';
import type { PlayerAccount } from '../stores/accounts.js';
import { deviceLabelFrom, type RefreshTokenStore } from '../stores/refresh-tokens.js';
import { mustAcceptTerms } from './age-gate.js';
import type { AccessTokens } from './tokens.js';

export const REFRESH_COOKIE = 'ar_refresh';
export const REFRESH_COOKIE_PATH = '/api/auth';

export interface SessionDeps {
  readonly tokens: AccessTokens;
  readonly refreshTokens: RefreshTokenStore;
  readonly serverNow: ServerNow;
  /** The current Terms version (AR-0027), for `mustAcceptTerms`. */
  readonly termsVersion: string;
}

/** The raw refresh token the request's cookie carries, if any. */
export function refreshCookieOf(req: Request): string | undefined {
  const value = parseCookies(req.get('cookie'))[REFRESH_COOKIE];
  return value === undefined || value === '' ? undefined : value;
}

/** Sets the refresh cookie. `Secure` whenever the request came over HTTPS (Render). */
export function setRefreshCookie(
  req: Request,
  res: Response,
  token: string,
  expiresAt: number,
  now: number,
) {
  res.append(
    'Set-Cookie',
    serializeCookie(REFRESH_COOKIE, token, {
      path: REFRESH_COOKIE_PATH,
      maxAgeSeconds: (expiresAt - now) / 1000,
      httpOnly: true,
      secure: req.secure,
      sameSite: 'Strict',
    }),
  );
}

/** Tells the browser to delete the refresh cookie. */
export function clearRefreshCookie(req: Request, res: Response) {
  res.append(
    'Set-Cookie',
    serializeCookie(REFRESH_COOKIE, '', {
      path: REFRESH_COOKIE_PATH,
      maxAgeSeconds: 0,
      httpOnly: true,
      secure: req.secure,
      sameSite: 'Strict',
    }),
  );
}

/**
 * Starts a session for an account that just signed in: a new refresh-token family in the cookie,
 * and a new access token in the returned body. Sign-in tickets (AR-0028 onward) call this.
 */
export async function startSession(
  req: Request,
  res: Response,
  account: PlayerAccount,
  deps: SessionDeps,
): Promise<SessionResponse> {
  const now = deps.serverNow();
  const refresh = await deps.refreshTokens.issue(
    account.accountId,
    deviceLabelFrom(req.get('user-agent')),
    now,
  );
  setRefreshCookie(req, res, refresh.token, refresh.record.expiresAt.getTime(), now);
  return sessionResponse(account, deps);
}

/** A new access token for an account, as every route that issues one answers. */
export async function sessionResponse(
  account: PlayerAccount,
  deps: Pick<SessionDeps, 'tokens' | 'termsVersion'>,
): Promise<SessionResponse> {
  const access = await deps.tokens.issue(account.accountId, account.roles);
  return {
    accessToken: access.token,
    expiresAt: access.expiresAt,
    accountId: account.accountId,
    mustAcceptTerms: mustAcceptTerms(account, deps.termsVersion),
  };
}

/** The CSRF guard: refuses cookie-authenticated requests without the app's custom header (403). */
export const requireCsrfHeader: RequestHandler = (req, _res, next) => {
  if (req.get(CSRF_HEADER) !== CSRF_HEADER_VALUE) {
    throw new ApiError(
      'NOT_ALLOWED',
      `Send ${CSRF_HEADER}: ${CSRF_HEADER_VALUE} with this request.`,
      {
        reason: 'CSRF_HEADER_MISSING',
      },
    );
  }
  next();
};

/** The refresh cookie's lifetime in seconds, for docs and tests. */
export const refreshLifetimeSeconds = () => tuning.engine.refreshTokenLifetime.value / 1000;
