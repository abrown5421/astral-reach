// Invite codes against a real database (AR-0095): creating, listing and revoking codes, joining by
// code, codes failing after closing or revoking, the per-Commander cap, and guessing being rate
// limited.

import {
  BeginExpeditionResponseSchema,
  CreateInviteResponseSchema,
  InviteListResponseSchema,
  MS_PER_DAY,
  placeCommanders,
  tuning,
  type GalaxyState,
} from '@astral-reach/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { INVITE_ALPHABET, normalizeInviteCode } from '../stores/invites.js';
import { useTestApi } from '../testing/harness.js';

// Rate-limit counters expire through a TTL index, which deletes by real time (AR-0369).
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });
const JSON_HEADERS = { 'content-type': 'application/json' };
const CAP = tuning.lifecycle.inviteCodeCap.value;

let counter = 0;
async function signedIn(overrides: Partial<PlayerAccount> = {}) {
  const on = api();
  const now = on.clock.now();
  counter += 1;
  const account: PlayerAccount = {
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: `Friend ${counter}`,
    email: `friend${counter}@example.com`,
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
  const { token } = await on.tokens.issue(account.accountId, account.roles);
  return { account: created.account, auth: { authorization: `Bearer ${token}` } };
}

/** A signed-in player with a Commander in the enrolling galaxy. */
async function commander() {
  const player = await signedIn();
  const response = await api().request('/api/expeditions', {
    method: 'POST',
    headers: player.auth,
  });
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(201);
  const { galaxyId, commanderId } = BeginExpeditionResponseSchema.parse(body);
  return { ...player, galaxyId, commanderId };
}

const invitesPath = (galaxyId: string) => `/api/galaxies/${galaxyId}/invites`;

function createInvite(galaxyId: string, auth: Record<string, string>) {
  return api().request(invitesPath(galaxyId), { method: 'POST', headers: auth });
}

async function created(galaxyId: string, auth: Record<string, string>): Promise<string> {
  const response = await createInvite(galaxyId, auth);
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(201);
  return CreateInviteResponseSchema.parse(body).invite.code;
}

async function listed(galaxyId: string, auth: Record<string, string>) {
  return api().get(invitesPath(galaxyId), InviteListResponseSchema, { headers: auth });
}

function revoke(galaxyId: string, code: string, auth: Record<string, string>) {
  return api().request(`${invitesPath(galaxyId)}/${code}`, { method: 'DELETE', headers: auth });
}

function join(code: unknown, auth: Record<string, string>) {
  return api().request('/api/expeditions/join', {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth },
    body: JSON.stringify({ code }),
  });
}

async function reasonOf(response: Response): Promise<unknown> {
  const body = (await response.json()) as { error?: { details?: { reason?: unknown } } };
  return body.error?.details?.reason;
}

async function galaxy(galaxyId: string): Promise<GalaxyState> {
  const loaded = await api().galaxies.load(galaxyId);
  if (!loaded.ok) throw new Error(loaded.error.code);
  return loaded.state;
}

beforeEach(async () => {
  // A fresh enrolling galaxy and fresh rate-limit counters for each case.
  await api().database.db.collection('galaxies').deleteMany({});
  await api().database.db.collection('rate_limits').deleteMany({});
});

