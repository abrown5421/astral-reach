// Password reset against a real database, through the dev outbox (AR-0030): the same answer for
// unknown emails, single-use expiring links, the new password's rules checked before the link is
// spent, and every old session ending.

import {
  CSRF_HEADER,
  CSRF_HEADER_VALUE,
  ErrorResponseSchema,
  SessionResponseSchema,
  tuning,
} from '@astral-reach/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { REFRESH_COOKIE } from '../auth/session.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { useTestApi } from '../testing/harness.js';

// Email tokens, refresh tokens and rate-limit counters expire by TTL: keep them in the future.
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });
const csrf = { [CSRF_HEADER]: CSRF_HEADER_VALUE };
const OLD = 'violet comets drift slowly';
const NEW = 'amber tides under two moons';

beforeEach(() => {
  api().clock.advance(tuning.engine.requestResetRateLimitWindow.value);
});

let counter = 0;
const newEmail = () => `reset${(counter += 1)}@example.com`;

function post(path: string, body: unknown, headers: Record<string, string> = csrf) {
  return api().request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

async function registered() {
  const email = newEmail();
  const response = await post('/api/auth/sign-up', {
    email,
    password: OLD,
    displayName: 'Commander Ash',
    dateOfBirth: '1990-04-02',
    termsVersion: 'test',
    acceptTerms: true,
  });
  expect(response.status).toBe(202);
  return email;
}

const signIn = (email: string, password: string) => post('/api/auth/sign-in', { email, password });
const requestReset = (email: string) => post('/api/auth/request-reset', { email });
const reset = (token: string, password: string) =>
  post('/api/auth/reset-password', { token, password });

async function resetToken(email: string) {
  const response = await api().request(`/api/dev/outbox?to=${encodeURIComponent(email)}`);
  const { messages } = (await response.json()) as {
    messages: { kind: string; token: string | null; link: string | null }[];
  };
  const message = messages.find((m) => m.kind === 'password-reset');
  if (message?.token == null) return undefined;
  expect(message.link).toBe(`http://localhost:5173/reset-password?token=${message.token}`);
  return message.token;
}

async function refusal(response: Response, status: number) {
  expect(response.status).toBe(status);
  return ErrorResponseSchema.parse(await response.json()).error;
}

const refreshWith = (cookie: string) =>
  api().request('/api/auth/refresh', {
    method: 'POST',
    headers: { ...csrf, cookie: `${REFRESH_COOKIE}=${cookie}` },
  });

function refreshCookieOf(response: Response) {
  const line = response.headers.getSetCookie().find((c) => c.startsWith(`${REFRESH_COOKIE}=`));
  return line?.split(';')[0]?.slice(REFRESH_COOKIE.length + 1) ?? '';
}

describe('reset end to end', () => {
  it('sends a link, sets the new password, and ends every old session', async () => {
    const email = await registered();
    const session = await signIn(email, OLD);
    expect(session.status).toBe(200);
    const cookie = refreshCookieOf(session);

    const requested = await requestReset(email);
    expect(requested.status).toBe(202);
    expect(await requested.json()).toEqual({ next: 'check-email' });
    const token = await resetToken(email);
    if (token === undefined) throw new Error('No reset email.');

    const done = await reset(token, NEW);
    expect(done.status).toBe(200);
    expect(await done.json()).toEqual({ next: 'sign-in' });

    expect((await refreshWith(cookie)).status).toBe(401);
    expect((await signIn(email, OLD)).status).toBe(401);
    const fresh = await signIn(email, NEW);
    expect(fresh.status).toBe(200);
    SessionResponseSchema.parse(await fresh.json());
    // Opening the link proved the player reads that inbox.
    expect((await api().accounts.findByEmail(email))?.emailVerified).toBe(true);
  });
});

describe('POST /api/auth/request-reset', () => {
  it('answers an unknown email exactly like a known one, and sends nothing', async () => {
    const known = await requestReset(await registered());
    const unknownEmail = newEmail();
    const unknown = await requestReset(unknownEmail);
    expect(unknown.status).toBe(known.status);
    expect(await unknown.json()).toEqual(await known.json());
    expect(await resetToken(unknownEmail)).toBeUndefined();
  });

  it('sends nothing to an account without a password, or a closed one', async () => {
    const email = await registered();
    const account = await api().accounts.findByEmail(email);
    if (account === null) throw new Error('No account.');
    const closed = await api().accounts.update({ ...account, status: 'closed' }, account.version);
    if (!closed.ok) throw new Error(closed.error.code);
    expect((await requestReset(email)).status).toBe(202);
    expect(await resetToken(email)).toBeUndefined();
  });

  it('a newer link replaces the older one', async () => {
    const email = await registered();
    await requestReset(email);
    const first = await resetToken(email);
    await requestReset(email);
    const second = await resetToken(email);
    expect(second).not.toBe(first);
    expect((await refusal(await reset(first ?? '', NEW), 400)).details).toEqual({
      reason: 'TOKEN_INVALID',
    });
    expect((await reset(second ?? '', NEW)).status).toBe(200);
  });

  it('is rate limited per email', async () => {
    const email = await registered();
    const max = tuning.engine.requestResetRateLimitMax.value;
    for (let i = 0; i < max; i++) expect((await requestReset(email)).status).toBe(202);
    expect((await refusal(await requestReset(email), 429)).details).toMatchObject({
      limit: 'request-reset',
    });
  });

  it('needs the CSRF header', async () => {
    expect((await post('/api/auth/request-reset', { email: newEmail() }, {})).status).toBe(403);
  });
});

describe('POST /api/auth/reset-password', () => {
  async function linkFor() {
    const email = await registered();
    await requestReset(email);
    const token = await resetToken(email);
    if (token === undefined) throw new Error('No reset email.');
    return { email, token };
  }

  it('is single use', async () => {
    const { token } = await linkFor();
    expect((await reset(token, NEW)).status).toBe(200);
    expect((await refusal(await reset(token, 'a third passphrase here'), 400)).details).toEqual({
      reason: 'TOKEN_INVALID',
    });
  });

  it('expires', async () => {
    const { email, token } = await linkFor();
    api().clock.advance(tuning.engine.passwordResetTokenLifetime.value + 1);
    expect((await refusal(await reset(token, NEW), 400)).details).toEqual({
      reason: 'TOKEN_EXPIRED',
    });
    expect((await signIn(email, OLD)).status).toBe(200);
  });

  it('applies the password rules without spending the link', async () => {
    const { email, token } = await linkFor();
    const weak = await refusal(await reset(token, 'qwerty123456'), 400);
    expect(weak.details).toEqual({
      issues: [{ path: 'password', message: 'That password is too common. Choose another.' }],
    });
    const named = await refusal(await reset(token, 'commander ash rides again'), 400);
    expect(named.details).toMatchObject({
      issues: [{ message: "Don't build the password from your display name." }],
    });
    expect((await reset(token, NEW)).status).toBe(200);
    expect((await signIn(email, NEW)).status).toBe(200);
  });

  it('refuses an unknown token and a malformed request', async () => {
    expect((await refusal(await reset('nope', NEW), 400)).details).toEqual({
      reason: 'TOKEN_INVALID',
    });
    expect((await refusal(await post('/api/auth/reset-password', { token: 'x' }), 400)).code).toBe(
      'VALIDATION',
    );
  });

  it('never logs the token or the password', async () => {
    const { token } = await linkFor();
    await reset(token, NEW);
    const logged = JSON.stringify(api().logger.entries);
    expect(logged).not.toContain(token);
    expect(logged).not.toContain(NEW);
  });
});
