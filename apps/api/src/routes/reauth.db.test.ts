// Provider re-authentication (AR-0402), against a real database with recorded Discord answers: an
// account that signs in only with Discord confirms its deletion by signing in with Discord again.
// The proof is for one account, only from the identity linked to it, and lasts five minutes.

import { LinkStartResponseSchema, tuning } from '@astral-reach/sim';
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DISCORD_TOKEN_URL, DISCORD_USER_URL } from '../auth/discord.js';
import { REAUTH_COOKIE, REAUTH_SECONDS } from '../auth/oauth.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { TEST_WEB_ORIGIN, useTestApi } from '../testing/harness.js';

const CLIENT = { clientId: '1234567890', clientSecret: 'discord-shh' };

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
const discordId = (n = counter) => `7035111022467${String(n).padStart(5, '0')}`;

beforeEach(() => {
  api().clock.advance(
    Math.max(
      tuning.engine.signInRateLimitWindow.value,
      tuning.engine.deleteAccountRateLimitWindow.value,
    ),
  );
  counter += 1;
  next = null;
});

/** A signed-in account that signs in only with Discord. */
async function discordOnly(n = counter) {
  const now = api().clock.now();
  const created = await api().accounts.create({
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: 'Commander Vale',
    email: `reauth${n}@example.com`,
    emailVerified: true,
    identities: { discord: { userId: discordId(n), addedAt: now } },
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: 'test', acceptedAt: now },
    roles: ['player'],
    settings: {},
    status: 'active',
    commanders: [],
    createdAt: now,
  } satisfies PlayerAccount);
  if (!created.ok) throw new Error(created.error.code);
  const { token } = await api().tokens.issue(created.account.accountId, created.account.roles);
  return { account: created.account, auth: { authorization: `Bearer ${token}` } };
}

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

const post = (path: string, headers: Record<string, string>, body?: unknown) =>
  api().request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

async function refusal(response: Response, status: number) {
  expect(response.status).toBe(status);
  return ((await response.json()) as { error: { details?: { reason?: string } } }).error;
}

/** Re-authenticates with Discord as this account, coming back as Discord user `id`. */
async function reauthenticate(auth: Record<string, string>, id: string) {
  const started = await post('/api/me/reauth/discord', auth);
  expect(started.status).toBe(200);
  const { url } = LinkStartResponseSchema.parse(await started.json());
  const params = new URL(url).searchParams;
  next = {
    challenge: params.get('code_challenge') ?? '',
    user: { id, username: 'vale', email: 'vale@example.com', verified: true },
  };
  const callback = await api().request(
    `/api/auth/discord/callback?code=good-code&state=${params.get('state') ?? ''}`,
    { redirect: 'manual', headers: { cookie: cookieHeader(cookiesOf(started)) } },
  );
  expect(callback.status).toBe(302);
  return { location: callback.headers.get('location'), proof: cookiesOf(callback)[REAUTH_COOKIE] };
}

const deleteWith = (auth: Record<string, string>, proof: string | undefined) =>
  post(
    '/api/me/delete',
    proof === undefined ? auth : { ...auth, cookie: `${REAUTH_COOKIE}=${proof}` },
    {},
  );

describe('re-authenticating with a linked provider', () => {
  it('lets a Discord-only account delete itself after signing in with Discord again', async () => {
    const { account, auth } = await discordOnly();
    const refused = await refusal(await deleteWith(auth, undefined), 403);
    expect(refused.details?.reason).toBe('REAUTH_REQUIRED');

    const { location, proof } = await reauthenticate(auth, discordId());
    expect(location).toBe(`${TEST_WEB_ORIGIN}/account?reauth=confirmed&provider=discord`);
    expect(proof).toBeTruthy();
    const deleted = await deleteWith(auth, proof);
    expect(deleted.status).toBe(200);
    expect(deleted.headers.getSetCookie().join('\n')).toContain(`${REAUTH_COOKIE}=;`);
    expect((await api().accounts.findById(account.accountId))?.status).toBe('deleted');
  });

  it('sets no proof when another Discord account comes back', async () => {
    const { account, auth } = await discordOnly();
    const { location, proof } = await reauthenticate(auth, '111111111111111111');
    expect(location).toBe(`${TEST_WEB_ORIGIN}/account?reauth=wrong-identity&provider=discord`);
    expect(proof).toBeUndefined();
    await refusal(await deleteWith(auth, undefined), 403);
    expect((await api().accounts.findById(account.accountId))?.status).toBe('active');
  });

  it("never accepts one account's proof for another", async () => {
    const first = await discordOnly();
    const second = await discordOnly(counter + 1000);
    const { proof } = await reauthenticate(first.auth, discordId());
    const refused = await refusal(await deleteWith(second.auth, proof), 403);
    expect(refused.details?.reason).toBe('REAUTH_REQUIRED');
    expect((await api().accounts.findById(second.account.accountId))?.status).toBe('active');
  });

  it('accepts the proof for five minutes only', async () => {
    const { account, auth } = await discordOnly();
    const { proof } = await reauthenticate(auth, discordId());
    api().clock.advance(REAUTH_SECONDS * 1000 + 1000);
    const refused = await refusal(await deleteWith(auth, proof), 403);
    expect(refused.details?.reason).toBe('REAUTH_REQUIRED');
    expect((await api().accounts.findById(account.accountId))?.status).toBe('active');
  });

  it('lands back on the account page when the player cancels at Discord', async () => {
    const { auth } = await discordOnly();
    const started = await post('/api/me/reauth/discord', auth);
    const { url } = LinkStartResponseSchema.parse(await started.json());
    const state = new URL(url).searchParams.get('state') ?? '';
    const callback = await api().request(
      `/api/auth/discord/callback?error=access_denied&state=${state}`,
      { redirect: 'manual', headers: { cookie: cookieHeader(cookiesOf(started)) } },
    );
    expect(callback.headers.get('location')).toBe(
      `${TEST_WEB_ORIGIN}/account?reauth=cancelled&provider=discord`,
    );
  });

  it('starts only for a provider linked to the account, and only signed in', async () => {
    const { auth } = await discordOnly();
    const google = await refusal(await post('/api/me/reauth/google', auth), 404);
    expect(google.details?.reason).toBe('NOT_CONFIGURED');
    await refusal(await post('/api/me/reauth/discord', {}), 401);

    const now = api().clock.now();
    const created = await api().accounts.create({
      schemaVersion: 1,
      accountId: newAccountId(),
      version: 0,
      displayName: 'Password Only',
      email: `password${counter}@example.com`,
      emailVerified: true,
      identities: { password: { hash: 'scrypt$32768$8$1$c2FsdA$aGFzaA', changedAt: now } },
      ageCheck: { result: 'adult', checkedAt: now },
      terms: { version: 'test', acceptedAt: now },
      roles: ['player'],
      settings: {},
      status: 'active',
      commanders: [],
      createdAt: now,
    });
    if (!created.ok) throw new Error(created.error.code);
    const { token } = await api().tokens.issue(created.account.accountId, ['player']);
    const notLinked = await refusal(
      await post('/api/me/reauth/discord', { authorization: `Bearer ${token}` }),
      404,
    );
    expect(notLinked.details?.reason).toBe('NOT_LINKED');
  });
});
