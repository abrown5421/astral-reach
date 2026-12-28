// The profile against a real database (AR-0035): reading it, renaming through the shared display
// name rule (blocked names refused), settings validation, and the rename limit.

import {
  DEFAULT_INSIGNIA,
  ErrorResponseSchema,
  ProfileResponseSchema,
  tuning,
  type Insignia,
} from '@astral-reach/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { useTestApi } from '../testing/harness.js';

// Rate-limit counters expire by TTL: keep them in the future.
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });

beforeEach(() => {
  api().clock.advance(
    Math.max(
      tuning.engine.displayNameChangeRateLimitWindow.value,
      tuning.engine.insigniaChangeRateLimitWindow.value,
    ),
  );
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
      insignia: null,
      insigniaUnlocks: [],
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

const GALAXY = 'galaxy-0123456789abcdef0123456789abcdef';
const OTHER_GALAXY = 'galaxy-ffffffffffffffffffffffffffffffff';

const putInsignia = (body: unknown, headers: Record<string, string>) =>
  api().request('/api/me/insignia', {
    method: 'PUT',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

const deleteInsignia = (headers: Record<string, string>) =>
  api().request('/api/me/insignia', { method: 'DELETE', headers });

const BUILT: Insignia = {
  ...DEFAULT_INSIGNIA,
  frame: 'shield',
  field: 'band',
  symbol: 'comet',
  colors: { field: 'vacuum-900', pattern: 'steel-600', symbol: 'gold-200', edge: 'steel-300' },
  successionMark: { style: 'leaves-on-branch', galaxyId: GALAXY },
};

describe('the Insignia (AR-0385)', () => {
  it('saves an Insignia, shows it in the profile, and returns to initials on delete', async () => {
    const { account, auth } = await signedIn();
    const saved = await putInsignia(BUILT, auth);
    expect(saved.status).toBe(200);
    expect(ProfileResponseSchema.parse(await saved.json()).insignia).toEqual(BUILT);
    expect((await api().accounts.findById(account.accountId))?.insignia).toEqual(BUILT);
    const profile = await api().get('/api/me', ProfileResponseSchema, { headers: auth });
    expect(profile.insignia).toEqual(BUILT);

    const cleared = await deleteInsignia(auth);
    expect(cleared.status).toBe(200);
    expect(ProfileResponseSchema.parse(await cleared.json()).insignia).toBeNull();
    expect((await api().accounts.findById(account.accountId))?.insignia).toBeUndefined();
  });

  it('refuses raw colors, unknown parts and fields, naming where', async () => {
    const { account, auth } = await signedIn();
    const raw = await refusal(
      await putInsignia({ ...BUILT, colors: { ...BUILT.colors, edge: '#ff0000' } }, auth),
      400,
    );
    expect(raw.code).toBe('VALIDATION');
    expect(raw.details?.issues).toEqual([
      { path: 'colors.edge', message: 'Use a color from the Cold Steel palette.' },
    ]);
    const unknown = await refusal(await putInsignia({ ...BUILT, symbol: 'castle' }, auth), 400);
    expect(unknown.details?.issues).toEqual([
      { path: 'symbol', message: "There's no symbol part called castle." },
    ]);
    expect((await refusal(await putInsignia({ ...BUILT, image: 'x' }, auth), 400)).code).toBe(
      'VALIDATION',
    );
    expect((await api().accounts.findById(account.accountId))?.insignia).toBeUndefined();
  });

  it('refuses a Succession Mark on a galaxy the player has no Commander in', async () => {
    const { auth } = await signedIn();
    const error = await refusal(
      await putInsignia(
        { ...BUILT, successionMark: { style: 'stars-on-banner', galaxyId: OTHER_GALAXY } },
        auth,
      ),
      400,
    );
    expect(error.details?.issues).toEqual([
      {
        path: 'successionMark.galaxyId',
        message: 'A Succession Mark follows one of your own Commanders.',
      },
    ]);
  });

  it('needs the unlock for an earned part (0121)', async () => {
    const locked = await signedIn();
    const error = await refusal(
      await putInsignia({ ...BUILT, field: 'quartered' }, locked.auth),
      400,
    );
    expect(error.details?.issues).toEqual([
      {
        path: 'field',
        message: "Quartered isn't unlocked yet: Reach Settlement (milestone 4) with any Commander.",
      },
    ]);
    const earned = await signedIn({ insigniaUnlocks: ['milestone-4'] });
    expect((await putInsignia({ ...BUILT, field: 'quartered' }, earned.auth)).status).toBe(200);
  });

  it('reads a stored Insignia with a retired or unknown part back as the layer default', async () => {
    const { auth } = await signedIn({ insignia: { ...BUILT, symbol: 'retired-symbol' } });
    const profile = await api().get('/api/me', ProfileResponseSchema, { headers: auth });
    expect(profile.insignia).toEqual({ ...BUILT, symbol: 'star-four' });
  });

  it('shows the earned unlocks the account owns', async () => {
    const { auth } = await signedIn({ insigniaUnlocks: ['insignia-test'] });
    const profile = await api().get('/api/me', ProfileResponseSchema, { headers: auth });
    expect(profile.insigniaUnlocks).toEqual(['insignia-test']);
  });

  it('limits saves per account, and refused saves do not count', async () => {
    const { auth } = await signedIn();
    await refusal(await putInsignia({ ...BUILT, frame: 'castle' }, auth), 400);
    for (let i = 0; i < tuning.engine.insigniaChangeRateLimitMax.value; i++) {
      expect((await putInsignia(BUILT, auth)).status).toBe(200);
    }
    expect((await refusal(await putInsignia(BUILT, auth), 429)).code).toBe('RATE_LIMITED');
    expect((await refusal(await deleteInsignia(auth), 429)).code).toBe('RATE_LIMITED');
  });

  it('needs an access token', async () => {
    expect((await putInsignia(BUILT, {})).status).toBe(401);
    expect((await deleteInsignia({})).status).toBe(401);
  });
});
