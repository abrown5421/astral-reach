// Linking, unlinking and passwords while signed in (AR-0033), against a real database with recorded
// Discord answers: a link flow is bound to the signed-in account through the signed flow cookie, an
// identity on another account is never moved, the last way to sign in can't be removed, and
// changing the password ends every other session.

import {
  CSRF_HEADER,
  CSRF_HEADER_VALUE,
  LinkStartResponseSchema,
  ProfileResponseSchema,
  SessionResponseSchema,
  tuning,
} from '@astral-reach/sim';
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DISCORD_TOKEN_URL, DISCORD_USER_URL } from '../auth/discord.js';
import { OAUTH_COOKIE } from '../auth/oauth.js';
import { hashPassword } from '../auth/passwords.js';
import { REFRESH_COOKIE } from '../auth/session.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { TEST_WEB_ORIGIN, useTestApi } from '../testing/harness.js';

const CLIENT = { clientId: '1234567890', clientSecret: 'discord-shh' };
const csrf = { [CSRF_HEADER]: CSRF_HEADER_VALUE };
const PASSWORD = 'correct horse battery staple';

/** What the recorded Discord user endpoint answers next, and the PKCE challenge it expects. */
let next: { challenge: string; user: Record<string, unknown> } | null = null;

const recordedDiscord: typeof fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url === DISCORD_TOKEN_URL) {
    const form = new URLSearchParams(String(init?.body));
    const challenge = createHash('sha256')
      .update(form.get('code_verifier') ?? '')
      .digest('base64url');
    if (next === null || form.get('code') !== 'good-code' || challenge !== next.challenge) {
      return Response.json({ error: 'invalid_grant' }, { status: 400 });
    }
    return Response.json({ access_token: 'discord-access', token_type: 'Bearer' });
  }
  if (url === DISCORD_USER_URL && next !== null) return Response.json(next.user);
  return new Response('not recorded', { status: 599 });
};

const api = useTestApi({
  clockStart: TTL_SAFE_CLOCK_START,
  settings: { discord: CLIENT },
  oauthFetch: recordedDiscord,
});

let counter = 0;
const emailOf = () => `methods${counter}@example.com`;
const discordId = (n = counter) => `9035111022467${String(n).padStart(5, '0')}`;

beforeEach(() => {
  api().clock.advance(
    Math.max(tuning.engine.signInRateLimitWindow.value, tuning.engine.signUpRateLimitWindow.value),
  );
  counter += 1;
  next = null;
});

async function signedIn(identities: PlayerAccount['identities'], email: string | null = emailOf()) {
  const now = api().clock.now();
  const created = await api().accounts.create({
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: 'Commander Vale',
    email,
    emailVerified: false,
    identities,
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: 'test', acceptedAt: now },
    roles: ['player'],
    settings: {},
    status: 'active',
    commanders: [],
    createdAt: now,
  });
  if (!created.ok) throw new Error(created.error.code);
  const { token } = await api().tokens.issue(created.account.accountId, created.account.roles);
  return { account: created.account, auth: { authorization: `Bearer ${token}` } };
}

const withPassword = async () => ({
  password: { hash: await hashPassword(PASSWORD), changedAt: api().clock.now() },
});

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

