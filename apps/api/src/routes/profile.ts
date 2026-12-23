// The player's own profile (AR-0035, 0052).
//
// - GET /api/me: account ID, display name, email and whether it's verified, the sign-in methods
//   (types only), settings, the account's Commanders with their galaxies, and `mustAcceptTerms`.
// - PATCH /api/me: change the display name (the shared rule: length, visible characters, the
//   blocklist) and settings. Only a real name change counts against the per-account limit.
//
// Both need an access token. Other players see a Commander's name in each galaxy; whether this
// account display name is shown to anyone else is for later views to decide.

import { ProfileUpdateSchema, type ProfileResponse, type SignInMethod } from '@astral-reach/sim';
import { Router, type RequestHandler } from 'express';
import { mustAcceptTerms } from '../auth/age-gate.js';
import { callerOf } from '../auth/authenticate.js';
import { ApiError, validationError } from '../http/errors.js';
import type { AccountStore, PlayerAccount } from '../stores/accounts.js';

export interface ProfileDeps {
  readonly accounts: AccountStore;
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

  return router;
}
