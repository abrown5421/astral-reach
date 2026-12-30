// Authentication on the galaxy routes against a real database (AR-0025): valid tokens act as the
// account's Commander; expired, tampered, wrong-key, malformed and missing tokens get 401; closed
// and deleted accounts are refused; and the dev token route.

import {
  CommandResponseSchema,
  createGalaxyState,
  CURRENT_GENERATOR_VERSION,
  ErrorResponseSchema,
  rootSeed,
  SessionResponseSchema,
  tuning,
  ViewResponseSchema,
  type GalaxyState,
  placedCommander,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { signingKeys } from './keys.js';
import { createAccessTokens } from './tokens.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { useTestApi, type TestApi } from '../testing/harness.js';
import { generateSigningJwk } from '../testing/keys.js';

const api = useTestApi();

let counter = 0;
/** A galaxy with Commanders `cmdr-a` and `cmdr-b`, and an account linked to `cmdr-a`. */
async function arrange(overrides: Partial<PlayerAccount> = {}) {
  counter += 1;
  const now = api().clock.now();
  const galaxy: GalaxyState = {
    ...createGalaxyState(rootSeed(`auth-${counter}`), CURRENT_GENERATOR_VERSION, now),
    commanders: {
      'cmdr-a': placedCommander('cmdr-a', now),
      'cmdr-b': placedCommander('cmdr-b', now),
    },
  };
  const created = await api().galaxies.create(galaxy);
  if (!created.ok) throw new Error(created.error.code);
  const account: PlayerAccount = {
    schemaVersion: 1,
    accountId: newAccountId(),
    version: 0,
    displayName: `Player ${counter}`,
    email: null,
    emailVerified: false,
    identities: {},
    ageCheck: { result: 'adult', checkedAt: now },
    terms: { version: 'test', acceptedAt: now },
    roles: ['player'],
    settings: {},
    status: 'active',
    commanders: [{ galaxyId: galaxy.galaxyId, commanderId: 'cmdr-a', joinedAt: now }],
    createdAt: now,
    // A dev account, so `POST /api/dev/token` signs it in (AR-0044).
    dev: true,
    ...overrides,
  };
  const stored = await api().accounts.create(account);
  if (!stored.ok) throw new Error(stored.error.code);
  const { token } = await api().tokens.issue(account.accountId, account.roles);
  return { galaxyId: galaxy.galaxyId, account: stored.account, token };
}

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

const view = (t: TestApi, galaxyId: string, headers: Record<string, string> = {}) =>
  t.request(`/api/galaxies/${galaxyId}/view`, { headers });

async function refusal(response: Response, status: number) {
  const text = await response.text();
  expect(response.status, text).toBe(status);
  return ErrorResponseSchema.parse(JSON.parse(text)).error;
}

describe('with an access token', () => {
  it('reads the view as the account’s Commander in that galaxy', async () => {
    const { galaxyId, token } = await arrange();
    const response = await view(api(), galaxyId, bearer(token));
    expect(response.status).toBe(200);
    expect(ViewResponseSchema.parse(await response.json()).view.commanderId).toBe('cmdr-a');
  });

  it('sends commands as the token’s account', async () => {
    const { galaxyId, token } = await arrange();
    const response = await api().request(`/api/galaxies/${galaxyId}/commands`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...bearer(token) },
      body: JSON.stringify({ type: 'dev-note', text: 'from a token' }),
    });
    expect(response.status, await response.clone().text()).toBe(200);
    const body = CommandResponseSchema.parse(await response.json());
    expect(body.view.commanderId).toBe('cmdr-a');
    // The fixture's Commander was placed directly, so its first command also awards Expedition
    // (AR-0112).
    expect(body.events.map((e) => [e.kind, e.commanderId])).toEqual([
      ['dev-note-added', 'cmdr-a'],
      ['milestone-awarded', 'cmdr-a'],
    ]);
  });

  it('refuses a galaxy where the account has no Commander (403)', async () => {
    const { token } = await arrange();
    const other = await arrange();
    const error = await refusal(await view(api(), other.galaxyId, bearer(token)), 403);
    expect(error).toMatchObject({
      code: 'NOT_ALLOWED',
      message: 'You have no Commander in this galaxy.',
    });
  });

  it('prefers the token over a dev header in test builds', async () => {
    const { galaxyId, token } = await arrange();
    const response = await view(api(), galaxyId, { ...bearer(token), 'x-dev-commander': 'cmdr-b' });
    expect(ViewResponseSchema.parse(await response.json()).view.commanderId).toBe('cmdr-a');
  });
});