const send = (method: string, path: string, headers: Record<string, string>, body?: unknown) =>
  api().request(path, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

async function refusal(response: Response, status: number) {
  expect(response.status).toBe(status);
  return ((await response.json()) as { error: { code: string; details?: { reason?: string } } })
    .error;
}

/** Starts linking Discord as this account, then comes back from Discord as `user`. */
async function linkDiscord(auth: Record<string, string>, user: Record<string, unknown> = {}) {
  const started = await send('POST', '/api/me/sign-in-methods/discord/link', auth);
  expect(started.status).toBe(200);
  const { url } = LinkStartResponseSchema.parse(await started.json());
  const params = new URL(url).searchParams;
  next = {
    challenge: params.get('code_challenge') ?? '',
    user: {
      id: discordId(),
      username: 'vale',
      email: emailOf(),
      verified: true,
      ...user,
    },
  };
  const callback = await api().request(
    `/api/auth/discord/callback?code=good-code&state=${params.get('state') ?? ''}`,
    { redirect: 'manual', headers: { cookie: cookieHeader(cookiesOf(started)) } },
  );
  expect(callback.status).toBe(302);
  return { url, callback, location: callback.headers.get('location') };
}

const profile = async (auth: Record<string, string>) =>
  ProfileResponseSchema.parse(await (await send('GET', '/api/me', auth)).json());

describe('linking a provider', () => {
  it('sends the signed-in player to Discord and attaches the identity on the way back', async () => {
    const { account, auth } = await signedIn(await withPassword());
    const { url, location } = await linkDiscord(auth);
    expect(new URL(url).origin).toBe('https://discord.com');
    expect(location).toBe(`${TEST_WEB_ORIGIN}/account?link=linked&provider=discord`);
    const linked = await api().accounts.findById(account.accountId);
    expect(linked?.identities.discord?.userId).toBe(discordId());
    expect(linked?.identities.password).toBeDefined();
    // Discord's verified email matches the account's, so it counts as verified now.
    expect(linked?.emailVerified).toBe(true);
    expect((await profile(auth)).signInMethods).toEqual(['password', 'discord']);
  });

  it("doesn't verify the account's email from a different provider email", async () => {
    const { account, auth } = await signedIn(await withPassword());
    await linkDiscord(auth, { email: 'someone-else@example.com' });
    expect((await api().accounts.findById(account.accountId))?.emailVerified).toBe(false);
  });

  it('never moves an identity that another account already has', async () => {
    const owner = await signedIn({ discord: { userId: discordId(), addedAt: 0 } }, null);
    const { account, auth } = await signedIn(await withPassword());
    const { location } = await linkDiscord(auth);
    expect(location).toBe(`${TEST_WEB_ORIGIN}/account?link=identity-taken&provider=discord`);
    expect((await api().accounts.findById(account.accountId))?.identities.discord).toBeUndefined();
    expect((await api().accounts.findById(owner.account.accountId))?.identities.discord).toEqual({
      userId: discordId(),
      addedAt: 0,
    });
  });

  it('refuses to start for a provider the account already has, or one that is not set up', async () => {
    const { auth } = await signedIn({ discord: { userId: discordId(), addedAt: 0 } });
    const again = await refusal(
      await send('POST', '/api/me/sign-in-methods/discord/link', auth),
      409,
    );
    expect(again.details?.reason).toBe('ALREADY_LINKED');
    const google = await refusal(
      await send('POST', '/api/me/sign-in-methods/google/link', auth),
      404,
    );
    expect(google.details?.reason).toBe('NOT_CONFIGURED');
    await refusal(await send('POST', '/api/me/sign-in-methods/discord/link', {}), 401);
  });

  it('lands back on the account page when the player cancels at Discord', async () => {
    const { auth } = await signedIn(await withPassword());
    const started = await send('POST', '/api/me/sign-in-methods/discord/link', auth);
    const { url } = LinkStartResponseSchema.parse(await started.json());
    const state = new URL(url).searchParams.get('state') ?? '';
    const callback = await api().request(
      `/api/auth/discord/callback?error=access_denied&state=${state}`,
      { redirect: 'manual', headers: { cookie: cookieHeader(cookiesOf(started)) } },
    );
    expect(callback.headers.get('location')).toBe(
      `${TEST_WEB_ORIGIN}/account?link=cancelled&provider=discord`,
    );
  });

  it('only ever links to the account that started the flow, whoever comes back', async () => {
    // The flow cookie is signed: changing the account it names breaks the signature.
    const first = await signedIn(await withPassword());
    const second = await signedIn(await withPassword(), `second${counter}@example.com`);
    const started = await send('POST', '/api/me/sign-in-methods/discord/link', first.auth);
    const token = cookiesOf(started)[OAUTH_COOKIE] ?? '';
    const [header = '', payload = '', signature = ''] = token.split('.');
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Record<
      string,
      unknown
    >;
    const forged = Buffer.from(
      JSON.stringify({
        ...claims,
        intent: { kind: 'link', accountId: second.account.accountId },
      }),
    ).toString('base64url');
    const { url } = LinkStartResponseSchema.parse(await started.json());
    const params = new URL(url).searchParams;
    next = {
      challenge: params.get('code_challenge') ?? '',
      user: { id: discordId(), username: 'vale', email: emailOf(), verified: true },
    };
    const callback = await api().request(
      `/api/auth/discord/callback?code=good-code&state=${params.get('state') ?? ''}`,
      {
        redirect: 'manual',
        headers: { cookie: `${OAUTH_COOKIE}=${header}.${forged}.${signature}` },
      },
    );
    expect(callback.headers.get('location')).toBe(`${TEST_WEB_ORIGIN}/sign-in?error=failed`);
    for (const { account } of [first, second]) {
      expect(
        (await api().accounts.findById(account.accountId))?.identities.discord,
      ).toBeUndefined();
    }
  });
});

describe('DELETE /api/me/sign-in-methods/:method', () => {
  it('unlinks a method while another remains', async () => {
    const { account, auth } = await signedIn({
      ...(await withPassword()),
      discord: { userId: discordId(), addedAt: 0 },
    });
    const response = await send('DELETE', '/api/me/sign-in-methods/discord', auth);
    expect(response.status).toBe(200);
    expect(ProfileResponseSchema.parse(await response.json()).signInMethods).toEqual(['password']);
    expect((await api().accounts.findById(account.accountId))?.identities.discord).toBeUndefined();
  });

  it('removes the password when a provider remains', async () => {
    const { auth } = await signedIn({
      ...(await withPassword()),
      discord: { userId: discordId(), addedAt: 0 },
    });
    const response = await send('DELETE', '/api/me/sign-in-methods/password', auth);
    expect(ProfileResponseSchema.parse(await response.json()).signInMethods).toEqual(['discord']);
  });

  it('never removes the last way to sign in', async () => {
    const { account, auth } = await signedIn({ discord: { userId: discordId(), addedAt: 0 } });
    const error = await refusal(await send('DELETE', '/api/me/sign-in-methods/discord', auth), 403);
    expect(error.details?.reason).toBe('LAST_SIGN_IN_METHOD');
    expect((await api().accounts.findById(account.accountId))?.identities.discord).toBeDefined();
  });

  it('answers 404 for a method the account does not have, or no method at all', async () => {
    const { auth } = await signedIn(await withPassword());
    const missing = await refusal(
      await send('DELETE', '/api/me/sign-in-methods/google', auth),
      404,
    );
    expect(missing.details?.reason).toBe('NOT_LINKED');
    await refusal(await send('DELETE', '/api/me/sign-in-methods/carrier-pigeon', auth), 404);
  });
});

describe('PUT /api/me/password', () => {
  const signInWith = (email: string, password: string) =>
    send('POST', '/api/auth/sign-in', csrf, { email, password });

  it('adds a password to a provider-only account, which then signs in with it', async () => {
    const { auth } = await signedIn({ discord: { userId: discordId(), addedAt: 0 } });
    const response = await send('PUT', '/api/me/password', auth, { newPassword: PASSWORD });
    expect(response.status).toBe(200);
    SessionResponseSchema.parse(await response.json());
    expect((await profile(auth)).signInMethods).toEqual(['password', 'discord']);
    expect((await signInWith(emailOf(), PASSWORD)).status).toBe(200);
  });

  it('refuses to add a password without an email to sign in with', async () => {
    const { auth } = await signedIn({ discord: { userId: discordId(), addedAt: 0 } }, null);
    const error = await refusal(
      await send('PUT', '/api/me/password', auth, { newPassword: PASSWORD }),
      403,
    );
    expect(error.details?.reason).toBe('NO_EMAIL');
  });

  it('checks the new password against the rules', async () => {
    const { auth } = await signedIn({ discord: { userId: discordId(), addedAt: 0 } });
    const error = await refusal(
      await send('PUT', '/api/me/password', auth, { newPassword: 'short' }),
      400,
    );
    expect(error.code).toBe('VALIDATION');
  });

  it('changes the password only with the current one', async () => {
    const { auth } = await signedIn(await withPassword());
    for (const body of [
      { newPassword: 'a whole new passphrase' },
      { currentPassword: 'not the password at all', newPassword: 'a whole new passphrase' },
    ]) {
      const error = await refusal(await send('PUT', '/api/me/password', auth, body), 403);
      expect(error.details?.reason).toBe('WRONG_PASSWORD');
    }
  });

  it('ends every other session when the password changes, and starts a new one here', async () => {
    const { auth } = await signedIn(await withPassword());
    const other = await signInWith(emailOf(), PASSWORD);
    const otherCookie = `${REFRESH_COOKIE}=${cookiesOf(other)[REFRESH_COOKIE] ?? ''}`;

    const response = await send('PUT', '/api/me/password', auth, {
      currentPassword: PASSWORD,
      newPassword: 'a whole new passphrase',
    });
    expect(response.status).toBe(200);
    SessionResponseSchema.parse(await response.json());
    const here = `${REFRESH_COOKIE}=${cookiesOf(response)[REFRESH_COOKIE] ?? ''}`;

    const refreshOther = await send('POST', '/api/auth/refresh', { ...csrf, cookie: otherCookie });
    expect(refreshOther.status).toBe(401);
    const refreshHere = await send('POST', '/api/auth/refresh', { ...csrf, cookie: here });
    expect(refreshHere.status).toBe(200);
    expect((await signInWith(emailOf(), PASSWORD)).status).toBe(401);
    expect((await signInWith(emailOf(), 'a whole new passphrase')).status).toBe(200);
  });
});
