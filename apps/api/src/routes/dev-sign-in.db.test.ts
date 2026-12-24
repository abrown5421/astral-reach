// "Sign in as" for dev accounts (AR-0044, decision 0113): the dev routes sign in dev accounts
// only, with normal tokens; any other account is refused even locally; and dev accounts can't sign
// in any other way.

import {
  ErrorResponseSchema,
  ScenarioLoadResponseSchema,
  SessionResponseSchema,
  ViewResponseSchema,
  type Scenario,
} from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { hashPassword } from '../auth/passwords.js';
import { REFRESH_COOKIE } from '../auth/session.js';
import { memoryScenarioLibrary } from '../dev/scenario-library.js';
import { newAccountId, type PlayerAccount } from '../stores/accounts.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { useTestApi } from '../testing/harness.js';

const DUEL: Scenario = {
  schemaVersion: 1,
  generatorVersion: 1,
  name: 'duel',
  description: 'Two Commanders, each with a note.',
  seed: 'sign-in-as-duel',
  steps: [
    { step: 'add-commander', label: 'a' },
    { step: 'add-commander', label: 'b' },
    { step: 'command', as: 'a', command: { type: 'dev-note', text: 'from a' } },
    { step: 'command', as: 'b', command: { type: 'dev-note', text: 'from b' } },
  ],
};

// Refresh tokens expire by TTL: keep them in the future.
const api = useTestApi({
  clockStart: TTL_SAFE_CLOCK_START,
  scenarios: memoryScenarioLibrary({ duel: DUEL }),
});
const off = useTestApi({ settings: { devTools: false } });
const csrf = { 'x-requested-with': 'astral-reach', origin: 'http://localhost:5173' };

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return api().request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

let counter = 0;
async function account(overrides: Partial<PlayerAccount> = {}): Promise<PlayerAccount> {
  counter += 1;
  const now = api().clock.now();
  const created = await api().accounts.create({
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
    commanders: [],
    createdAt: now,
    ...overrides,
  });
  if (!created.ok) throw new Error(created.error.code);
  return created.account;
}

describe('POST /api/dev/sign-in-as', () => {
  it("signs in each of a scenario's Commanders in turn, with normal tokens", async () => {
    const response = await post('/api/dev/scenarios/duel/load', {});
    const loaded = ScenarioLoadResponseSchema.parse(await response.json());
    for (const [label, note] of [
      ['a', 'from a'],
      ['b', 'from b'],
    ] as const) {
      const commander = loaded.commanders.find((c) => c.label === label);
      const signIn = await post('/api/dev/sign-in-as', { accountId: commander?.accountId });
      expect(signIn.status).toBe(200);
      const session = SessionResponseSchema.parse(await signIn.json());
      expect(session.accountId).toBe(commander?.accountId);
      expect(signIn.headers.getSetCookie().some((c) => c.startsWith(`${REFRESH_COOKIE}=`))).toBe(
        true,
      );
      const view = await api().get(`/api/galaxies/${loaded.galaxyId}/view`, ViewResponseSchema, {
        headers: { authorization: `Bearer ${session.accessToken}` },
      });
      expect(view.view.parts).toMatchObject({ devNotes: { notes: [note] } });
    }
  });

  it('gives a refresh cookie that rotates like any session', async () => {
    const dev = await account({ dev: true });
    const signIn = await post('/api/dev/sign-in-as', { accountId: dev.accountId });
    const cookie = signIn.headers
      .getSetCookie()
      .find((c) => c.startsWith(`${REFRESH_COOKIE}=`))
      ?.split(';')[0] as string;
    const refreshed = await post('/api/auth/refresh', {}, { ...csrf, cookie });
    expect(refreshed.status).toBe(200);
    expect(SessionResponseSchema.parse(await refreshed.json()).accountId).toBe(dev.accountId);
  });

  it.each(['/api/dev/sign-in-as', '/api/dev/token'])(
    '%s refuses a normal account, even locally',
    async (path) => {
      const player = await account();
      const response = await post(path, { accountId: player.accountId });
      expect(response.status).toBe(403);
      const { error } = ErrorResponseSchema.parse(await response.json());
      expect(error).toMatchObject({
        code: 'NOT_ALLOWED',
        details: { reason: 'NOT_A_DEV_ACCOUNT' },
      });
    },
  );

  it('refuses inactive, unknown and malformed accounts', async () => {
    const closed = await account({ dev: true, status: 'closed' });
    expect((await post('/api/dev/sign-in-as', { accountId: closed.accountId })).status).toBe(403);
    expect((await post('/api/dev/sign-in-as', { accountId: newAccountId() })).status).toBe(404);
    expect((await post('/api/dev/sign-in-as', { accountId: 'nope' })).status).toBe(400);
  });

  it('replaces the old dev sign-in path', async () => {
    const dev = await account({ dev: true });
    expect((await post('/api/dev/sign-in', { accountId: dev.accountId })).status).toBe(404);
  });

  it('is 404 with dev tools off', async () => {
    const response = await off().request('/api/dev/sign-in-as', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ accountId: newAccountId() }),
    });
    expect(response.status).toBe(404);
  });
});

describe('dev accounts sign in no other way', () => {
  it('refuses email and password sign-in for a dev account, even with a password', async () => {
    const password = 'orbital-lantern-quarry-91';
    const changedAt = api().clock.now();
    const dev = await account({
      dev: true,
      email: `dev${counter + 1}@example.com`,
      identities: { password: { hash: await hashPassword(password), changedAt } },
    });
    const response = await post('/api/auth/sign-in', { email: dev.email, password }, csrf);
    expect(response.status).toBe(401);
    expect(ErrorResponseSchema.parse(await response.json()).error.details).toEqual({
      reason: 'INVALID_CREDENTIALS',
    });
  });

  it('makes dev sign-up accounts dev accounts', async () => {
    const terms = await api().request('/api/auth/terms');
    const { version } = (await terms.json()) as { version: string };
    const response = await post('/api/dev/sign-up', {
      displayName: 'Dev sign-up',
      dateOfBirth: '1990-01-01',
      termsVersion: version,
      acceptTerms: true,
    });
    expect(response.status).toBe(201);
    const { accountId } = SessionResponseSchema.parse(await response.json());
    expect((await api().accounts.findById(accountId))?.dev).toBe(true);
  });
});
