// Google sign-in against a real database (AR-0031), with recorded Google answers and a local test
// key set: the flow's state, PKCE and nonce; the ID token's checks; a known identity signing in; a
// new one passing the age gate and Terms before its account exists; and no merge by email.

import {
  AuthProvidersResponseSchema,
  CSRF_HEADER,
  CSRF_HEADER_VALUE,
  ErrorResponseSchema,
  PendingSignUpResponseSchema,
  SessionResponseSchema,
  tuning,
} from '@astral-reach/sim';
import { createHash } from 'node:crypto';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
  type JWTPayload,
} from 'jose';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { GOOGLE_TOKEN_URL } from '../auth/google.js';
import { OAUTH_COOKIE, PENDING_COOKIE, PENDING_SECONDS } from '../auth/oauth.js';
import { REFRESH_COOKIE } from '../auth/session.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { TEST_WEB_ORIGIN, useTestApi } from '../testing/harness.js';

const CLIENT = { clientId: 'test-client.apps.googleusercontent.com', clientSecret: 'shh' };
const csrf = { [CSRF_HEADER]: CSRF_HEADER_VALUE };

let googleKey: CryptoKey;
let otherKey: CryptoKey;
let googleJwks: ReturnType<typeof createLocalJWKSet>;

/** What the recorded Google token endpoint answers for the next code. */
let nextAnswer: {
  readonly challenge: string;
  readonly token: (nonce: string) => Promise<string>;
  readonly nonce: string;
} | null = null;
let tokenRequests = 0;

/** Google's token endpoint, as recorded: it checks the code and PKCE, then returns an ID token. */
const recordedGoogle: typeof fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url !== GOOGLE_TOKEN_URL) return new Response('not recorded', { status: 599 });
  tokenRequests += 1;
  const form = new URLSearchParams(String(init?.body));
  const expected = nextAnswer;
  const verifier = form.get('code_verifier') ?? '';
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  if (
    expected === null ||
    form.get('code') !== 'good-code' ||
    form.get('client_id') !== CLIENT.clientId ||
    form.get('client_secret') !== CLIENT.clientSecret ||
    form.get('grant_type') !== 'authorization_code' ||
    form.get('redirect_uri') !== `${TEST_WEB_ORIGIN}/api/auth/google/callback` ||
    challenge !== expected.challenge
  ) {
    return Response.json({ error: 'invalid_grant' }, { status: 400 });
  }
  return Response.json({ id_token: await expected.token(expected.nonce), token_type: 'Bearer' });
};

const api = useTestApi({
  clockStart: TTL_SAFE_CLOCK_START,
  settings: { google: CLIENT },
  oauthFetch: recordedGoogle,
  googleKeys: (header, token) => googleJwks(header, token),
});
const unconfigured = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });

beforeAll(async () => {
  const google = await generateKeyPair('RS256');
  const other = await generateKeyPair('RS256');
  googleKey = google.privateKey;
  otherKey = other.privateKey;
  const jwk = { ...(await exportJWK(google.publicKey)), kid: 'google-1', alg: 'RS256' };
  googleJwks = createLocalJWKSet({ keys: [jwk] });
});

beforeEach(() => {
  api().clock.advance(
    Math.max(tuning.engine.signInRateLimitWindow.value, tuning.engine.signUpRateLimitWindow.value),
  );
  nextAnswer = null;
  tokenRequests = 0;
});

let counter = 0;

/** A Google ID token for the current test clock, with these claims over the usual ones. */
function idToken(claims: JWTPayload = {}, key: () => CryptoKey = () => googleKey) {
  return async (nonce: string) => {
    const now = Math.floor(api().clock.now() / 1000);
    return new SignJWT({
      iss: 'https://accounts.google.com',
      aud: CLIENT.clientId,
      sub: `google-${counter}`,
      iat: now,
      exp: now + 3600,
      email: `pilot${counter}@gmail.com`,
      email_verified: true,
      name: 'Ada Vale',
      nonce,
      ...claims,
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'google-1' })
      .sign(key());
  };
}

