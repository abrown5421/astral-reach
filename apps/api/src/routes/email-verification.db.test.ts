// Email verification against a real database, through the dev outbox (AR-0029): sign-up sends a
// link, the token is stored hashed, single use and expiring, resending replaces it, a taken email
// notifies its owner, and GET /dev/outbox reads it all.

import {
  CSRF_HEADER,
  CSRF_HEADER_VALUE,
  EmailVerificationResponseSchema,
  ErrorResponseSchema,
  SessionResponseSchema,
  tuning,
} from '@astral-reach/sim';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { EMAIL_TOKENS, hashEmailToken } from '../stores/email-tokens.js';
import { TTL_SAFE_CLOCK_START } from '../testing/clock.js';
import { useTestApi } from '../testing/harness.js';

// Email tokens and outbox messages expire by TTL: keep them in the future (see the README).
const api = useTestApi({ clockStart: TTL_SAFE_CLOCK_START });
const csrf = { [CSRF_HEADER]: CSRF_HEADER_VALUE };
const PASSWORD = 'violet comets drift slowly';

beforeEach(() => {
  // Fresh rate-limit windows for every test.
  api().clock.advance(tuning.engine.signUpRateLimitWindow.value);
});

const OutboxSchema = z.object({
  messages: z.array(
    z.object({
      messageId: z.string(),
      to: z.string(),
      kind: z.string(),
      subject: z.string(),
      text: z.string(),
      link: z.string().nullable(),
      token: z.string().nullable(),
      createdAt: z.number(),
    }),
  ),
});

let counter = 0;
const newEmail = () => `verify${(counter += 1)}@example.com`;

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return api().request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

async function signUp(email: string) {
  const response = await post(
    '/api/auth/sign-up',
    {
      email,
      password: PASSWORD,
      displayName: 'Commander Ash',
      dateOfBirth: '1990-04-02',
      termsVersion: 'test',
      acceptTerms: true,
    },
    csrf,
  );
  expect(response.status).toBe(202);
}

async function signIn(email: string) {
  const response = await post('/api/auth/sign-in', { email, password: PASSWORD }, csrf);
  return SessionResponseSchema.parse(await response.json());
}

const outbox = (query: string) => api().get(`/api/dev/outbox?${query}`, OutboxSchema);

async function latestToken(email: string) {
  const { messages } = await outbox(`to=${encodeURIComponent(email)}`);
  const message = messages.find((m) => m.kind === 'verify-email');
  if (message?.token == null) throw new Error('No verification email.');
  return message.token;
}

const verify = (token: string) => post('/api/auth/verify-email', { token });

async function refusal(response: Response, status: number) {
  expect(response.status).toBe(status);
  return ErrorResponseSchema.parse(await response.json()).error;
}

describe('sign-up sends a verification link', () => {
  it('to the new address, through the outbox, with only the hash stored', async () => {
    const email = newEmail();
    await signUp(email);
    const { messages } = await outbox(`to=${email}`);
    expect(messages).toHaveLength(1);
    const [message] = messages;
    expect(message).toMatchObject({ to: email, kind: 'verify-email' });
    expect(message?.link).toBe(`http://localhost:5173/verify-email?token=${message?.token}`);
    const token = message?.token ?? '';
    const stored = await api()
      .database.collection(EMAIL_TOKENS)
      .findOne({ tokenHash: hashEmailToken(token) });
    expect(stored).toMatchObject({ purpose: 'verify-email', email, usedAt: null });
    expect(JSON.stringify(stored)).not.toContain(token);
    // The log points at the outbox, never at the token.
    const logged = JSON.stringify(api().logger.entries);
    expect(logged).not.toContain(token);
    expect(logged).toContain(`GET /dev/outbox?messageId=${message?.messageId}`);
  });

  it('a taken email gets a notice to its owner instead, and no token', async () => {
    const email = newEmail();
    await signUp(email);
    await signUp(email.toUpperCase());
    const { messages } = await outbox(`to=${email}`);
    expect(messages.map((m) => m.kind)).toEqual(['sign-up-email-taken', 'verify-email']);
    expect(messages[0]?.token).toBeNull();
    expect(messages[0]?.text).toContain('Hello Commander Ash,');
    expect(await api().database.collection(EMAIL_TOKENS).find({ email })).toHaveLength(1);
  });
});

