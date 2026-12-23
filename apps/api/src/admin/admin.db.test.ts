// The admin role against a real database (AR-0036): the guard refuses players, dev callers and
// anonymous callers, lets admins through and logs them; granting and removing the role takes
// effect on the next request, without a new token.

import { ErrorResponseSchema } from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { useTestApi } from '../testing/harness.js';
import { changeAdminRole } from './roles.js';

const api = useTestApi();

let counter = 0;
async function signedIn(roles: PlayerAccount['roles'] = ['player']) {
  const now = api().clock.now();
  counter += 1;
  const account: PlayerAccount = {
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: `Commander ${counter}`,
    email: `admin${counter}@example.com`,
    emailVerified: true,
    identities: {},
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: 'test', acceptedAt: now },
    roles,
    settings: {},
    status: 'active',
    commanders: [],
    createdAt: now,
  };
  const created = await api().accounts.create(account);
  if (!created.ok) throw new Error(created.error.code);
  const { token } = await api().tokens.issue(account.accountId, account.roles);
  return { accountId: account.accountId, auth: { authorization: `Bearer ${token}` } };
}

const ping = (headers: Record<string, string> = {}) =>
  api().request('/api/admin/ping', { headers });

async function refusal(response: Response, status: number) {
  expect(response.status).toBe(status);
  return ErrorResponseSchema.parse(await response.json()).error;
}

describe('the admin guard', () => {
  it('lets an admin through and logs the action with their account ID', async () => {
    const { accountId, auth } = await signedIn(['player', 'admin']);
    const response = await ping(auth);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, accountId });
    const logged = api().logger.entries.filter((e) => e['msg'] === 'admin-action');
    expect(logged.at(-1)).toMatchObject({ accountId, method: 'GET', path: '/api/admin/ping' });
  });

  it('refuses a player with 403', async () => {
    const { auth } = await signedIn();
    expect((await refusal(await ping(auth), 403)).code).toBe('NOT_ALLOWED');
  });

  it('refuses a dev Commander with 403', async () => {
    const error = await refusal(await ping({ 'x-dev-commander': 'commander-a' }), 403);
    expect(error.code).toBe('NOT_ALLOWED');
  });

  it('refuses an anonymous caller with 401', async () => {
    expect((await refusal(await ping(), 401)).code).toBe('UNAUTHENTICATED');
  });
});

describe('changeAdminRole', () => {
  it('grants and removes the role, checked on the next request with the same token', async () => {
    const { accountId, auth } = await signedIn();
    const granted = await changeAdminRole(api().accounts, accountId, 'grant');
    expect(granted).toMatchObject({ ok: true, changed: true });
    expect((await ping(auth)).status).toBe(200);

    const again = await changeAdminRole(api().accounts, accountId, 'grant');
    expect(again).toMatchObject({ ok: true, changed: false });

    const removed = await changeAdminRole(api().accounts, accountId, 'remove');
    expect(removed.ok && removed.account.roles).toEqual(['player']);
    await refusal(await ping(auth), 403);
  });

  it('reports an unknown account', async () => {
    expect(await changeAdminRole(api().accounts, newAccountId(), 'grant')).toEqual({
      ok: false,
      reason: 'NOT_FOUND',
    });
  });
});
