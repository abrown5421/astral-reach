// Ending accounts against a real database (AR-0037): a player deleting their own account (with
// the password again) and an admin closing one. Personal data goes, sessions end, Commanders stay
// in their galaxies as ownerless, and the email is free for a new account.

import {
  AccountClosedResponseSchema,
  CURRENT_GENERATOR_VERSION,
  ErrorResponseSchema,
  SessionResponseSchema,
  createGalaxyState,
  rootSeed,
  tuning,
  placedCommander,
} from '@astral-reach/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { hashPassword } from '../auth/passwords.js';
import { REFRESH_COOKIE } from '../auth/session.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { useTestApi } from '../testing/harness.js';

// Rate-limit counters and refresh tokens expire by TTL: keep them in the future.
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });

beforeEach(() => {
  api().clock.advance(tuning.engine.deleteAccountRateLimitWindow.value);
});

const PASSWORD = 'orbital-lantern-quarry-91';
const csrf = { 'x-requested-with': 'astral-reach', origin: 'http://localhost:5173' };
let hash: string;
let counter = 0;

/** An active account with a password and one Commander in a new galaxy, signed in. */
async function player(overrides: Partial<PlayerAccount> = {}) {
  hash ??= await hashPassword(PASSWORD);
  counter += 1;
  const now = api().clock.now();
  const commanderId = `cmdr-${counter}`;
  const galaxy = {
    ...createGalaxyState(rootSeed(`close-${counter}`), CURRENT_GENERATOR_VERSION, now),
    commanders: { [commanderId]: placedCommander(commanderId, now) },
  };
  const created = await api().galaxies.create(galaxy);
  if (!created.ok) throw new Error(created.error.code);
  const account: PlayerAccount = {
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: `Commander ${counter}`,
    email: `closing${counter}@example.com`,
    emailVerified: true,
    identities: { password: { hash, changedAt: now } },
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: 'test', acceptedAt: now },
    roles: ['player'],
    settings: {},
    status: 'active',
    commanders: [{ galaxyId: galaxy.galaxyId, commanderId, joinedAt: now }],
    createdAt: now,
    ...overrides,
  };
  // With no password, it can only be a dev account, signed in through the dev route (AR-0044);
  // otherwise it signs in for real, with its email and password.
  const dev = account.identities.password === undefined;
  const stored = await api().accounts.create(
    dev ? { ...account, email: null, dev: true } : account,
  );
  if (!stored.ok) throw new Error(stored.error.code);

  const signIn = dev
    ? await api().request('/api/dev/sign-in-as', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ accountId: account.accountId }),
      })
    : await api().request('/api/auth/sign-in', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...csrf },
        body: JSON.stringify({ email: account.email, password: PASSWORD }),
      });
  expect(signIn.status).toBe(200);
  const { accessToken } = SessionResponseSchema.parse(await signIn.json());
  const refreshToken = signIn.headers
    .getSetCookie()
    .find((c) => c.startsWith(`${REFRESH_COOKIE}=`))
    ?.split(';')[0];
  return {
    account,
    galaxyId: galaxy.galaxyId,
    commanderId,
    auth: { authorization: `Bearer ${accessToken}` },
    refreshCookie: refreshToken ?? '',
  };
}

const post = (path: string, body: unknown, headers: Record<string, string>) =>
  api().request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

async function refusal(response: Response, status: number) {
  const text = await response.text();
  expect(response.status, text).toBe(status);
  return ErrorResponseSchema.parse(JSON.parse(text)).error;
}

async function ownerlessSince(galaxyId: string, commanderId: string) {
  const loaded = await api().galaxies.load(galaxyId);
  if (!loaded.ok) throw new Error(loaded.error.code);
  return loaded.state.commanders[commanderId]?.ownerlessSince;
}

