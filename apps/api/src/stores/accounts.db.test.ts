// The account store against a real database (AR-0024): validation on read and write, unique
// emails and sign-in identities, the one-Commander-per-galaxy rule (also under a race), lookups,
// and optimistic updates.

import { AccountIdSchema } from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { DocumentValidationError } from '../database/collection.js';
import { useTestApi } from '../testing/harness.js';
import {
  ACCOUNTS,
  createAccountStore,
  newAccountId,
  normalizeEmail,
  type PlayerAccount,
} from './accounts.js';

const api = useTestApi();
const store = () => createAccountStore(api().database.collection(ACCOUNTS));
const raw = () => api().database.db.collection('accounts');

const GALAXY_A = `galaxy-${'a'.repeat(32)}`;
const GALAXY_B = `galaxy-${'b'.repeat(32)}`;

let counter = 0;
/** A valid new account with a unique email. */
function newAccount(overrides: Partial<PlayerAccount> = {}): PlayerAccount {
  counter += 1;
  const now = api().clock.now();
  return {
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: `Commander ${counter}`,
    email: `player${counter}@example.com`,
    emailVerified: false,
    identities: { password: { hash: 'scrypt$test-hash', changedAt: now } },
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: '2026-12', acceptedAt: now },
    roles: ['player'],
    settings: {},
    status: 'active',
    commanders: [],
    createdAt: now,
    ...overrides,
  };
}

async function created(account: PlayerAccount): Promise<PlayerAccount> {
  const result = await store().create(account);
  if (!result.ok) throw new Error(`create failed: ${result.error.code}`);
  return result.account;
}

describe('account IDs and emails', () => {
  it('makes random IDs in the account format', () => {
    const ids = new Set(Array.from({ length: 50 }, newAccountId));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(AccountIdSchema.safeParse(id).success).toBe(true);
  });

  it('normalizes emails by trimming and lowercasing', () => {
    expect(normalizeEmail('  Player@Example.COM ')).toBe('player@example.com');
  });
});

describe('account store', () => {
  it('creates its unique indexes at startup', async () => {
    const byName = Object.fromEntries((await raw().indexes()).map((i) => [i.name, i]));
    expect(byName.accountId_unique).toMatchObject({ key: { accountId: 1 }, unique: true });
    expect(byName.email_unique).toMatchObject({
      key: { email: 1 },
      unique: true,
      partialFilterExpression: { email: { $type: 'string' } },
    });
    expect(byName.google_unique).toMatchObject({
      key: { 'identities.google.subject': 1 },
      unique: true,
    });
    expect(byName.discord_unique).toMatchObject({
      key: { 'identities.discord.userId': 1 },
      unique: true,
    });
  });

  it('creates an account and finds it by ID, email and identity', async () => {
    const account = await created(
      newAccount({
        email: 'finder@example.com',
        identities: {
          google: { subject: 'google-sub-1', addedAt: 1 },
          discord: { userId: 'discord-1', addedAt: 1 },
        },
      }),
    );
    expect(account.version).toBe(0);
    expect(await store().findById(account.accountId)).toEqual(account);
    expect(await store().findByEmail('  FINDER@example.com')).toEqual(account);
    expect(await store().findByIdentity('google', 'google-sub-1')).toEqual(account);
    expect(await store().findByIdentity('discord', 'discord-1')).toEqual(account);
    expect(await store().findById(newAccountId())).toBeNull();
    expect(await store().findByEmail('nobody@example.com')).toBeNull();
    expect(await store().findByIdentity('google', 'unknown')).toBeNull();
  });

  it('validates on write: nothing invalid reaches the database', async () => {
    const invalid: PlayerAccount[] = [
      newAccount({ email: 'Mixed@Example.com' }),
      newAccount({ email: 'not-an-email' }),
      newAccount({ roles: [] }),
      newAccount({ roles: ['player', 'player'] }),
      newAccount({ accountId: 'google-oauth2|1234' }),
      newAccount({
        commanders: [
          { galaxyId: GALAXY_A, commanderId: 'one', joinedAt: 1 },
          { galaxyId: GALAXY_A, commanderId: 'one', joinedAt: 2 },
        ],
      }),
    ];
    for (const account of invalid) {
      await expect(store().create(account)).rejects.toThrow(DocumentValidationError);
      expect(await raw().countDocuments({ accountId: account.accountId })).toBe(0);
    }
    // A provider ID can't be stored anywhere but under identities: strict schemas refuse it.
    const withStrayId = { ...newAccount(), googleSubject: 'sub' } as PlayerAccount;
    await expect(store().create(withStrayId)).rejects.toThrow(DocumentValidationError);
  });

  it('validates on read: a corrupted stored account is a typed error', async () => {
    const account = await created(newAccount());
    await raw().updateOne({ accountId: account.accountId }, { $set: { status: 'banished' } });
    await expect(store().findById(account.accountId)).rejects.toThrow(DocumentValidationError);
  });

  it('refuses a duplicate email, in any case, and duplicate identities', async () => {
    await created(
      newAccount({
        email: 'taken@example.com',
        identities: {
          google: { subject: 'google-taken', addedAt: 1 },
          discord: { userId: 'discord-taken', addedAt: 1 },
        },
      }),
    );
    const cases: [Partial<PlayerAccount>, string][] = [
      [{ email: normalizeEmail('TAKEN@example.com') }, 'email'],
      [{ identities: { google: { subject: 'google-taken', addedAt: 2 } } }, 'google'],
      [{ identities: { discord: { userId: 'discord-taken', addedAt: 2 } } }, 'discord'],
    ];
    for (const [overrides, field] of cases) {
      const result = await store().create(newAccount(overrides));
      expect(result).toEqual({ ok: false, error: { code: 'ALREADY_EXISTS', field } });
    }
  });

  it('allows many accounts without an email or provider identity', async () => {
    for (let i = 0; i < 3; i++) {
      const result = await store().create(newAccount({ email: null, identities: {} }));
      expect(result.ok).toBe(true);
    }
  });

  it('updates with optimistic concurrency', async () => {
    const account = await created(newAccount());
    const renamed = await store().update({ ...account, displayName: 'Renamed' }, 0);
    expect(renamed).toMatchObject({ ok: true, account: { displayName: 'Renamed', version: 1 } });

    // A stale writer (still at version 0) is refused, and nothing changes.
    const stale = await store().update({ ...account, displayName: 'Stale' }, 0);
    expect(stale).toEqual({
      ok: false,
      error: { code: 'CONFLICT', accountId: account.accountId, expectedVersion: 0 },
    });
    expect((await store().findById(account.accountId))?.displayName).toBe('Renamed');

    const missing = await store().update(newAccount(), 0);
    expect(missing.ok || missing.error.code).toBe('NOT_FOUND');
  });

  it('refuses an update that takes another account’s email', async () => {
    await created(newAccount({ email: 'first@example.com' }));
    const second = await created(newAccount({ email: 'second@example.com' }));
    const result = await store().update({ ...second, email: 'first@example.com' }, 0);
    expect(result).toEqual({ ok: false, error: { code: 'ALREADY_EXISTS', field: 'email' } });
  });

  it('frees an email once an account clears it', async () => {
    const leaving = await created(newAccount({ email: 'reuse@example.com' }));
    await store().update({ ...leaving, email: null, status: 'deleted' }, 0);
    expect((await store().create(newAccount({ email: 'reuse@example.com' }))).ok).toBe(true);
  });
});

