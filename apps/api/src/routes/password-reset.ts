// Password reset (AR-0030).
//
// - POST /api/auth/request-reset: an email. Always answers 202 `{"next":"check-email"}`. If the
//   email belongs to an active account with a password, a reset link is sent (an earlier unused
//   one stops working). Accounts that only sign in with Google or Discord have no password to
//   reset; they add one on the account page (AR-0033). Rate limited per IP and per email.
// - POST /api/auth/reset-password: the token from the link and a new password (AR-0028's rules,
//   checked before the link is spent, so a refused password doesn't use it up). Sets the new
//   hash, marks the email verified (the link proves the player reads it), and revokes every
//   refresh token, so all old sessions end. The player then signs in.
//
// Both need the CSRF header, like the other cookie-adjacent auth routes.

import {
  RequestResetSchema,
  ResetPasswordSchema,
  tuning,
  type RequestResetResponseSchema,
} from '@astral-reach/sim';
import { Router, type RequestHandler } from 'express';
import type { z } from 'zod';
import { hashPassword, passwordProblem } from '../auth/passwords.js';
import { requireCsrfHeader } from '../auth/session.js';
import { passwordResetMessage } from '../email/templates.js';
import { ApiError, validationError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import type { RefreshTokenStore } from '../stores/refresh-tokens.js';
import type { EmailDeps } from './email-verification.js';

export interface PasswordResetDeps extends EmailDeps {
  readonly refreshTokens: RefreshTokenStore;
  readonly requestLimit: RequestHandler;
}

const lifetime = () => tuning.engine.passwordResetTokenLifetime.value;

function linkRefused(reason: 'INVALID' | 'EXPIRED'): ApiError {
  return new ApiError(
    'VALIDATION',
    reason === 'EXPIRED'
      ? 'This reset link has expired. Ask for a new one.'
      : "This reset link doesn't work any more. Ask for a new one.",
    { reason: reason === 'EXPIRED' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID' },
  );
}

export function passwordResetRoutes(deps: PasswordResetDeps): Router {
  const { accounts, emailTokens, mailer, refreshTokens, serverNow, webOrigin, requestLimit } = deps;
  const router = Router();

  /** Checks the request before the rate limit counts it. */
  const validRequest: RequestHandler = (req, _res, next) => {
    const parsed = RequestResetSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw validationError(parsed.error);
    next();
  };

  router.post(
    '/api/auth/request-reset',
    requireCsrfHeader,
    validRequest,
    requestLimit,
    async (req, res) => {
      const { email } = RequestResetSchema.parse(req.body);
      const account = await accounts.findByEmail(email);
      if (
        account !== null &&
        account.email !== null &&
        account.status === 'active' &&
        account.identities.password !== undefined
      ) {
        const { token } = await emailTokens.issue(
          'password-reset',
          account.accountId,
          account.email,
          lifetime(),
          serverNow(),
        );
        await mailer.send(
          passwordResetMessage({
            to: account.email,
            displayName: account.displayName,
            webOrigin,
            token,
            validHours: Math.round(lifetime() / 3_600_000),
          }),
        );
      }
      const response: z.infer<typeof RequestResetResponseSchema> = { next: 'check-email' };
      res.status(202).json(response);
    },
  );

  router.post('/api/auth/reset-password', requireCsrfHeader, async (req, res) => {
    const parsed = ResetPasswordSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw validationError(parsed.error);
    const { token, password } = parsed.data;

    // Check everything before spending the link: a refused password leaves it usable.
    const peeked = await emailTokens.peek('password-reset', token, serverNow());
    if (!peeked.ok) throw linkRefused(peeked.reason);
    const account = await accounts.findById(peeked.record.accountId);
    if (
      account === null ||
      account.status !== 'active' ||
      account.email !== peeked.record.email ||
      account.identities.password === undefined
    ) {
      throw linkRefused('INVALID');
    }
    const problem = passwordProblem(password, {
      email: account.email ?? undefined,
      displayName: account.displayName,
    });
    if (problem !== undefined) {
      throw new ApiError('VALIDATION', 'The request is invalid.', {
        issues: [{ path: 'password', message: problem }],
      });
    }
    const hash = await hashPassword(password);

    const now = serverNow();
    const used = await emailTokens.consume('password-reset', token, now);
    if (!used.ok) throw linkRefused(used.reason);
    const saved = await accounts.update(
      {
        ...account,
        emailVerified: true,
        identities: { ...account.identities, password: { hash, changedAt: now } },
      },
      account.version,
    );
    if (!saved.ok) {
      // The account changed between the check and the save; the link is spent, so say so.
      throw new ApiError('CONFLICT', 'The account changed at the same time. Ask for a new link.');
    }
    const revoked = await refreshTokens.revokeAccount(account.accountId, 'password-reset', now);
    await emailTokens.retireAll('password-reset', account.accountId, now);
    requestContext(res).logger.info('password-reset', { accountId: account.accountId, revoked });
    res.json({ next: 'sign-in' });
  });

  return router;
}