describe('POST /api/auth/verify-email', () => {
  it('verifies the email, once', async () => {
    const email = newEmail();
    await signUp(email);
    const token = await latestToken(email);
    const response = await verify(token);
    expect(response.status).toBe(200);
    expect(EmailVerificationResponseSchema.parse(await response.json())).toEqual({
      emailVerified: true,
    });
    expect((await api().accounts.findByEmail(email))?.emailVerified).toBe(true);
    const again = await refusal(await verify(token), 400);
    expect(again.details).toEqual({ reason: 'TOKEN_INVALID' });
  });

  it('refuses an expired link', async () => {
    const email = newEmail();
    await signUp(email);
    const token = await latestToken(email);
    api().clock.advance(tuning.engine.emailVerificationTokenLifetime.value + 1);
    const error = await refusal(await verify(token), 400);
    expect(error).toMatchObject({
      message: 'This link has expired. Ask for a new one.',
      details: { reason: 'TOKEN_EXPIRED' },
    });
    expect((await api().accounts.findByEmail(email))?.emailVerified).toBe(false);
  });

  it('refuses an unknown or malformed token', async () => {
    expect((await refusal(await verify('not-a-token'), 400)).details).toEqual({
      reason: 'TOKEN_INVALID',
    });
    expect((await refusal(await post('/api/auth/verify-email', {}), 400)).code).toBe('VALIDATION');
  });

  it('refuses a link sent to an address the account no longer has', async () => {
    const email = newEmail();
    await signUp(email);
    const token = await latestToken(email);
    const account = await api().accounts.findByEmail(email);
    if (account === null) throw new Error('No account.');
    const changed = await api().accounts.update({ ...account, email: newEmail() }, account.version);
    if (!changed.ok) throw new Error(changed.error.code);
    expect((await refusal(await verify(token), 400)).details).toEqual({ reason: 'TOKEN_INVALID' });
    expect((await api().accounts.findById(account.accountId))?.emailVerified).toBe(false);
  });
});

describe('POST /api/auth/resend-verification', () => {
  const resend = (accessToken?: string) =>
    post(
      '/api/auth/resend-verification',
      {},
      accessToken === undefined ? {} : { authorization: `Bearer ${accessToken}` },
    );

  it('sends a new link and retires the old one', async () => {
    const email = newEmail();
    await signUp(email);
    const first = await latestToken(email);
    const { accessToken } = await signIn(email);
    const response = await resend(accessToken);
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ emailVerified: false });
    const second = await latestToken(email);
    expect(second).not.toBe(first);
    expect((await refusal(await verify(first), 400)).details).toEqual({ reason: 'TOKEN_INVALID' });
    expect((await verify(second)).status).toBe(200);
  });

  it('sends nothing once verified', async () => {
    const email = newEmail();
    await signUp(email);
    await verify(await latestToken(email));
    const { accessToken } = await signIn(email);
    const before = (await outbox(`to=${email}`)).messages.length;
    const response = await resend(accessToken);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ emailVerified: true });
    expect((await outbox(`to=${email}`)).messages).toHaveLength(before);
  });

  it('is rate limited per account, and needs an access token', async () => {
    const email = newEmail();
    await signUp(email);
    const { accessToken } = await signIn(email);
    const max = tuning.engine.resendVerificationRateLimitMax.value;
    for (let i = 0; i < max; i++) expect((await resend(accessToken)).status).toBe(202);
    const limited = await refusal(await resend(accessToken), 429);
    expect(limited.details).toMatchObject({ limit: 'resend-verification' });
    expect((await resend()).status).toBe(401);
  });
});

describe('GET /dev/outbox', () => {
  it('filters by address and by message, newest first', async () => {
    const email = newEmail();
    await signUp(email);
    await signUp(email);
    const { messages } = await outbox(`to=${email.toUpperCase()}`);
    expect(messages).toHaveLength(2);
    const [newest] = messages;
    const one = await outbox(`messageId=${newest?.messageId}`);
    expect(one.messages).toEqual([newest]);
    expect((await outbox('limit=1')).messages).toHaveLength(1);
  });
});