describe('POST /api/me/delete', () => {
  it('deletes the account for good: data gone, sessions over, Commander ownerless, email free', async () => {
    const p = await player();
    const response = await post('/api/me/delete', { password: PASSWORD }, p.auth);
    expect(response.status).toBe(200);
    expect(AccountClosedResponseSchema.parse(await response.json())).toEqual({
      accountId: p.account.accountId,
      status: 'deleted',
      final: true,
      ownerlessCommanders: 1,
    });

    const stored = await api().accounts.findById(p.account.accountId);
    expect(stored).toMatchObject({
      accountId: p.account.accountId,
      displayName: null,
      email: null,
      emailVerified: false,
      identities: {},
      settings: {},
      roles: ['player'],
      status: 'deleted',
      closure: { reason: 'deleted-by-player', by: null, at: api().clock.now() },
    });

    // The Commander stays in its galaxy, ownerless.
    expect(await ownerlessSince(p.galaxyId, p.commanderId)).toBe(api().clock.now());

    // The access token and the refresh token both stop working.
    expect((await api().request('/api/me', { headers: p.auth })).status).toBe(401);
    const refreshed = await api().request('/api/auth/refresh', {
      method: 'POST',
      headers: { ...csrf, cookie: p.refreshCookie },
    });
    expect(refreshed.status).toBe(401);

    // The email can make a new account.
    const signUp = await post(
      '/api/auth/sign-up',
      {
        email: p.account.email,
        password: PASSWORD,
        displayName: 'Commander Again',
        dateOfBirth: '1990-04-02',
        termsVersion: 'test',
        acceptTerms: true,
      },
      csrf,
    );
    expect(signUp.status).toBe(202);
    const reborn = await api().accounts.findByEmail(p.account.email ?? '');
    expect(reborn?.accountId).not.toBe(p.account.accountId);
    expect(reborn?.status).toBe('active');
  });

  it('refuses a wrong password and changes nothing', async () => {
    const p = await player();
    const error = await refusal(await post('/api/me/delete', { password: 'not-it' }, p.auth), 403);
    expect(error.details).toEqual({ reason: 'WRONG_PASSWORD' });
    expect((await api().accounts.findById(p.account.accountId))?.status).toBe('active');
    expect(await ownerlessSince(p.galaxyId, p.commanderId)).toBeUndefined();
  });

  it('refuses an account with no password to confirm with', async () => {
    const p = await player({ identities: {} });
    const error = await refusal(await post('/api/me/delete', { password: PASSWORD }, p.auth), 403);
    expect(error.details).toEqual({ reason: 'NO_PASSWORD' });
  });

  it('needs the password, or a re-authentication, and a signed-in account', async () => {
    const p = await player();
    const error = await refusal(await post('/api/me/delete', {}, p.auth), 403);
    expect(error.details).toEqual({ reason: 'REAUTH_REQUIRED' });
    await refusal(await post('/api/me/delete', { password: '' }, p.auth), 400);
    await refusal(await post('/api/me/delete', { password: PASSWORD }, {}), 401);
    expect((await api().accounts.findById(p.account.accountId))?.status).toBe('active');
  });

  it(`allows ${tuning.engine.deleteAccountRateLimitMax.value} attempts a window, then 429`, async () => {
    const p = await player();
    for (let i = 0; i < tuning.engine.deleteAccountRateLimitMax.value; i++) {
      await refusal(await post('/api/me/delete', { password: 'wrong' }, p.auth), 403);
    }
    await refusal(await post('/api/me/delete', { password: PASSWORD }, p.auth), 429);
  });

  it('still deletes when a linked galaxy no longer exists', async () => {
    const p = await player();
    const stored = await api().accounts.findById(p.account.accountId);
    if (stored === null) throw new Error('missing');
    await api().accounts.update(
      {
        ...stored,
        commanders: [
          ...stored.commanders,
          { galaxyId: `galaxy-${'f'.repeat(32)}`, commanderId: 'gone', joinedAt: stored.createdAt },
        ],
      },
      stored.version,
    );
    const response = await post('/api/me/delete', { password: PASSWORD }, p.auth);
    expect(AccountClosedResponseSchema.parse(await response.json()).ownerlessCommanders).toBe(1);
  });
});

describe('POST /api/admin/accounts/:accountId/close', () => {
  async function admin() {
    const a = await player();
    const stored = await api().accounts.findById(a.account.accountId);
    if (stored === null) throw new Error('missing');
    await api().accounts.update({ ...stored, roles: ['player', 'admin'] }, stored.version);
    return a;
  }

  it('closes an account with the reason and the admin recorded', async () => {
    const a = await admin();
    const p = await player();
    const response = await post(
      `/api/admin/accounts/${p.account.accountId}/close`,
      { reason: 'underage', note: 'Confirmed report.' },
      a.auth,
    );
    expect(response.status).toBe(200);
    expect(AccountClosedResponseSchema.parse(await response.json())).toMatchObject({
      status: 'closed',
      final: true,
      ownerlessCommanders: 1,
    });
    expect(await api().accounts.findById(p.account.accountId)).toMatchObject({
      status: 'closed',
      email: null,
      closure: { reason: 'underage', by: a.account.accountId, note: 'Confirmed report.' },
    });
    expect(await ownerlessSince(p.galaxyId, p.commanderId)).toBe(api().clock.now());
    expect((await api().request('/api/me', { headers: p.auth })).status).toBe(401);
    expect(
      api().logger.entries.some(
        (e) => e['msg'] === 'account-closed' && e['by'] === a.account.accountId,
      ),
    ).toBe(true);
  });

  it('refuses players, an already closed account, the admin themself and unknown accounts', async () => {
    const a = await admin();
    const p = await player();
    const other = await player();
    const close = (accountId: string, auth: Record<string, string>) =>
      post(`/api/admin/accounts/${accountId}/close`, { reason: 'ban' }, auth);

    await refusal(await close(other.account.accountId, p.auth), 403);
    expect((await close(p.account.accountId, a.auth)).status).toBe(200);
    expect((await refusal(await close(p.account.accountId, a.auth), 403)).details).toEqual({
      reason: 'ALREADY_CLOSED',
    });
    expect((await refusal(await close(a.account.accountId, a.auth), 403)).details).toEqual({
      reason: 'OWN_ACCOUNT',
    });
    await refusal(await close(newAccountId(), a.auth), 404);
    await refusal(
      await post(`/api/admin/accounts/${other.account.accountId}/close`, { reason: 'x' }, a.auth),
      400,
    );
  });
});
