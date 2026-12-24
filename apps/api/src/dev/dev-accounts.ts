// Dev accounts (AR-0043): one per Commander that the dev tools create (scenario loads, AR-0043,
// and `npm run dev:galaxy`, AR-0020). Each is flagged `dev`, has no password or provider, a
// predictable display name, and is linked to its Commander. Its ID comes from the galaxy and the
// Commander, so loading the same scenario again reuses the same account. Only the dev routes sign
// a dev account in (AR-0044).

import { createHash } from 'node:crypto';
import type { AccountStore, PlayerAccount } from '../stores/accounts.js';

/** The dev account for a Commander in a galaxy: the same ID every time. */
export function devAccountId(galaxyId: string, commanderId: string): string {
  const hash = createHash('sha256').update(`dev-account:${galaxyId}:${commanderId}`).digest('hex');
  return `account-${hash.slice(0, 32)}`;
}

export interface DevAccountSpec {
  readonly galaxyId: string;
  readonly commanderId: string;
  readonly displayName: string;
  /** When the account and its Commander link are (re)made. */
  readonly now: number;
  /** The current Terms version, recorded as accepted. */
  readonly termsVersion: string;
}

/**
 * Creates the dev account for a Commander, or resets it if it exists: active, flagged `dev`, and
 * linked to that Commander only (any earlier link to another galaxy is dropped). Roles are kept, so
 * a dev account granted admin stays admin across reloads.
 */
export async function ensureDevAccount(
  accounts: AccountStore,
  spec: DevAccountSpec,
): Promise<PlayerAccount> {
  const { galaxyId, commanderId, displayName, now, termsVersion } = spec;
  const accountId = devAccountId(galaxyId, commanderId);
  const fresh = (existing: PlayerAccount | null): PlayerAccount => ({
    schemaVersion: 1,
    accountId,
    version: existing?.version ?? 0,
    displayName,
    email: null,
    emailVerified: false,
    identities: {},
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: termsVersion, acceptedAt: now },
    roles: existing?.roles ?? ['player'],
    settings: existing?.settings ?? {},
    status: 'active',
    commanders: [{ galaxyId, commanderId, joinedAt: now }],
    createdAt: existing?.createdAt ?? now,
    dev: true,
  });
  for (let attempt = 0; attempt < 3; attempt++) {
    // Only the dev tools make accounts with this ID (real accounts get random IDs), so an existing
    // one is a dev account, even one made before the `dev` flag existed.
    const existing = await accounts.findById(accountId);
    const saved =
      existing === null
        ? await accounts.create(fresh(null))
        : await accounts.update(fresh(existing), existing.version);
    if (saved.ok) return saved.account;
    // Someone else created or changed it meanwhile: look again.
  }
  throw new Error(`Could not save the dev account ${accountId}.`);
}
