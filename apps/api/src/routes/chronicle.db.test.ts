// The Chronicle and a fresh start (AR-0128; 0082 56e, 56f) against a real database: an account's
// fallen civilization enters its Chronicle; its galaxy keeps the Successor State; the player
// begins again with nothing carried over, rejoining the galaxy in a fresh region while it still
// enrolls; the fallen Commander's commands stop.

import {
  BeginExpeditionResponseSchema,
  ChronicleResponseSchema,
  CivilizationsPartSchema,
  FavorPartSchema,
  formSuccessorState,
  startingFavor,
} from '@astral-reach/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { useTestApi } from '../testing/harness.js';

const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });
const JSON_HEADERS = { 'content-type': 'application/json' };

let counter = 0;
async function signedIn() {
  const on = api();
  const now = on.clock.now();
  counter += 1;
  const account: PlayerAccount = {
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: `Chronicler ${counter}`,
    email: `chronicler${counter}@example.com`,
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
  const { token } = await on.tokens.issue(created.account.accountId, created.account.roles);
  return { authorization: `Bearer ${token}` };
}

async function begin(auth: Record<string, string>) {
  const response = await api().request('/api/expeditions', { method: 'POST', headers: auth });
  const body: unknown = await response.json();
  expect(response.status, JSON.stringify(body)).toBe(201);
  return BeginExpeditionResponseSchema.parse(body);
}

const chronicle = (auth: Record<string, string>) =>
  api().get('/api/me/chronicle', ChronicleResponseSchema, { headers: auth });

/** The Commander's civilization falls, as a Collapse Crisis would end it. */
async function fall(galaxyId: string, commanderId: string) {
  const loaded = await api().galaxies.load(galaxyId);
  if (!loaded.ok) throw new Error(loaded.error.code);
  const fallen = formSuccessorState(loaded.state, commanderId, api().clock.now());
  const saved = await api().galaxies.save(fallen.state, loaded.state.stateVersion);
  if (!saved.ok) throw new Error(saved.error.code);
}

beforeEach(async () => {
  await api().database.db.collection('galaxies').deleteMany({});
});

describe('GET /api/me/chronicle (AR-0128)', () => {
  it('is empty while the account’s civilizations go on', async () => {
    const auth = await signedIn();
    await begin(auth);
    expect(await chronicle(auth)).toEqual({ entries: [] });
  });

  it('records a fall, and the player begins again with nothing carried over', async () => {
    const auth = await signedIn();
    const first = await begin(auth);
    await fall(first.galaxyId, first.commanderId);

    const { entries } = await chronicle(auth);
    expect(entries).toEqual([
      expect.objectContaining({
        galaxyId: first.galaxyId,
        commanderId: first.commanderId,
        fate: 'fallen',
        civilizationId: expect.stringMatching(/^civilization-\d+$/),
      }),
    ]);

    // The fallen Commander's commands stop.
    const refused = await api().request(`/api/galaxies/${first.galaxyId}/commands`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, ...auth },
      body: JSON.stringify({ type: 'grant-amnesty' }),
    });
    const body = (await refused.json()) as { error?: { message?: string } };
    expect(refused.status).toBe(403);
    expect(body.error?.message).toContain('Your rule is over');

    // A new expedition starts like anyone's: the galaxy still enrolls, so in it, in a fresh region.
    const second = await begin(auth);
    expect(second.galaxyId).toBe(first.galaxyId);
    expect(second.commanderId).not.toBe(first.commanderId);
    const favor = FavorPartSchema.parse(second.view.parts['favor']);
    const fresh = startingFavor(0).holders;
    expect(Object.fromEntries(favor.holders.map((h) => [h.holderId, h.value]))).toEqual(
      Object.fromEntries(Object.entries(fresh).map(([id, record]) => [id, record.value])),
    );
    expect(favor.log).toEqual([]);
    expect(CivilizationsPartSchema.parse(second.view.parts['civilizations']).ended).toBeNull();

    // The new Commander acts; the Chronicle still holds the fall; the galaxy list shows the new one.
    const view = await api().request(`/api/galaxies/${second.galaxyId}/view`, { headers: auth });
    expect(view.status).toBe(200);
    const body2 = (await view.json()) as { view: { commanderId: string } };
    expect(body2.view.commanderId).toBe(second.commanderId);
    expect((await chronicle(auth)).entries.map((e) => e.commanderId)).toEqual([first.commanderId]);
    const mine = await api().request('/api/galaxies', { headers: auth });
    const listed = (await mine.json()) as { galaxies: { commanderId: string }[] };
    expect(listed.galaxies.map((g) => g.commanderId)).toEqual([second.commanderId]);
  });
});
