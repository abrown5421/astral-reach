// Sessions against a real database (AR-0026): sign-in sets the refresh cookie, refresh rotates it,
// a reused token ends its whole family, sign-out and sign-out-all revoke, the cookie's flags, the
// CSRF header, expiry, and inactive accounts.

import {
  CSRF_HEADER,
  CSRF_HEADER_VALUE,
  ErrorResponseSchema,
  SessionResponseSchema,
  tuning,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { REFRESH_COOKIE, refreshLifetimeSeconds } from './session.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { hashRefreshToken, REFRESH_TOKENS } from '../stores/refresh-tokens.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { startTestApi, useTestApi, type TestApi } from '../testing/harness.js';

// Refresh tokens and rate-limit counters expire by TTL: keep them in the future so MongoDB never
// deletes one mid-test.
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });
const DAY = 24 * 60 * 60 * 1000;
const csrf = { [CSRF_HEADER]: CSRF_HEADER_VALUE };

async function newAccount(overrides: Partial<PlayerAccount> = {}) {
  const now = api().clock.now();
  const account: PlayerAccount = {
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: 'Session tester',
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
    // Signed in through the dev route, which takes dev accounts only (AR-0044).
    dev: true,
    ...overrides,
  };
  const stored = await api().accounts.create(account);
  if (!stored.ok) throw new Error(stored.error.code);
  return stored.account;
}

/** The refresh cookie a response set: its value and raw Set-Cookie line. */
function refreshCookie(response: Response) {
  const line = response.headers.getSetCookie().find((c) => c.startsWith(`${REFRESH_COOKIE}=`));
  if (line === undefined) return undefined;
  const value = line.slice(REFRESH_COOKIE.length + 1).split(';')[0] ?? '';
  return { value, line };
}

const cookieHeader = (token: string) => ({ cookie: `${REFRESH_COOKIE}=${token}` });

async function signIn(target: TestApi, accountId: string, headers: Record<string, string> = {}) {
  const response = await target.request('/api/dev/sign-in-as', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': 'Vitest Browser', ...headers },
    body: JSON.stringify({ accountId }),
  });
  expect(response.status).toBe(200);
  const cookie = refreshCookie(response);
  if (cookie === undefined) throw new Error('No refresh cookie.');
  return { body: SessionResponseSchema.parse(await response.json()), cookie };
}

const refresh = (token: string | undefined, headers: Record<string, string> = csrf) =>
  api().request('/api/auth/refresh', {
    method: 'POST',
    headers: { ...headers, ...(token === undefined ? {} : cookieHeader(token)) },
  });

async function refusal(response: Response, status: number) {
  expect(response.status).toBe(status);
  return ErrorResponseSchema.parse(await response.json()).error;
}

const records = () => api().database.collection(REFRESH_TOKENS);

