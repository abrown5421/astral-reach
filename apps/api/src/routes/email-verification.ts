// Email verification (AR-0029).
//
// - POST /api/auth/verify-email: the token from the verification link. Marks the account's email
//   verified if the token is unused, unexpired, and was sent to the address the account still
//   has. No sign-in needed: the link may be opened in another browser.
// - POST /api/auth/resend-verification: with an access token. Sends a new link (the old one stops
//   working), rate limited per account. Answers `emailVerified: true` with nothing sent if it
//   already is.
//
// Sign-up (AR-0028) sends the first link with `sendVerificationEmail`.

import {
  tuning,
  VerifyEmailRequestSchema,
  type EmailVerificationResponseSchema,
} from '@astral-reach/sim';
import { Router, type RequestHandler } from 'express';
import type { z } from 'zod';
import type { ServerNow } from '../clock.js';
import { callerOf, type Caller } from '../auth/authenticate.js';
import type { Mailer } from '../email/mailer.js';
import { verifyEmailMessage } from '../email/templates.js';
import { ApiError, validationError } from '../http/errors.js';
import type { AccountOf } from '../http/rate-limit.js';
import type { AccountStore, PlayerAccount } from '../stores/accounts.js';
import type { EmailTokenStore } from '../stores/email-tokens.js';

type EmailVerificationResponse = z.infer<typeof EmailVerificationResponseSchema>;

export interface EmailDeps {
  readonly accounts: AccountStore;
  readonly emailTokens: EmailTokenStore;
  readonly mailer: Mailer;
  readonly serverNow: ServerNow;
  /** Where email links point (settings.webOrigin). */
  readonly webOrigin: string;
}

export interface EmailVerificationDeps extends EmailDeps {
  readonly requireAccount: RequestHandler;
  /** The resend limit, counted per account; runs after `requireAccount`. */
  readonly resendLimit: RequestHandler;
}

const lifetime = () => tuning.engine.emailVerificationTokenLifetime.value;

/** Issues a verification token for the account's email and sends the link. */
export async function sendVerificationEmail(
  deps: EmailDeps,
  account: PlayerAccount,
): Promise<void> {
  if (account.email === null) return;
  const now = deps.serverNow();
  const { token } = await deps.emailTokens.issue(
    'verify-email',
    account.accountId,
    account.email,
    lifetime(),
    now,
  );
  await deps.mailer.send(
    verifyEmailMessage({
      to: account.email,
      displayName: account.displayName,
      webOrigin: deps.webOrigin,
      token,
      validHours: Math.round(lifetime() / 3_600_000),
    }),
  );
}

/** The account ID to count a request against, for the per-account rate limit. */
export const accountIdOfCaller: AccountOf = (_req, res) => {
  const caller: Caller = callerOf(res);
  return caller.kind === 'account' ? caller.account.accountId : undefined;
};

function linkRefused(reason: 'INVALID' | 'EXPIRED'): ApiError {
  return new ApiError(
    'VALIDATION',
    reason === 'EXPIRED'
      ? 'This link has expired. Ask for a new one.'
      : "This link doesn't work any more. Ask for a new one.",
    { reason: reason === 'EXPIRED' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID' },
  );
}

/** Saves `change(account)`, reloading and retrying if the account changed meanwhile. */
async function updateAccount(
  accounts: AccountStore,
  accountId: string,
  change: (account: PlayerAccount) => PlayerAccount,
): Promise<PlayerAccount | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const account = await accounts.findById(accountId);
    if (account === null) return null;
    const saved = await accounts.update(change(account), account.version);
    if (saved.ok) return saved.account;
    if (saved.error.code !== 'CONFLICT') return null;
  }
  throw new ApiError('CONFLICT', 'The account changed at the same time. Try again.');
}

export function emailVerificationRoutes(deps: EmailVerificationDeps): Router {
  const { accounts, emailTokens, serverNow, requireAccount, resendLimit } = deps;
  const router = Router();

  router.post('/api/auth/verify-email', async (req, res) => {
    const parsed = VerifyEmailRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw validationError(parsed.error);
    const used = await emailTokens.consume('verify-email', parsed.data.token, serverNow());
    if (!used.ok) throw linkRefused(used.reason);
    const { accountId, email } = used.record;
    const verified = await updateAccount(accounts, accountId, (account) =>
      account.email === email && account.status === 'active'
        ? { ...account, emailVerified: true }
        : account,
    );
    // The account is gone, inactive, or has another email now: the link no longer applies.
    if (verified === null || verified.email !== email || !verified.emailVerified) {
      throw linkRefused('INVALID');
    }
    const response: EmailVerificationResponse = { emailVerified: true };
    res.json(response);
  });

  router.post('/api/auth/resend-verification', requireAccount, resendLimit, async (_req, res) => {
    const caller = callerOf(res);
    if (caller.kind !== 'account') {
      throw new ApiError('UNAUTHENTICATED', 'Sign in with an access token first.');
    }
    const { account } = caller;
    if (account.email === null) {
      throw new ApiError('NOT_ALLOWED', 'This account has no email address to verify.');
    }
    if (account.emailVerified) {
      const response: EmailVerificationResponse = { emailVerified: true };
      res.json(response);
      return;
    }
    await sendVerificationEmail(deps, account);
    const response: EmailVerificationResponse = { emailVerified: false };
    res.status(202).json(response);
  });

  return router;
}
