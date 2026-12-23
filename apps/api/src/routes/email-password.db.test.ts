// Email and password against a real database (AR-0028, 0109): sign-up through the age gate, the
// same answer for a taken email, sign-in, the same refusal for a wrong password and an unknown
// email, password rules, rehashing, rate limits, and passwords never logged or returned.

import {
  CSRF_HEADER,
  CSRF_HEADER_VALUE,
  ErrorResponseSchema,
  SessionResponseSchema,
  SignUpResponseSchema,
  tuning,
} from '@astral-reach/sim';
import { scryptSync } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { REFRESH_COOKIE } from '../auth/session.js';
import { ACCOUNTS } from '../stores/accounts.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { useTestApi } from '../testing/harness.js';

// Rate-limit counters expire by TTL: keep them in the future so MongoDB never deletes one mid-test.
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });
const csrf = { [CSRF_HEADER]: CSRF_HEADER_VALUE };
const PASSWORD = 'violet comets drift slowly';

// Every test starts in fresh rate-limit windows.
beforeEach(() => {
  api().clock.advance(
    Math.max(tuning.engine.signInRateLimitWindow.value, tuning.engine.signUpRateLimitWindow.value),
  );
});

let counter = 0;
const newEmail = () => `pilot${(counter += 1)}@example.com`;

