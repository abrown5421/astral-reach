// The profile against a real database (AR-0035): reading it, renaming through the shared display
// name rule (blocked names refused), settings validation, and the rename limit.

import { ErrorResponseSchema, ProfileResponseSchema, tuning } from '@astral-reach/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { useTestApi } from '../testing/harness.js';

// Rate-limit counters expire by TTL: keep them in the future.
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });

beforeEach(() => {
  api().clock.advance(tuning.engine.displayNameChangeRateLimitWindow.value);
});

/** ROT13, so blocked samples aren't in the repo in plain text. */
const decode = (text: string) =>
  text.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });

let counter = 0;
async function signedIn(overrides: Partial<PlayerAccount> = {}) {
  const now = api().clock.now();
  counter += 1;
  const account: PlayerAccount = {
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: 'Commander Ash',
    email: `profile${counter}@example.com`,
    emailVerified: true,
    identities: {
      password: { hash: 'scrypt$32768$8$1$c2FsdA$aGFzaA', changedAt: now },
      google: { subject: `g-${counter}`, addedAt: now },
    },
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: 'test', acceptedAt: now },
    roles: ['player'],
    settings: {},
    status: 'active',
    commanders: [
      { galaxyId: 'galaxy-0123456789abcdef0123456789abcdef', commanderId: 'cmdr-a', joinedAt: now },
    ],
    createdAt: now,
    ...overrides,
  };
  const created = await api().accounts.create(account);
  if (!created.ok) throw new Error(created.error.code);
  const { token } = await api().tokens.issue(account.accountId, account.roles);
  return { account: created.account, auth: { authorization: `Bearer ${token}` } };
}

const patch = (body: unknown, headers: Record<string, string>) =>
  api().request('/api/me', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

async function refusal(response: Response, status: number) {
  expect(response.status).toBe(status);
  return ErrorResponseSchema.parse(await response.json()).error;
}

describe('GET /api/me', () => {
  it('shows the account to its owner, with sign-in method types only', async () => {
    const { account, auth } = await signedIn();
    const profile = await api().get('/api/me', ProfileResponseSchema, { headers: auth });
    expect(profile).toEqual({
      accountId: account.accountId,
      displayName: 'Commander Ash',
      email: account.email,
      emailVerified: true,
      signInMethods: ['password', 'google'],
      settings: {},
      commanders: account.commanders,
      mustAcceptTerms: false,
    });
    const raw = JSON.stringify(profile);
    expect(raw).not.toContain('scrypt');
    expect(raw).not.toContain('g-');
  });

  it('needs an access token', async () => {
    expect((await api().request('/api/me')).status).toBe(401);
  });
});

describe('PATCH /api/me', () => {
  it('renames the account, normalized', async () => {
    const { account, auth } = await signedIn();
    const response = await patch({ displayName: '  Vale   of Orion ' }, auth);
    expect(response.status).toBe(200);
    const profile = ProfileResponseSchema.parse(await response.json());
    expect(profile.displayName).toBe('Vale of Orion');
    expect((await api().accounts.findById(account.accountId))?.displayName).toBe('Vale of Orion');
  });

  it('refuses blocked names without echoing the term, and keeps the old name', async () => {
    const { account, auth } = await signedIn();
    const blocked = decode('Pbzznaqre A1ttre');
    const error = await refusal(await patch({ displayName: blocked }, auth), 400);
    expect(error).toMatchObject({
      code: 'VALIDATION',
      details: {
        issues: [{ path: 'displayName', message: 'That contains a slur. Choose something else.' }],
      },
    });
    expect(JSON.stringify(error)).not.toContain(blocked);
    expect((await api().accounts.findById(account.accountId))?.displayName).toBe('Commander Ash');
  });

  it('refuses names that are too short or too long', async () => {
    const { auth } = await signedIn();
    expect((await refusal(await patch({ displayName: 'ab' }, auth), 400)).code).toBe('VALIDATION');
    expect((await refusal(await patch({ displayName: 'x'.repeat(33) }, auth), 400)).code).toBe(
      'VALIDATION',
    );
  });

  it('validates settings, and refuses unknown fields', async () => {
    const { auth } = await signedIn();
    expect((await patch({ settings: {} }, auth)).status).toBe(200);
    expect((await refusal(await patch({ settings: { theme: 'dark' } }, auth), 400)).code).toBe(
      'VALIDATION',
    );
    expect((await refusal(await patch({ email: 'new@example.com' }, auth), 400)).code).toBe(
      'VALIDATION',
    );
    expect((await refusal(await patch({}, auth), 400)).code).toBe('VALIDATION');
  });

  it('limits renames per account, but not other changes', async () => {
    const { auth } = await signedIn();
    const max = tuning.engine.displayNameChangeRateLimitMax.value;
    for (let i = 0; i < max; i++) {
      expect((await patch({ displayName: `Name number ${i}` }, auth)).status).toBe(200);
    }
    const limited = await refusal(await patch({ displayName: 'One too many' }, auth), 429);
    expect(limited.details).toMatchObject({ limit: 'display-name-change' });
    // Settings, and "renaming" to the current name, don't count.
    expect((await patch({ settings: {} }, auth)).status).toBe(200);
    expect((await patch({ displayName: `Name number ${max - 1}` }, auth)).status).toBe(200);
    // Another account has its own limit.
    const other = await signedIn();
    expect((await patch({ displayName: 'Fresh name' }, other.auth)).status).toBe(200);
  });
});

describe('sign-up uses the same rule', () => {
  it('refuses a blocked display name', async () => {
    const response = await api().request('/api/auth/sign-up', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'astral-reach' },
      body: JSON.stringify({
        email: 'blocked-name@example.com',
        password: 'violet comets drift slowly',
        displayName: decode('UrvyUvgyre'),
        dateOfBirth: '1990-04-02',
        termsVersion: 'test',
        acceptTerms: true,
      }),
    });
    const error = await refusal(response, 400);
    expect(error.details).toMatchObject({ issues: [{ path: 'displayName' }] });
  });
});
