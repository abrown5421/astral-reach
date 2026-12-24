// Email and password (AR-0028, 0109).
//
// - POST /api/auth/sign-up: email, password, display name, and the age gate's fields. Creates the
//   account (email unverified) and answers 202 `{"next":"sign-in"}`, the same whether or not the
//   email already had an account, so it reveals nothing. It never signs in: the app calls sign-in
//   next. It sends the new account a verification link; a taken email instead gets a notice to its
//   owner (AR-0029).
// - POST /api/auth/sign-in: email and password. Starts a session (AR-0026). An unknown email, a
//   wrong password, no password on the account, or an inactive account all get the same 401
//   INVALID_CREDENTIALS after the same amount of hashing.
//
// Both need the CSRF header (sign-in sets the refresh cookie; this blocks forged sign-ins into an
// attacker's account) and have their own rate limits, per IP and per email. The limits count only
// well-formed requests: a malformed one or a refused password costs no hashing, and a player who
// fumbles the password rules shouldn't be locked out for it.

import { SignInRequestSchema, SignUpRequestSchema, type SignUpRequest } from '@astral-reach/sim';
import { Router, type RequestHandler } from 'express';
import { passAgeGate } from '../auth/age-gate.js';
import {
  hashPassword,
  needsRehash,
  passwordProblem,
  verifyNothing,
  verifyPassword,
} from '../auth/passwords.js';
import { requireCsrfHeader, startSession, type SessionDeps } from '../auth/session.js';
import { signUpEmailTakenMessage } from '../email/templates.js';
import { sendVerificationEmail, type EmailDeps } from './email-verification.js';
import { ApiError, validationError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import {
  newAccountId,
  normalizeEmail,
  type AccountStore,
  type PlayerAccount,
} from '../stores/accounts.js';

export interface EmailPasswordDeps extends SessionDeps, EmailDeps {
  readonly accounts: AccountStore;
  readonly signUpLimit: RequestHandler;
  readonly signInLimit: RequestHandler;
}

/** The one refusal for every failed sign-in (0109). */
function invalidCredentials(): ApiError {
  return new ApiError('UNAUTHENTICATED', 'Wrong email or password.', {
    reason: 'INVALID_CREDENTIALS',
  });
}

function passwordRefused(message: string): ApiError {
  return new ApiError('VALIDATION', 'The request is invalid.', {
    issues: [{ path: 'password', message }],
  });
}

export function emailPasswordRoutes(deps: EmailPasswordDeps): Router {
  const { accounts, serverNow, signUpLimit, signInLimit } = deps;
  const router = Router();

  /** Checks a sign-up's fields and password rules before the rate limit counts it. */
  const validSignUp: RequestHandler = (req, _res, next) => {
    const parsed = SignUpRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw validationError(parsed.error);
    const { password, email, displayName } = parsed.data;
    const problem = passwordProblem(password, { email: normalizeEmail(email), displayName });
    if (problem !== undefined) throw passwordRefused(problem);
    next();
  };

  /** Checks a sign-in's fields before the rate limit counts it. */
  const validSignIn: RequestHandler = (req, _res, next) => {
    const parsed = SignInRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw validationError(parsed.error);
    next();
  };

  router.post(
    '/api/auth/sign-up',
    requireCsrfHeader,
    validSignUp,
    signUpLimit,
    async (req, res) => {
      const request: SignUpRequest = SignUpRequestSchema.parse(req.body);
      const email = normalizeEmail(request.email);
      const { dateOfBirth, termsVersion, acceptTerms } = request;
      const gate = passAgeGate(req, res, { dateOfBirth, termsVersion, acceptTerms }, deps);

      // Hash before looking at the email, so a taken email takes as long as a free one.
      const hash = await hashPassword(request.password);
      const now = serverNow();
      const account: PlayerAccount = {
        schemaVersion: 1,
        accountId: newAccountId(),
        version: 0,
        displayName: request.displayName,
        email,
        emailVerified: false,
        identities: { password: { hash, changedAt: now } },
        ...gate,
        roles: ['player'],
        settings: {},
        status: 'active',
        commanders: [],
        createdAt: now,
      };
      const created = await accounts.create(account);
      if (!created.ok) {
        if (created.error.code !== 'ALREADY_EXISTS') {
          throw new ApiError('CONFLICT', 'Could not create the account. Try again.');
        }
        // Same answer as success (0109), and an email either way: here, a notice to the owner.
        // No address in the log.
        requestContext(res).logger.info('sign-up-email-taken');
        const owner = await accounts.findByEmail(email);
        await deps.mailer.send(
          signUpEmailTakenMessage({
            to: email,
            displayName: owner?.displayName ?? null,
            webOrigin: deps.webOrigin,
          }),
        );
      } else {
        await sendVerificationEmail(deps, created.account);
      }
      res.status(202).json({ next: 'sign-in' });
    },
  );

  router.post(
    '/api/auth/sign-in',
    requireCsrfHeader,
    validSignIn,
    signInLimit,
    async (req, res) => {
      const { email, password } = SignInRequestSchema.parse(req.body);
      const account = await accounts.findByEmail(email);
      const stored = account?.identities.password?.hash;
      // Dev accounts sign in only through the dev routes (AR-0044, decision 0113), even if one
      // somehow had an email and a password.
      if (
        account === null ||
        stored === undefined ||
        account.status !== 'active' ||
        account.dev === true
      ) {
        await verifyNothing(password);
        throw invalidCredentials();
      }
      if (!(await verifyPassword(password, stored))) throw invalidCredentials();

      let signedIn = account;
      if (needsRehash(stored)) {
        // The parameters were raised since this hash was made: upgrade it now that we have the
        // password. A conflicting update just leaves the old hash for next time.
        const upgraded = await accounts.update(
          {
            ...account,
            identities: {
              ...account.identities,
              password: {
                hash: await hashPassword(password),
                changedAt: account.identities.password?.changedAt ?? serverNow(),
              },
            },
          },
          account.version,
        );
        if (upgraded.ok) signedIn = upgraded.account;
      }
      res.json(await startSession(req, res, signedIn, deps));
    },
  );

  return router;
}
