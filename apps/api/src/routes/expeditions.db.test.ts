// Begin Expedition against a real database (AR-0093): requirements, the oldest enrolling galaxy
// with room, random unused regions, one Commander per galaxy per account, the 25 cap under a
// 30-way race, the account link (and its repair), and the join rate limit.

import {
  addCommander,
  BeginExpeditionResponseSchema,
  createGalaxyState,
  MS_PER_DAY,
  rootSeed,
  tuning,
  type GalaxyState,
} from '@astral-reach/sim';
import { afterAll, describe, expect, it } from 'vitest';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { generatedArrivalSystem } from '../game/expeditions.js';
import { createGalaxy } from '../game/galaxy-lifecycle.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { startTestApi, useTestApi, type TestApi } from '../testing/harness.js';

// Rate-limit counters expire through a TTL index, which deletes by real time (AR-0369).
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });
const raw = () => api().database.db.collection('galaxies');

let counter = 0;
async function signedIn(overrides: Partial<PlayerAccount> = {}, on: TestApi = api()) {
  const now = on.clock.now();
  counter += 1;
  const account: PlayerAccount = {
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: `Explorer ${counter}`,
    email: `explorer${counter}@example.com`,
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

const begin = (headers: Record<string, string>, on: TestApi = api()) =>
  on.request('/api/expeditions', { method: 'POST', headers });

async function begun(headers: Record<string, string>, status = 201) {
  const response = await begin(headers);
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(status);
  return BeginExpeditionResponseSchema.parse(body);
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

async function noGalaxies(): Promise<void> {
  await raw().deleteMany({});
}

describe('POST /api/expeditions (AR-0093)', () => {
  it('places a new Commander in a new galaxy and answers its first view', async () => {
    await noGalaxies();
    const { account, auth } = await signedIn();
    const body = await begun(auth);

    const state = await galaxy(body.galaxyId);
    expect(state.enrollment.status).toBe('enrolling');
    const commander = state.commanders[body.commanderId];
    expect(commander).toMatchObject({
      status: 'active',
      accountId: account.accountId,
      joinedAt: api().clock.now(),
    });
    const regionIndex = commander?.start?.regionIndex ?? 0;
    expect(regionIndex).toBeGreaterThanOrEqual(1);
    expect(regionIndex).toBeLessThanOrEqual(25);
    expect(commander?.start?.arrivalSystemId).toBe(`arrival-${regionIndex}`);

    expect(body.view.commanderId).toBe(body.commanderId);
    expect(body.view.parts['self']).toEqual({
      id: body.commanderId,
      joinedAt: api().clock.now(),
      status: 'active',
      start: commander?.start,
    });
    expect(JSON.stringify(body)).not.toMatch(/"seed"/);

    const linked = await api().accounts.findById(account.accountId);
    expect(linked?.commanders).toEqual([
      { galaxyId: body.galaxyId, commanderId: body.commanderId, joinedAt: api().clock.now() },
    ]);
  });

  it('puts the next player in the same galaxy, in another region', async () => {
    await noGalaxies();
    const first = await begun((await signedIn()).auth);
    const second = await begun((await signedIn()).auth);
    expect(second.galaxyId).toBe(first.galaxyId);
    const state = await galaxy(first.galaxyId);
    const regions = Object.values(state.commanders).map((c) => c.start?.regionIndex);
    expect(new Set(regions).size).toBe(2);
  });

  it('skips closed galaxies and joins the enrolling one', async () => {
    await noGalaxies();
    const closed = createGalaxyState(rootSeed('closed-older'), 1, api().clock.now() - 10);
    await api().galaxies.create(closed);
    const enrolling = await createGalaxy(
      { galaxies: api().galaxies },
      api().clock.now(),
      api().logger,
    );
    const body = await begun((await signedIn()).auth);
    expect(body.galaxyId).toBe(enrolling.state.galaxyId);
  });

  it('closes a full enrolling galaxy and opens the next one', async () => {
    await noGalaxies();
    const now = api().clock.now();
    const created = await createGalaxy({ galaxies: api().galaxies }, now, api().logger);
    let full = created.state;
    for (let i = 1; i <= tuning.lifecycle.galaxyCapacity.value; i++) {
      const added = addCommander(full, {
        accountId: null,
        start: { regionIndex: i, arrivalSystemId: `arrival-${i}` },
        now,
      });
      if (!added.ok) throw new Error(added.rejection.message);
      full = added.state;
    }
    // Stored still marked enrolling, as if the closing save hadn't happened yet.
    await api().galaxies.save(full, created.state.stateVersion);

    const body = await begun((await signedIn()).auth);
    expect(body.galaxyId).not.toBe(created.state.galaxyId);
    const old = await galaxy(created.state.galaxyId);
    expect(old.enrollment).toMatchObject({ status: 'closed', closedAt: now });
    expect(Object.keys(old.commanders)).toHaveLength(25);
    expect((await galaxy(body.galaxyId)).enrollment.status).toBe('enrolling');
  });

  it('closes a galaxy whose window has ended and opens the next one', async () => {
    await noGalaxies();
    const first = await begun((await signedIn()).auth);
    const windowEndsAt = (await galaxy(first.galaxyId)).enrollment.windowEndsAt;
    api().clock.advance(22 * MS_PER_DAY);
    const second = await begun((await signedIn()).auth);
    expect(second.galaxyId).not.toBe(first.galaxyId);
    expect((await galaxy(first.galaxyId)).enrollment).toEqual({
      status: 'closed',
      windowEndsAt,
      closedAt: windowEndsAt,
    });
  });

  it('closes the 25th place in the same save', async () => {
    await noGalaxies();
    const now = api().clock.now();
    const created = await createGalaxy({ galaxies: api().galaxies }, now, api().logger);
    let almost = created.state;
    for (let i = 1; i < tuning.lifecycle.galaxyCapacity.value; i++) {
      const added = addCommander(almost, {
        accountId: null,
        start: { regionIndex: i, arrivalSystemId: `arrival-${i}` },
        now,
      });
      if (!added.ok) throw new Error(added.rejection.message);
      almost = added.state;
    }
    await api().galaxies.save(almost, created.state.stateVersion);
    const body = await begun((await signedIn()).auth);
    expect(body.galaxyId).toBe(created.state.galaxyId);
    const state = await galaxy(body.galaxyId);
    expect(state.commanders[body.commanderId]?.start?.regionIndex).toBe(25);
    expect(state.enrollment).toMatchObject({ status: 'closed', closedAt: now });
  });

  it('never gives an account two Commanders in one galaxy', async () => {
    await noGalaxies();
    const { account, auth } = await signedIn();
    const first = await begun(auth);
    const again = await begin(auth);
    expect(again.status).toBe(409);
    expect(await reasonOf(again)).toBe('ALREADY_IN_ENROLLING_GALAXY');
    const state = await galaxy(first.galaxyId);
    const mine = Object.values(state.commanders).filter((c) => c.accountId === account.accountId);
    expect(mine).toHaveLength(1);
    expect((await api().accounts.findById(account.accountId))?.commanders).toHaveLength(1);
  });

  it('places an account in the next galaxy once its own has closed', async () => {
    await noGalaxies();
    const { account, auth } = await signedIn();
    const first = await begun(auth);
    api().clock.advance(22 * MS_PER_DAY);
    // A fresh token: the first expired while the clock moved on.
    const { token } = await api().tokens.issue(account.accountId, account.roles);
    const second = await begun({ authorization: `Bearer ${token}` });
    expect(second.galaxyId).not.toBe(first.galaxyId);
    expect((await api().accounts.findById(account.accountId))?.commanders).toHaveLength(2);
  });

  it('links a Commander an earlier request placed but did not link', async () => {
    await noGalaxies();
    const { account, auth } = await signedIn();
    const created = await createGalaxy(
      { galaxies: api().galaxies },
      api().clock.now(),
      api().logger,
    );
    const added = addCommander(created.state, {
      accountId: account.accountId,
      start: { regionIndex: 4, arrivalSystemId: 'arrival-4' },
      now: api().clock.now(),
    });
    if (!added.ok) throw new Error(added.rejection.message);
    await api().galaxies.save(added.state, 0);

    const body = await begun(auth, 200);
    expect(body).toMatchObject({
      galaxyId: created.state.galaxyId,
      commanderId: added.commanderId,
    });
    expect(Object.keys((await galaxy(body.galaxyId)).commanders)).toHaveLength(1);
    expect((await api().accounts.findById(account.accountId))?.commanders).toEqual([
      expect.objectContaining({ galaxyId: body.galaxyId, commanderId: added.commanderId }),
    ]);
  });
});

describe('who may begin an expedition', () => {
  it('refuses an unverified email account', async () => {
    const { auth } = await signedIn({ emailVerified: false });
    const response = await begin(auth);
    expect(response.status).toBe(403);
    expect(await reasonOf(response)).toBe('EMAIL_NOT_VERIFIED');
  });

  it('accepts a social sign-in without a verified email', async () => {
    await noGalaxies();
    const now = api().clock.now();
    const { auth } = await signedIn({
      emailVerified: false,
      email: null,
      identities: { discord: { userId: `d-${counter + 1}`, addedAt: now } },
    });
    await begun(auth);
  });

  it('refuses an account that must accept new Terms', async () => {
    const { auth } = await signedIn({ terms: { version: 'older', acceptedAt: 0 } });
    const response = await begin(auth);
    expect(response.status).toBe(409);
    expect(await reasonOf(response)).toBe('TERMS_OUTDATED');
  });

  it('refuses anyone not signed in, and the dev Commander header', async () => {
    expect((await begin({})).status).toBe(401);
    expect((await begin({ 'x-dev-commander': 'commander-a' })).status).toBe(401);
  });

  it('limits how often one account begins expeditions', async () => {
    const { auth } = await signedIn({ emailVerified: false });
    const statuses: number[] = [];
    for (let i = 0; i <= tuning.lifecycle.joinRateLimitMax.value; i++) {
      statuses.push((await begin(auth)).status);
    }
    expect(statuses.slice(0, -1).every((status) => status === 403)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('the 25 cap under a race', () => {
  it('places 30 simultaneous players: 25 fill one galaxy, the rest open the next', async () => {
    await noGalaxies();
    const players = await Promise.all(Array.from({ length: 30 }, () => signedIn()));
    // Read each body as soon as its response arrives: an unread body left waiting while the other
    // players finish can outlast the server's keep-alive timeout and lose its socket.
    const bodies = await Promise.all(
      players.map(async ({ auth }) => {
        const response = await begin(auth);
        const body: unknown = await response.json();
        expect(response.status, JSON.stringify(body)).toBe(201);
        return BeginExpeditionResponseSchema.parse(body);
      }),
    );

    const counts = new Map<string, number>();
    for (const body of bodies) counts.set(body.galaxyId, (counts.get(body.galaxyId) ?? 0) + 1);
    expect([...counts.values()].sort((a, b) => b - a)).toEqual([25, 5]);

    for (const galaxyId of counts.keys()) {
      const state = await galaxy(galaxyId);
      const commanders = Object.values(state.commanders);
      expect(commanders.length).toBeLessThanOrEqual(25);
      const regions = commanders.map((c) => c.start?.regionIndex);
      expect(new Set(regions).size).toBe(commanders.length);
      expect(state.enrollment.status).toBe(commanders.length === 25 ? 'closed' : 'enrolling');
    }
    for (const { account } of players) {
      const linked = await api().accounts.findById(account.accountId);
      expect(linked?.commanders).toHaveLength(1);
    }
  }, 120_000);
});

describe('the generated arrival system', () => {
  let generated: TestApi | undefined;
  afterAll(async () => {
    await generated?.close();
  });

  it('stores the arrival system of the chosen region', async () => {
    generated = await startTestApi({ arrivalSystemOf: 'generated' });
    const { auth } = await signedIn({}, generated);
    const response = await begin(auth, generated);
    expect(response.status).toBe(201);
    const body = BeginExpeditionResponseSchema.parse(await response.json());
    const loaded = await generated.galaxies.load(body.galaxyId);
    if (!loaded.ok) throw new Error(loaded.error.code);
    const start = loaded.state.commanders[body.commanderId]?.start;
    if (start === undefined) throw new Error('no start');
    expect(start.arrivalSystemId).toBe(generatedArrivalSystem(loaded.state, start.regionIndex));
    expect(start.arrivalSystemId).toMatch(/\S/);
  }, 120_000);
});
