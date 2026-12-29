// Provider sign-in routes (AR-0031, AR-0032; 0052, 0053). Each provider the server has a client for gets:
//
// - GET /api/auth/:provider/start?return=<path>: starts a flow (auth/oauth.ts) and redirects to
//   the provider.
// - GET /api/auth/:provider/callback: the provider sends the player back here. The flow cookie
//   must match (state, PKCE, nonce), then:
//   - a known identity signs in: the refresh cookie is set and the player lands where they were
//     going, where the app's silent refresh picks the session up (E05);
//   - a new identity waits in a pending sign-up and goes to /sign-up/continue for the age gate and
//     Terms (AR-0027), before any account exists;
//   - a new identity whose email another account has is refused (`email-in-use`): accounts are
//     never merged by email; the player signs in to that account and links the provider there
//     (AR-0033).
//   Every failure redirects to /sign-in?error=<reason> (SocialSignInError), never a JSON page.
//
// And, for the pending sign-up:
// - GET /api/auth/providers: which providers are set up, so the app shows only working buttons.
// - GET /api/auth/social/pending: the waiting identity (404 when there's none or it expired).
// - POST /api/auth/social/complete: the age gate, the Terms and a display name; creates the
//   account and starts a session. Needs the CSRF header, like every cookie-authenticated route.

import {
  CompleteSignUpRequestSchema,
  SignInProviderSchema,
  type AuthProvidersResponse,
  type PendingSignUpResponse,
  type SignInProvider,
  type SocialSignInError,
} from '@astral-reach/sim';
import { Router, type RequestHandler, type Response } from 'express';
import { passAgeGate } from '../auth/age-gate.js';
import {
  codeChallenge,
  finishFlow,
  OAuthFailure,
  redirectUriFor,
  returnPathOf,
  startFlow,
  type OAuthIdentity,
  type OAuthProvider,
  type PendingSignUps,
} from '../auth/oauth.js';
import { requireCsrfHeader, startSession, type SessionDeps } from '../auth/session.js';
import { ApiError, validationError } from '../http/errors.js';
import { requestContext } from '../http/request-context.js';
import { newAccountId, type AccountStore, type PlayerAccount } from '../stores/accounts.js';

export interface SocialSignInDeps extends SessionDeps {
  readonly accounts: AccountStore;
  /** The providers with a client in settings; others answer `not-configured`. */
  readonly providers: Partial<Record<SignInProvider, OAuthProvider>>;
  readonly pending: PendingSignUps;
  /** The web app's address, which also serves `/api`: redirect URIs and landing pages. */
  readonly webOrigin: string;
  /** Real time, for the flow's ten minutes (the provider's clock, not the dev clock). */
  readonly realNow: () => number;
  readonly callbackLimit: RequestHandler;
  readonly completeLimit: RequestHandler;
}

export const CONTINUE_SIGN_UP_PATH = '/sign-up/continue';

function identityOf(provider: SignInProvider, account: PlayerAccount): string | undefined {
  return provider === 'google'
    ? account.identities.google?.subject
    : account.identities.discord?.userId;
}

function identitiesFor(identity: OAuthIdentity, now: number): PlayerAccount['identities'] {
  return identity.provider === 'google'
    ? { google: { subject: identity.id, addedAt: now } }
    : { discord: { userId: identity.id, addedAt: now } };
}

