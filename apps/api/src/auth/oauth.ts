// Provider sign-in, the parts every provider shares (AR-0031, 0053): the authorization code flow
// with PKCE, a `state` value and (for OpenID Connect) a nonce. Nothing is kept in memory between
// requests (architecture rule 4):
//
// - The flow's secrets (state, PKCE verifier, nonce), what it's for (signing in, or linking to the
//   signed-in account, AR-0033, or re-authenticating it, AR-0402) and where to return afterward live in a short-lived httpOnly
//   cookie, a JWT the API signs, set when the flow starts and cleared at the callback.
//   SameSite=Lax, because the callback is a top-level navigation from the provider's site.
// - A new identity has no account yet: the age gate and Terms come first (AR-0027). Until then it
//   waits in a pending sign-up token, a JWT the API signs with its own key (a separate audience, so
//   it can never pass as an access token), in another short-lived httpOnly cookie.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { SignInProviderSchema, type SignInProvider } from '@astral-reach/sim';
import type { Request, Response } from 'express';
import { errors, jwtVerify, SignJWT, type JWTHeaderParameters } from 'jose';
import { z } from 'zod';
import type { ServerNow } from '../clock.js';
import { parseCookies, serializeCookie } from '../http/cookies.js';
import type { SigningKeys } from './keys.js';

/** What a provider says about the person who signed in. */
export interface OAuthIdentity {
  readonly provider: SignInProvider;
  /** The provider's stable ID for the person (Google `sub`, Discord user ID). */
  readonly id: string;
  /** Trimmed and lowercased, or null if the provider gave none. */
  readonly email: string | null;
  readonly emailVerified: boolean;
  /** The provider's display name, a suggestion for the account's; may be empty. */
  readonly name: string;
}

/** Why a provider's answer was refused, as the sign-in page's `?error=` names it. */
export class OAuthFailure extends Error {
  readonly reason: 'failed' | 'email-unverified' | 'busy';
  /** What the provider's refusal said, for the log (AR-0401); never anything secret. */
  readonly details: Readonly<Record<string, string | number | boolean>>;
  constructor(
    reason: OAuthFailure['reason'],
    message: string,
    details: OAuthFailure['details'] = {},
  ) {
    super(message);
    this.name = 'OAuthFailure';
    this.reason = reason;
    this.details = details;
  }
}

/** One provider: where to send the player, and how to turn the callback's code into an identity. */
export interface OAuthProvider {
  readonly name: SignInProvider;
  authorizeUrl(params: {
    readonly state: string;
    readonly codeChallenge: string;
    readonly nonce: string;
    readonly redirectUri: string;
  }): string;
  /** Exchanges the code and checks the answer. Throws `OAuthFailure` when it doesn't hold up. */
  identify(params: {
    readonly code: string;
    readonly codeVerifier: string;
    readonly nonce: string;
    readonly redirectUri: string;
  }): Promise<OAuthIdentity>;
}

/** A random URL-safe secret: 32 bytes, the PKCE verifier's recommended size. */
export function randomSecret(): string {
  return randomBytes(32).toString('base64url');
}

/** The PKCE S256 challenge for a verifier. */
export function codeChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

/** Compares two secrets in constant time. */
export function sameSecret(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Where a provider sends the player back: the web app's address, which serves `/api` too. */
export function redirectUriFor(webOrigin: string, provider: SignInProvider): string {
  return `${webOrigin}/api/auth/${provider}/callback`;
}

export const DEFAULT_RETURN = '/galaxies';

/**
 * A path inside the web app to return to after signing in, or the default: it must start with one
 * `/` (never another site) and stay short and printable. Sign-in and sign-up pages are no place to
 * return to.
 */
export function returnPathOf(value: unknown): string {
  if (typeof value !== 'string' || value.length > 500) return DEFAULT_RETURN;
  if (!/^\/(?![/\\])[\x21-\x7e]*$/.test(value)) return DEFAULT_RETURN;
  if (value.startsWith('/sign-in') || value.startsWith('/sign-up')) return DEFAULT_RETURN;
  return value;
}

// The flow cookie.

export const OAUTH_COOKIE = 'ar_oauth';
const AUTH_PATH = '/api/auth';
/** Ten minutes to sign in at the provider. */
export const OAUTH_FLOW_SECONDS = 10 * 60;
const ISSUER = 'astral-reach-api';
const FLOW_AUDIENCE = 'astral-reach:oauth-flow';
const ALGORITHM = 'EdDSA';

/**
 * What the flow is for. Signing in needs nothing more; linking (AR-0033) names the signed-in
 * account the identity will be attached to, which is why the cookie is signed: an unsigned one
 * could be forged to attach someone's own identity to another account.
 */
export const FlowIntentSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('sign-in') }),
  z.strictObject({ kind: z.literal('link'), accountId: z.string().min(1) }),
  // Proving it's the account's owner again before a sensitive change (AR-0402).
  z.strictObject({ kind: z.literal('reauth'), accountId: z.string().min(1) }),
]);
export type FlowIntent = z.infer<typeof FlowIntentSchema>;

