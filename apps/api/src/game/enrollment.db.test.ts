// Closing enrollment against a real database, with the test clock (AR-0094): a galaxy closes at 25
// Commanders or at its window end, lazily (stored by the next save); freed places are never
// refilled; and a new galaxy opens when none is enrolling.

import {
  addCommander,
  applyAction,
  SYSTEM_ACTIONS,
  BeginExpeditionResponseSchema,
  DEV_COMMANDER_HEADER,
  MS_PER_DAY,
  tuning,
  type GalaxyState,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { useTestApi } from '../testing/harness.js';
import { createGalaxy, galaxySummary } from './galaxy-lifecycle.js';

const api = useTestApi();

async function noGalaxies(): Promise<void> {
  await api().database.db.collection('galaxies').deleteMany({});
}

async function stored(galaxyId: string): Promise<GalaxyState> {
  const loaded = await api().galaxies.load(galaxyId);
  if (!loaded.ok) throw new Error(loaded.error.code);
  return loaded.state;
}

/** A new enrolling galaxy with `count` Commanders placed directly (no accounts). */
async function enrollingWith(count: number): Promise<GalaxyState> {
  const now = api().clock.now();
  const created = await createGalaxy({ galaxies: api().galaxies }, now, api().logger);
  let state = created.state;
  for (let i = 1; i <= count; i++) {
    const added = addCommander(state, {
      commanderId: `commander-${i}`,
      accountId: null,
      start: { regionIndex: i, arrivalSystemId: `arrival-${i}` },
      now,
    });
    if (!added.ok) throw new Error(added.rejection.message);
    state = added.state;
  }
  const saved = await api().galaxies.save(state, created.state.stateVersion);
  if (!saved.ok) throw new Error(saved.error.code);
  return saved.state;
}

function devNote(galaxyId: string, commanderId: string, text: string) {
  return api().request(`/api/galaxies/${galaxyId}/commands`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', [DEV_COMMANDER_HEADER]: commanderId },
    body: JSON.stringify({ type: 'dev-note', text }),
  });
}

let counter = 0;
async function verifiedPlayer() {
  const now = api().clock.now();
  counter += 1;
  const account: PlayerAccount = {
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: `Closer ${counter}`,
    email: `closer${counter}@example.com`,
    emailVerified: true,
    identities: { password: { hash: 'scrypt$32768$8$1$c2FsdA$aGFzaA', changedAt: now } },
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: api().settings.termsVersion, acceptedAt: now },
    roles: ['player'],
    settings: {},
    status: 'active',
    commanders: [],
    createdAt: now,
  };
  const created = await api().accounts.create(account);
  if (!created.ok) throw new Error(created.error.code);
  const { token } = await api().tokens.issue(account.accountId, account.roles);
  return { authorization: `Bearer ${token}` };
}

async function beginAs(headers: Record<string, string>) {
  const response = await api().request('/api/expeditions', { method: 'POST', headers });
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(201);
  return BeginExpeditionResponseSchema.parse(body);
}

