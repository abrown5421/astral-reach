// Discord sign-in (AR-0032): OAuth 2.0's authorization code flow with PKCE, with no SDK. The code
// is exchanged with built-in `fetch`, then the user is read from Discord's API with the access
// token. Only the scopes for the user's ID and email are asked for (`identify email`), and the
// email must be one Discord has verified.
//
// A 429 (AR-0401) is logged by kind: `rate-limit` is Discord's own JSON answer with a wait, and
// `cloudflare-block` is Cloudflare refusing the whole outbound address (Render's are shared, so
// other apps' traffic can get them blocked). A short rate limit is retried once; the player is
// sent back with `error=busy` otherwise.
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
/** Discord asks API clients to name themselves; the runtime's default agent looks like a script. */
export const DISCORD_USER_AGENT = 'AstralReach (https://github.com/abrown5421/astral-reach, 1.0)';
/** The longest rate-limit wait worth sitting through, once, inside a sign-in request. */
export const RETRY_WAIT_LIMIT_MS = 2_000;

export interface DiscordDeps {
  /** `fetch`, replaceable in tests with recorded answers. */
  readonly fetch: typeof fetch;
}

/** Discord's JSON refusals: an OAuth error code, or a rate limit's wait in seconds. */
const RefusalSchema = z.object({
  error: z.string().optional(),
  retry_after: z.number().nonnegative().optional(),
  global: z.boolean().optional(),
});

type Refusal = Record<string, string | number | boolean>;

/** A header's value, cut short, or nothing. */
function header(response: Response, name: string): string | undefined {
  return response.headers.get(name)?.slice(0, 40) ?? undefined;
}

/**
 * What a refusal says, for the log: named fields only, never the body itself, so nothing sent
 * (the code, the secret) or returned can reach the logs.
 */
async function describeRefusal(response: Response): Promise<Refusal> {
  const details: Refusal = { status: response.status };
  const fromHeaders = {
    cfRay: header(response, 'cf-ray'),
    retryAfter: header(response, 'retry-after'),
    rateLimitScope: header(response, 'x-ratelimit-scope'),
    rateLimitGlobal: header(response, 'x-ratelimit-global'),
  };
  for (const [key, value] of Object.entries(fromHeaders))
    if (value !== undefined) details[key] = value;
  const text = (await response.text().catch(() => '')).slice(0, 8192);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  const refusal = RefusalSchema.safeParse(json);
  if (response.status === 429) {
    if (refusal.success) {
      details.kind = 'rate-limit';
      if (refusal.data.retry_after !== undefined)
        details.retryAfterSeconds = refusal.data.retry_after;
      if (refusal.data.global !== undefined) details.global = refusal.data.global;
    } else {
      details.kind = 'cloudflare-block';
      const code = /error(?: code)?:?\s*(1\d{3})\b/i.exec(text)?.[1];
      if (code !== undefined) details.cloudflareError = code;
    }
  } else if (refusal.success && refusal.data.error !== undefined) {
    // An OAuth error code such as `invalid_grant`: letters and underscores only.
    details.discordError = refusal.data.error.replace(/[^a-z_]/gi, '').slice(0, 40);
  }
  return details;
}

/** How long a rate limit asks to wait, in milliseconds, if it says. */
function waitOf(details: Refusal): number | null {
  const seconds =
    typeof details.retryAfterSeconds === 'number'
      ? details.retryAfterSeconds
      : Number(details.retryAfter ?? Number.NaN);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds * 1000) : null;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const TokenAnswerSchema = z.object({ access_token: z.string().min(1) });

const UserSchema = z.object({
  id: z.string().regex(/^\d{1,30}$/),
  username: z.string(),
  global_name: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  verified: z.boolean().optional(),
});

interface DiscordRequest {
  readonly method?: 'POST';
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: string;
}

async function call(
  deps: DiscordDeps,
  url: string,
  request: DiscordRequest,
  what: string,
  retried = false,
): Promise<unknown> {
  let response: Response;
  try {
    response = await deps.fetch(url, {
      ...request,
      headers: { ...request.headers, 'user-agent': DISCORD_USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new OAuthFailure('failed', 'Discord could not be reached.');
  }
  if (!response.ok) {
    const details = await describeRefusal(response);
    if (response.status !== 429) {
      throw new OAuthFailure(
        'failed',
        `Discord refused ${what} (HTTP ${response.status}).`,
        details,
      );
    }
    // A 429 means Discord didn't act on the request, so the code is still unused and one retry
    // after a short wait is safe. A Cloudflare block lasts far longer than a sign-in can wait.
    const wait = details.kind === 'rate-limit' ? waitOf(details) : null;
    if (!retried && wait !== null && wait <= RETRY_WAIT_LIMIT_MS) {
      await sleep(wait);
      return call(deps, url, request, what, true);
    }
    throw new OAuthFailure(
      'busy',
      `Discord rate-limited ${what} (HTTP 429, ${String(details.kind)}).`,
      { ...details, retried },
    );
  }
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
