// Google sign-in (AR-0031): OpenID Connect, with no provider SDK. The code is exchanged with
// built-in `fetch`, and the ID token is checked with `jose` against Google's published keys: the
// signature, issuer, audience (our client ID), expiry and the nonce this flow sent.
//
// Google's console: an OAuth client of type "Web application" whose redirect URIs are
// `<WEB_ORIGIN>/api/auth/google/callback` for each address the app runs at (apps/api/README.md).

import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import type { OAuthClient } from '../settings.js';
import { normalizeEmail } from '../stores/accounts.js';
import { OAuthFailure, type OAuthProvider } from './oauth.js';

export const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
/** How long to wait for Google before giving up. */
const TIMEOUT_MS = 10_000;

export interface GoogleDeps {
  /** `fetch`, replaceable in tests with recorded answers. */
  readonly fetch: typeof fetch;
  /** Google's signing keys; `googleKeys()` fetches and caches the published set. */
  readonly keys: JWTVerifyGetKey;
  /** Real time for the ID token's expiry: Google's clock, not the dev clock. */
  readonly realNow: () => number;
}

/** Google's published signing keys, fetched when needed and cached by `jose`. */
export function googleKeys(): JWTVerifyGetKey {
  return createRemoteJWKSet(new URL(GOOGLE_KEYS_URL));
}

const TokenAnswerSchema = z.object({ id_token: z.string().min(1) });

const IdTokenClaimsSchema = z.object({
  sub: z.string().min(1).max(255),
  nonce: z.string(),
  email: z.string().optional(),
  email_verified: z.boolean().optional(),
  name: z.string().optional(),
});

export function googleProvider(client: OAuthClient, deps: GoogleDeps): OAuthProvider {
  return {
    name: 'google',
    authorizeUrl({ state, codeChallenge, nonce, redirectUri }) {
      const url = new URL(GOOGLE_AUTHORIZE_URL);
      url.search = new URLSearchParams({
        client_id: client.clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        prompt: 'select_account',
      }).toString();
      return url.toString();
    },
    async identify({ code, codeVerifier, nonce, redirectUri }) {
      let answer: unknown;
      try {
        const response = await deps.fetch(GOOGLE_TOKEN_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: client.clientId,
            client_secret: client.clientSecret,
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
            code_verifier: codeVerifier,
          }).toString(),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!response.ok) {
          throw new OAuthFailure('failed', `Google refused the code (HTTP ${response.status}).`);
        }
        answer = await response.json();
      } catch (error) {
        if (error instanceof OAuthFailure) throw error;
        throw new OAuthFailure('failed', 'Google could not be reached.');
      }
      const token = TokenAnswerSchema.safeParse(answer);
      if (!token.success) throw new OAuthFailure('failed', 'Google sent no ID token.');

      let claims: z.infer<typeof IdTokenClaimsSchema>;
      try {
        const { payload } = await jwtVerify(token.data.id_token, deps.keys, {
          algorithms: ['RS256'],
          issuer: GOOGLE_ISSUERS,
          audience: client.clientId,
          requiredClaims: ['sub', 'exp', 'iat'],
          currentDate: new Date(deps.realNow()),
          clockTolerance: 60,
        });
        claims = IdTokenClaimsSchema.parse(payload);
      } catch {
        throw new OAuthFailure('failed', "Google's ID token didn't verify.");
      }
      if (claims.nonce !== nonce) throw new OAuthFailure('failed', 'The nonce does not match.');
      const email = claims.email === undefined ? null : normalizeEmail(claims.email);
      return {
        provider: 'google',
        id: claims.sub,
        email: email !== null && z.email().max(254).safeParse(email).success ? email : null,
        emailVerified: email !== null && claims.email_verified === true,
        name: (claims.name ?? '').trim().slice(0, 100),
      };
    },
  };
}
