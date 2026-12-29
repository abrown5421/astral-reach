// Discord sign-in against a real database (AR-0032), with recorded Discord answers: the flow's
// state and PKCE, the verified-email rule, a known identity signing in, a new one passing the age
// gate and Terms before its account exists, and no merge by email. The flow itself is shared with
// Google and tested in google-sign-in.db.test.ts.

import {
  AuthProvidersResponseSchema,
  CSRF_HEADER,
  CSRF_HEADER_VALUE,
  PendingSignUpResponseSchema,
  SessionResponseSchema,
  tuning,
} from '@astral-reach/sim';
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DISCORD_TOKEN_URL, DISCORD_USER_AGENT, DISCORD_USER_URL } from '../auth/discord.js';
import { OAUTH_COOKIE, PENDING_COOKIE } from '../auth/oauth.js';
import { REFRESH_COOKIE } from '../auth/session.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { TEST_WEB_ORIGIN, useTestApi } from '../testing/harness.js';

const CLIENT = { clientId: '1234567890', clientSecret: 'discord-shh' };
const csrf = { [CSRF_HEADER]: CSRF_HEADER_VALUE };

/** What the recorded Discord user endpoint answers next, and the PKCE challenge it expects. */
let next: { challenge: string; user: Record<string, unknown> } | null = null;
let tokenRequests = 0;
/** Answers the token endpoint gives before the real check, one per request (AR-0401). */
let tokenAnswers: (() => Response)[] = [];
let userAgents: (string | null)[] = [];
/** Where this test's log entries start. */
let logMark = 0;

const recordedDiscord: typeof fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  userAgents.push(new Headers(init?.headers).get('user-agent'));
  if (url === DISCORD_TOKEN_URL) {
    tokenRequests += 1;
    const queued = tokenAnswers.shift();
    if (queued !== undefined) return queued();
    const form = new URLSearchParams(String(init?.body));
    const challenge = createHash('sha256')
      .update(form.get('code_verifier') ?? '')
      .digest('base64url');
    if (
      next === null ||
      form.get('code') !== 'good-code' ||
      form.get('client_id') !== CLIENT.clientId ||
      form.get('client_secret') !== CLIENT.clientSecret ||
      form.get('redirect_uri') !== `${TEST_WEB_ORIGIN}/api/auth/discord/callback` ||
      challenge !== next.challenge
    ) {
      return Response.json({ error: 'invalid_grant' }, { status: 400 });
    }
    return Response.json({
      access_token: 'discord-access',
      token_type: 'Bearer',
      scope: 'identify email',
    });
  }
  if (url === DISCORD_USER_URL) {
    const auth = new Headers(init?.headers).get('authorization');
    if (auth !== 'Bearer discord-access' || next === null) {
      return Response.json({ message: '401: Unauthorized' }, { status: 401 });
    }
    return Response.json(next.user);
  }
  return new Response('not recorded', { status: 599 });
};

const api = useTestApi({
  clockStart: TTL_SAFE_CLOCK_START,
  settings: { discord: CLIENT },
  oauthFetch: recordedDiscord,
});

let counter = 0;
const userId = () => `80351110224678${String(counter).padStart(4, '0')}`;

beforeEach(() => {
  api().clock.advance(
    Math.max(tuning.engine.signInRateLimitWindow.value, tuning.engine.signUpRateLimitWindow.value),
  );
  counter += 1;
  next = null;
  tokenRequests = 0;
  tokenAnswers = [];
  userAgents = [];
  logMark = api().logger.entries.length;
});

/** Discord's own rate limit: JSON with the wait in seconds. */
const rateLimited = (seconds: number) => () =>
  Response.json(
    { message: 'You are being rate limited.', retry_after: seconds, global: false },
    {
      status: 429,
      headers: {
        'retry-after': String(Math.ceil(seconds)),
        'x-ratelimit-scope': 'user',
        'cf-ray': 'a71b0000000000aa-ORD',
      },
    },
  );

/** Cloudflare refusing the whole address: an HTML page, error 1015. */
const cloudflareBlocked = () =>
  new Response(
    '<!DOCTYPE html><html><head><title>Access denied | discord.com used Cloudflare to restrict access</title></head><body><h1>Error 1015</h1><p>You are being rate limited</p></body></html>',
    {
      status: 429,
      headers: {
        'content-type': 'text/html; charset=UTF-8',
        'retry-after': '600',
        'cf-ray': 'a71b0000000000bb-ORD',
      },
    },
  );

/** This test's log line from the callback refusing the identity, if any. */
const refusal = () =>
  api()
    .logger.entries.slice(logMark)
    .find((entry) => entry.msg === 'oauth-identity-refused');