const FlowSchema = z.object({
  provider: SignInProviderSchema,
  state: z.string().min(1),
  verifier: z.string().min(1),
  nonce: z.string().min(1),
  returnTo: z.string(),
  intent: FlowIntentSchema,
});
export type OAuthFlow = z.infer<typeof FlowSchema>;

function cookie(req: Request, name: string, value: string, maxAgeSeconds: number): string {
  return serializeCookie(name, value, {
    path: AUTH_PATH,
    maxAgeSeconds,
    httpOnly: true,
    secure: req.secure,
    sameSite: 'Lax',
  });
}

/** Finds the public key a token names, for `jwtVerify`. */
function keyOf(keys: SigningKeys) {
  return (header: JWTHeaderParameters) => {
    const key = header.kid === undefined ? undefined : keys.publicKeys.get(header.kid);
    if (key === undefined) throw new errors.JWKSNoMatchingKey();
    return key;
  };
}

export interface OAuthFlows {
  /** Starts a flow: new secrets, signed into the flow cookie. Returns them for the authorize URL. */
  start(
    req: Request,
    res: Response,
    flow: {
      readonly provider: SignInProvider;
      readonly returnTo: string;
      readonly intent: FlowIntent;
    },
  ): Promise<OAuthFlow>;
  /**
   * The flow this browser started, if it's signed by us, for this provider, matches the
   * callback's state and is still fresh; otherwise null. Clears the cookie either way: a flow is
   * used once.
   */
  finish(
    req: Request,
    res: Response,
    provider: SignInProvider,
    state: unknown,
  ): Promise<OAuthFlow | null>;
}

/**
 * The flow cookie, a JWT signed with the access-token key under its own audience. Timed by real
 * time (`realNow`), the provider's clock, not the dev clock.
 */
export function createOAuthFlows(keys: SigningKeys, realNow: () => number): OAuthFlows {
  return {
    async start(req, res, { provider, returnTo, intent }) {
      const flow: OAuthFlow = {
        provider,
        state: randomSecret(),
        verifier: randomSecret(),
        nonce: randomSecret(),
        returnTo,
        intent,
      };
      const now = Math.floor(realNow() / 1000);
      const token = await new SignJWT({ ...flow })
        .setProtectedHeader({ alg: ALGORITHM, kid: keys.signingKeyId, typ: 'JWT' })
        .setIssuer(ISSUER)
        .setAudience(FLOW_AUDIENCE)
        .setIssuedAt(now)
        .setExpirationTime(now + OAUTH_FLOW_SECONDS)
        .sign(keys.privateKey);
      res.append('Set-Cookie', cookie(req, OAUTH_COOKIE, token, OAUTH_FLOW_SECONDS));
      return flow;
    },
    async finish(req, res, provider, state) {
      const token = parseCookies(req.get('cookie'))[OAUTH_COOKIE];
      res.append('Set-Cookie', cookie(req, OAUTH_COOKIE, '', 0));
      if (token === undefined || token === '' || typeof state !== 'string') return null;
      try {
        const { payload } = await jwtVerify(token, keyOf(keys), {
          algorithms: [ALGORITHM],
          issuer: ISSUER,
          audience: FLOW_AUDIENCE,
          requiredClaims: ['exp'],
          currentDate: new Date(realNow()),
        });
        const flow = FlowSchema.safeParse(payload);
        if (!flow.success) return null;
        if (flow.data.provider !== provider || !sameSecret(flow.data.state, state)) return null;
        return flow.data;
      } catch {
        return null;
      }
    },
  };
}

// The pending sign-up.

export const PENDING_COOKIE = 'ar_pending_signup';
/** Fifteen minutes to finish the age and Terms step. */
export const PENDING_SECONDS = 15 * 60;
const PENDING_AUDIENCE = 'astral-reach:pending-sign-up';
const PendingClaimsSchema = z.object({
  provider: SignInProviderSchema,
  sub: z.string().min(1),
  email: z.string().nullable(),
  emailVerified: z.boolean(),
  name: z.string(),
  returnTo: z.string(),
});

/** A new identity waiting for the age and Terms step, and where to go afterward. */
export interface PendingSignUp {
  readonly identity: OAuthIdentity;
  readonly returnTo: string;
}

