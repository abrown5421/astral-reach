// Provider sign-in, the parts every provider shares (AR-0031, 0053): the authorization code flow
// with PKCE, a `state` value and (for OpenID Connect) a nonce. Nothing is kept in memory between
// requests (architecture rule 4):
//
// - The flow's secrets (state, PKCE verifier, nonce) and where to return afterward live in a
//   short-lived httpOnly cookie, set when the flow starts and cleared at the callback. SameSite=Lax,
//   because the callback is a top-level navigation from the provider's site.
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

const FlowSchema = z.strictObject({
  provider: SignInProviderSchema,
  state: z.string().min(1),
  verifier: z.string().min(1),
  nonce: z.string().min(1),
  returnTo: z.string(),
  startedAt: z.number().int(),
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

/** Starts a flow: new secrets, kept in the flow cookie. Returns them for the authorize URL. */
export function startFlow(
  req: Request,
  res: Response,
  provider: SignInProvider,
  returnTo: string,
  now: number,
): OAuthFlow {
  const flow: OAuthFlow = {
    provider,
    state: randomSecret(),
    verifier: randomSecret(),
    nonce: randomSecret(),
    returnTo,
    startedAt: now,
  };
  const value = Buffer.from(JSON.stringify(flow)).toString('base64url');
  res.append('Set-Cookie', cookie(req, OAUTH_COOKIE, value, OAUTH_FLOW_SECONDS));
  return flow;
}

/**
 * The flow this browser started, if it's for this provider, matches the callback's state and is
 * still fresh; otherwise null. Clears the cookie either way: a flow is used once.
 */
export function finishFlow(
  req: Request,
  res: Response,
  provider: SignInProvider,
  state: unknown,
  now: number,
): OAuthFlow | null {
  const raw = parseCookies(req.get('cookie'))[OAUTH_COOKIE];
  res.append('Set-Cookie', cookie(req, OAUTH_COOKIE, '', 0));
  if (raw === undefined || typeof state !== 'string') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  const flow = FlowSchema.safeParse(parsed);
  if (!flow.success) return null;
  const { data } = flow;
  if (data.provider !== provider || !sameSecret(data.state, state)) return null;
  if (now - data.startedAt > OAUTH_FLOW_SECONDS * 1000 || now < data.startedAt) return null;
  return data;
}

// The pending sign-up.

export const PENDING_COOKIE = 'ar_pending_signup';
/** Fifteen minutes to finish the age and Terms step. */
export const PENDING_SECONDS = 15 * 60;
const PENDING_ISSUER = 'astral-reach-api';
const PENDING_AUDIENCE = 'astral-reach:pending-sign-up';
const ALGORITHM = 'EdDSA';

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
        .setIssuer(PENDING_ISSUER)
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
        const { payload } = await jwtVerify(
          token,
          (header: JWTHeaderParameters) => {
            const key = header.kid === undefined ? undefined : keys.publicKeys.get(header.kid);
            if (key === undefined) throw new errors.JWKSNoMatchingKey();
            return key;
          },
          {
            algorithms: [ALGORITHM],
            issuer: PENDING_ISSUER,
            audience: PENDING_AUDIENCE,
            requiredClaims: ['sub', 'exp'],
            currentDate: new Date(serverNow()),
          },
        );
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
