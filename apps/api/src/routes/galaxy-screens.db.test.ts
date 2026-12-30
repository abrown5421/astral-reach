// The galaxy screens' routes against a real database (AR-0099): what still stands between an
// account and Begin Expedition, the account's galaxies, and previewing the galaxy an invite code
// names before joining it.

import {
  BeginExpeditionResponseSchema,
  createGalaxyState,
  CreateInviteResponseSchema,
  ExpeditionRequirementsResponseSchema,
  InvitePreviewResponseSchema,
  MS_PER_DAY,
  MyGalaxiesResponseSchema,
  rootSeed,
  toRealMs,
  tuning,
} from '@astral-reach/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { useTestApi } from '../testing/harness.js';

// Rate-limit counters expire through a TTL index, which deletes by real time (AR-0369).
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });
const JSON_HEADERS = { 'content-type': 'application/json' };
const raw = () => api().database.db.collection('galaxies');

let counter = 0;
async function signedIn(overrides: Partial<PlayerAccount> = {}) {
  const on = api();
  const now = on.clock.now();
  counter += 1;
  const account: PlayerAccount = {
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: `Scout ${counter}`,
    email: `scout${counter}@example.com`,
    emailVerified: true,
    identities: { password: { hash: 'scrypt$32768$8$1$c2FsdA$aGFzaA', changedAt: now } },
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: on.settings.termsVersion, acceptedAt: now },
    roles: ['player'],
    settings: {},
    status: 'active',
    commanders: [],
    createdAt: now,
    ...overrides,
  };
  const created = await on.accounts.create(account);
  if (!created.ok) throw new Error(created.error.code);
  return { account: created.account, auth: await authOf(created.account) };
}

/** A fresh token (an old one expires over a long clock skip). */
async function authOf(account: PlayerAccount) {
  const { token } = await api().tokens.issue(account.accountId, account.roles);
  return { authorization: `Bearer ${token}` };
}

async function begin(auth: Record<string, string>) {
  const response = await api().request('/api/expeditions', { method: 'POST', headers: auth });
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(201);
  return BeginExpeditionResponseSchema.parse(body);
}

const requirements = (auth: Record<string, string>) =>
  api().get('/api/expeditions/requirements', ExpeditionRequirementsResponseSchema, {
    headers: auth,
  });

const mine = (auth: Record<string, string>) =>
  api().get('/api/galaxies', MyGalaxiesResponseSchema, { headers: auth });

function preview(code: unknown, auth: Record<string, string>) {
  return api().request('/api/expeditions/join/preview', {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth },
    body: JSON.stringify({ code }),
  });
}

async function previewed(code: unknown, auth: Record<string, string>) {
  const response = await preview(code, auth);
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(200);
  return InvitePreviewResponseSchema.parse(body).galaxy;
}

async function inviteCode(galaxyId: string, auth: Record<string, string>): Promise<string> {
  const response = await api().request(`/api/galaxies/${galaxyId}/invites`, {
    method: 'POST',
    headers: auth,
  });
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(201);
  return CreateInviteResponseSchema.parse(body).invite.code;
}

async function reasonOf(response: Response): Promise<unknown> {
  const body = (await response.json()) as { error?: { details?: { reason?: unknown } } };
  return body.error?.details?.reason;
}

beforeEach(async () => {
  await raw().deleteMany({});
  await api().database.db.collection('rate_limits').deleteMany({});
});

describe('GET /api/expeditions/requirements (AR-0099)', () => {
  it('lists nothing for a ready account', async () => {
    const { auth } = await signedIn();
    expect(await requirements(auth)).toEqual({ missing: [] });
  });

  it('lists every account requirement not yet met, in order', async () => {
    const { auth } = await signedIn({
      emailVerified: false,
      terms: { version: 'an-older-version', acceptedAt: api().clock.now() },
    });
    expect(await requirements(auth)).toEqual({
      missing: ['TERMS_OUTDATED', 'EMAIL_NOT_VERIFIED'],
    });
  });

  it('says when the account is already in the enrolling galaxy, until it closes', async () => {
    const { account, auth } = await signedIn();
    await begin(auth);
    expect(await requirements(auth)).toEqual({ missing: ['ALREADY_IN_ENROLLING_GALAXY'] });

    // Past the window, Begin Expedition would close it and open the next galaxy.
    api().clock.advance(toRealMs(tuning.lifecycle.enrollmentWindow.value) + MS_PER_DAY);
    const fresh = await api().accounts.findById(account.accountId);
    if (fresh === null) throw new Error('No account.');
    expect(await requirements(await authOf(fresh))).toEqual({ missing: [] });
  });

  it('refuses anyone not signed in', async () => {
    const response = await api().request('/api/expeditions/requirements');
    expect(response.status).toBe(401);
  });
});

