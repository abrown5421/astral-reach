// Granting and removing the admin role (AR-0036). There's no endpoint for it: only the
// `npm run admin:role` script calls this, with direct database access. `player` always stays.

import type { AccountStore, PlayerAccount } from '../stores/accounts.js';

export type RoleChange = 'grant' | 'remove';

export type RoleChangeResult =
  | { readonly ok: true; readonly changed: boolean; readonly account: PlayerAccount }
  | { readonly ok: false; readonly reason: 'NOT_FOUND' };

/** Grants or removes `admin`; `changed` is false when the account already had that state. */
export async function changeAdminRole(
  accounts: AccountStore,
  accountId: string,
  change: RoleChange,
): Promise<RoleChangeResult> {
  for (;;) {
    const account = await accounts.findById(accountId);
    if (account === null) return { ok: false, reason: 'NOT_FOUND' };
    const isAdmin = account.roles.includes('admin');
    if (isAdmin === (change === 'grant')) return { ok: true, changed: false, account };
    const roles: PlayerAccount['roles'] =
      change === 'grant' ? [...account.roles, 'admin'] : account.roles.filter((r) => r !== 'admin');
    const saved = await accounts.update({ ...account, roles }, account.version);
    if (saved.ok) return { ok: true, changed: true, account: saved.account };
    if (saved.error.code !== 'CONFLICT') return { ok: false, reason: 'NOT_FOUND' };
  }
}
