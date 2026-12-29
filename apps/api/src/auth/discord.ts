// Discord sign-in (AR-0032): OAuth 2.0's authorization code flow with PKCE, with no SDK. The code
// is exchanged with built-in `fetch`, then the user is read from Discord's API with the access
// token. Only the scopes for the user's ID and email are asked for (`identify email`), and the
// email must be one Discord has verified.
//
// Discord's developer portal: the application's OAuth2 redirects are
// `<WEB_ORIGIN>/api/auth/discord/callback` for each address the app runs at (apps/api/README.md).

import { z } from 'zod';
import type { OAuthClient } from '../settings.js';
import { normalizeEmail } from '../stores/accounts.js';
import { OAuthFailure, type OAuthProvider } from './oauth.js';

export const DISCORD_AUTHORIZE_URL = 'https://discord.com/oauth2/authorize';
export const DISCORD_TOKEN_URL = 'https://discord.com/api/oauth2/token';
export const DISCORD_USER_URL = 'https://discord.com/api/users/@me';
/** How long to wait for Discord before giving up. */
const TIMEOUT_MS = 10_000;

export interface DiscordDeps {
  /** `fetch`, replaceable in tests with recorded answers. */
  readonly fetch: typeof fetch;
}

const TokenAnswerSchema = z.object({ access_token: z.string().min(1) });

const UserSchema = z.object({
  id: z.string().regex(/^\d{1,30}$/),
  username: z.string(),
  global_name: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  verified: z.boolean().optional(),
});

async function call(deps: DiscordDeps, url: string, init: RequestInit, what: string) {
  let response: Response;
  try {
    response = await deps.fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new OAuthFailure('failed', 'Discord could not be reached.');
  }
  if (!response.ok)
    throw new OAuthFailure('failed', `Discord refused ${what} (HTTP ${response.status}).`);
  try {
    return (await response.json()) as unknown;
  } catch {
    throw new OAuthFailure('failed', `Discord's ${what} answer was not JSON.`);
  }
}

export function discordProvider(client: OAuthClient, deps: DiscordDeps): OAuthProvider {
  return {
    name: 'discord',
    authorizeUrl({ state, codeChallenge, redirectUri }) {
      const url = new URL(DISCORD_AUTHORIZE_URL);
      url.search = new URLSearchParams({
        client_id: client.clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'identify email',
        state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
      }).toString();
      return url.toString();
    },
    async identify({ code, codeVerifier, redirectUri }) {
      const answer = await call(
        deps,
        DISCORD_TOKEN_URL,
        {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
            client_id: client.clientId,
            client_secret: client.clientSecret,
            code_verifier: codeVerifier,
          }).toString(),
        },
        'the code',
      );
      const token = TokenAnswerSchema.safeParse(answer);
      if (!token.success) throw new OAuthFailure('failed', 'Discord sent no access token.');
      const user = UserSchema.safeParse(
        await call(
          deps,
          DISCORD_USER_URL,
          { headers: { authorization: `Bearer ${token.data.access_token}` } },
          'the user',
        ),
      );
      if (!user.success) throw new OAuthFailure('failed', "Discord's user answer didn't parse.");
      const { id, username, global_name, email, verified } = user.data;
      const normalized = typeof email === 'string' ? normalizeEmail(email) : null;
      if (
        normalized === null ||
        verified !== true ||
        !z.email().max(254).safeParse(normalized).success
      ) {
        throw new OAuthFailure('email-unverified', 'Discord has no verified email for this user.');
      }
      return {
        provider: 'discord',
        id,
        email: normalized,
        emailVerified: true,
        name: (global_name ?? username).trim().slice(0, 100),
      };
    },
  };
}
