// The age gate and Terms against a real database (AR-0027), through `POST /dev/sign-up` (which
// stands in for sign-up until AR-0028) and the Terms routes.

import { ErrorResponseSchema, SessionResponseSchema, TermsResponseSchema } from '@astral-reach/sim';
import { describe, expect, it } from 'vitest';
import { AGE_REFUSED_COOKIE } from './age-gate.js';
import { ACCOUNTS } from '../stores/accounts.js';
import { useTestApi } from '../testing/harness.js';

const api = useTestApi({ clockStart: Date.parse('2026-06-15T12:00:00Z') });

const ADULT = '1990-04-02';
const MINOR = '2010-09-17';

function signUp(fields: Record<string, unknown>, headers: Record<string, string> = {}) {
  return api().request('/api/dev/sign-up', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify({
      displayName: 'New player',
      termsVersion: 'test',
      acceptTerms: true,
      ...fields,
    }),
  });
}

async function refusal(response: Response, status: number) {
  expect(response.status).toBe(status);
  return ErrorResponseSchema.parse(await response.json()).error;
}

/** The age-refused marker a response set, as a request Cookie header. */
function marker(response: Response) {
  const line = response.headers.getSetCookie().find((c) => c.startsWith(`${AGE_REFUSED_COOKIE}=`));
  return line === undefined ? undefined : { line, cookie: line.split(';')[0] ?? '' };
}

const accountCount = () => api().database.db.collection(ACCOUNTS.name).countDocuments({});

describe('sign-up through the age gate', () => {
  it('an adult date creates the account with only the result and the Terms version', async () => {
    const response = await signUp({ dateOfBirth: ADULT });
    expect(response.status).toBe(201);
    const body = SessionResponseSchema.parse(await response.json());
    expect(body.mustAcceptTerms).toBe(false);
    const account = await api().accounts.findById(body.accountId);
    expect(account).toMatchObject({
      ageCheck: { result: 'adult', checkedAt: api().clock.now() },
      terms: { version: 'test', acceptedAt: api().clock.now() },
    });
    expect(marker(response)).toBeUndefined();
  });

  it('never stores or logs the date of birth', async () => {
    const response = await signUp({ dateOfBirth: ADULT });
    const { accountId } = SessionResponseSchema.parse(await response.json());
    const raw = await api().database.db.collection('accounts').findOne({ accountId });
    const everything = JSON.stringify(raw) + JSON.stringify(api().logger.entries);
    for (const fragment of [ADULT, '1990', MINOR, '2010-09']) {
      expect(everything).not.toContain(fragment);
    }
    await signUp({ dateOfBirth: MINOR });
    expect(JSON.stringify(api().logger.entries)).not.toContain(MINOR);
  });

  it('an under-age date is refused, marks the browser, and creates nothing', async () => {
    const before = await accountCount();
    const response = await signUp({ dateOfBirth: MINOR });
    const error = await refusal(response, 403);
    expect(error).toMatchObject({ code: 'NOT_ALLOWED', details: { reason: 'AGE_GATE' } });
    expect(error.message).not.toMatch(/\d|\bage\b|adult|old|young|birth/i);
    expect(JSON.stringify(error.details)).not.toMatch(/\d/);
    const set = marker(response);
    expect(set?.line).toBe(
      `${AGE_REFUSED_COOKIE}=1; Path=/; Max-Age=${400 * 24 * 60 * 60}; SameSite=Lax; HttpOnly`,
    );
    expect(await accountCount()).toBe(before);
  });

  it('a marked browser is refused the same way, even with an adult date', async () => {
    const first = marker(await signUp({ dateOfBirth: MINOR }));
    const before = await accountCount();
    const retry = await signUp({ dateOfBirth: ADULT }, { cookie: `other=1; ${first?.cookie}` });
    expect((await refusal(retry, 403)).details).toEqual({ reason: 'AGE_GATE' });
    expect(marker(retry)).toBeDefined();
    expect(await accountCount()).toBe(before);
    // Another browser is unaffected.
    expect((await signUp({ dateOfBirth: ADULT })).status).toBe(201);
  });

  it('refuses a malformed, impossible or future date with 400, not the age refusal', async () => {
    for (const dateOfBirth of ['02/04/1990', '1990-02-30', '2027-01-01', undefined]) {
      const response = await signUp({ dateOfBirth });
      expect((await refusal(response, 400)).code).toBe('VALIDATION');
      expect(marker(response)).toBeUndefined();
    }
  });

  it('needs the current Terms, accepted', async () => {
    const outdated = await refusal(await signUp({ dateOfBirth: ADULT, termsVersion: '0' }), 409);
    expect(outdated).toMatchObject({ code: 'CONFLICT', details: { reason: 'TERMS_OUTDATED' } });
    const unaccepted = await signUp({ dateOfBirth: ADULT, acceptTerms: false });
    expect((await refusal(unaccepted, 400)).code).toBe('VALIDATION');
  });
});

describe('Terms', () => {
  it('GET /api/auth/terms names the current version', async () => {
    expect(await api().get('/api/auth/terms', TermsResponseSchema)).toEqual({ version: 'test' });
  });

  it('an account on an older version must accept again, and POST /api/auth/terms records it', async () => {
    const created = SessionResponseSchema.parse(
      await (await signUp({ dateOfBirth: ADULT })).json(),
    );
    const account = await api().accounts.findById(created.accountId);
    if (account === null) throw new Error('No account.');
    const older = await api().accounts.update(
      { ...account, terms: { version: 'old', acceptedAt: 0 } },
      account.version,
    );
    if (!older.ok) throw new Error(older.error.code);

    const token = await api().post(
      '/api/dev/token',
      { accountId: account.accountId },
      SessionResponseSchema,
    );
    expect(token.mustAcceptTerms).toBe(true);
    const auth = { authorization: `Bearer ${token.accessToken}` };

    const stale = await api().request('/api/auth/terms', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...auth },
      body: JSON.stringify({ termsVersion: 'old', acceptTerms: true }),
    });
    expect((await refusal(stale, 409)).details).toEqual({ reason: 'TERMS_OUTDATED' });

    api().clock.advance(60_000);
    const accepted = await api().post(
      '/api/auth/terms',
      { termsVersion: 'test', acceptTerms: true },
      SessionResponseSchema,
      { headers: auth },
    );
    expect(accepted.mustAcceptTerms).toBe(false);
    expect((await api().accounts.findById(account.accountId))?.terms).toEqual({
      version: 'test',
      acceptedAt: api().clock.now(),
    });
  });

  it('POST /api/auth/terms needs an access token', async () => {
    const response = await api().request('/api/auth/terms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ termsVersion: 'test', acceptTerms: true }),
    });
    expect(response.status).toBe(401);
  });
});