describe('linking Commanders', () => {
  it('links Commanders in different galaxies, each once, and a rejoin after a fall', async () => {
    const account = await created(newAccount());
    const first = await store().addCommander(account.accountId, {
      galaxyId: GALAXY_A,
      commanderId: 'commander-1',
      joinedAt: 10,
    });
    expect(first.ok).toBe(true);
    const otherGalaxy = await store().addCommander(account.accountId, {
      galaxyId: GALAXY_B,
      commanderId: 'commander-2',
      joinedAt: 20,
    });
    expect(otherGalaxy.ok && otherGalaxy.account.commanders.map((c) => c.galaxyId)).toEqual([
      GALAXY_A,
      GALAXY_B,
    ]);

    const again = await store().addCommander(account.accountId, {
      galaxyId: GALAXY_A,
      commanderId: 'commander-1',
      joinedAt: 30,
    });
    expect(again).toEqual({
      ok: false,
      error: { code: 'ALREADY_LINKED', accountId: account.accountId, commanderId: 'commander-1' },
    });
    expect((await store().findById(account.accountId))?.commanders).toHaveLength(2);

    // A rejoin after a fall (0082 56f): the galaxy allowed it, so the account links it too.
    const rejoined = await store().addCommander(account.accountId, {
      galaxyId: GALAXY_A,
      commanderId: 'commander-3',
      joinedAt: 40,
    });
    expect(rejoined.ok && rejoined.account.commanders.map((c) => c.commanderId)).toEqual([
      'commander-1',
      'commander-2',
      'commander-3',
    ]);
  });

  it('holds under a race: the same Commander linked twice at once is kept once', async () => {
    const account = await created(newAccount());
    const results = await Promise.all(
      [1, 2].map(() =>
        store().addCommander(account.accountId, {
          galaxyId: GALAXY_A,
          commanderId: 'racer-1',
          joinedAt: 1,
        }),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const refused = results.find((r) => !r.ok);
    expect(['CONFLICT', 'ALREADY_LINKED']).toContain(!refused?.ok && refused?.error.code);
    expect((await store().findById(account.accountId))?.commanders).toHaveLength(1);
  });

  it('refuses a link for an unknown account', async () => {
    const result = await store().addCommander(newAccountId(), {
      galaxyId: GALAXY_A,
      commanderId: 'x',
      joinedAt: 1,
    });
    expect(result.ok || result.error.code).toBe('NOT_FOUND');
  });
});