describe('GET /api/galaxies (AR-0099)', () => {
  it('lists no galaxies for a new account', async () => {
    const { auth } = await signedIn();
    expect(await mine(auth)).toEqual({ galaxies: [] });
  });

  it("lists the account's galaxies, newest first, with each status worked out now", async () => {
    const { account, auth } = await signedIn();
    const first = await begin(auth);
    const firstJoined = api().clock.now();
    const [only] = (await mine(auth)).galaxies;
    expect(only).toMatchObject({
      galaxyId: first.galaxyId,
      commanderId: first.commanderId,
      joinedAt: firstJoined,
      status: 'enrolling',
      commanderCount: 1,
    });
    expect(only?.name.length).toBeGreaterThan(0);

    api().clock.advance(toRealMs(tuning.lifecycle.enrollmentWindow.value) + MS_PER_DAY);
    const again = await authOf(account);
    const second = await begin(again);
    const { galaxies } = await mine(again);
    expect(galaxies.map((g) => g.galaxyId)).toEqual([second.galaxyId, first.galaxyId]);
    expect(galaxies.map((g) => g.status)).toEqual(['enrolling', 'closed']);
    expect(JSON.stringify(galaxies)).not.toMatch(/"seed"/);
  });

  it('includes a galaxy stored before enrollment existed (version 3), loading it', async () => {
    const { enrollment, ...current } = createGalaxyState(
      rootSeed('my-galaxies-v3'),
      1,
      api().clock.now(),
    );
    expect(enrollment.status).toBe('closed');
    await raw().insertOne({ ...current, schemaVersion: 3 });
    const { account } = await signedIn({
      commanders: [
        { galaxyId: current.galaxyId, commanderId: 'commander-1', joinedAt: api().clock.now() },
      ],
    });
    const { galaxies } = await mine(await authOf(account));
    expect(galaxies).toMatchObject([
      { galaxyId: current.galaxyId, status: 'closed', commanderId: 'commander-1' },
    ]);
  });

  it('leaves out a linked galaxy that no longer exists', async () => {
    const { auth } = await signedIn();
    const begun = await begin(auth);
    await raw().deleteMany({ galaxyId: begun.galaxyId });
    expect(await mine(auth)).toEqual({ galaxies: [] });
  });
});

describe('POST /api/expeditions/join/preview (AR-0099)', () => {
  it('shows the galaxy a code names, without joining it', async () => {
    const host = await signedIn();
    const begun = await begin(host.auth);
    const code = await inviteCode(begun.galaxyId, host.auth);
    const [hosted] = (await mine(host.auth)).galaxies;

    const friend = await signedIn();
    const galaxy = await previewed(` ${code.toLowerCase().replace('-', ' ')} `, friend.auth);
    expect(galaxy).toEqual({
      galaxyId: begun.galaxyId,
      name: hosted?.name,
      status: 'enrolling',
      commanderCount: 1,
      capacity: tuning.lifecycle.galaxyCapacity.value,
      alreadyIn: false,
    });
    expect((await mine(friend.auth)).galaxies).toEqual([]);

    expect((await previewed(code, host.auth)).alreadyIn).toBe(true);
  });

  it('shows a closed galaxy as closed', async () => {
    const host = await signedIn();
    const begun = await begin(host.auth);
    const code = await inviteCode(begun.galaxyId, host.auth);
    api().clock.advance(toRealMs(tuning.lifecycle.enrollmentWindow.value) + MS_PER_DAY);
    const friend = await signedIn();
    expect((await previewed(code, friend.auth)).status).toBe('closed');
  });

  it('answers a bad code like joining does, and counts it as an attempt', async () => {
    const { auth } = await signedIn();
    const response = await preview('ZZZZ-ZZZZ', auth);
    expect(response.status).toBe(404);
    expect(await reasonOf(response)).toBe('INVITE_INVALID');
    expect((await preview(42, auth)).status).toBe(400);

    for (let i = 2; i < tuning.lifecycle.inviteAttemptMax.value; i++) {
      expect((await preview('ZZZZ-ZZZZ', auth)).status).toBe(404);
    }
    expect((await preview('ZZZZ-ZZZZ', auth)).status).toBe(429);
  });
});