describe('sign-in', () => {
  it('sets a host-only, httpOnly, SameSite=Strict cookie for /api/auth and returns an access token', async () => {
    const account = await newAccount();
    const { body, cookie } = await signIn(api(), account.accountId);
    expect(body.accountId).toBe(account.accountId);
    expect(body.expiresAt).toBe(api().clock.now() + tuning.engine.accessTokenLifetime.value);
    expect(cookie.line).toBe(
      `${REFRESH_COOKIE}=${cookie.value}; Path=/api/auth; Max-Age=${refreshLifetimeSeconds()}; SameSite=Strict; HttpOnly`,
    );
    expect(cookie.value).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('stores only the hash, with the device label', async () => {
    const account = await newAccount();
    const { cookie } = await signIn(api(), account.accountId);
    const stored = await records().findOne({ tokenHash: hashRefreshToken(cookie.value) });
    expect(stored).toMatchObject({ accountId: account.accountId, deviceLabel: 'Vitest Browser' });
    expect(JSON.stringify(await records().find({ accountId: account.accountId }))).not.toContain(
      cookie.value,
    );
    expect(JSON.stringify(api().logger.entries)).not.toContain(cookie.value);
  });

  it('adds Secure behind an HTTPS proxy', async () => {
    const behindProxy = await startTestApi({
      sameDatabaseAs: api(),
      settings: { trustProxyHops: 1 },
    });
    try {
      behindProxy.clock.set(api().clock.now());
      const account = await newAccount();
      const { cookie } = await signIn(behindProxy, account.accountId, {
        'x-forwarded-proto': 'https',
      });
      expect(cookie.line).toMatch(/; HttpOnly; Secure$/);
    } finally {
      await behindProxy.close();
    }
  });
});

describe('POST /api/auth/refresh', () => {
  it('rotates: a new cookie and a new access token, again and again', async () => {
    const account = await newAccount();
    const first = await signIn(api(), account.accountId);
    api().clock.advance(DAY);
    const r1 = await refresh(first.cookie.value);
    expect(r1.status).toBe(200);
    const body = SessionResponseSchema.parse(await r1.json());
    expect(body.accountId).toBe(account.accountId);
    const second = refreshCookie(r1);
    expect(second?.value).not.toBe(first.cookie.value);
    const r2 = await refresh(second?.value);
    expect(r2.status).toBe(200);
    // The new access token works on the API.
    const verified = await api().tokens.verify(body.accessToken);
    expect(verified).toMatchObject({ ok: true });
    // The family is shared; the lifetime restarts from each rotation.
    const family = await records().find({ accountId: account.accountId });
    expect(new Set(family.map((r) => r.familyId)).size).toBe(1);
    expect(family).toHaveLength(3);
  });

  it('a reused token ends the whole family', async () => {
    const account = await newAccount();
    const { cookie } = await signIn(api(), account.accountId);
    const next = refreshCookie(await refresh(cookie.value));
    // Replaying the first token (as a thief would) fails and revokes everything in the family.
    const reused = await refresh(cookie.value);
    expect((await refusal(reused, 401)).details).toMatchObject({ reason: 'REUSED' });
    expect(refreshCookie(reused)?.line).toContain('Max-Age=0');
    // The legitimate holder's newer token no longer works either.
    expect((await refusal(await refresh(next?.value), 401)).details).toMatchObject({
      reason: 'REUSED',
    });
    const family = await records().find({ accountId: account.accountId });
    expect(family.every((r) => r.revokedReason === 'reuse-detected')).toBe(true);
    expect(api().logger.entries.some((e) => e.msg === 'refresh-token-reuse')).toBe(true);
  });

  it('two refreshes with the same token at once: one wins, the family ends (strict reuse detection)', async () => {
    const account = await newAccount();
    const { cookie } = await signIn(api(), account.accountId);
    const statuses = (await Promise.all([refresh(cookie.value), refresh(cookie.value)])).map(
      (r) => r.status,
    );
    expect(statuses.sort()).toEqual([200, 401]);
    const live = await records().find({ accountId: account.accountId, revokedAt: null });
    expect(live).toHaveLength(0);
  });

  it('refuses a missing, unknown or expired token', async () => {
    expect((await refusal(await refresh(undefined), 401)).details).toMatchObject({
      reason: 'MISSING',
    });
    expect((await refusal(await refresh('not-a-real-token'), 401)).details).toMatchObject({
      reason: 'INVALID',
    });
    const account = await newAccount();
    const { cookie } = await signIn(api(), account.accountId);
    api().clock.advance(tuning.engine.refreshTokenLifetime.value + 1);
    expect((await refusal(await refresh(cookie.value), 401)).details).toMatchObject({
      reason: 'EXPIRED',
    });
  });

  it('needs the CSRF header', async () => {
    const account = await newAccount();
    const { cookie } = await signIn(api(), account.accountId);
    const error = await refusal(await refresh(cookie.value, {}), 403);
    expect(error).toMatchObject({
      code: 'NOT_ALLOWED',
      details: { reason: 'CSRF_HEADER_MISSING' },
    });
    // The token was not used up.
    expect((await refresh(cookie.value)).status).toBe(200);
  });

  it('ends the sessions of an account that is no longer active', async () => {
    const account = await newAccount();
    const { cookie } = await signIn(api(), account.accountId);
    const updated = await api().accounts.update({ ...account, status: 'closed' }, account.version);
    if (!updated.ok) throw new Error(updated.error.code);
    expect((await refusal(await refresh(cookie.value), 401)).details).toMatchObject({
      reason: 'ACCOUNT_INACTIVE',
    });
    const live = await records().find({ accountId: account.accountId, revokedAt: null });
    expect(live).toHaveLength(0);
  });
});

describe('sign-out', () => {
  it('revokes the current token and clears the cookie', async () => {
    const account = await newAccount();
    const { cookie } = await signIn(api(), account.accountId);
    const response = await api().request('/api/auth/sign-out', {
      method: 'POST',
      headers: { ...csrf, ...cookieHeader(cookie.value) },
    });
    expect(response.status).toBe(204);
    expect(refreshCookie(response)?.line).toContain('Max-Age=0');
    expect((await refusal(await refresh(cookie.value), 401)).details).toMatchObject({
      reason: 'REUSED',
    });
  });

  it('works without a cookie, and needs the CSRF header', async () => {
    const plain = await api().request('/api/auth/sign-out', { method: 'POST', headers: csrf });
    expect(plain.status).toBe(204);
    const forged = await api().request('/api/auth/sign-out', { method: 'POST' });
    expect(forged.status).toBe(403);
  });

  it('sign-out-all revokes every session of the account', async () => {
    const account = await newAccount();
    const laptop = await signIn(api(), account.accountId);
    const phone = await signIn(api(), account.accountId);
    const other = await signIn(api(), (await newAccount()).accountId);
    const response = await api().request('/api/auth/sign-out-all', {
      method: 'POST',
      headers: { authorization: `Bearer ${phone.body.accessToken}` },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revoked: 2 });
    expect((await refresh(laptop.cookie.value)).status).toBe(401);
    expect((await refresh(phone.cookie.value)).status).toBe(401);
    expect((await refresh(other.cookie.value)).status).toBe(200);
  });

  it('sign-out-all needs an access token', async () => {
    const response = await api().request('/api/auth/sign-out-all', { method: 'POST' });
    expect(response.status).toBe(401);
  });
});

describe('storage', () => {
  it('expires records through a TTL index on expiresAt', async () => {
    const indexes = await api().database.db.collection('refresh_tokens').indexes();
    expect(indexes.find((i) => i.name === 'expires_ttl')).toMatchObject({
      key: { expiresAt: 1 },
      expireAfterSeconds: 0,
    });
  });
});