describe('invite codes (AR-0095)', () => {
  it('creates a readable code and lists it for its creator only', async () => {
    const host = await commander();
    const code = await created(host.galaxyId, host.auth);
    expect(code).toMatch(new RegExp(`^[${INVITE_ALPHABET}]{5}-[${INVITE_ALPHABET}]{5}$`));

    const list = await listed(host.galaxyId, host.auth);
    expect(list).toEqual({
      status: 'enrolling',
      cap: CAP,
      invites: [{ code, createdAt: api().clock.now() }],
    });

    // Another Commander in the same galaxy sees only their own codes.
    const neighbor = await commander();
    expect(neighbor.galaxyId).toBe(host.galaxyId);
    expect((await listed(host.galaxyId, neighbor.auth)).invites).toEqual([]);
  });

  it('lets a friend join the same galaxy by code, typed loosely', async () => {
    const host = await commander();
    const code = await created(host.galaxyId, host.auth);
    // Another galaxy enrolling elsewhere doesn't matter: the code names its galaxy.
    const friend = await signedIn();
    const response = await join(` ${code.toLowerCase().replace('-', ' ')} `, friend.auth);
    const body: unknown = await response.json();
    expect(response.status, JSON.stringify(body)).toBe(201);
    const joined = BeginExpeditionResponseSchema.parse(body);
    expect(joined.galaxyId).toBe(host.galaxyId);
    expect(JSON.stringify(body)).not.toMatch(/"seed"/);

    const state = await galaxy(host.galaxyId);
    expect(state.commanders[joined.commanderId]).toMatchObject({
      status: 'active',
      accountId: friend.account.accountId,
    });
    const regions = Object.values(state.commanders).map((c) => c.start?.regionIndex);
    expect(new Set(regions).size).toBe(2);
    const linked = await api().accounts.findById(friend.account.accountId);
    expect(linked?.commanders.map((c) => c.galaxyId)).toEqual([host.galaxyId]);

    // The code still works for others; one code isn't spent by one use.
    const another = await signedIn();
    expect((await join(code, another.auth)).status).toBe(201);
    expect(api().logger.entries.some((entry) => entry.msg === 'expedition-joined')).toBe(true);
  });

  it('refuses a code for a galaxy the account is already in', async () => {
    const host = await commander();
    const code = await created(host.galaxyId, host.auth);
    const response = await join(code, host.auth);
    expect(response.status).toBe(409);
    expect(await reasonOf(response)).toBe('ALREADY_IN_GALAXY');
  });

  it('applies the Begin Expedition requirements', async () => {
    const host = await commander();
    const code = await created(host.galaxyId, host.auth);
    const unverified = await signedIn({ emailVerified: false });
    const response = await join(code, unverified.auth);
    expect(response.status).toBe(403);
    expect(await reasonOf(response)).toBe('EMAIL_NOT_VERIFIED');
    expect((await api().request('/api/expeditions/join', { method: 'POST' })).status).toBe(401);
  });

  it('holds at most the cap of codes; revoking frees a place', async () => {
    const host = await commander();
    const codes = [];
    for (let i = 0; i < CAP; i++) codes.push(await created(host.galaxyId, host.auth));
    const over = await createInvite(host.galaxyId, host.auth);
    expect(over.status).toBe(409);
    expect(await reasonOf(over)).toBe('INVITE_CAP');

    expect((await revoke(host.galaxyId, codes[0] ?? '', host.auth)).status).toBe(204);
    const replacement = await created(host.galaxyId, host.auth);
    const held = (await listed(host.galaxyId, host.auth)).invites.map((i) => i.code);
    expect(held.sort()).toEqual([...codes.slice(1), replacement].sort());
  });

  it('keeps the cap when creates race', async () => {
    const host = await commander();
    const statuses = await Promise.all(
      Array.from({ length: CAP + 3 }, async () => {
        const response = await createInvite(host.galaxyId, host.auth);
        await response.body?.cancel();
        return response.status;
      }),
    );
    expect(statuses.filter((status) => status === 201).length).toBeLessThanOrEqual(CAP);
    expect((await listed(host.galaxyId, host.auth)).invites.length).toBeLessThanOrEqual(CAP);
  });

  it('stops a revoked code working; only its creator can revoke it', async () => {
    const host = await commander();
    const neighbor = await commander();
    const code = await created(host.galaxyId, host.auth);

    const notTheirs = await revoke(host.galaxyId, code, neighbor.auth);
    expect(notTheirs.status).toBe(404);
    expect(await reasonOf(notTheirs)).toBe('INVITE_INVALID');

    expect((await revoke(host.galaxyId, code.toLowerCase(), host.auth)).status).toBe(204);
    expect((await revoke(host.galaxyId, code, host.auth)).status).toBe(404);

    const friend = await signedIn();
    const response = await join(code, friend.auth);
    expect(response.status).toBe(404);
    expect(await reasonOf(response)).toBe('INVITE_INVALID');
    expect((await listed(host.galaxyId, host.auth)).invites).toEqual([]);
  });

  it('stops codes working once the galaxy closes', async () => {
    const host = await commander();
    const code = await created(host.galaxyId, host.auth);
    api().clock.advance(22 * MS_PER_DAY);
    // The host's token has expired over the skip; sign in again.
    const { token } = await api().tokens.issue(host.account.accountId, host.account.roles);
    const hostAuth = { authorization: `Bearer ${token}` };

    const friend = await signedIn();
    const response = await join(code, friend.auth);
    expect(response.status).toBe(409);
    expect(await reasonOf(response)).toBe('GALAXY_CLOSED');
    expect((await galaxy(host.galaxyId)).enrollment.status).toBe('closed');

    const creating = await createInvite(host.galaxyId, hostAuth);
    expect(creating.status).toBe(409);
    expect(await reasonOf(creating)).toBe('GALAXY_CLOSED');
    expect((await listed(host.galaxyId, hostAuth)).status).toBe('closed');
  });

  it('stops codes working once the galaxy is full', async () => {
    const host = await commander();
    const code = await created(host.galaxyId, host.auth);
    const state = await galaxy(host.galaxyId);
    const others = Array.from(
      { length: tuning.lifecycle.galaxyCapacity.value - 1 },
      (_, i) => `commander-x${i + 1}`,
    );
    const saved = await api().galaxies.save(
      placeCommanders(state, others, api().clock.now()),
      state.stateVersion,
    );
    expect(saved.ok).toBe(true);

    const response = await join(code, (await signedIn()).auth);
    expect(response.status).toBe(409);
    expect(await reasonOf(response)).toBe('GALAXY_CLOSED');
    expect((await galaxy(host.galaxyId)).enrollment.status).toBe('closed');
  });

  it('answers unknown and malformed codes alike, and refuses a missing one', async () => {
    const friend = await signedIn();
    for (const code of ['ABCDE-FGHJK', 'not a code', 'OOOOO-11111']) {
      const response = await join(code, friend.auth);
      expect(response.status, code).toBe(404);
      expect(await reasonOf(response)).toBe('INVITE_INVALID');
    }
    expect((await join(undefined, friend.auth)).status).toBe(400);
  });

  it('rate limits guessing per IP, across accounts', async () => {
    const max = tuning.lifecycle.inviteAttemptMax.value;
    const statuses: number[] = [];
    for (let i = 0; i <= max; i++) {
      // A new account each time: the per-account join limit isn't what stops this.
      const response = await join('ABCDE-FGHJK', (await signedIn()).auth);
      await response.body?.cancel();
      statuses.push(response.status);
    }
    expect(statuses.slice(0, max).every((status) => status === 404)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });

  it('refuses invite routes to a player with no Commander in the galaxy', async () => {
    const host = await commander();
    const stranger = await signedIn();
    expect((await createInvite(host.galaxyId, stranger.auth)).status).toBe(403);
    expect(
      (await api().request(invitesPath(host.galaxyId), { headers: stranger.auth })).status,
    ).toBe(403);
  });
});

describe('normalizeInviteCode', () => {
  it('ignores case, spaces and hyphens, and refuses anything else', () => {
    expect(normalizeInviteCode('abcde-fghjk')).toBe('ABCDEFGHJK');
    expect(normalizeInviteCode(' ABC DE FGH-JK ')).toBe('ABCDEFGHJK');
    expect(normalizeInviteCode('ABCDE-FGHJ')).toBeNull();
    expect(normalizeInviteCode('ABCDE-FGHJI')).toBeNull();
  });
});