describe('refused tokens (401)', () => {
  it('missing, malformed, tampered, wrong-key and expired tokens', async () => {
    const { galaxyId, account, token } = await arrange();
    const [header, payload, signature] = token.split('.') as [string, string, string];
    const otherKey = createAccessTokens(
      signingKeys(generateSigningJwk('test-key'), []),
      api().clock.serverNow,
    );
    const wrongKey = (await otherKey.issue(account.accountId, ['player'])).token;

    const cases: [Record<string, string>, string | undefined][] = [
      [{}, undefined],
      [{ authorization: `Basic ${token}` }, undefined],
      [{ authorization: 'Bearer' }, undefined],
      [bearer(`${header}.${payload}x.${signature}`), 'INVALID'],
      [bearer(wrongKey), 'INVALID'],
      [bearer('garbage'), 'INVALID'],
    ];
    for (const [headers, reason] of cases) {
      const error = await refusal(await view(api(), galaxyId, headers), 401);
      expect(error.code).toBe('UNAUTHENTICATED');
      if (reason) expect(error.details).toMatchObject({ reason });
    }

    api().clock.advance(tuning.engine.accessTokenLifetime.value);
    const expired = await refusal(await view(api(), galaxyId, bearer(token)), 401);
    expect(expired).toMatchObject({
      code: 'UNAUTHENTICATED',
      message: 'Your session has expired. Sign in again.',
      details: { reason: 'EXPIRED' },
    });
  });

  it.each(['closed', 'deleted'] as const)(
    'a %s account, even with a valid token',
    async (status) => {
      const { galaxyId, account, token } = await arrange();
      const updated = await api().accounts.update({ ...account, status }, account.version);
      expect(updated.ok).toBe(true);
      const error = await refusal(await view(api(), galaxyId, bearer(token)), 401);
      expect(error).toMatchObject({
        code: 'UNAUTHENTICATED',
        details: { reason: 'ACCOUNT_INACTIVE' },
      });
    },
  );

  it('an account that no longer exists', async () => {
    const { galaxyId } = await arrange();
    const { token } = await api().tokens.issue(newAccountId(), ['player']);
    const error = await refusal(await view(api(), galaxyId, bearer(token)), 401);
    expect(error.details).toMatchObject({ reason: 'ACCOUNT_INACTIVE' });
  });

  it('never logs the token', async () => {
    const { galaxyId, token } = await arrange();
    await view(api(), galaxyId, bearer(token));
    await view(api(), galaxyId, bearer(`${token}x`));
    expect(JSON.stringify(api().logger.entries)).not.toContain(token.split('.')[2]);
  });
});

describe('POST /dev/token (local and test)', () => {
  const devToken = (accountId: unknown) =>
    api().request('/api/dev/token', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ accountId }),
    });

  it('issues a working token for an active account', async () => {
    const { galaxyId, account } = await arrange();
    const response = await devToken(account.accountId);
    expect(response.status).toBe(200);
    const body = SessionResponseSchema.parse(await response.json());
    expect(body.accountId).toBe(account.accountId);
    expect(body.expiresAt).toBe(api().clock.now() + tuning.engine.accessTokenLifetime.value);
    expect((await view(api(), galaxyId, bearer(body.accessToken))).status).toBe(200);
  });

  it('refuses unknown, inactive and malformed accounts', async () => {
    expect((await refusal(await devToken(newAccountId()), 404)).code).toBe('NOT_FOUND');
    const { account } = await arrange({ status: 'closed' });
    expect((await refusal(await devToken(account.accountId), 403)).code).toBe('NOT_ALLOWED');
    expect((await refusal(await devToken('google-oauth2|1'), 400)).code).toBe('VALIDATION');
  });
});
