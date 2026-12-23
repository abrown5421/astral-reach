// The player's own profile (AR-0035, 0052).
//
// - GET /api/me: account ID, display name, email and whether it's verified, the sign-in methods
//   (types only), settings, the account's Commanders with their galaxies, and `mustAcceptTerms`.
// - PATCH /api/me: change the display name (the shared rule: length, visible characters, the
//   blocklist) and settings. Only a real name change counts against the per-account limit.
//
// - POST /api/me/delete (AR-0037): deletes the account for good, after the password again (see
//   accounts/close-account.ts). The answer says it's final; the client asks first (E05).
//
// All need an access token. Other players see a Commander's name in each galaxy; whether this
// account display name is shown to anyone else is for later views to decide.

import {
  DeleteAccountRequestSchema,
  ProfileUpdateSchema,
  type AccountClosedResponse,
  type ProfileResponse,
  type SignInMethod,
} from '@astral-reach/sim';
import { closeAccount, type CloseAccountDeps } from '../accounts/close-account.js';
import { verifyPassword } from '../auth/passwords.js';
import { clearRefreshCookie } from '../auth/session.js';
import { requestContext } from '../http/request-context.js';
import { Router, type RequestHandler } from 'express';
import { mustAcceptTerms } from '../auth/age-gate.js';
import { callerOf } from '../auth/authenticate.js';
import { ApiError, validationError } from '../http/errors.js';
import type { AccountStore, PlayerAccount } from '../stores/accounts.js';

export interface ProfileDeps extends CloseAccountDeps {
  readonly accounts: AccountStore;
  /** The deletion limit, per account and IP; runs after the body is checked. */
  readonly deleteLimit: RequestHandler;
  readonly requireAccount: RequestHandler;
  /** The display name change limit, per account; runs after `requireAccount`. */
  readonly nameChangeLimit: RequestHandler;
  readonly termsVersion: string;
}

/** The profile as its owner sees it. Never sign-in secrets or provider IDs. */
export function profileOf(account: PlayerAccount, termsVersion: string): ProfileResponse {
  const methods: SignInMethod[] = [];
  if (account.identities.password !== undefined) methods.push('password');
  if (account.identities.google !== undefined) methods.push('google');
  if (account.identities.discord !== undefined) methods.push('discord');
  return {
    accountId: account.accountId,
    displayName: account.displayName,
    email: account.email,
    emailVerified: account.emailVerified,
    signInMethods: methods,
    settings: account.settings,
    commanders: account.commanders,
    mustAcceptTerms: mustAcceptTerms(account, termsVersion),
  };
}

function signedInAccount(res: Parameters<typeof callerOf>[0]): PlayerAccount {
  const caller = callerOf(res);
  if (caller.kind !== 'account') {
    throw new ApiError('UNAUTHENTICATED', 'Sign in with an access token to see your profile.');
  }
  return caller.account;
}

export function profileRoutes(deps: ProfileDeps): Router {
  const { accounts, requireAccount, nameChangeLimit, termsVersion } = deps;
  const router = Router();

  router.get('/api/me', requireAccount, (_req, res) => {
    res.json(profileOf(signedInAccount(res), termsVersion));
  });

  /** Validates the update, and counts it against the limit only if it renames the account. */
  const validUpdate: RequestHandler = async (req, res, next) => {
    const parsed = ProfileUpdateSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw validationError(parsed.error);
    const renames =
      parsed.data.displayName !== undefined &&
      parsed.data.displayName !== signedInAccount(res).displayName;
    // Awaited, so a 429 from the limit reaches the error handler.
    if (renames) await nameChangeLimit(req, res, next);
    else next();
  };

  router.patch('/api/me', requireAccount, validUpdate, async (req, res) => {
    const update = ProfileUpdateSchema.parse(req.body);
    let account = signedInAccount(res);
    for (let attempt = 0; ; attempt++) {
      const changed: PlayerAccount = {
        ...account,
        ...(update.displayName === undefined ? {} : { displayName: update.displayName }),
        ...(update.settings === undefined ? {} : { settings: update.settings }),
      };
      const saved = await accounts.update(changed, account.version);
      if (saved.ok) {
        res.json(profileOf(saved.account, termsVersion));
        return;
      }
      const reloaded =
        saved.error.code === 'CONFLICT' ? await accounts.findById(account.accountId) : null;
      if (reloaded === null || reloaded.status !== 'active' || attempt >= 2) {
        throw new ApiError('CONFLICT', 'The account changed at the same time. Try again.');
      }
      account = reloaded;
    }
  });

  const validDeletion: RequestHandler = async (req, res, next) => {
    const parsed = DeleteAccountRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw validationError(parsed.error, 'Send { "password": "…" }.');
    // Awaited, so a 429 from the limit reaches the error handler.
    await deps.deleteLimit(req, res, next);
  };

  router.post('/api/me/delete', requireAccount, validDeletion, async (req, res) => {
    const account = signedInAccount(res);
    const { password } = DeleteAccountRequestSchema.parse(req.body);
    const hash = account.identities.password?.hash;
    if (hash === undefined) {
      // Provider re-authentication arrives with Google and Discord sign-in (AR-0031, AR-0032).
      throw new ApiError('NOT_ALLOWED', 'This account has no password to confirm with.', {
        reason: 'NO_PASSWORD',
      });
    }
    if (!(await verifyPassword(password, hash))) {
      throw new ApiError('NOT_ALLOWED', 'That password is wrong.', { reason: 'WRONG_PASSWORD' });
    }
    const closed = await closeAccount(deps, requestContext(res).logger, account.accountId, {
      reason: 'deleted-by-player',
      by: null,
    });
    clearRefreshCookie(req, res);
    const response: AccountClosedResponse = {
      accountId: account.accountId,
      status: 'deleted',
      final: true,
      ownerlessCommanders: closed.ownerlessCommanders,
    };
    res.json(response);
  });

  return router;
}