export interface PendingSignUps {
  /** Signs the pending sign-up into its cookie. */
  set(req: Request, res: Response, pending: PendingSignUp): Promise<void>;
  /** The request's pending sign-up, if its cookie is present, signed by us and unexpired. */
  read(req: Request): Promise<PendingSignUp | null>;
  clear(req: Request, res: Response): void;
}

export function createPendingSignUps(keys: SigningKeys, serverNow: ServerNow): PendingSignUps {
  return {
    async set(req, res, { identity, returnTo }) {
      const now = serverNow();
      const token = await new SignJWT({
        provider: identity.provider,
        email: identity.email,
        emailVerified: identity.emailVerified,
        name: identity.name,
        returnTo,
      })
        .setProtectedHeader({ alg: ALGORITHM, kid: keys.signingKeyId, typ: 'JWT' })
        .setSubject(identity.id)
        .setIssuer(ISSUER)
        .setAudience(PENDING_AUDIENCE)
        .setIssuedAt(Math.floor(now / 1000))
        .setExpirationTime(Math.floor(now / 1000) + PENDING_SECONDS)
        .sign(keys.privateKey);
      res.append('Set-Cookie', cookie(req, PENDING_COOKIE, token, PENDING_SECONDS));
    },
    async read(req) {
      const token = parseCookies(req.get('cookie'))[PENDING_COOKIE];
      if (token === undefined || token === '') return null;
      try {
        const { payload } = await jwtVerify(token, keyOf(keys), {
          algorithms: [ALGORITHM],
          issuer: ISSUER,
          audience: PENDING_AUDIENCE,
          requiredClaims: ['sub', 'exp'],
          currentDate: new Date(serverNow()),
        });
        const claims = PendingClaimsSchema.safeParse(payload);
        if (!claims.success) return null;
        const { provider, sub, email, emailVerified, name, returnTo } = claims.data;
        return { identity: { provider, id: sub, email, emailVerified, name }, returnTo };
      } catch {
        return null;
      }
    },
    clear(req, res) {
      res.append('Set-Cookie', cookie(req, PENDING_COOKIE, '', 0));
    },
  };
}

// The re-authentication proof (AR-0402).

export const REAUTH_COOKIE = 'ar_reauth';
const REAUTH_PATH = '/api/me';
/** Five minutes to finish what the re-authentication was for. */
export const REAUTH_SECONDS = 5 * 60;
const REAUTH_AUDIENCE = 'astral-reach:reauth';

export interface ReauthProofs {
  /** Signs a proof that the account's owner just signed in with a linked provider again. */
  set(req: Request, res: Response, accountId: string): Promise<void>;
  /** The account the request's proof is for, if it's present, signed by us and unexpired. */
  read(req: Request): Promise<string | null>;
  clear(req: Request, res: Response): void;
}

function reauthCookie(req: Request, value: string, maxAgeSeconds: number): string {
  return serializeCookie(REAUTH_COOKIE, value, {
    path: REAUTH_PATH,
    maxAgeSeconds,
    httpOnly: true,
    secure: req.secure,
    // Only ever read by the app's own requests.
    sameSite: 'Strict',
  });
}

/**
 * Re-authentication proofs: a JWT signed with the access-token key under its own audience, in an
 * httpOnly cookie for `/api/me` only. It names one account and lasts five minutes.
 */
export function createReauthProofs(keys: SigningKeys, serverNow: ServerNow): ReauthProofs {
  return {
    async set(req, res, accountId) {
      const now = Math.floor(serverNow() / 1000);
      const token = await new SignJWT({})
        .setProtectedHeader({ alg: ALGORITHM, kid: keys.signingKeyId, typ: 'JWT' })
        .setSubject(accountId)
        .setIssuer(ISSUER)
        .setAudience(REAUTH_AUDIENCE)
        .setIssuedAt(now)
        .setExpirationTime(now + REAUTH_SECONDS)
        .sign(keys.privateKey);
      res.append('Set-Cookie', reauthCookie(req, token, REAUTH_SECONDS));
    },
    async read(req) {
      const token = parseCookies(req.get('cookie'))[REAUTH_COOKIE];
      if (token === undefined || token === '') return null;
      try {
        const { payload } = await jwtVerify(token, keyOf(keys), {
          algorithms: [ALGORITHM],
          issuer: ISSUER,
          audience: REAUTH_AUDIENCE,
          requiredClaims: ['sub', 'exp'],
          currentDate: new Date(serverNow()),
        });
        return payload.sub ?? null;
      } catch {
        return null;
      }
    },
    clear(req, res) {
      res.append('Set-Cookie', reauthCookie(req, '', 0));
    },
  };
}