export function socialSignInRoutes(deps: SocialSignInDeps): Router {
  const { accounts, providers, pending, webOrigin, serverNow, realNow } = deps;
  const router = Router();

  const land = (res: Response, path: string) => res.redirect(302, `${webOrigin}${path}`);
  const fail = (res: Response, reason: SocialSignInError) => land(res, `/sign-in?error=${reason}`);

  router.get('/api/auth/providers', (_req, res) => {
    const body: AuthProvidersResponse = {
      google: providers.google !== undefined,
      discord: providers.discord !== undefined,
    };
    res.json(body);
  });

  /** The provider a path names, if it's one this server knows and has a client for. */
  const providerOf = (value: unknown) => {
    const name = SignInProviderSchema.safeParse(value);
    if (!name.success) return undefined;
    const provider = providers[name.data];
    return provider === undefined ? undefined : { name: name.data, provider };
  };

  router.get('/api/auth/:provider/start', (req, res) => {
    const found = providerOf(req.params['provider']);
    if (found === undefined) return fail(res, 'not-configured');
    const { name, provider } = found;
    const flow = startFlow(req, res, name, returnPathOf(req.query['return']), realNow());
    res.redirect(
      302,
      provider.authorizeUrl({
        state: flow.state,
        codeChallenge: codeChallenge(flow.verifier),
        nonce: flow.nonce,
        redirectUri: redirectUriFor(webOrigin, name),
      }),
    );
  });

  router.get('/api/auth/:provider/callback', deps.callbackLimit, async (req, res) => {
    const { logger } = requestContext(res);
    const found = providerOf(req.params['provider']);
    if (found === undefined) return fail(res, 'not-configured');
    const { name, provider } = found;
    const flow = finishFlow(req, res, name, req.query['state'], realNow());
    if (req.query['error'] !== undefined) {
      // The player said no, or the provider refused the request itself.
      return fail(res, req.query['error'] === 'access_denied' ? 'cancelled' : 'failed');
    }
    const code = req.query['code'];
    if (flow === null || typeof code !== 'string' || code === '') {
      logger.warn('oauth-flow-refused', { provider: name });
      return fail(res, 'failed');
    }

    let identity: OAuthIdentity;
    try {
      identity = await provider.identify({
        code,
        codeVerifier: flow.verifier,
        nonce: flow.nonce,
        redirectUri: redirectUriFor(webOrigin, name),
      });
    } catch (error) {
      const reason = error instanceof OAuthFailure ? error.reason : 'failed';
      logger.warn('oauth-identity-refused', {
        provider: name,
        reason,
        message: error instanceof Error ? error.message : 'unknown',
        ...(error instanceof OAuthFailure ? error.details : {}),
      });
      return fail(res, reason);
    }

    const account = await accounts.findByIdentity(name, identity.id);
    if (account !== null) {
      if (account.status !== 'active' || account.dev === true) {
        return fail(res, 'account-unavailable');
      }
      await startSession(req, res, account, deps);
      return land(res, flow.returnTo);
    }
    if (identity.email !== null && (await accounts.findByEmail(identity.email)) !== null) {
      return fail(res, 'email-in-use');
    }
    await pending.set(req, res, { identity, returnTo: flow.returnTo });
    return land(res, CONTINUE_SIGN_UP_PATH);
  });

  router.get('/api/auth/social/pending', async (req, res) => {
    const waiting = await pending.read(req);
    if (waiting === null) {
      throw new ApiError('NOT_FOUND', 'No sign-up is waiting. Start again.', {
        reason: 'NO_PENDING_SIGN_UP',
      });
    }
    const { identity, returnTo } = waiting;
    const body: PendingSignUpResponse = {
      provider: identity.provider,
      email: identity.email,
      emailVerified: identity.emailVerified,
      displayName: identity.name,
      returnTo,
    };
    res.json(body);
  });

  /** Checks the request before the rate limit counts it. */
  const validComplete: RequestHandler = (req, _res, next) => {
    const parsed = CompleteSignUpRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw validationError(parsed.error);
    next();
  };

  router.post(
    '/api/auth/social/complete',
    requireCsrfHeader,
    validComplete,
    deps.completeLimit,
    async (req, res) => {
      const { displayName, dateOfBirth, termsVersion, acceptTerms } =
        CompleteSignUpRequestSchema.parse(req.body);
      const waiting = await pending.read(req);
      if (waiting === null) {
        throw new ApiError('NOT_FOUND', 'This sign-up has expired. Start again.', {
          reason: 'NO_PENDING_SIGN_UP',
        });
      }
      const gate = passAgeGate(req, res, { dateOfBirth, termsVersion, acceptTerms }, deps);
      const { identity } = waiting;
      const now = serverNow();
      const created = await accounts.create({
        schemaVersion: 1,
        accountId: newAccountId(),
        version: 0,
        displayName,
        email: identity.email,
        emailVerified: identity.emailVerified,
        identities: identitiesFor(identity, now),
        ...gate,
        roles: ['player'],
        settings: {},
        status: 'active',
        commanders: [],
        createdAt: now,
      });
      if (!created.ok) {
        if (created.error.code === 'ALREADY_EXISTS' && created.error.field === 'email') {
          pending.clear(req, res);
          throw new ApiError('CONFLICT', 'Another account already uses this email.', {
            reason: 'EMAIL_IN_USE',
          });
        }
        if (created.error.code === 'ALREADY_EXISTS' && created.error.field === identity.provider) {
          // Finished twice at once: the other request made the account. Sign in to it.
          const existing = await accounts.findByIdentity(identity.provider, identity.id);
          if (existing !== null && identityOf(identity.provider, existing) === identity.id) {
            pending.clear(req, res);
            res.json(await startSession(req, res, existing, deps));
            return;
          }
        }
        throw new ApiError('CONFLICT', 'Could not create the account. Try again.');
      }
      pending.clear(req, res);
      requestContext(res).logger.info('account-created', {
        accountId: created.account.accountId,
        provider: identity.provider,
      });
      res.json(await startSession(req, res, created.account, deps));
    },
  );

  return router;
}
