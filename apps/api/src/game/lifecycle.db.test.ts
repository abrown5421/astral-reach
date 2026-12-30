// The galaxy lifecycle end to end against a real database (AR-0100; 0007, 0009, 0096): a race of
// Begin Expedition and invite-code joins into a nearly full galaxy never passes 25, and an
// enrolling galaxy stays open through its window on the test clock, then closes the moment it ends.
// (The 30-way Begin Expedition race and simultaneous galaxy creation are in expeditions.db.test
// and galaxy-lifecycle.db.test.)

import {
  addCommander,
  BeginExpeditionResponseSchema,
  CreateInviteResponseSchema,
  ExpeditionRequirementsResponseSchema,
  MS_PER_DAY,
  MyGalaxiesResponseSchema,
  toRealMs,
  tuning,
  type GalaxyState,
} from '@astral-reach/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { useTestApi } from '../testing/harness.js';

// Rate-limit counters expire through a TTL index, which deletes by real time (AR-0369).
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });
const JSON_HEADERS = { 'content-type': 'application/json' };
const CAPACITY = tuning.lifecycle.galaxyCapacity.value;
const WINDOW = toRealMs(tuning.lifecycle.enrollmentWindow.value);

let counter = 0;
async function signedIn() {
  const on = api();
  const now = on.clock.now();
  counter += 1;
  const account: PlayerAccount = {
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: `Pioneer ${counter}`,
    email: `pioneer${counter}@example.com`,
    emailVerified: true,
    identities: { password: { hash: 'scrypt$32768$8$1$c2FsdA$aGFzaA', changedAt: now } },
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: on.settings.termsVersion, acceptedAt: now },
    roles: ['player'],
    settings: {},
    status: 'active',
    commanders: [],
    createdAt: now,
  };
  const created = await on.accounts.create(account);
  if (!created.ok) throw new Error(created.error.code);
  return { account: created.account, auth: await authOf(created.account) };
}

/** A fresh token: an old one expires over a long clock skip. */
async function authOf(account: PlayerAccount) {
  const { token } = await api().tokens.issue(account.accountId, account.roles);
  return { authorization: `Bearer ${token}` };
}

const begin = (auth: Record<string, string>) =>
  api().request('/api/expeditions', { method: 'POST', headers: auth });

async function begun(auth: Record<string, string>) {
  const response = await begin(auth);
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(201);
  return BeginExpeditionResponseSchema.parse(body);
}

const joinByCode = (code: string, auth: Record<string, string>) =>
  api().request('/api/expeditions/join', {
    method: 'POST',
    headers: { ...JSON_HEADERS, ...auth },
    body: JSON.stringify({ code }),
  });

async function galaxy(galaxyId: string): Promise<GalaxyState> {
  const loaded = await api().galaxies.load(galaxyId);
  if (!loaded.ok) throw new Error(loaded.error.code);
  return loaded.state;
}

/** Fills the galaxy with Commanders no account plays, up to `count` in all. */
async function fillTo(galaxyId: string, count: number): Promise<void> {
  const stored = await galaxy(galaxyId);
  const now = api().clock.now();
  let state = stored;
  const used = new Set(Object.values(state.commanders).map((c) => c.start?.regionIndex));
  for (let region = 1; Object.keys(state.commanders).length < count; region++) {
    if (used.has(region)) continue;
    const added = addCommander(state, {
      accountId: null,
      start: { regionIndex: region, arrivalSystemId: `arrival-${region}` },
      now,
    });
    if (!added.ok) throw new Error(added.rejection.message);
    state = added.state;
  }
  await api().galaxies.save(state, stored.stateVersion);
}

beforeEach(async () => {
  await api().database.db.collection('galaxies').deleteMany({});
  await api().database.db.collection('rate_limits').deleteMany({});
});

