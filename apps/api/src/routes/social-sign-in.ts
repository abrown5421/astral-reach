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
// Linking (AR-0033):
// - POST /api/me/sign-in-methods/:provider/link: signed in. Starts a flow bound to the account (the
//   signed flow cookie names it) and answers `{ url }`, where the app sends the browser.
// - The same callback then attaches the identity to that account and lands on
//   /account?link=<LinkResult>&provider=<provider>. An identity linked to another account is never
//   moved (`identity-taken`). A provider email that matches the account's verifies it.
//
// Re-authentication (AR-0402):
// - POST /api/me/reauth/:provider: signed in, with that provider linked. Starts a flow bound to the
//   account and answers `{ url }`.
// - The callback checks the identity that comes back is the one linked to the account, sets the
//   five-minute proof cookie (auth/oauth.ts) and lands on
//   /account?reauth=<ReauthResult>&provider=<provider>. Account deletion accepts the proof.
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
  type LinkResult,
  type LinkStartResponse,
  type ReauthResult,
  type PendingSignUpResponse,
  type SignInProvider,
  type SocialSignInError,
} from '@astral-reach/sim';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { passAgeGate } from '../auth/age-gate.js';
import { callerOf } from '../auth/authenticate.js';
import {
  codeChallenge,
  OAuthFailure,
  redirectUriFor,
  returnPathOf,
  type OAuthFlow,
  type OAuthFlows,
  type OAuthIdentity,
  type OAuthProvider,
  type PendingSignUps,
  type ReauthProofs,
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
  /** The signed flow cookie (auth/oauth.ts). */
  readonly flows: OAuthFlows;
  /** The re-authentication proof cookie (AR-0402). */
  readonly reauthProofs: ReauthProofs;
  readonly requireAccount: RequestHandler;
  /** The web app's address, which also serves `/api`: redirect URIs and landing pages. */
  readonly webOrigin: string;
  /** Real time, for the flow's ten minutes (the provider's clock, not the dev clock). */
  readonly realNow: () => number;
  readonly callbackLimit: RequestHandler;
  readonly completeLimit: RequestHandler;
}