function post(path: string, body: unknown, headers: Record<string, string> = csrf) {
  return api().request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

const signUp = (fields: Record<string, unknown> = {}, headers?: Record<string, string>) =>
  post(
    '/api/auth/sign-up',
    {
      email: newEmail(),
      password: PASSWORD,
      displayName: 'Commander Ash',
      dateOfBirth: '1990-04-02',
      termsVersion: 'test',
      acceptTerms: true,
      ...fields,
    },
    headers,
  );

const signIn = (email: string, password = PASSWORD, headers?: Record<string, string>) =>
  post('/api/auth/sign-in', { email, password }, headers);

async function refusal(response: Response, status: number) {
  expect(response.status).toBe(status);
  return ErrorResponseSchema.parse(await response.json()).error;
}

/** The body without its request ID, to compare two answers. */
async function comparable(response: Response) {
  const body = (await response.json()) as { error?: { requestId?: string } };
  if (body.error !== undefined) delete body.error.requestId;
  return { status: response.status, body };
}

const raw = () => api().database.db.collection(ACCOUNTS.name);

describe('POST /api/auth/sign-up', () => {
  it('creates an unverified account with a scrypt hash, and answers 202 without signing in', async () => {
    const email = newEmail();
    const response = await signUp({ email: ` ${email.toUpperCase()} ` });
    expect(response.status).toBe(202);
    expect(SignUpResponseSchema.parse(await response.json())).toEqual({ next: 'sign-in' });
    expect(response.headers.getSetCookie()).toEqual([]);
    const account = await api().accounts.findByEmail(email);
    expect(account).toMatchObject({
      email,
      emailVerified: false,
      displayName: 'Commander Ash',
      status: 'active',
      ageCheck: { result: 'adult' },
      terms: { version: 'test' },
    });
    expect(account?.identities.password?.hash).toMatch(/^scrypt\$32768\$8\$1\$/);
  });

  it('answers a taken email exactly like a free one, and changes nothing', async () => {
    const email = newEmail();
    const first = await signUp({ email });
    const before = await api().accounts.findByEmail(email);
    const again = await signUp({ email: email.toUpperCase(), password: 'another long passphrase' });
    expect(await comparable(again)).toEqual(await comparable(first));
    expect(await raw().countDocuments({ email })).toBe(1);
    expect(await api().accounts.findByEmail(email)).toEqual(before);
    expect(api().logger.entries.some((e) => e.msg === 'sign-up-email-taken')).toBe(true);
  });

  it('refuses weak, short, long and common passwords with clear messages', async () => {
    const cases: [string, string][] = [
      ['short pass', 'Use at least 12 characters.'],
      ['z'.repeat(129), 'Use at most 128 characters.'],
      ['qwerty123456', 'That password is too common. Choose another.'],
      ['zzzzzzzzzzzzzzzz', "Don't use one character repeated."],
      ['commander ash forever', "Don't build the password from your display name."],
    ];
    for (const [password, message] of cases) {
      const error = await refusal(await signUp({ password }), 400);
      expect(error).toMatchObject({
        code: 'VALIDATION',
        details: { issues: [{ path: 'password', message }] },
      });
    }
    const fromEmail = await refusal(
      await signUp({ email: 'stardust@example.com', password: 'stardust and moonbeams' }),
      400,
    );
    expect(fromEmail.details).toMatchObject({
      issues: [{ message: "Don't build the password from your email address." }],
    });
  });

  it('refuses a malformed email, and goes through the age gate', async () => {
    expect((await refusal(await signUp({ email: 'not-an-email' }), 400)).code).toBe('VALIDATION');
    // Ten years before the test clock's today: under age.
    const tenYearsAgo = new Date(api().clock.now());
    tenYearsAgo.setUTCFullYear(tenYearsAgo.getUTCFullYear() - 10);
    const dateOfBirth = tenYearsAgo.toISOString().slice(0, 10);
    const minor = await refusal(await signUp({ dateOfBirth }), 403);
    expect(minor.details).toEqual({ reason: 'AGE_GATE' });
  });

  it('needs the CSRF header', async () => {
    expect((await refusal(await signUp({}, {}), 403)).details).toEqual({
      reason: 'CSRF_HEADER_MISSING',
    });
  });

  it('is rate limited per email', async () => {
    const email = newEmail();
    const max = tuning.engine.signUpRateLimitMax.value;
    for (let i = 0; i < max; i++) expect((await signUp({ email })).status).toBe(202);
    const limited = await refusal(await signUp({ email }), 429);
    expect(limited).toMatchObject({ code: 'RATE_LIMITED', details: { limit: 'sign-up' } });
  });
});

describe('POST /api/auth/sign-in', () => {
  async function registered() {
    const email = newEmail();
    expect((await signUp({ email })).status).toBe(202);
    return email;
  }

  it('signs in: an access token and the refresh cookie', async () => {
    const email = await registered();
    const response = await signIn(email.toUpperCase());
    expect(response.status).toBe(200);
    const body = SessionResponseSchema.parse(await response.json());
    const account = await api().accounts.findByEmail(email);
    expect(body.accountId).toBe(account?.accountId);
    expect(body.mustAcceptTerms).toBe(false);
    expect(response.headers.getSetCookie().some((c) => c.startsWith(`${REFRESH_COOKIE}=`))).toBe(
      true,
    );
    expect(await api().tokens.verify(body.accessToken)).toMatchObject({ ok: true });
  });

  it('answers a wrong password, an unknown email and an inactive account the same way', async () => {
    const email = await registered();
    const wrong = await comparable(await signIn(email, 'not the right passphrase'));
    const unknown = await comparable(await signIn(newEmail()));
    expect(wrong).toEqual({
      status: 401,
      body: {
        error: {
          code: 'UNAUTHENTICATED',
          message: 'Wrong email or password.',
          details: { reason: 'INVALID_CREDENTIALS' },
        },
      },
    });
    expect(unknown).toEqual(wrong);

    const closedEmail = await registered();
    const account = await api().accounts.findByEmail(closedEmail);
    if (account === null) throw new Error('No account.');
    const closed = await api().accounts.update({ ...account, status: 'closed' }, account.version);
    if (!closed.ok) throw new Error(closed.error.code);
    expect(await comparable(await signIn(closedEmail))).toEqual(wrong);
  });

  it('upgrades a hash made with older parameters', async () => {
    const email = await registered();
    const account = await api().accounts.findByEmail(email);
    if (account === null) throw new Error('No account.');
    const salt = Buffer.from('0123456789abcdef');
    const key = scryptSync(PASSWORD, salt, 32, { N: 1024, r: 8, p: 1 });
    const oldHash = [
      'scrypt',
      1024,
      8,
      1,
      salt.toString('base64url'),
      key.toString('base64url'),
    ].join('$');
    const changedAt = account.identities.password?.changedAt ?? 0;
    const old = await api().accounts.update(
      { ...account, identities: { password: { hash: oldHash, changedAt } } },
      account.version,
    );
    if (!old.ok) throw new Error(old.error.code);
    expect((await signIn(email)).status).toBe(200);
    const upgraded = (await api().accounts.findByEmail(email))?.identities.password;
    expect(upgraded?.hash).toMatch(/^scrypt\$32768\$8\$1\$/);
    expect(upgraded?.changedAt).toBe(changedAt);
    expect((await signIn(email)).status).toBe(200);
  });

  it('is rate limited per email and per IP', async () => {
    const email = await registered();
    const max = tuning.engine.signInRateLimitMax.value;
    for (let i = 0; i < max; i++)
      expect((await signIn(email, 'guessing wrong again')).status).toBe(401);
    const limited = await refusal(await signIn(email), 429);
    expect(limited.details).toMatchObject({ limit: 'sign-in' });
    // The same IP is also over its limit, for any email.
    expect((await signIn(newEmail())).status).toBe(429);
  });

  it('needs the CSRF header', async () => {
    const email = await registered();
    expect((await signIn(email, PASSWORD, {})).status).toBe(403);
  });
});

describe('secrecy', () => {
  it('never logs or returns a password', async () => {
    const email = newEmail();
    const password = 'unique-secret-phrase-42';
    const responses = [
      await signUp({ email, password }),
      await signIn(email, password),
      await signIn(email, `${password}x`),
      await signUp({ email, password: 'short' }),
    ];
    const bodies = await Promise.all(responses.map((r) => r.text()));
    const everything = bodies.join('') + JSON.stringify(api().logger.entries);
    expect(everything).not.toContain(password);
    expect(everything).not.toContain('scrypt$');
  });
});