describe('the 25 cap under a mixed race (AR-0100)', () => {
  it('fills the last places from Begin Expedition and invite codes at once, never past 25', async () => {
    const player = await signedIn();
    const host = await begun(player.auth);
    const response = await api().request(`/api/galaxies/${host.galaxyId}/invites`, {
      method: 'POST',
      headers: player.auth,
    });
    const code = CreateInviteResponseSchema.parse(await response.json()).invite.code;
    await fillTo(host.galaxyId, CAPACITY - 5);

    // Ten new players race for the last five places: five by Begin Expedition, five by the code.
    const beginners = await Promise.all(Array.from({ length: 5 }, () => signedIn()));
    const friends = await Promise.all(Array.from({ length: 5 }, () => signedIn()));
    const [begins, joins] = await Promise.all([
      Promise.all(beginners.map(({ auth }) => begin(auth))),
      Promise.all(friends.map(({ auth }) => joinByCode(code, auth))),
    ]);

    const beginBodies = await Promise.all(
      begins.map(async (r) => {
        const body: unknown = await r.json();
        expect(r.status, JSON.stringify(body)).toBe(201);
        return BeginExpeditionResponseSchema.parse(body);
      }),
    );
    const joinResults = await Promise.all(
      joins.map(async (r) => ({ status: r.status, body: (await r.json()) as unknown })),
    );
    for (const { status, body } of joinResults) {
      // A friend either got a place in the host's galaxy or found it full.
      if (status === 201) {
        expect(BeginExpeditionResponseSchema.parse(body).galaxyId).toBe(host.galaxyId);
      } else {
        expect(status).toBe(409);
        expect(body).toMatchObject({ error: { details: { reason: 'GALAXY_CLOSED' } } });
      }
    }

    const full = await galaxy(host.galaxyId);
    expect(Object.keys(full.commanders)).toHaveLength(CAPACITY);
    expect(full.enrollment.status).toBe('closed');
    const placedInHost =
      beginBodies.filter((b) => b.galaxyId === host.galaxyId).length +
      joinResults.filter((j) => j.status === 201).length;
    expect(placedInHost).toBe(5);
    // Beginners left over opened the next galaxy, together.
    const overflow = new Set(
      beginBodies.filter((b) => b.galaxyId !== host.galaxyId).map((b) => b.galaxyId),
    );
    expect(overflow.size).toBeLessThanOrEqual(1);
    const regions = Object.values(full.commanders).map((c) => c.start?.regionIndex);
    expect(new Set(regions).size).toBe(CAPACITY);
  }, 120_000);
});

describe('enrollment closing over time (AR-0100)', () => {
  it('stays enrolling through its window and closes the moment it ends', async () => {
    const first = await signedIn();
    const { galaxyId } = await begun(first.auth);
    const started = api().clock.now();

    const statusAt = async (offset: number) => {
      api().clock.set(started + offset);
      const auth = await authOf(first.account);
      const [listed] = (
        await api().get('/api/galaxies', MyGalaxiesResponseSchema, { headers: auth })
      ).galaxies;
      const { missing } = await api().get(
        '/api/expeditions/requirements',
        ExpeditionRequirementsResponseSchema,
        { headers: auth },
      );
      return { status: listed?.status, missing };
    };

    for (const offset of [MS_PER_DAY, 7 * MS_PER_DAY, 14 * MS_PER_DAY, WINDOW - 60_000]) {
      expect(await statusAt(offset)).toEqual({
        status: 'enrolling',
        missing: ['ALREADY_IN_ENROLLING_GALAXY'],
      });
    }
    // Over the line: closed as soon as anyone looks, before any save stores it.
    expect(await statusAt(WINDOW)).toEqual({ status: 'closed', missing: [] });
    expect((await galaxy(galaxyId)).enrollment.status).toBe('enrolling');

    // The next Begin Expedition stores the close and opens the next galaxy.
    const next = await begun((await signedIn()).auth);
    expect(next.galaxyId).not.toBe(galaxyId);
    expect((await galaxy(galaxyId)).enrollment.status).toBe('closed');
    expect((await galaxy(next.galaxyId)).enrollment.status).toBe('enrolling');
    // And the first player may begin again, in the new galaxy.
    expect((await begun(await authOf(first.account))).galaxyId).toBe(next.galaxyId);
  });
});