/** The `name=value` pairs a response set, by name. */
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

/** Starts a flow, as the "Continue with Google" link does. */
async function start(returnTo?: string) {
  const query = returnTo === undefined ? '' : `?return=${encodeURIComponent(returnTo)}`;
  const response = await get(`/api/auth/google/start${query}`);
  expect(response.status).toBe(302);
  const location = new URL(response.headers.get('location') ?? '');
  const cookies = cookiesOf(response);
  expect(response.headers.getSetCookie()[0]).toMatch(/HttpOnly/);
  expect(response.headers.getSetCookie()[0]).toMatch(/SameSite=Lax/);
  return { location, params: location.searchParams, cookies };
}

/** A whole trip to Google and back: start, Google's answer, the callback. */
async function signInWithGoogle(
  options: {
    readonly claims?: JWTPayload;
    readonly key?: () => CryptoKey;
    readonly returnTo?: string;
    readonly state?: string;
    readonly cookies?: (flow: Record<string, string>) => Record<string, string>;
    /** The PKCE challenge the recorded Google expects, if not the one it was sent. */
    readonly challenge?: string;
  } = {},
) {
  const flow = await start(options.returnTo);
  nextAnswer = {
    challenge: options.challenge ?? flow.params.get('code_challenge') ?? '',
    nonce: flow.params.get('nonce') ?? '',
    token: idToken(options.claims, options.key),
  };
  const state = options.state ?? flow.params.get('state') ?? '';
  const cookies = options.cookies ? options.cookies(flow.cookies) : flow.cookies;
  return get(
    `/api/auth/google/callback?code=good-code&state=${encodeURIComponent(state)}`,
    cookies,
  );
}

const landing = (response: Response) => {
  expect(response.status).toBe(302);
  return response.headers.get('location');
};

async function complete(cookies: Record<string, string>, fields: Record<string, unknown> = {}) {
  return api().request('/api/auth/social/complete', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...csrf, cookie: cookieHeader(cookies) },
    body: JSON.stringify({
      displayName: 'Ada Vale',
      dateOfBirth: '1990-04-02',
      termsVersion: 'test',
      acceptTerms: true,
      ...fields,
    }),
  });
}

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