function cookiesOf(response: Response): Record<string, string> {
  const cookies: Record<string, string> = {};
  for (const line of response.headers.getSetCookie()) {
    const [pair = ''] = line.split(';');
    const eq = pair.indexOf('=');
    cookies[pair.slice(0, eq)] = pair.slice(eq + 1);
  }
  return cookies;
}

const cookieHeader = (cookies: Record<string, string>) =>
  Object.entries(cookies)
    .filter(([, value]) => value !== '')
    .map(([name, value]) => `${name}=${value}`)
    .join('; ');

const get = (path: string, cookies: Record<string, string> = {}) =>
  api().request(path, { redirect: 'manual', headers: { cookie: cookieHeader(cookies) } });

async function start(returnTo?: string) {
  const query = returnTo === undefined ? '' : `?return=${encodeURIComponent(returnTo)}`;
  const response = await get(`/api/auth/discord/start${query}`);
  expect(response.status).toBe(302);
  const location = new URL(response.headers.get('location') ?? '');
  return { location, params: location.searchParams, cookies: cookiesOf(response) };
}

async function signInWithDiscord(
  user: Record<string, unknown> = {},
  options: { readonly returnTo?: string; readonly state?: string } = {},
) {
  const flow = await start(options.returnTo);
  next = {
    challenge: flow.params.get('code_challenge') ?? '',
    user: {
      id: userId(),
      username: 'ada_vale',
      global_name: 'Ada Vale',
      email: `pilot${counter}@example.com`,
      verified: true,
      ...user,
    },
  };
  const state = options.state ?? flow.params.get('state') ?? '';
  return get(
    `/api/auth/discord/callback?code=good-code&state=${encodeURIComponent(state)}`,
    flow.cookies,
  );
}

const landing = (response: Response) => {
  expect(response.status).toBe(302);
  return response.headers.get('location');
};

async function account(overrides: Partial<PlayerAccount> = {}): Promise<PlayerAccount> {
  const now = api().clock.now();
  const created = await api().accounts.create({
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: 'Existing',
    email: null,
    emailVerified: false,
    identities: {},
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: 'test', acceptedAt: now },
    roles: ['player'],
    settings: {},
    status: 'active',
    commanders: [],
    createdAt: now,
    ...overrides,
  });
  if (!created.ok) throw new Error(created.error.code);
  return created.account;
}