export const CONTINUE_SIGN_UP_PATH = '/sign-up/continue';
export const ACCOUNT_PATH = '/account';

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
  const { accounts, providers, pending, flows, webOrigin, serverNow } = deps;
  const router = Router();

  const land = (res: Response, path: string) => res.redirect(302, `${webOrigin}${path}`);
  const fail = (res: Response, reason: SocialSignInError) => land(res, `/sign-in?error=${reason}`);
  const linkLanding = (res: Response, provider: SignInProvider, result: LinkResult) =>
    land(res, `${ACCOUNT_PATH}?link=${result}&provider=${provider}`);
  const reauthLanding = (res: Response, provider: SignInProvider, result: ReauthResult) =>
    land(res, `${ACCOUNT_PATH}?reauth=${result}&provider=${provider}`);
  /** Where a failed callback goes: the account page for a link or re-authentication. */
  const failFlow = (
    res: Response,
    provider: SignInProvider,
    flow: OAuthFlow | null,
    reason: SocialSignInError,
  ) => {
    if (reason === 'email-in-use') return fail(res, reason);
    if (flow?.intent.kind === 'link') return linkLanding(res, provider, reason);
    if (flow?.intent.kind === 'reauth') return reauthLanding(res, provider, reason);
    return fail(res, reason);
  };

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

  const authorizeUrl = (name: SignInProvider, provider: OAuthProvider, flow: OAuthFlow) =>
    provider.authorizeUrl({
      state: flow.state,
      codeChallenge: codeChallenge(flow.verifier),
      nonce: flow.nonce,
      redirectUri: redirectUriFor(webOrigin, name),
    });

  router.get('/api/auth/:provider/start', async (req, res) => {
    const found = providerOf(req.params['provider']);
    if (found === undefined) return fail(res, 'not-configured');
    const { name, provider } = found;
    const flow = await flows.start(req, res, {
      provider: name,
      returnTo: returnPathOf(req.query['return']),
      intent: { kind: 'sign-in' },
    });
    res.redirect(302, authorizeUrl(name, provider, flow));
  });

  router.post('/api/me/sign-in-methods/:provider/link', deps.requireAccount, async (req, res) => {
    const caller = callerOf(res);
    if (caller.kind !== 'account') {
      throw new ApiError('UNAUTHENTICATED', 'Sign in with an access token to link a provider.');
    }
    const found = providerOf(req.params['provider']);
    if (found === undefined) {
      throw new ApiError('NOT_FOUND', "That sign-in method isn't available here.", {
        reason: 'NOT_CONFIGURED',
      });
    }
    const { name, provider } = found;
    if (identityOf(name, caller.account) !== undefined) {
      throw new ApiError('CONFLICT', 'This account already signs in with that provider.', {
        reason: 'ALREADY_LINKED',
      });
    }
    const flow = await flows.start(req, res, {
      provider: name,
      returnTo: ACCOUNT_PATH,
      intent: { kind: 'link', accountId: caller.account.accountId },
    });
    const body: LinkStartResponse = { url: authorizeUrl(name, provider, flow) };
    res.json(body);
  });

  router.post('/api/me/reauth/:provider', deps.requireAccount, async (req, res) => {
    const caller = callerOf(res);
    if (caller.kind !== 'account') {
      throw new ApiError('UNAUTHENTICATED', 'Sign in with an access token to confirm it is you.');
    }
    const found = providerOf(req.params['provider']);
    if (found === undefined) {
      throw new ApiError('NOT_FOUND', "That sign-in method isn't available here.", {
        reason: 'NOT_CONFIGURED',
      });
    }
    const { name, provider } = found;
    if (identityOf(name, caller.account) === undefined) {
      throw new ApiError('NOT_FOUND', "This account doesn't sign in with that provider.", {
        reason: 'NOT_LINKED',
      });
    }
    const flow = await flows.start(req, res, {
      provider: name,
      returnTo: ACCOUNT_PATH,
      intent: { kind: 'reauth', accountId: caller.account.accountId },
    });
    const body: LinkStartResponse = { url: authorizeUrl(name, provider, flow) };
    res.json(body);
  });

  /** Sets the proof if the identity is the one linked to the account the flow names. */
  async function reauthenticate(
    req: Request,
    res: Response,
    name: SignInProvider,
    identity: OAuthIdentity,
    id: string,
  ) {
    const account = await accounts.findById(id);
    if (account === null || account.status !== 'active' || account.dev === true) {
      return reauthLanding(res, name, 'account-unavailable');
    }
    if (identityOf(name, account) !== identity.id) {
      requestContext(res).logger.warn('reauth-refused', { accountId: id, provider: name });
      return reauthLanding(res, name, 'wrong-identity');
    }
    await deps.reauthProofs.set(req, res, account.accountId);
    return reauthLanding(res, name, 'confirmed');
  }

  /** Attaches a provider identity to the account a link flow names, then lands on its page. */
  async function link(res: Response, name: SignInProvider, identity: OAuthIdentity, id: string) {
    const { logger } = requestContext(res);
    for (let attempt = 0; ; attempt++) {
      const account = await accounts.findById(id);
      if (account === null || account.status !== 'active' || account.dev === true) {
        return linkLanding(res, name, 'account-unavailable');
      }
      const owner = await accounts.findByIdentity(name, identity.id);
      if (owner !== null) {
        return linkLanding(
          res,
          name,
          owner.accountId === account.accountId ? 'linked' : 'identity-taken',
        );
      }
      if (identityOf(name, account) !== undefined) return linkLanding(res, name, 'already-linked');
      const confirmsEmail =
        identity.emailVerified && identity.email !== null && identity.email === account.email;
      const saved = await accounts.update(
        {
          ...account,
          emailVerified: account.emailVerified || confirmsEmail,
          identities: { ...account.identities, ...identitiesFor(identity, serverNow()) },
        },
        account.version,
      );
      if (saved.ok) {
        logger.info('sign-in-method-linked', { accountId: account.accountId, provider: name });
        return linkLanding(res, name, 'linked');
      }
      if (saved.error.code === 'ALREADY_EXISTS') return linkLanding(res, name, 'identity-taken');
      if (attempt >= 2) return linkLanding(res, name, 'failed');
    }
  }

  router.get('/api/auth/:provider/callback', deps.callbackLimit, async (req, res) => {
    const { logger } = requestContext(res);
    const found = providerOf(req.params['provider']);
    if (found === undefined) return fail(res, 'not-configured');
    const { name, provider } = found;
    const flow = await flows.finish(req, res, name, req.query['state']);
    if (req.query['error'] !== undefined) {
      // The player said no, or the provider refused the request itself.
      return failFlow(
        res,
        name,
        flow,
        req.query['error'] === 'access_denied' ? 'cancelled' : 'failed',
      );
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
      return failFlow(res, name, flow, reason);
    }

    if (flow.intent.kind === 'link') return link(res, name, identity, flow.intent.accountId);
    if (flow.intent.kind === 'reauth') {
      return reauthenticate(req, res, name, identity, flow.intent.accountId);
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