describe('Google sign-in', () => {
  beforeEach(() => {
    counter += 1;
  });

  it('sends the player to Google with PKCE, state, nonce and the registered redirect URI', async () => {
    const { location, params, cookies } = await start('/galaxy/galaxy-1');
    expect(`${location.origin}${location.pathname}`).toBe(
      'https://accounts.google.com/o/oauth2/v2/auth',
    );
    expect(params.get('client_id')).toBe(CLIENT.clientId);
    expect(params.get('redirect_uri')).toBe(`${TEST_WEB_ORIGIN}/api/auth/google/callback`);
    expect(params.get('response_type')).toBe('code');
    expect(params.get('scope')).toBe('openid email profile');
    expect(params.get('code_challenge_method')).toBe('S256');
    expect(params.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(params.get('state')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(params.get('nonce')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(params.toString()).not.toContain(CLIENT.clientSecret);
    expect(cookies[OAUTH_COOKIE]).toBeDefined();
  });

  it('says which providers are set up, and refuses one that is not', async () => {
    expect(await api().get('/api/auth/providers', AuthProvidersResponseSchema)).toEqual({
      google: true,
      discord: false,
    });
    expect(await unconfigured().get('/api/auth/providers', AuthProvidersResponseSchema)).toEqual({
      google: false,
      discord: false,
    });
    const response = await unconfigured().request('/api/auth/google/start', { redirect: 'manual' });
    expect(response.headers.get('location')).toBe(
      `${TEST_WEB_ORIGIN}/sign-in?error=not-configured`,
    );
  });

  it('creates a new account only after the age gate and Terms, then signs it in by Google', async () => {
    const callback = await signInWithGoogle({ returnTo: '/galaxy/galaxy-1' });
    expect(landing(callback)).toBe(`${TEST_WEB_ORIGIN}/sign-up/continue`);
    const pendingCookies = cookiesOf(callback);
    expect(pendingCookies[OAUTH_COOKIE]).toBe(''); // the flow is used once
    expect(pendingCookies[PENDING_COOKIE]).toBeDefined();
    expect(pendingCookies[REFRESH_COOKIE]).toBeUndefined();
    // No account yet.
    expect(await api().accounts.findByIdentity('google', `google-${counter}`)).toBeNull();

    const waiting = await api().get('/api/auth/social/pending', PendingSignUpResponseSchema, {
      headers: { cookie: cookieHeader(pendingCookies) },
    });
    expect(waiting).toEqual({
      provider: 'google',
      email: `pilot${counter}@gmail.com`,
      emailVerified: true,
      displayName: 'Ada Vale',
      returnTo: '/galaxy/galaxy-1',
    });

    const done = await complete(pendingCookies, { displayName: 'Commander Ada' });
    expect(done.status).toBe(200);
    const session = SessionResponseSchema.parse(await done.json());
    const doneCookies = cookiesOf(done);
    expect(doneCookies[REFRESH_COOKIE]).toBeTruthy();
    expect(doneCookies[PENDING_COOKIE]).toBe('');
    const created = await api().accounts.findByIdentity('google', `google-${counter}`);
    expect(created?.accountId).toBe(session.accountId);
    expect(created).toMatchObject({
      displayName: 'Commander Ada',
      email: `pilot${counter}@gmail.com`,
      emailVerified: true,
      ageCheck: { result: 'adult' },
      terms: { version: 'test' },
    });
    expect(created?.identities.password).toBeUndefined();
    expect(JSON.stringify(created)).not.toContain('1990');

    // Next time, the same Google identity signs straight in and lands where it was going.
    const again = await signInWithGoogle({ returnTo: '/account' });
    expect(landing(again)).toBe(`${TEST_WEB_ORIGIN}/account`);
    const signedIn = cookiesOf(again);
    expect(signedIn[REFRESH_COOKIE]).toBeTruthy();
    expect(signedIn[PENDING_COOKIE]).toBeUndefined();
    const refreshed = await api().request('/api/auth/refresh', {
      method: 'POST',
      headers: {
        ...csrf,
        cookie: cookieHeader({ [REFRESH_COOKIE]: signedIn[REFRESH_COOKIE] ?? '' }),
      },
    });
    expect(SessionResponseSchema.parse(await refreshed.json()).accountId).toBe(session.accountId);
  });

  it('records an email Google has not verified as unverified', async () => {
    const callback = await signInWithGoogle({ claims: { email_verified: false } });
    const done = await complete(cookiesOf(callback));
    const { accountId } = SessionResponseSchema.parse(await done.json());
    expect((await api().accounts.findById(accountId))?.emailVerified).toBe(false);
  });

  it('refuses a stale, forged or missing state, and a cancelled sign-in', async () => {
    const forged = await signInWithGoogle({ state: 'not-the-state' });
    expect(landing(forged)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=failed`);
    const noCookie = await signInWithGoogle({ cookies: () => ({}) });
    expect(landing(noCookie)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=failed`);
    const flow = await start();
    api().clock.advance(11 * 60 * 1000);
    const stale = await get(
      `/api/auth/google/callback?code=good-code&state=${flow.params.get('state') ?? ''}`,
      flow.cookies,
    );
    expect(landing(stale)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=failed`);
    const cancelled = await get('/api/auth/google/callback?error=access_denied', flow.cookies);
    expect(landing(cancelled)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=cancelled`);
    expect(tokenRequests).toBe(0);
  });

  it('refuses a callback whose PKCE verifier does not match the challenge Google was sent', async () => {
    const response = await signInWithGoogle({ challenge: 'a-challenge-for-another-verifier' });
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=failed`);
    expect(tokenRequests).toBe(1);
  });

  it('refuses a flow cookie that was changed, before any code is exchanged (AR-0033)', async () => {
    const response = await signInWithGoogle({
      cookies: (flow) => {
        const [header = '', payload = '', signature = ''] = (flow[OAUTH_COOKIE] ?? '').split('.');
        const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Record<
          string,
          unknown
        >;
        const tampered = Buffer.from(
          JSON.stringify({ ...claims, verifier: 'another-verifier-of-the-attackers-choosing' }),
        ).toString('base64url');
        return { [OAUTH_COOKIE]: `${header}.${tampered}.${signature}` };
      },
    });
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=failed`);
    expect(tokenRequests).toBe(0);
  });

  it.each([
    ['signed by another key', { key: () => otherKey }],
    ['for another client', { claims: { aud: 'someone-else' } }],
    ['from another issuer', { claims: { iss: 'https://evil.example.com' } }],
    ['for another nonce', { claims: { nonce: 'replayed' } }],
    ['expired', { claims: { exp: Math.floor(TTL_SAFE_CLOCK_START / 1000) - 3600 } }],
  ])('refuses an ID token %s', async (_label, options) => {
    const response = await signInWithGoogle(options);
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=failed`);
    expect(await api().accounts.findByIdentity('google', `google-${counter}`)).toBeNull();
  });

  it('never merges a new Google identity into an account with the same email', async () => {
    const existing = await account({ email: `pilot${counter}@gmail.com`, emailVerified: true });
    const response = await signInWithGoogle({ claims: { email: `Pilot${counter}@Gmail.com` } });
    expect(landing(response)).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=email-in-use`);
    expect(cookiesOf(response)[PENDING_COOKIE]).toBeUndefined();
    expect((await api().accounts.findById(existing.accountId))?.identities.google).toBeUndefined();
  });

  it('refuses an identity whose account can no longer sign in', async () => {
    await account({
      status: 'closed',
      identities: { google: { subject: `google-${counter}`, addedAt: api().clock.now() } },
    });
    expect(landing(await signInWithGoogle())).toBe(
      `${TEST_WEB_ORIGIN}/sign-in?error=account-unavailable`,
    );
  });

  it('creates no account for someone the age gate refuses', async () => {
    const callback = await signInWithGoogle();
    const tenYearsAgo = new Date(api().clock.now()).getUTCFullYear() - 10;
    const refused = await complete(cookiesOf(callback), { dateOfBirth: `${tenYearsAgo}-01-01` });
    expect(refused.status).toBe(403);
    expect(ErrorResponseSchema.parse(await refused.json()).error.details?.['reason']).toBe(
      'AGE_GATE',
    );
    expect(await api().accounts.findByIdentity('google', `google-${counter}`)).toBeNull();
  });

  it('needs the CSRF header and an unexpired pending sign-up to finish', async () => {
    const callback = await signInWithGoogle();
    const cookies = cookiesOf(callback);
    const noHeader = await api().request('/api/auth/social/complete', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: cookieHeader(cookies) },
      body: '{}',
    });
    expect(noHeader.status).toBe(403);
    expect((await complete({})).status).toBe(404);
    api().clock.advance(PENDING_SECONDS * 1000 + 1000);
    expect((await complete(cookies)).status).toBe(404);
    const pending = await api().request('/api/auth/social/pending', {
      headers: { cookie: cookieHeader(cookies) },
    });
    expect(pending.status).toBe(404);
  });

  it('only returns to paths inside the app', async () => {
    for (const bad of ['https://evil.example.com', '//evil.example.com', '/\\evil', '/sign-in']) {
      await account({
        identities: { google: { subject: `google-${(counter += 1)}`, addedAt: api().clock.now() } },
      });
      expect(landing(await signInWithGoogle({ returnTo: bad }))).toBe(
        `${TEST_WEB_ORIGIN}/galaxies`,
      );
    }
  });

  it('never logs the code, the tokens or the client secret', async () => {
    await signInWithGoogle({ state: 'forged' });
    await signInWithGoogle();
    const logged = JSON.stringify(api().logger.entries);
    expect(logged).not.toContain('good-code');
    expect(logged).not.toContain(CLIENT.clientSecret);
    expect(logged).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}/);
  });
});