describe('Discord sign-in', () => {
  it('sends the player to Discord with PKCE, state, the registered redirect URI and only identify and email', async () => {
    const { location, params, cookies } = await start();
    expect(`${location.origin}${location.pathname}`).toBe('https://discord.com/oauth2/authorize');
    expect(params.get('client_id')).toBe(CLIENT.clientId);
    expect(params.get('redirect_uri')).toBe(`${TEST_WEB_ORIGIN}/api/auth/discord/callback`);
    expect(params.get('response_type')).toBe('code');
    expect(params.get('scope')).toBe('identify email');
    expect(params.get('code_challenge_method')).toBe('S256');
    expect(params.get('state')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(params.toString()).not.toContain(CLIENT.clientSecret);
    expect(cookies[OAUTH_COOKIE]).toBeDefined();
    expect(await api().get('/api/auth/providers', AuthProvidersResponseSchema)).toEqual({
      google: false,
      discord: true,
    });
  });

  it('creates a new account only after the age gate, then signs it in by Discord', async () => {
    const callback = await signInWithDiscord({}, { returnTo: '/account' });
    expect(landing(callback)).toBe(`${TEST_WEB_ORIGIN}/sign-up/continue`);
    const cookies = cookiesOf(callback);
    expect(await api().accounts.findByIdentity('discord', userId())).toBeNull();
    const waiting = await api().get('/api/auth/social/pending', PendingSignUpResponseSchema, {
      headers: { cookie: cookieHeader(cookies) },
    });
    expect(waiting).toEqual({
      provider: 'discord',
      email: `pilot${counter}@example.com`,
      emailVerified: true,
      displayName: 'Ada Vale',
      returnTo: '/account',
    });
    const done = await api().request('/api/auth/social/complete', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...csrf, cookie: cookieHeader(cookies) },
      body: JSON.stringify({
        displayName: 'Ada Vale',
        dateOfBirth: '1990-04-02',
        termsVersion: 'test',
        acceptTerms: true,
      }),
    });
    expect(done.status).toBe(200);
    const { accountId } = SessionResponseSchema.parse(await done.json());
    const created = await api().accounts.findById(accountId);
    expect(created?.identities.discord?.userId).toBe(userId());
    expect(created).toMatchObject({ email: `pilot${counter}@example.com`, emailVerified: true });

    const again = await signInWithDiscord({}, { returnTo: '/galaxies' });
    expect(landing(again)).toBe(`${TEST_WEB_ORIGIN}/galaxies`);
    expect(cookiesOf(again)[REFRESH_COOKIE]).toBeTruthy();
    expect(cookiesOf(again)[PENDING_COOKIE]).toBeUndefined();
  });

  it('uses the username when there is no global display name', async () => {
    const callback = await signInWithDiscord({ global_name: null });
    const waiting = await api().get('/api/auth/social/pending', PendingSignUpResponseSchema, {
      headers: { cookie: cookieHeader(cookiesOf(callback)) },
    });
    expect(waiting.displayName).toBe('ada_vale');
  });

  it.each([
    ['an unverified email', { verified: false }],
    ['no email', { email: null }],
  ])('refuses a Discord user with %s', async (_label, user) => {
    const response = await signInWithDiscord(user);
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=email-unverified`);
    expect(cookiesOf(response)[PENDING_COOKIE]).toBeUndefined();
  });

  it('refuses a forged state before any code is exchanged', async () => {
    const response = await signInWithDiscord({}, { state: 'forged' });
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=failed`);
    expect(tokenRequests).toBe(0);
  });

  it('refuses a callback whose PKCE verifier does not match', async () => {
    const flow = await start();
    next = { challenge: 'something-else', user: { id: userId(), username: 'x', verified: true } };
    const response = await get(
      `/api/auth/discord/callback?code=good-code&state=${flow.params.get('state') ?? ''}`,
      flow.cookies,
    );
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=failed`);
    expect(tokenRequests).toBe(1);
  });

  it('never merges a new Discord identity into an account with the same email', async () => {
    const existing = await account({ email: `pilot${counter}@example.com` });
    const response = await signInWithDiscord();
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=email-in-use`);
    expect((await api().accounts.findById(existing.accountId))?.identities.discord).toBeUndefined();
  });

  it('names itself to Discord on every request', async () => {
    await signInWithDiscord();
    expect(userAgents).toEqual([DISCORD_USER_AGENT, DISCORD_USER_AGENT]);
  });

  it('waits out a short Discord rate limit once, then signs in', async () => {
    tokenAnswers = [rateLimited(0.05)];
    const response = await signInWithDiscord();
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-up/continue`);
    expect(tokenRequests).toBe(2);
    expect(refusal()).toBeUndefined();
  });

  it('sends the player back as busy when the rate limit holds after the retry', async () => {
    tokenAnswers = [rateLimited(0.05), rateLimited(0.05)];
    const response = await signInWithDiscord();
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=busy`);
    expect(tokenRequests).toBe(2);
    expect(refusal()).toMatchObject({
      provider: 'discord',
      reason: 'busy',
      status: 429,
      kind: 'rate-limit',
      retryAfterSeconds: 0.05,
      rateLimitScope: 'user',
      global: false,
      cfRay: 'a71b0000000000aa-ORD',
      retried: true,
    });
  });

  it('does not sit through a long rate limit', async () => {
    tokenAnswers = [rateLimited(30)];
    const response = await signInWithDiscord();
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=busy`);
    expect(tokenRequests).toBe(1);
    expect(refusal()).toMatchObject({ kind: 'rate-limit', retryAfterSeconds: 30, retried: false });
  });

  it('names a Cloudflare block on the address and does not retry it', async () => {
    tokenAnswers = [cloudflareBlocked];
    const response = await signInWithDiscord();
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=busy`);
    expect(tokenRequests).toBe(1);
    expect(refusal()).toMatchObject({
      reason: 'busy',
      status: 429,
      kind: 'cloudflare-block',
      cloudflareError: '1015',
      retryAfter: '600',
      cfRay: 'a71b0000000000bb-ORD',
      retried: false,
    });
    expect(JSON.stringify(refusal())).not.toContain('<html');
  });

  it("logs Discord's OAuth error code for any other refusal", async () => {
    tokenAnswers = [
      () =>
        Response.json(
          { error: 'invalid_grant', error_description: 'Invalid "code" in request.' },
          { status: 400 },
        ),
    ];
    const response = await signInWithDiscord();
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=failed`);
    expect(refusal()).toMatchObject({
      reason: 'failed',
      status: 400,
      discordError: 'invalid_grant',
    });
    expect(JSON.stringify(refusal())).not.toContain('Invalid');
  });

  it('never logs the code, the access token or the client secret', async () => {
    await signInWithDiscord({ verified: false });
    tokenAnswers = [cloudflareBlocked];
    await signInWithDiscord();
    await signInWithDiscord();
    const logged = JSON.stringify(api().logger.entries);
    expect(logged).not.toContain('good-code');
    expect(logged).not.toContain('discord-access');
    expect(logged).not.toContain(CLIENT.clientSecret);
  });
});