describe('closing enrollment (AR-0094)', () => {
  it('stores a galaxy past its window as closed on its next save, dated at the window end', async () => {
    await noGalaxies();
    const galaxy = await enrollingWith(1);
    const { windowEndsAt } = galaxy.enrollment;

    api().clock.set(windowEndsAt - 1);
    expect((await devNote(galaxy.galaxyId, 'commander-1', 'before')).status).toBe(200);
    expect((await stored(galaxy.galaxyId)).enrollment.status).toBe('enrolling');

    api().clock.set(windowEndsAt + 3 * MS_PER_DAY);
    // Not stored yet: nothing has saved since the window ended.
    expect((await stored(galaxy.galaxyId)).enrollment.status).toBe('enrolling');
    expect((await devNote(galaxy.galaxyId, 'commander-1', 'after')).status).toBe(200);
    expect((await stored(galaxy.galaxyId)).enrollment).toEqual({
      status: 'closed',
      windowEndsAt,
      closedAt: windowEndsAt,
    });
  });

  it('shows a galaxy closed in lists as soon as it is due, before any save', async () => {
    await noGalaxies();
    const galaxy = await enrollingWith(1);
    const [fields] = await api().galaxies.summaries();
    if (fields === undefined) throw new Error('no summary');
    const { windowEndsAt } = galaxy.enrollment;
    expect(galaxySummary(fields, windowEndsAt - 1).status).toBe('enrolling');
    expect(galaxySummary(fields, windowEndsAt).status).toBe('closed');

    await api()
      .database.db.collection('galaxies')
      .updateOne({ galaxyId: galaxy.galaxyId }, { $set: { 'enrollment.status': 'closed' } });
    const full = await enrollingWith(0);
    let state = full;
    for (let i = 1; i <= tuning.lifecycle.galaxyCapacity.value; i++) {
      const added = addCommander(state, {
        accountId: null,
        start: { regionIndex: i, arrivalSystemId: `arrival-${i}` },
        now: api().clock.now(),
      });
      if (!added.ok) throw new Error(added.rejection.message);
      state = added.state;
    }
    await api().galaxies.save(state, full.stateVersion);
    const [fullFields] = await api().galaxies.summaries({ status: 'enrolling' });
    if (fullFields === undefined) throw new Error('no summary');
    expect(galaxySummary(fullFields, api().clock.now())).toMatchObject({
      commanderCount: 25,
      status: 'closed',
    });
  });

  it('keeps a galaxy closed once its window has passed, whatever happens after', async () => {
    await noGalaxies();
    const galaxy = await enrollingWith(1);
    api().clock.set(galaxy.enrollment.windowEndsAt + 1);
    await devNote(galaxy.galaxyId, 'commander-1', 'closes it');
    api().clock.advance(30 * MS_PER_DAY);
    await devNote(galaxy.galaxyId, 'commander-1', 'still closed');
    expect((await stored(galaxy.galaxyId)).enrollment.closedAt).toBe(
      galaxy.enrollment.windowEndsAt,
    );
  });

  it('never refills a place freed by a Commander who left', async () => {
    await noGalaxies();
    const galaxy = await enrollingWith(tuning.lifecycle.galaxyCapacity.value - 1);
    // The last place goes to a player.
    const last = await beginAs(await verifiedPlayer());
    expect(last.galaxyId).toBe(galaxy.galaxyId);
    expect((await stored(galaxy.galaxyId)).enrollment.status).toBe('closed');

    // One Commander's account is deleted: it stays, ownerless, and still holds its place.
    const loaded = await stored(galaxy.galaxyId);
    const marked = applyAction(
      SYSTEM_ACTIONS,
      loaded,
      { type: 'mark-commander-ownerless', commanderId: 'commander-1' },
      { now: api().clock.now() },
    );
    if (!marked.ok) throw new Error(marked.rejection.message);
    expect((await api().galaxies.save(marked.state, loaded.stateVersion)).ok).toBe(true);
    expect((await stored(galaxy.galaxyId)).commanders['commander-1']?.status).toBe('ownerless');

    const next = await beginAs(await verifiedPlayer());
    expect(next.galaxyId).not.toBe(galaxy.galaxyId);
    expect(Object.keys((await stored(galaxy.galaxyId)).commanders)).toHaveLength(25);
  });

  it('opens a new galaxy when the only enrolling one closes', async () => {
    await noGalaxies();
    const galaxy = await enrollingWith(3);
    api().clock.set(galaxy.enrollment.windowEndsAt + MS_PER_DAY);
    const joined = await beginAs(await verifiedPlayer());
    expect(joined.galaxyId).not.toBe(galaxy.galaxyId);
    const opened = await stored(joined.galaxyId);
    expect(opened.enrollment).toEqual({
      status: 'enrolling',
      windowEndsAt: api().clock.now() + 21 * MS_PER_DAY,
    });
    expect((await stored(galaxy.galaxyId)).enrollment.status).toBe('closed');
    const enrolling = await api().galaxies.summaries({ status: 'enrolling' });
    expect(enrolling.map((fields) => fields.galaxyId)).toEqual([joined.galaxyId]);
  });
});
